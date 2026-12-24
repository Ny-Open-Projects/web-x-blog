\set ON_ERROR_STOP on
\pset pager off
\echo '===== list actual relation locks: single table tx ====='
BEGIN;
SELECT count(*) FROM t_lock;
SELECT l.relation::regclass AS locked_rel, l.mode
FROM pg_locks l
WHERE l.pid = pg_backend_pid() AND l.locktype = 'relation'
ORDER BY 1;
COMMIT;

\echo '===== list actual relation locks: 17 tables in one tx ====='
BEGIN;
DO $$
BEGIN
  FOR i IN 1..17 LOOP
    EXECUTE format('SELECT count(*) FROM t_fp%s', i);
  END LOOP;
END $$;
SELECT l.relation::regclass AS locked_rel, l.mode
FROM pg_locks l
WHERE l.pid = pg_backend_pid() AND l.locktype = 'relation'
ORDER BY 1;
COMMIT;
