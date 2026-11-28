\set ON_ERROR_STOP on
\pset pager off
\echo '===== PG17: pg_buffercache_evict demo ====='
CREATE EXTENSION IF NOT EXISTS pg_buffercache;
DROP TABLE IF EXISTS t_evict;
CREATE TABLE t_evict (id int, val text);
INSERT INTO t_evict SELECT g, md5(g::text) FROM generate_series(1, 2000) AS g;
SELECT count(*) FROM t_evict;
SELECT count(*) AS buffers_before
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_evict');
SELECT pg_buffercache_evict(bufferid) AS evicted
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_evict');
SELECT count(*) AS buffers_after
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_evict');
