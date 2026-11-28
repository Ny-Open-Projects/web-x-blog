\pset pager off
\echo '===== minimal probe: fresh session, single plain select in a tx ====='
BEGIN;
SELECT * FROM t_lock LIMIT 1;
SELECT l.relation::regclass AS locked_rel, l.mode
FROM pg_locks l
WHERE l.pid = pg_backend_pid() AND l.locktype = 'relation'
ORDER BY 1;
COMMIT;
