\pset pager off
\echo '===== A: hold ROW EXCLUSIVE via uncommitted INSERT for 12s ====='
BEGIN;
INSERT INTO t_lock VALUES (100, 'a');
SELECT pg_backend_pid() AS pid_a;
SELECT pg_sleep(12);
ROLLBACK;
\echo '===== A rolled back ====='
