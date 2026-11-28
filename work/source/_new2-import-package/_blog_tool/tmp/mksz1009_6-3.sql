\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS pgrowlocks;
DROP TABLE IF EXISTS t_lock;
CREATE TABLE t_lock (id int PRIMARY KEY, val text);
INSERT INTO t_lock VALUES (1, 'v1'), (2, 'v2');
SHOW max_locks_per_transaction;
SHOW old_snapshot_threshold;

\echo '===== fastpath: only 1 table touched in this tx ====='
BEGIN;
SELECT count(*) FROM t_lock;
SELECT count(*) AS relation_locks_in_pg_locks
FROM pg_locks WHERE pid = pg_backend_pid() AND locktype = 'relation';
COMMIT;

\echo '===== fastpath overflow: touch 17 tables in one tx ====='
DO $$
BEGIN
  FOR i IN 1..17 LOOP
    EXECUTE format('CREATE TABLE IF NOT EXISTS t_fp%s (id int)', i);
  END LOOP;
END $$;
BEGIN;
DO $$
BEGIN
  FOR i IN 1..17 LOOP
    EXECUTE format('SELECT count(*) FROM t_fp%s', i);
  END LOOP;
END $$;
SELECT count(*) AS relation_locks_in_pg_locks
FROM pg_locks WHERE pid = pg_backend_pid() AND locktype = 'relation';
COMMIT;
