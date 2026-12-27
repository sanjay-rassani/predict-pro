DROP TABLE IF EXISTS fixture_syncs;
DROP TABLE IF EXISTS score_predictions;
ALTER TABLE live_scores
  DROP COLUMN IF EXISTS events,
  DROP COLUMN IF EXISTS fulltime_away_score,
  DROP COLUMN IF EXISTS fulltime_home_score,
  DROP COLUMN IF EXISTS extra_minute;
ALTER TABLE matches
  DROP COLUMN IF EXISTS country_flag_url,
  DROP COLUMN IF EXISTS league_logo_url;
