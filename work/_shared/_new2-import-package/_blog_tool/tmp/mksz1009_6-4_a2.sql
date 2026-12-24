\pset pager off
\echo '===== A: lock only row id=1 and hold 6s ====='
BEGIN;
SELECT * FROM t1 WHERE id = 1 FOR UPDATE;
SELECT pg_sleep(6);
ROLLBACK;
\echo '===== A done ====='
