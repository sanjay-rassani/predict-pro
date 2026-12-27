// Where fixtures come from: API-Football, or generated demo matches when there is no key.
// Both return the same API-Football shape, so the rest of the code does not care which is used.
import config from '../config/index.js';
import { apiFootballFetch } from '../matches/apiFootball.js';
import { demoFixturesByDay, demoFixturesByIds, demoLiveFixtures } from './demoFixtures.js';

const MAX_IDS_PER_REQUEST = 20;
// The Free plan allows 10 requests a minute, so leave room for the live poll.
const MAX_SINGLE_REQUESTS = 5;

export async function fetchDay(day) {
  if (config.liveDemoMode) return demoFixturesByDay(day);
  const data = await apiFootballFetch('/fixtures', { date: day, timezone: 'UTC' });
  return data.response ?? [];
}

export async function fetchLive() {
  if (config.liveDemoMode) return demoLiveFixtures();
  const data = await apiFootballFetch('/fixtures', { live: 'all' });
  return data.response ?? [];
}

async function fetchOneByOne(ids) {
  const fixtures = [];
  for (const id of ids.slice(0, MAX_SINGLE_REQUESTS)) {
    const data = await apiFootballFetch('/fixtures', { id });
    fixtures.push(...(data.response ?? []));
  }
  return fixtures;
}

export async function fetchByIds(ids) {
  if (config.liveDemoMode) return demoFixturesByIds(ids);
  if (ids.length === 1) return fetchOneByOne(ids);
  const fixtures = [];
  for (let i = 0; i < ids.length; i += MAX_IDS_PER_REQUEST) {
    const chunk = ids.slice(i, i + MAX_IDS_PER_REQUEST);
    let data;
    try {
      data = await apiFootballFetch('/fixtures', { ids: chunk.join('-') });
    } catch (err) {
      // Asking for several matches at once needs a paid plan.
      if (/ids parameter/i.test(err.message)) return fetchOneByOne(ids);
      throw err;
    }
    fixtures.push(...(data.response ?? []));
  }
  return fixtures;
}
