// Demo matches that play out in real time. Everything is computed from the clock, so
// restarting the server never resets a match.
const LEAGUES = {
  39: { name: 'Premier League', country: 'England' },
  140: { name: 'La Liga', country: 'Spain' },
  135: { name: 'Serie A', country: 'Italy' },
  78: { name: 'Bundesliga', country: 'Germany' },
  61: { name: 'Ligue 1', country: 'France' },
};

// Goals: [minute, side, scorer]. Cards: [minute, side, player, colour].
const PLAN = [
  {
    league: 39,
    home: [50, 'Manchester City'],
    away: [49, 'Chelsea'],
    hour: 0,
    goals: [
      [23, 'home', 'Haaland'],
      [54, 'away', 'Palmer'],
      [67, 'home', 'Haaland'],
    ],
    cards: [[38, 'away', 'Caicedo', 'Yellow']],
  },
  {
    league: 140,
    home: [541, 'Real Madrid'],
    away: [529, 'Barcelona'],
    hour: 2,
    goals: [
      [31, 'away', 'Yamal'],
      [78, 'home', 'Mbappe'],
    ],
    cards: [[60, 'home', 'Valverde', 'Yellow']],
  },
  {
    league: 135,
    home: [496, 'Juventus'],
    away: [505, 'Inter'],
    hour: 4,
    goals: [[12, 'home', 'Vlahovic']],
    cards: [],
  },
  {
    league: 78,
    home: [157, 'Bayern München'],
    away: [165, 'Borussia Dortmund'],
    hour: 6,
    goals: [
      [8, 'home', 'Kane'],
      [40, 'home', 'Musiala'],
      [62, 'home', 'Kane'],
    ],
    cards: [[70, 'away', 'Can', 'Red']],
  },
  {
    league: 61,
    home: [85, 'Paris Saint Germain'],
    away: [81, 'Marseille'],
    hour: 8,
    goals: [
      [17, 'home', 'Dembele'],
      [71, 'away', 'Greenwood'],
    ],
    cards: [],
  },
  {
    league: 39,
    home: [42, 'Arsenal'],
    away: [47, 'Tottenham'],
    hour: 10,
    goals: [
      [35, 'home', 'Saka'],
      [82, 'home', 'Odegaard'],
    ],
    cards: [],
  },
  {
    league: 140,
    home: [530, 'Atletico Madrid'],
    away: [536, 'Sevilla'],
    hour: 12,
    goals: [[49, 'home', 'Griezmann']],
    cards: [],
  },
  {
    league: 39,
    home: [40, 'Liverpool'],
    away: [33, 'Manchester United'],
    hour: 14,
    goals: [
      [5, 'away', 'Fernandes'],
      [44, 'home', 'Salah'],
      [88, 'home', 'Salah'],
    ],
    cards: [],
  },
  {
    league: 135,
    home: [492, 'Napoli'],
    away: [489, 'AC Milan'],
    hour: 16,
    goals: [
      [27, 'home', 'Lukaku'],
      [73, 'away', 'Leao'],
    ],
    cards: [],
  },
  {
    league: 78,
    home: [173, 'RB Leipzig'],
    away: [168, 'Bayer Leverkusen'],
    hour: 18,
    goals: [[66, 'away', 'Schick']],
    cards: [],
  },
  {
    league: 61,
    home: [80, 'Lyon'],
    away: [91, 'Monaco'],
    hour: 20,
    goals: [
      [20, 'home', 'Fofana'],
      [59, 'home', 'Tolisso'],
    ],
    cards: [],
  },
];

const DAY_MS = 86_400_000;
// Far above real API-Football ids, so demo and real matches can share a table.
export const ID_BASE = 9_000_000_000;
const media = (kind, id) => `https://media.api-sports.io/football/${kind}/${id}.png`;

function clock(kickoff, now) {
  const elapsed = Math.floor((now - kickoff) / 60_000);
  if (elapsed < 0) return { short: 'NS', minute: null };
  if (elapsed < 45) return { short: '1H', minute: elapsed + 1 };
  if (elapsed < 60) return { short: 'HT', minute: 45 };
  if (elapsed < 105) return { short: '2H', minute: elapsed - 60 + 46 };
  return { short: 'FT', minute: 90 };
}

function build(dayIndex, slot, now) {
  const plan = PLAN[slot];
  const kickoff = dayIndex * DAY_MS + plan.hour * 3_600_000;
  const { short, minute } = clock(kickoff, now);
  const started = short !== 'NS';
  const happened = (at) => started && at <= minute;
  const goals = plan.goals.filter(([at]) => happened(at));
  const count = (side, until = 90) => goals.filter(([at, s]) => s === side && at <= until).length;
  const team = (side) => ({
    id: plan[side][0],
    name: plan[side][1],
    logo: media('teams', plan[side][0]),
  });
  const events = [
    ...goals.map(([at, side, player]) => ({
      time: { elapsed: at, extra: null },
      team: team(side),
      player: { name: player },
      assist: { name: null },
      type: 'Goal',
      detail: 'Normal Goal',
    })),
    ...plan.cards
      .filter(([at]) => happened(at))
      .map(([at, side, player, colour]) => ({
        time: { elapsed: at, extra: null },
        team: team(side),
        player: { name: player },
        assist: { name: null },
        type: 'Card',
        detail: `${colour} Card`,
      })),
  ].sort((a, b) => a.time.elapsed - b.time.elapsed);
  const pastHalf = ['HT', '2H', 'FT'].includes(short);

  return {
    fixture: {
      id: ID_BASE + dayIndex * 100 + slot,
      date: new Date(kickoff).toISOString(),
      status: { short, elapsed: minute, extra: null },
    },
    league: {
      id: plan.league,
      ...LEAGUES[plan.league],
      logo: media('leagues', plan.league),
      flag: null,
    },
    teams: { home: team('home'), away: team('away') },
    goals: { home: started ? count('home') : null, away: started ? count('away') : null },
    score: {
      halftime: {
        home: pastHalf ? count('home', 45) : null,
        away: pastHalf ? count('away', 45) : null,
      },
      fulltime: {
        home: short === 'FT' ? count('home') : null,
        away: short === 'FT' ? count('away') : null,
      },
    },
    events,
  };
}

export function demoFixturesByDay(day, now = Date.now()) {
  const index = Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
  return PLAN.map((_, slot) => build(index, slot, now));
}

export function demoLiveFixtures(now = Date.now()) {
  const today = Math.floor(now / DAY_MS);
  return [today - 1, today]
    .flatMap((day) => PLAN.map((_, slot) => build(day, slot, now)))
    .filter((f) => ['1H', 'HT', '2H'].includes(f.fixture.status.short));
}

export function demoFixturesByIds(ids, now = Date.now()) {
  return ids
    .map((id) => Number(id) - ID_BASE)
    .filter((n) => n >= 0 && PLAN[n % 100])
    .map((n) => build(Math.floor(n / 100), n % 100, now));
}
