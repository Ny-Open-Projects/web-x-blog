\pset pager off
\echo '===== holder session: SELECT FOR KEY SHARE, hold 5s ====='
BEGIN;
SELECT * FROM t_lock WHERE id = 1 FOR KEY SHARE;
SELECT pg_sleep(5);
ROLLBACK;
