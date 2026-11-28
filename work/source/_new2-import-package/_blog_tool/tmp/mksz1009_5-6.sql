\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. bgwriter parameters ====='
SELECT name, setting, unit FROM pg_settings WHERE name LIKE '%bgwriter%' ORDER BY name;
SHOW shared_buffers;

\echo '===== B. create pressure table ====='
DROP TABLE IF EXISTS t_bgw;
CREATE TABLE t_bgw (id int, payload text);
INSERT INTO t_bgw SELECT g, repeat(md5(g::text), 5) FROM generate_series(1, 100000) AS g;

\echo '===== C. force buffer churn with full scans ====='
SELECT count(*) FROM t_bgw;
SELECT count(*) FROM t_bgw;
SELECT count(*) FROM t_bgw;

\echo '===== D. pg_stat_bgwriter after churn ====='
SELECT checkpoints_timed, checkpoints_req, buffers_checkpoint, buffers_clean,
       maxwritten_clean, buffers_backend, buffers_backend_fsync, buffers_alloc
FROM pg_stat_bgwriter;

\echo '===== E. pg_stat_io: who is evicting and writing ====='
SELECT backend_type, object, context, evictions, reuses, writes
FROM pg_stat_io
WHERE evictions > 0 OR reuses > 0 OR writes > 0
ORDER BY backend_type, context;

\echo '===== F. pg_buffercache: usage count distribution ====='
CREATE EXTENSION IF NOT EXISTS pg_buffercache;
SELECT usagecount, count(*) AS buffers FROM pg_buffercache GROUP BY usagecount ORDER BY usagecount;
