-- Score predictions: one official score per match, published by the admin.

ALTER TABLE matches ALTER COLUMN external_api_id TYPE BIGINT;
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS league_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS country_flag_url TEXT;

ALTER TABLE live_scores
  ADD COLUMN IF NOT EXISTS extra_minute INTEGER,
  -- Score after 90 minutes. Predictions are judged on this, not on extra time or penalties.
  ADD COLUMN IF NOT EXISTS fulltime_home_score INTEGER,
  ADD COLUMN IF NOT EXISTS fulltime_away_score INTEGER,
  -- NULL = never fetched, [] = fetched and empty.
  ADD COLUMN IF NOT EXISTS events JSONB;

CREATE TABLE score_predictions (
  id SERIAL PRIMARY KEY,
  match_id INTEGER NOT NULL UNIQUE REFERENCES matches (id) ON DELETE CASCADE,
  home_score INTEGER NOT NULL CHECK (home_score BETWEEN 0 AND 20),
  away_score INTEGER NOT NULL CHECK (away_score BETWEEN 0 AND 20),
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Remembers when each UTC day was last downloaded, to save API requests.
CREATE TABLE fixture_syncs (
  day DATE PRIMARY KEY,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
