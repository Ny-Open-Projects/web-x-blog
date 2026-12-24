\pset pager off
\echo '===== A: update id=1, hold 8s, then update id=2 ====='
BEGIN;
UPDATE t SET salary = salary + 10 WHERE id = 1;
SELECT pg_sleep(8);
UPDATE t SET salary = salary + 10 WHERE id = 2;
COMMIT;
\echo '===== A committed ====='
