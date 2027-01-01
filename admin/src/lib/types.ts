export type Side = 'home' | 'away';
export type Phase = 'upcoming' | 'live' | 'finished' | 'called_off';
export type Result = 'pending' | 'correct' | 'wrong' | 'void';
export type Score = { home: number; away: number };

export type Winner = '1' | 'X' | '2';
export type Goals = 'over' | 'under';

/** Each kind of prediction is optional and is judged on its own. */
export type Prediction = {
  published: boolean;
  winner: { pick: Winner; result: Result } | null;
  goals: { pick: Goals; line: number; result: Result } | null;
  giant: { pick: Winner | Goals; line: number | null; odds: number | null; result: Result } | null;
};

export type MatchEvent = {
  minute: number | null;
  extra: number | null;
  side: Side;
  type: string;
  detail: string;
  player: string | null;
};

export type Match = {
  id: number;
  league: { id: number; name: string; country: string | null; logo: string | null };
  home: { name: string; logo: string | null };
  away: { name: string; logo: string | null };
  kickoff: string;
  status: string;
  phase: Phase;
  minute: number | null;
  score: Score | null;
  prediction: Prediction | null;
  events?: MatchEvent[];
};

export type Goal = {
  matchId: number;
  home: string;
  away: string;
  score: Score;
  minute: number;
  side: Side;
  player: string | null;
  at: string;
};

export type Stats = { matchesToday: number; correct: number; wrong: number; predictions: number };

export type AdminSettings = {
  apiHealth: {
    apiFootballConfigured: boolean;
    liveDemoMode?: boolean;
    apiUsage: {
      requestCount: number;
      lastRequestAt: number | null;
      dailyLimit: number | null;
      remaining: number | null;
    };
  };
};

export type LoginResponse = { token: string; admin: { id: number; email: string } };
