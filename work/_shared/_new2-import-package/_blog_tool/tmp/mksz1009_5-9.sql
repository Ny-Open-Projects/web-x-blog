\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. session timeout params (catcache/relcache mitigation) ====='
SHOW idle_session_timeout;
SHOW idle_in_transaction_session_timeout;

\echo '===== B. build test table ====='
CREATE EXTENSION IF NOT EXISTS pg_buffercache;
DROP TABLE IF EXISTS t_cache;
CREATE TABLE t_cache (id int PRIMARY KEY, val text);
INSERT INTO t_cache SELECT g, md5(g::text) FROM generate_series(1, 1000000) AS g;
ANALYZE t_cache;
SELECT relpages, pg_size_pretty(pg_relation_size('t_cache')) AS heap_size,
       pg_relation_filepath('t_cache') AS filepath
FROM pg_class WHERE relname = 't_cache';

\echo '===== C. count(*) once, then check shared_buffers residency ====='
SELECT count(*) FROM t_cache;
SELECT count(*) AS buffers_held
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_cache');
