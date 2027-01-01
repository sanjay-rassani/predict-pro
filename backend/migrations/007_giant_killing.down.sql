-- The older version only knows over/under 2.5 and has no Giant Killing.
UPDATE score_predictions SET goals = NULL, goals_line = NULL
  WHERE goals_line <> 2.5 AND (winner IS NOT NULL OR home_score IS NOT NULL);
DELETE FROM score_predictions
  WHERE goals_line <> 2.5 OR (winner IS NULL AND goals IS NULL AND home_score IS NULL);
ALTER TABLE score_predictions
  DROP CONSTRAINT score_predictions_not_empty,
  DROP CONSTRAINT score_predictions_giant_odds,
  DROP CONSTRAINT score_predictions_giant_line,
  DROP CONSTRAINT score_predictions_goals_line,
  DROP COLUMN giant_odds,
  DROP COLUMN giant_line,
  DROP COLUMN giant,
  DROP COLUMN goals_line,
  ADD CONSTRAINT score_predictions_not_empty
    CHECK (winner IS NOT NULL OR goals IS NOT NULL OR home_score IS NOT NULL);
