import config from '../config/index.js';
import pool from '../db/pool.js';
import { ID_BASE } from './demoFixtures.js';
import { phaseOf } from './status.js';

/** SQL condition: demo matches only in demo mode, real matches only outside it. */
export const inCurrentMode = () =>
  `COALESCE(m.external_api_id, 0) ${config.liveDemoMode ? '>=' : '<'} ${ID_BASE}`;

const SELECT_MATCH = `
  SELECT m.id, m.external_api_id, m.home_team, m.away_team, m.league, m.league_id,
         m.market AS country, m.league_logo_url, m.country_flag_url, m.match_datetime,
         ls.home_score, ls.away_score, ls.current_minute, ls.extra_minute, ls.match_status,
         ls.halftime_home_score, ls.halftime_away_score,
         ls.fulltime_home_score, ls.fulltime_away_score,
         ls.home_team_logo_url, ls.away_team_logo_url, ls.events,
         sp.id AS pred_id, sp.home_score AS pred_home, sp.away_score AS pred_away,
         sp.winner AS pred_winner, sp.goals AS pred_goals, sp.goals_line AS pred_goals_line,
         sp.giant AS pred_giant, sp.giant_line AS pred_giant_line, sp.giant_odds AS pred_giant_odds,
         sp.published AS pred_published
  FROM matches m
  LEFT JOIN live_scores ls ON ls.match_id = m.id
  LEFT JOIN score_predictions sp ON sp.match_id = m.id`;

export const selectMatch = (where) => `${SELECT_MATCH} WHERE ${inCurrentMode()} AND (${where})`;

// PostgreSQL returns decimals as text.
const toNumber = (value) => (value === null ? null : Number(value));

/** The kinds of prediction, each judged on its own. Kinds the admin left out are null. */
function toPrediction(row, phase) {
  if (!row.pred_id) return null;
  // The score after 90 minutes. Extra time and penalties do not count.
  const home = row.fulltime_home_score ?? row.home_score;
  const away = row.fulltime_away_score ?? row.away_score;
  const judge = (isRight) => {
    if (phase !== 'finished') return phase === 'called_off' ? 'void' : 'pending';
    return isRight ? 'correct' : 'wrong';
  };
  const winner = home > away ? '1' : home < away ? '2' : 'X';
  const judgePick = (pick, line) => {
    if (line === null) return judge(pick === winner);
    // Exactly on the line, such as 3 goals with "over 3": neither right nor wrong.
    if (phase === 'finished' && home + away === line) return 'void';
    return judge(pick === (home + away > line ? 'over' : 'under'));
  };
  const goalsLine = toNumber(row.pred_goals_line);
  const giantLine = toNumber(row.pred_giant_line);
  return {
    published: row.pred_published,
    winner: row.pred_winner && {
      pick: row.pred_winner,
      result: judgePick(row.pred_winner, null),
    },
    goals: row.pred_goals && {
      pick: row.pred_goals,
      line: goalsLine,
      result: judgePick(row.pred_goals, goalsLine),
    },
    giant: row.pred_giant && {
      pick: row.pred_giant,
      line: giantLine,
      odds: toNumber(row.pred_giant_odds),
      result: judgePick(row.pred_giant, giantLine),
    },
    score:
      row.pred_home === null
        ? null
        : {
            home: row.pred_home,
            away: row.pred_away,
            result: judge(row.pred_home === home && row.pred_away === away),
          },
  };
}

export function toMatch(row, { withEvents = false } = {}) {
  const phase = phaseOf(row.match_status);
  const started = phase === 'live' || phase === 'finished';
  const match = {
    id: row.id,
    league: {
      id: row.league_id,
      name: row.league,
      country: row.country,
      logo: row.league_logo_url,
    },
    home: { name: row.home_team, logo: row.home_team_logo_url },
    away: { name: row.away_team, logo: row.away_team_logo_url },
    kickoff: row.match_datetime,
    status: row.match_status ?? 'NS',
    phase,
    minute: row.current_minute,
    extraMinute: row.extra_minute,
    score: started ? { home: row.home_score, away: row.away_score } : null,
    halftime:
      row.halftime_home_score === null
        ? null
        : { home: row.halftime_home_score, away: row.halftime_away_score },
    prediction: toPrediction(row, phase),
  };
  if (withEvents) match.events = toEvents(row);
  return match;
}

export function toEvents(row) {
  const events = (row.events ?? []).map((e) => ({
    minute: e.time?.elapsed ?? null,
    extra: e.time?.extra ?? null,
    side: e.team?.name === row.home_team ? 'home' : 'away',
    type: e.type,
    detail: e.detail,
    shootout: e.comments === 'Penalty Shootout',
    player: e.player?.name ?? null,
    assist: e.assist?.name ?? null,
  }));
  // Own goals may be listed under the scorer's team or the team that got the goal.
  // Whichever reading adds up to the real score is the right one.
  const flip = (e) =>
    e.detail === 'Own Goal' ? { ...e, side: e.side === 'home' ? 'away' : 'home' } : e;
  const flipped = events.map(flip);
  return !addsUp(events, row) && addsUp(flipped, row) ? flipped : events;
}

function addsUp(events, row) {
  const count = (side) => events.filter((e) => isGoal(e) && e.side === side).length;
  return count('home') === row.home_score && count('away') === row.away_score;
}

export function isGoal(event) {
  return event.type === 'Goal' && event.detail !== 'Missed Penalty' && !event.shootout;
}

export async function findMatches(where, params, options) {
  const { rows } = await pool.query(
    `${selectMatch(where)} ORDER BY m.match_datetime, m.id`,
    params,
  );
  return rows.map((row) => toMatch(row, options));
}

/** Saves one API-Football fixture. Returns what changed, so callers can notify the app. */
export async function saveFixture(fixture) {
  const { rows: before } = await pool.query(
    `SELECT ls.home_score, ls.away_score, ls.match_status
     FROM matches m JOIN live_scores ls ON ls.match_id = m.id WHERE m.external_api_id = $1`,
    [fixture.fixture.id],
  );
  const { rows } = await pool.query(
    `INSERT INTO matches (external_api_id, home_team, away_team, league, league_id, market,
                          league_logo_url, country_flag_url, match_datetime)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (external_api_id) DO UPDATE SET
       home_team = EXCLUDED.home_team, away_team = EXCLUDED.away_team, league = EXCLUDED.league,
       league_id = EXCLUDED.league_id, market = EXCLUDED.market,
       league_logo_url = EXCLUDED.league_logo_url, country_flag_url = EXCLUDED.country_flag_url,
       match_datetime = EXCLUDED.match_datetime, updated_at = NOW()
     RETURNING id`,
    [
      fixture.fixture.id,
      fixture.teams.home.name,
      fixture.teams.away.name,
      fixture.league.name,
      fixture.league.id,
      fixture.league.country ?? null,
      fixture.league.logo ?? null,
      fixture.league.flag ?? null,
      fixture.fixture.date,
    ],
  );
  const matchId = rows[0].id;
  const status = fixture.fixture.status;
  const next = { home: fixture.goals?.home ?? 0, away: fixture.goals?.away ?? 0 };
  await pool.query(
    `INSERT INTO live_scores (match_id, home_score, away_score, current_minute, extra_minute,
       match_status, halftime_home_score, halftime_away_score, fulltime_home_score,
       fulltime_away_score, home_team_logo_url, away_team_logo_url, events)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     ON CONFLICT (match_id) DO UPDATE SET
       home_score = EXCLUDED.home_score, away_score = EXCLUDED.away_score,
       current_minute = EXCLUDED.current_minute, extra_minute = EXCLUDED.extra_minute,
       match_status = EXCLUDED.match_status,
       halftime_home_score = EXCLUDED.halftime_home_score,
       halftime_away_score = EXCLUDED.halftime_away_score,
       fulltime_home_score = EXCLUDED.fulltime_home_score,
       fulltime_away_score = EXCLUDED.fulltime_away_score,
       home_team_logo_url = EXCLUDED.home_team_logo_url,
       away_team_logo_url = EXCLUDED.away_team_logo_url,
       -- The daily list has no events, so keep the ones we already have.
       events = COALESCE(EXCLUDED.events, live_scores.events), updated_at = NOW()`,
    [
      matchId,
      next.home,
      next.away,
      status.elapsed ?? null,
      status.extra ?? null,
      status.short,
      fixture.score?.halftime?.home ?? null,
      fixture.score?.halftime?.away ?? null,
      fixture.score?.fulltime?.home ?? null,
      fixture.score?.fulltime?.away ?? null,
      fixture.teams.home.logo ?? null,
      fixture.teams.away.logo ?? null,
      fixture.events ? JSON.stringify(fixture.events) : null,
    ],
  );
  const old = before[0];
  const scoredSides = [];
  if (old) {
    if (next.home > old.home_score) scoredSides.push('home');
    if (next.away > old.away_score) scoredSides.push('away');
  }
  return { matchId, scoredSides };
}
