import type { Match } from './types';

// Shown first, in this order. API-Football league ids.
export const TOP_LEAGUES = [2, 39, 140, 135, 78, 61, 3, 848, 1, 4, 45, 48, 143, 137, 81, 66];

export type LeagueGroup = { league: Match['league']; top: boolean; matches: Match[] };

export function groupByLeague(matches: Match[]): LeagueGroup[] {
  const groups = new Map<number, LeagueGroup>();
  for (const match of matches) {
    const { league } = match;
    const group = groups.get(league.id) ?? {
      league,
      top: TOP_LEAGUES.includes(league.id),
      matches: [],
    };
    group.matches.push(match);
    groups.set(league.id, group);
  }
  const rank = (g: LeagueGroup) => (g.top ? TOP_LEAGUES.indexOf(g.league.id) : TOP_LEAGUES.length);
  return [...groups.values()].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.league.country ?? '').localeCompare(b.league.country ?? '') ||
      a.league.name.localeCompare(b.league.name),
  );
}

export function searchMatches(matches: Match[], text: string): Match[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return matches;
  return matches.filter((m) => {
    const haystack =
      `${m.home.name} ${m.away.name} ${m.league.name} ${m.league.country ?? ''}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

export const matchName = (m: Match) => `${m.home.name} vs ${m.away.name}`;
