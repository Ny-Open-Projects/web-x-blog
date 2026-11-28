\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. io related GUC ====='
SHOW wal_sync_method;
SHOW effective_io_concurrency;
SHOW shared_buffers;

\echo '===== B. big table for read path demo ====='
DROP TABLE IF EXISTS t_big;
CREATE TABLE t_big (id int, payload text);
INSERT INTO t_big SELECT g, repeat(md5(g::text), 15) FROM generate_series(1, 100000) AS g;
CHECKPOINT;
SELECT pg_size_pretty(pg_total_relation_size('t_big')) AS table_size;

\echo '===== C. warm run: EXPLAIN ANALYZE BUFFERS ====='
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM t_big;
