-- Over/under now has its own goals line, typed by the admin. Giant Killing is a third kind of
-- prediction: 1, X, 2 or over/under, with optional odds.
ALTER TABLE score_predictions
  ADD COLUMN goals_line NUMERIC(4, 1),
  ADD COLUMN giant TEXT CHECK (giant IN ('1', 'X', '2', 'over', 'under')),
  ADD COLUMN giant_line NUMERIC(4, 1),
  ADD COLUMN giant_odds NUMERIC(6, 2);

UPDATE score_predictions SET goals_line = 2.5 WHERE goals IS NOT NULL;

ALTER TABLE score_predictions
  ADD CONSTRAINT score_predictions_goals_line CHECK ((goals IS NULL) = (goals_line IS NULL)),
  ADD CONSTRAINT score_predictions_giant_line
    CHECK ((giant_line IS NOT NULL) = (giant IS NOT NULL AND giant IN ('over', 'under'))),
  ADD CONSTRAINT score_predictions_giant_odds CHECK (giant_odds IS NULL OR giant IS NOT NULL),
  DROP CONSTRAINT score_predictions_not_empty,
  ADD CONSTRAINT score_predictions_not_empty CHECK (
    winner IS NOT NULL OR goals IS NOT NULL OR giant IS NOT NULL OR home_score IS NOT NULL
  );
