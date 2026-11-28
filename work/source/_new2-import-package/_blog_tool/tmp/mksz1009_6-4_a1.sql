\pset pager off
\echo '===== A: lock rows id<=5 and hold 6s ====='
BEGIN;
SELECT * FROM t1 WHERE id <= 5 FOR UPDATE;
SELECT pg_sleep(6);
ROLLBACK;
\echo '===== A done ====='
