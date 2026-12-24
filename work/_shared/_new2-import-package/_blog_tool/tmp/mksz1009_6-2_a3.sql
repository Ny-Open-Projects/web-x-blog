\pset pager off
\echo '===== A (RR demo): update and hold 7s ====='
BEGIN ISOLATION LEVEL REPEATABLE READ;
UPDATE accounts SET amount = 1100 WHERE id = 1;
SELECT pg_sleep(7);
COMMIT;
\echo '===== A committed ====='
