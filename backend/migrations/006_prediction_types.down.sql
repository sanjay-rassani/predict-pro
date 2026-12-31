-- Predictions without an exact score cannot exist in the older version.
DELETE FROM score_predictions WHERE home_score IS NULL;
ALTER TABLE score_predictions
  DROP CONSTRAINT IF EXISTS score_predictions_not_empty,
  DROP CONSTRAINT IF EXISTS score_predictions_whole_score,
  DROP COLUMN IF EXISTS goals,
  DROP COLUMN IF EXISTS winner,
  ALTER COLUMN home_score SET NOT NULL,
  ALTER COLUMN away_score SET NOT NULL;
