\pset pager off
\echo '===== holder session: SELECT FOR UPDATE, hold 5s ====='
BEGIN;
SELECT * FROM t_lock WHERE id = 1 FOR UPDATE;
SELECT pg_sleep(5);
ROLLBACK;
