// Keeps matches with a prediction up to date, and spends API requests only while they are on.
import config from '../config/index.js';
import pool from '../db/pool.js';
import { getApiUsage } from '../matches/apiFootball.js';
import { fetchByIds, fetchLive } from './provider.js';
import { inCurrentMode, saveFixture } from './repository.js';
import { publishChange } from './service.js';
import { CALLED_OFF, FINISHED } from './status.js';

const MATCH_LENGTH_MS = 2.25 * 3_600_000;
const RESERVED_REQUESTS = 15;
const IDLE_CHECK_MS = 30_000;
const CATCH_UP_MS = 5 * 60_000;
const STALE_AFTER_MS = 4 * 3_600_000;
const STALE_CATCH_UP_MS = 3 * 3_600_000;

/** Total time today with at least one watched match on, counting overlaps once. */
export function activeMsLeftToday(kickoffs, now) {
  const midnight = new Date(now).setUTCHours(24, 0, 0, 0);
  let total = 0;
  let cursor = now;
  for (const kickoff of [...kickoffs].sort((a, b) => a - b)) {
    const start = Math.max(cursor, kickoff);
    const end = Math.min(kickoff + MATCH_LENGTH_MS, midnight);
    if (end > start) {
      total += end - start;
      cursor = end;
    }
  }
  return total;
}

/** Slows down when the plan's daily requests would otherwise run out mid-match. */
export function nextDelay({ kickoffs, remaining, base, now }) {
  if (remaining === null) return base;
  const usable = Math.max(remaining - RESERVED_REQUESTS, 1);
  return Math.max(base, Math.ceil(activeMsLeftToday(kickoffs, now) / usable));
}

async function watchedMatches() {
  const { rows } = await pool.query(
    `SELECT m.external_api_id::float8 AS api_id, m.match_datetime, ls.match_status,
            ls.events IS NULL AS missing_events
     FROM score_predictions sp
     JOIN matches m ON m.id = sp.match_id
     LEFT JOIN live_scores ls ON ls.match_id = m.id
     WHERE ${inCurrentMode()}
       AND m.match_datetime BETWEEN NOW() - INTERVAL '3 days' AND NOW() + INTERVAL '1 day'`,
  );
  return rows
    .map((r) => ({
      apiId: r.api_id,
      kickoff: r.match_datetime.getTime(),
      done:
        CALLED_OFF.includes(r.match_status) ||
        (FINISHED.includes(r.match_status) && !r.missing_events),
    }))
    .filter((m) => !m.done);
}

const lastCatchUp = new Map();

export async function pollOnce(now = Date.now()) {
  const watched = await watchedMatches();
  const started = watched.filter((m) => m.kickoff <= now);
  if (started.length === 0) return { updated: 0, watched };

  const wanted = new Set(started.map((m) => m.apiId));
  const fixtures = [];
  if (started.some((m) => now - m.kickoff < STALE_AFTER_MS)) {
    fixtures.push(...(await fetchLive()).filter((f) => wanted.has(f.fixture.id)));
  }

  // Started but not live any more: ask for the final result directly.
  const seen = new Set(fixtures.map((f) => f.fixture.id));
  const missing = started
    .filter(({ apiId, kickoff }) => {
      // Some small leagues never report a result, so ask less often after a few hours.
      const wait = now - kickoff < STALE_AFTER_MS ? CATCH_UP_MS : STALE_CATCH_UP_MS;
      return !seen.has(apiId) && now - (lastCatchUp.get(apiId) ?? 0) > wait;
    })
    .map((m) => m.apiId);
  if (missing.length > 0) {
    missing.forEach((id) => lastCatchUp.set(id, now));
    // An empty list still counts as fetched, so the match is not requested forever.
    fixtures.push(...(await fetchByIds(missing)).map((f) => ({ ...f, events: f.events ?? [] })));
  }

  for (const fixture of fixtures) await publishChange(await saveFixture(fixture));
  return { updated: fixtures.length, watched };
}

let timer = null;
let stopped = true;

export function startScorePoller() {
  if (!stopped) return;
  stopped = false;
  const tick = async () => {
    let delay = IDLE_CHECK_MS;
    try {
      const { watched } = await pollOnce();
      const now = Date.now();
      if (watched.some((m) => m.kickoff <= now)) {
        delay = nextDelay({
          kickoffs: watched.map((m) => m.kickoff),
          remaining: config.liveDemoMode ? null : getApiUsage().remaining,
          base: config.livePollIntervalMs,
          now,
        });
      }
    } catch (err) {
      console.error('[score-poller]', err.message);
      delay = 60_000;
    }
    if (!stopped) timer = setTimeout(tick, delay);
  };
  tick();
  console.log(`[score-poller] Started (demo=${config.liveDemoMode})`);
}

export function stopScorePoller() {
  stopped = true;
  clearTimeout(timer);
}
