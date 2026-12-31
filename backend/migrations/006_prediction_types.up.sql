-- A prediction can now hold a final result (1, X, 2), over/under 2.5 goals, an exact score,
-- or any mix of the three. Existing predictions keep their exact score.
ALTER TABLE score_predictions
  ALTER COLUMN home_score DROP NOT NULL,
  ALTER COLUMN away_score DROP NOT NULL,
  ADD COLUMN winner TEXT CHECK (winner IN ('1', 'X', '2')),
  ADD COLUMN goals TEXT CHECK (goals IN ('over', 'under')),
  ADD CONSTRAINT score_predictions_whole_score
    CHECK ((home_score IS NULL) = (away_score IS NULL)),
  ADD CONSTRAINT score_predictions_not_empty
    CHECK (winner IS NOT NULL OR goals IS NOT NULL OR home_score IS NOT NULL);
