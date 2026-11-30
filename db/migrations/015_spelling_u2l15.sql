-- 015: Prefix spelling list (CKLA Grade 4 Unit 2 take-home 11.4, assessed in Lesson 15).
-- Pinned from Mon 2026-11-30 through the Tue 2026-12-08 test. A dated row sorts ahead of
-- the undated Middle Ages list (spelling-u2l10). After the test date it joins spaced review.
-- Apply with the owner (DATABASE_URL). Safe to re-run. Do not apply from the app.
INSERT INTO planner.upcoming_test (id, kind, ref_id, title, start_date, test_date, updated_by) VALUES
  ('spelling-u2l15', 'spelling', 'spelling-u2l15', 'Spelling: Prefix words (Unit 2, Lesson 15)', '2026-11-30', '2026-12-08', 'migration')
ON CONFLICT (id) DO NOTHING;
