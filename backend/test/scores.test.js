import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { io as Client } from 'socket.io-client';
import { createServer } from '../src/server.js';
import { migrateUp } from '../src/db/migrate.js';
import { seedAdmin } from '../src/db/seed.js';
import pool from '../src/db/pool.js';
import config from '../src/config/index.js';
import { demoFixturesByDay, ID_BASE } from '../src/scores/demoFixtures.js';
import { activeMsLeftToday, nextDelay, pollOnce } from '../src/scores/poller.js';
import { saveFixture } from '../src/scores/repository.js';
import { publishChange } from '../src/scores/service.js';

const HOUR = 3_600_000;
const start = Date.now();
const range = `from=${new Date(start - 24 * HOUR).toISOString()}&to=${new Date(start + 24 * HOUR).toISOString()}`;

function fixture(
  id,
  { status = 'NS', home = null, away = null, fulltime, events, hours = 1 } = {},
) {
  return {
    fixture: {
      id,
      date: new Date(Date.now() + hours * HOUR).toISOString(),
      status: { short: status, elapsed: status === 'NS' ? null : 67, extra: null },
    },
    league: { id: 39, name: 'Premier League', country: 'England', logo: 'l.png', flag: null },
    teams: { home: { name: 'Home FC', logo: 'h.png' }, away: { name: 'Away FC', logo: 'a.png' } },
    goals: { home, away },
    score: {
      halftime: { home: null, away: null },
      fulltime: fulltime ?? { home: null, away: null },
    },
    events,
  };
}

describe('Score predictions', () => {
  const demoMode = config.liveDemoMode;
  let server;
  let token;
  const admin = (method, path) =>
    request(server)[method](`/admin/scores${path}`).set('Authorization', `Bearer ${token}`);
  const feed = async () => (await request(server).get(`/feed/matches?${range}`)).body.data;

  before(async () => {
    await migrateUp();
    await pool.query('TRUNCATE admin_users RESTART IDENTITY CASCADE');
    await seedAdmin();
    server = createServer();
    await new Promise((resolve) => server.listen(0, resolve));
    const login = await request(server)
      .post('/auth/admin/login')
      .send({ email: config.adminEmail, password: config.adminPassword });
    token = login.body.token;
  });
  beforeEach(async () => {
    config.liveDemoMode = false; // the fixtures below have real ids
    await pool.query('TRUNCATE matches, fixture_syncs, score_predictions RESTART IDENTITY CASCADE');
  });
  after(async () => {
    config.liveDemoMode = demoMode;
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('requires the admin token', async () => {
    for (const [method, path] of [
      ['get', '/fixtures'],
      ['get', '/predictions'],
      ['put', '/predictions/1'],
      ['delete', '/predictions'],
    ]) {
      assert.equal((await request(server)[method](`/admin/scores${path}`)).status, 401);
    }
  });

  it('publish, edit, hide, delete and clear all reach the public feed', async () => {
    const { matchId } = await saveFixture(fixture(1));
    const { matchId: other } = await saveFixture(fixture(2));
    assert.deepEqual(await feed(), [], 'matches without a prediction stay private');

    assert.equal(
      (await admin('put', `/predictions/${matchId}`).send({ score: { home: 2, away: 1 } })).status,
      200,
    );
    assert.deepEqual(
      (await feed()).map((m) => [m.id, m.prediction.score.home, m.prediction.score.away]),
      [[matchId, 2, 1]],
    );

    await admin('put', `/predictions/${matchId}`).send({ score: { home: 0, away: 0 } });
    assert.equal((await feed())[0].prediction.score.home, 0);

    await admin('put', `/predictions/${matchId}`).send({
      score: { home: 0, away: 0 },
      published: false,
    });
    assert.equal((await feed()).length, 0);
    assert.equal((await request(server).get(`/feed/matches/${matchId}`)).status, 404);
    assert.equal((await admin('get', '/predictions')).body.data.length, 1);

    assert.equal((await admin('delete', `/predictions/${matchId}`)).status, 204);
    assert.equal((await admin('delete', `/predictions/${matchId}`)).status, 404);

    await admin('put', `/predictions/${matchId}`).send({ score: { home: 1, away: 1 } });
    await admin('put', `/predictions/${other}`).send({ score: { home: 1, away: 1 } });
    assert.equal((await admin('delete', '/predictions')).body.data.deleted, 2);
    assert.equal((await feed()).length, 0);
  });

  it('rejects invalid scores, ids and date ranges', async () => {
    const { matchId } = await saveFixture(fixture(1));
    for (const body of [
      {},
      { score: { home: -1, away: 0 } },
      { score: { home: 1.5, away: 0 } },
      { score: { home: '2', away: 1 } },
      { score: { home: 21, away: 0 } },
      { score: { home: 2 } },
      { winner: 'x' },
      { winner: 1 },
      { goals: 'over' },
      { goals: { pick: 'over' } },
      { goals: { pick: 'over', line: '2.5' } },
      { goals: { pick: 'over', line: 2.25 } },
      { goals: { pick: 'over', line: 0 } },
      { goals: { pick: '1', line: 2.5 } },
      { giant: {} },
      { giant: { pick: 'over' } },
      { giant: { pick: '2', odds: 1 } },
      { giant: { pick: '2', odds: '4.5' } },
    ]) {
      assert.equal((await admin('put', `/predictions/${matchId}`).send(body)).status, 400);
    }
    assert.equal(
      (await admin('put', '/predictions/999').send({ score: { home: 1, away: 1 } })).status,
      404,
    );
    assert.equal(
      (await admin('put', '/predictions/abc').send({ score: { home: 1, away: 1 } })).status,
      400,
    );
    assert.equal((await request(server).get('/feed/matches')).status, 400);
    assert.equal(
      (await request(server).get('/feed/matches?from=2020-01-01&to=2026-01-01')).status,
      400,
    );
  });

  it('counts only the exact score after 90 minutes as correct', async () => {
    const cases = [
      [1, { status: 'FT', home: 2, away: 1, fulltime: { home: 2, away: 1 } }, 'correct'],
      [2, { status: 'FT', home: 3, away: 1, fulltime: { home: 3, away: 1 } }, 'wrong'],
      [3, { status: 'AET', home: 3, away: 1, fulltime: { home: 2, away: 1 } }, 'correct'],
      [4, { status: '2H', home: 2, away: 1 }, 'pending'],
      [5, { status: 'PST' }, 'void'],
    ];
    for (const [id, state, expected] of cases) {
      const { matchId } = await saveFixture(fixture(id));
      await admin('put', `/predictions/${matchId}`).send({ score: { home: 2, away: 1 } });
      await saveFixture(fixture(id, state));
      const match = (await request(server).get(`/feed/matches/${matchId}`)).body.data;
      assert.equal(match.prediction.score.result, expected, state.status);
    }
    assert.deepEqual((await request(server).get('/feed/accuracy')).body.data, {
      winner: { correct: 0, wrong: 0, percent: null },
      goals: { correct: 0, wrong: 0, percent: null },
      giant: { correct: 0, wrong: 0, percent: null },
      score: { correct: 2, wrong: 1, percent: 67 },
    });
  });

  it('judges the final result, the goals and the exact score separately', async () => {
    const picks = { winner: '1', goals: { pick: 'over', line: 2.5 }, score: { home: 2, away: 1 } };
    const cases = [
      // state, then the expected winner, goals and score results
      [{ status: 'FT', home: 2, away: 1 }, ['correct', 'correct', 'correct']],
      [{ status: 'FT', home: 2, away: 0 }, ['correct', 'wrong', 'wrong']],
      [{ status: 'FT', home: 1, away: 2 }, ['wrong', 'correct', 'wrong']],
      [{ status: 'FT', home: 0, away: 0 }, ['wrong', 'wrong', 'wrong']],
      // Won in extra time: after 90 minutes it was a draw with two goals.
      [
        { status: 'AET', home: 2, away: 1, fulltime: { home: 1, away: 1 } },
        ['wrong', 'wrong', 'wrong'],
      ],
      [{ status: '2H', home: 3, away: 0 }, ['pending', 'pending', 'pending']],
      [{ status: 'PST' }, ['void', 'void', 'void']],
    ];
    for (const [i, [state, expected]] of cases.entries()) {
      const { matchId } = await saveFixture(fixture(i + 1));
      await admin('put', `/predictions/${matchId}`).send(picks);
      await saveFixture(fixture(i + 1, state));
      const { prediction } = (await request(server).get(`/feed/matches/${matchId}`)).body.data;
      assert.deepEqual(
        [prediction.winner.result, prediction.goals.result, prediction.score.result],
        expected,
        JSON.stringify(state),
      );
    }
    const accuracy = (await request(server).get('/feed/accuracy')).body.data;
    assert.deepEqual(accuracy.winner, { correct: 2, wrong: 3, percent: 40 });
    assert.deepEqual(accuracy.goals, { correct: 2, wrong: 3, percent: 40 });
    assert.deepEqual(accuracy.score, { correct: 1, wrong: 4, percent: 20 });
    const stats = (await admin('get', `/stats?${range}`)).body.data;
    assert.deepEqual([stats.predictions, stats.correct, stats.wrong], [7, 5, 10]);
  });

  it('recognises a draw and under 2.5 goals', async () => {
    const { matchId } = await saveFixture(fixture(1));
    await admin('put', `/predictions/${matchId}`).send({
      winner: 'X',
      goals: { pick: 'under', line: 2.5 },
    });
    await saveFixture(fixture(1, { status: 'FT', home: 1, away: 1 }));
    const { prediction } = (await feed())[0];
    assert.equal(prediction.winner.result, 'correct');
    assert.equal(prediction.goals.result, 'correct');
  });

  it('uses the goals line the admin typed', async () => {
    const cases = [
      // pick, line, home, away, expected
      ['under', 3.5, 2, 1, 'correct'],
      ['under', 3.5, 2, 2, 'wrong'],
      ['over', 1.5, 1, 1, 'correct'],
      ['over', 3, 2, 1, 'void'],
      ['over', 3, 2, 2, 'correct'],
    ];
    for (const [i, [pick, line, home, away, expected]] of cases.entries()) {
      const { matchId } = await saveFixture(fixture(i + 1));
      const body = { goals: { pick, line }, giant: { pick, line, odds: 4.5 } };
      assert.equal((await admin('put', `/predictions/${matchId}`).send(body)).status, 200);
      await saveFixture(fixture(i + 1, { status: 'FT', home, away }));
      const { prediction } = (await request(server).get(`/feed/matches/${matchId}`)).body.data;
      assert.deepEqual(prediction.goals, { pick, line, result: expected });
      assert.deepEqual(prediction.giant, { pick, line, odds: 4.5, result: expected });
    }
    const accuracy = (await request(server).get('/feed/accuracy')).body.data;
    assert.deepEqual(accuracy.giant, { correct: 3, wrong: 1, percent: 75 });
  });

  it('judges a Giant Killing 1, X or 2, and locks its odds after the match', async () => {
    const { matchId } = await saveFixture(fixture(1));
    const save = (giant) => admin('put', `/predictions/${matchId}`).send({ giant });
    assert.equal((await save({ pick: '2', odds: 4.5 })).status, 200);
    await saveFixture(fixture(1, { status: 'FT', home: 0, away: 1 }));
    const { giant } = (await feed())[0].prediction;
    assert.deepEqual(giant, { pick: '2', line: null, odds: 4.5, result: 'correct' });
    assert.equal((await save({ pick: '2', odds: 9 })).status, 400);
    assert.equal((await save({ pick: '2', odds: 4.5 })).status, 200);
  });

  it('accepts any one kind alone, and removes a kind that is left out', async () => {
    const { matchId } = await saveFixture(fixture(1));
    const kinds = {
      winner: 'X',
      goals: { pick: 'under', line: 2.5 },
      giant: { pick: '2' },
      score: { home: 1, away: 1 },
    };
    for (const [kind, value] of Object.entries(kinds)) {
      const res = await admin('put', `/predictions/${matchId}`).send({ [kind]: value });
      assert.equal(res.status, 200);
      const { prediction } = (await feed())[0];
      const filled = Object.keys(kinds).filter((k) => prediction[k] !== null);
      assert.deepEqual(filled, [kind]);
    }
  });

  it('does not let a prediction change after the match has finished', async () => {
    const { matchId } = await saveFixture(fixture(1, { status: 'FT', home: 1, away: 0 }));
    assert.equal(
      (await admin('put', `/predictions/${matchId}`).send({ score: { home: 1, away: 0 } })).status,
      400,
    );
  });

  it('can hide a finished prediction, but not change any part of it', async () => {
    const { matchId } = await saveFixture(fixture(1));
    await admin('put', `/predictions/${matchId}`).send({
      winner: '1',
      goals: { pick: 'over', line: 2.5 },
    });
    await saveFixture(fixture(1, { status: 'FT', home: 0, away: 0 }));
    for (const change of [
      { winner: 'X', goals: { pick: 'over', line: 2.5 } },
      { winner: '1', goals: { pick: 'under', line: 2.5 } },
      { winner: '1' },
      { winner: '1', goals: { pick: 'over', line: 2.5 }, score: { home: 0, away: 0 } },
    ]) {
      assert.equal((await admin('put', `/predictions/${matchId}`).send(change)).status, 400);
    }
    const hide = { winner: '1', goals: { pick: 'over', line: 2.5 }, published: false };
    assert.equal((await admin('put', `/predictions/${matchId}`).send(hide)).status, 200);
    assert.equal((await feed()).length, 0);
  });

  it('pushes changes and goals to connected apps, for published matches only', async () => {
    const { matchId } = await saveFixture(fixture(1, { status: '2H', home: 0, away: 0 }));
    const { matchId: hidden } = await saveFixture(fixture(2, { status: '2H', home: 0, away: 0 }));
    const client = Client(`http://127.0.0.1:${server.address().port}`, {
      transports: ['websocket'],
    });
    await new Promise((resolve) => client.on('connected', resolve));
    const seen = [];
    client.onAny((name, payload) => seen.push([name, payload]));

    await admin('put', `/predictions/${matchId}`).send({ score: { home: 1, away: 0 } });
    const goal = {
      time: { elapsed: 67 },
      team: { name: 'Home FC' },
      player: { name: 'Striker' },
      type: 'Goal',
      detail: 'Normal Goal',
    };
    for (const id of [1, 2]) {
      await publishChange(
        await saveFixture(fixture(id, { status: '2H', home: 1, away: 0, events: [goal] })),
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    client.close();

    assert.deepEqual(
      seen.map(([name]) => name),
      ['feed:changed', 'feed:match', 'feed:goal'],
    );
    assert.equal(seen[2][1].player, 'Striker');
    assert.ok(!JSON.stringify(seen).includes(`"id":${hidden}`));

    const goals = (await request(server).get('/feed/goals')).body.data;
    assert.deepEqual(
      goals.map((g) => [g.player, g.score]),
      [['Striker', { home: 1, away: 0 }]],
    );
  });

  it('credits own goals to the right team however the API lists them', async () => {
    for (const [id, listedUnder] of [
      [1, 'Home FC'],
      [2, 'Away FC'],
    ]) {
      const events = [
        {
          time: { elapsed: 9 },
          team: { name: listedUnder },
          player: { name: 'X' },
          type: 'Goal',
          detail: 'Own Goal',
        },
      ];
      const { matchId } = await saveFixture(
        fixture(id, { status: '1H', home: 1, away: 0, events }),
      );
      await admin('put', `/predictions/${matchId}`).send({ score: { home: 1, away: 0 } });
      const match = (await request(server).get(`/feed/matches/${matchId}`)).body.data;
      assert.equal(match.events[0].side, 'home');
    }
  });

  it('keeps known events when the daily list is synced again', async () => {
    const events = [
      {
        time: { elapsed: 5 },
        team: { name: 'Home FC' },
        player: { name: 'A' },
        type: 'Goal',
        detail: 'Normal Goal',
      },
    ];
    const { matchId } = await saveFixture(fixture(1, { status: '1H', home: 1, away: 0, events }));
    await saveFixture(fixture(1, { status: '1H', home: 1, away: 0 }));
    const { rows } = await pool.query('SELECT events FROM live_scores WHERE match_id = $1', [
      matchId,
    ]);
    assert.equal(rows[0].events.length, 1);
  });

  it('downloads a day once and then uses the saved copy', async () => {
    config.liveDemoMode = true;
    const day = new Date(Date.now() + 48 * HOUR).toISOString().slice(0, 10);
    const path = `/fixtures?from=${day}T00:00:00Z&to=${day}T23:59:59Z`;
    assert.ok((await admin('get', path)).body.data.length > 5);
    const saved = async () => (await pool.query('SELECT MAX(updated_at) AS at FROM matches')).rows;
    const first = await saved();
    await admin('get', path);
    assert.deepEqual(await saved(), first);
    assert.equal((await pool.query('SELECT 1 FROM fixture_syncs')).rowCount, 0);
  });

  it('keeps demo and real matches apart, and deletes neither', async () => {
    const ids = {};
    for (const [mode, apiId] of [
      ['real', 1],
      ['demo', ID_BASE + 1],
    ]) {
      config.liveDemoMode = mode === 'demo';
      ids[mode] = (await saveFixture(fixture(apiId))).matchId;
      const saved = await admin('put', `/predictions/${ids[mode]}`).send({
        score: { home: 1, away: 0 },
      });
      assert.equal(saved.status, 200);
    }
    for (const [mode, other] of [
      ['demo', 'real'],
      ['real', 'demo'],
    ]) {
      config.liveDemoMode = mode === 'demo';
      assert.deepEqual(
        (await feed()).map((m) => m.id),
        [ids[mode]],
      );
      assert.equal((await admin('get', '/predictions')).body.data.length, 1);
      assert.equal((await admin('get', `/stats?${range}`)).body.data.matchesToday, 1);
      assert.equal((await request(server).get(`/feed/matches/${ids[other]}`)).status, 404);
      assert.deepEqual(
        (await pollOnce()).watched.map((m) => m.apiId),
        [mode === 'demo' ? ID_BASE + 1 : 1],
      );
    }
    config.liveDemoMode = true;
    assert.equal((await admin('delete', '/predictions')).body.data.deleted, 1);
    config.liveDemoMode = false;
    assert.deepEqual(
      (await feed()).map((m) => m.id),
      [ids.real],
    );
  });

  it('loads a demo day even when the real day was already downloaded', async () => {
    const day = new Date(Date.now() + 72 * HOUR).toISOString().slice(0, 10);
    await pool.query('INSERT INTO fixture_syncs (day, synced_at) VALUES ($1, NOW())', [day]);
    config.liveDemoMode = true;
    const list = await admin('get', `/fixtures?from=${day}T00:00:00Z&to=${day}T23:59:59Z`);
    assert.ok(list.body.data.length > 5);
  });
});

describe('Demo matches', () => {
  it('play out from kickoff to full time', () => {
    const kickoff = Date.parse('2026-12-28T00:00:00Z');
    const at = (minutes) => demoFixturesByDay('2026-12-28', kickoff + minutes * 60_000)[0];
    assert.equal(at(-1).fixture.status.short, 'NS');
    assert.deepEqual(at(30).goals, { home: 1, away: 0 });
    assert.equal(at(50).fixture.status.short, 'HT');
    assert.deepEqual(at(200).score.fulltime, { home: 2, away: 1 });
  });
});

describe('Live polling allowance', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  it('counts overlapping matches once and stops at midnight', () => {
    assert.equal(activeMsLeftToday([now, now + HOUR], now), 3.25 * HOUR);
    assert.equal(activeMsLeftToday([now + 11 * HOUR], now), HOUR);
  });
  it('uses the normal interval on a big plan and slows down on the free plan', () => {
    const base = 15_000;
    assert.equal(nextDelay({ kickoffs: [now], remaining: 7000, base, now }), base);
    assert.equal(nextDelay({ kickoffs: [now], remaining: null, base, now }), base);
    assert.ok(nextDelay({ kickoffs: [now], remaining: 90, base, now }) > 100_000);
  });
});
