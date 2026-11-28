\pset pager off
\echo '===== B: update id=2, hold 4s, then update id=1 (deadlock expected) ====='
BEGIN;
UPDATE t SET salary = salary + 10 WHERE id = 2;
SELECT pg_sleep(4);
UPDATE t SET salary = salary + 10 WHERE id = 1;
ROLLBACK;
\echo '===== B rolled back ====='
