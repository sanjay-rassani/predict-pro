import config from '../config/index.js';
import pool from '../db/pool.js';
import { badRequest, notFound } from '../utils/errors.js';
import { emitFeedChanged, emitFeedGoal, emitFeedMatch } from '../socket/index.js';
import { fetchDay } from './provider.js';
import {
  findMatches,
  inCurrentMode,
  isGoal,
  saveFixture,
  selectMatch,
  toEvents,
  toMatch,
} from './repository.js';

const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 45;
const TODAY_REFRESH_MS = 30 * 60_000;
const FUTURE_REFRESH_MS = 6 * 3_600_000;

const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export function parseRange({ from, to }, maxDays = MAX_RANGE_DAYS) {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    throw badRequest('from and to must be valid dates, with from before to');
  }
  if (end - start > maxDays * DAY_MS) throw badRequest(`Date range is limited to ${maxDays} days`);
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw badRequest('Invalid match id');
  return id;
}

function parseGoals(value, label) {
  if (!Number.isInteger(value) || value < 0 || value > 20) {
    throw badRequest(`${label} must be a whole number from 0 to 20`);
  }
  return value;
}

const WINNERS = ['1', 'X', '2'];
const OVER_UNDER = ['over', 'under'];

/** A goals line such as 2.5 or 3. Steps of a half, so every result is clear. */
function parseLine(value) {
  if (typeof value !== 'number' || value < 0.5 || value > 20 || !Number.isInteger(value * 2)) {
    throw badRequest('The number of goals must be from 0.5 to 20, in steps of 0.5');
  }
  return value;
}

function parseOdds(value) {
  if (typeof value !== 'number' || !(value >= 1.01 && value <= 1000)) {
    throw badRequest('Odds must be a number from 1.01 to 1000');
  }
  return Math.round(value * 100) / 100;
}

function parseGiant({ pick, line = null, odds = null }) {
  if (!WINNERS.includes(pick) && !OVER_UNDER.includes(pick)) {
    throw badRequest('Giant Killing must be 1, X, 2, over or under');
  }
  return {
    giant: pick,
    giantLine: OVER_UNDER.includes(pick) ? parseLine(line) : null,
    giantOdds: odds === null ? null : parseOdds(odds),
  };
}

/** Reads the kinds of prediction. Each one is optional, but one is needed. */
function parsePicks({ winner = null, goals = null, giant = null, score = null }) {
  if (winner !== null && !WINNERS.includes(winner)) {
    throw badRequest('Final result must be 1, X or 2');
  }
  if (goals !== null && !OVER_UNDER.includes(goals.pick)) {
    throw badRequest('Goals must be over or under');
  }
  if (winner === null && goals === null && giant === null && score === null) {
    throw badRequest('Choose at least one prediction');
  }
  return {
    winner,
    goals: goals && goals.pick,
    goalsLine: goals && parseLine(goals.line),
    ...(giant ? parseGiant(giant) : { giant: null, giantLine: null, giantOdds: null }),
    home: score === null ? null : parseGoals(score.home, 'Home score'),
    away: score === null ? null : parseGoals(score.away, 'Away score'),
  };
}

/** The saved prediction in the same shape as `parsePicks`, to compare the two. */
function savedPicks({ winner, goals, giant, score }) {
  return {
    winner: winner?.pick ?? null,
    goals: goals?.pick ?? null,
    goalsLine: goals?.line ?? null,
    giant: giant?.pick ?? null,
    giantLine: giant?.line ?? null,
    giantOdds: giant?.odds ?? null,
    home: score?.home ?? null,
    away: score?.away ?? null,
  };
}

function needsSync(day, syncedAt, now) {
  if (!syncedAt) return true;
  const dayEnd = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  // Synced well after the day ended: the results are final.
  if (syncedAt > dayEnd + 6 * 3_600_000) return false;
  const maxAge = dayEnd - DAY_MS > now ? FUTURE_REFRESH_MS : TODAY_REFRESH_MS;
  return now - syncedAt > maxAge;
}

// Kept out of the database, so demo days never count as downloaded real days.
const demoSyncs = new Map();

async function lastSync(day) {
  if (config.liveDemoMode) return demoSyncs.get(day);
  const { rows } = await pool.query('SELECT synced_at FROM fixture_syncs WHERE day = $1', [day]);
  return rows[0]?.synced_at.getTime();
}

async function syncDay(day) {
  for (const fixture of await fetchDay(day)) await publishChange(await saveFixture(fixture));
  if (config.liveDemoMode) {
    demoSyncs.set(day, Date.now());
    return;
  }
  await pool.query(
    `INSERT INTO fixture_syncs (day, synced_at) VALUES ($1, NOW())
     ON CONFLICT (day) DO UPDATE SET synced_at = NOW()`,
    [day],
  );
}

const inFlight = new Map();
function syncOnce(day) {
  if (!inFlight.has(day))
    inFlight.set(
      day,
      syncDay(day).finally(() => inFlight.delete(day)),
    );
  return inFlight.get(day);
}

/** Admin match list. Downloads the day first when our copy is missing or old. */
export async function listFixtures(query) {
  // Only a couple of UTC days, because each one costs an API request.
  const { from, to } = parseRange(query, 2);
  const now = Date.now();
  let warning = null;
  for (let ms = Date.parse(from.slice(0, 10)); ms < Date.parse(to); ms += DAY_MS) {
    const day = utcDay(ms);
    if (query.refresh !== 'true' && !needsSync(day, await lastSync(day), now)) continue;
    try {
      await syncOnce(day);
    } catch (err) {
      // Saved matches are still useful when the API is down or out of requests.
      console.error(`[scores] Could not sync ${day}:`, err.message);
      warning = `Could not refresh matches: ${err.message}`;
    }
  }
  const data = await findMatches('m.match_datetime >= $1 AND m.match_datetime < $2', [from, to]);
  return { data, warning };
}

async function getMatch(id, options) {
  const { rows } = await pool.query(selectMatch('m.id = $1'), [id]);
  if (!rows[0]) throw notFound('Match not found');
  return toMatch(rows[0], options);
}

export async function savePrediction(matchIdParam, body = {}) {
  const matchId = parseId(matchIdParam);
  const picks = parsePicks(body);
  const published = body.published ?? true;
  if (typeof published !== 'boolean') throw badRequest('published must be true or false');

  const match = await getMatch(matchId);
  const old = match.prediction;
  const samePicks =
    old !== null && Object.entries(savedPicks(old)).every(([key, value]) => picks[key] === value);
  // Changing a prediction afterwards would make the public Correct/Wrong record meaningless.
  if (match.phase === 'finished' && !samePicks) {
    throw badRequest('This match has finished, so its prediction can no longer be changed');
  }
  await pool.query(
    `INSERT INTO score_predictions
       (match_id, winner, goals, goals_line, giant, giant_line, giant_odds,
        home_score, away_score, published)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (match_id) DO UPDATE SET winner = EXCLUDED.winner, goals = EXCLUDED.goals,
       goals_line = EXCLUDED.goals_line, giant = EXCLUDED.giant,
       giant_line = EXCLUDED.giant_line, giant_odds = EXCLUDED.giant_odds,
       home_score = EXCLUDED.home_score, away_score = EXCLUDED.away_score,
       published = EXCLUDED.published, updated_at = NOW()`,
    [
      matchId,
      picks.winner,
      picks.goals,
      picks.goalsLine,
      picks.giant,
      picks.giantLine,
      picks.giantOdds,
      picks.home,
      picks.away,
      published,
    ],
  );
  emitFeedChanged();
  return getMatch(matchId);
}

export async function deletePrediction(matchIdParam) {
  const { rowCount } = await pool.query('DELETE FROM score_predictions WHERE match_id = $1', [
    parseId(matchIdParam),
  ]);
  if (rowCount === 0) throw notFound('Prediction not found');
  emitFeedChanged();
}

export async function clearPredictions() {
  const { rowCount } = await pool.query(
    `DELETE FROM score_predictions sp USING matches m
     WHERE m.id = sp.match_id AND ${inCurrentMode()}`,
  );
  emitFeedChanged();
  return { deleted: rowCount };
}

export async function listPredictions() {
  const matches = await findMatches('sp.id IS NOT NULL', []);
  return matches.reverse();
}

/** Correct and wrong picks, for each kind of prediction. */
function countResults(matches) {
  const kinds = ['winner', 'goals', 'giant', 'score'].map((kind) => {
    const count = (result) => matches.filter((m) => m.prediction[kind]?.result === result).length;
    const [correct, wrong] = [count('correct'), count('wrong')];
    const total = correct + wrong;
    return [kind, { correct, wrong, percent: total ? Math.round((correct / total) * 100) : null }];
  });
  return Object.fromEntries(kinds);
}

export async function getStats(query) {
  const { from, to } = parseRange(query, 2);
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM matches m
     WHERE ${inCurrentMode()} AND m.match_datetime >= $1 AND m.match_datetime < $2`,
    [from, to],
  );
  const predictions = await listPredictions();
  const kinds = Object.values(countResults(predictions));
  return {
    matchesToday: rows[0].n,
    predictions: predictions.length,
    correct: kinds.reduce((sum, k) => sum + k.correct, 0),
    wrong: kinds.reduce((sum, k) => sum + k.wrong, 0),
  };
}

// ---- Public feed: only matches whose prediction the admin has published ----

export async function listFeed(query) {
  const { from, to } = parseRange(query);
  return findMatches('sp.published AND m.match_datetime >= $1 AND m.match_datetime < $2', [
    from,
    to,
  ]);
}

export async function getFeedMatch(idParam) {
  const match = await getMatch(parseId(idParam), { withEvents: true });
  if (!match.prediction?.published) throw notFound('Match not found');
  return match;
}

export async function getFeedAccuracy() {
  return countResults(await findMatches('sp.published', []));
}

/** Recent goals, newest first. Read from match events, so goals cancelled by VAR disappear. */
export async function listGoals() {
  const { rows } = await pool.query(
    selectMatch(
      `sp.published AND m.match_datetime > NOW() - INTERVAL '24 hours' AND ls.events IS NOT NULL`,
    ),
  );
  const goals = rows.flatMap((row) => {
    const score = { home: 0, away: 0 };
    return toEvents(row)
      .filter(isGoal)
      .map((goal) => {
        score[goal.side] += 1;
        const breakMinutes = goal.minute > 45 ? 15 : 0;
        return {
          matchId: row.id,
          home: row.home_team,
          away: row.away_team,
          score: { ...score },
          minute: goal.minute,
          side: goal.side,
          player: goal.player,
          at: new Date(
            row.match_datetime.getTime() + (goal.minute + breakMinutes) * 60_000,
          ).toISOString(),
        };
      });
  });
  return goals.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
}

/** Tells connected apps about a saved fixture, if its prediction is public. */
export async function publishChange({ matchId, scoredSides }) {
  const match = await getMatch(matchId, { withEvents: true });
  if (!match.prediction?.published || match.phase === 'upcoming') return;
  emitFeedMatch(match);
  for (const side of match.phase === 'live' ? scoredSides : []) {
    const last = match.events.filter((e) => isGoal(e) && e.side === side).at(-1);
    emitFeedGoal({
      matchId,
      home: match.home.name,
      away: match.away.name,
      score: match.score,
      minute: last?.minute ?? match.minute,
      side,
      player: last?.player ?? null,
    });
  }
}
