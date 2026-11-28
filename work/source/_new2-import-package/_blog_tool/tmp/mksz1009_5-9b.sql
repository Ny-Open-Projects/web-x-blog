\set ON_ERROR_STOP on
\pset pager off
\timing on
\echo '===== cold run: shared_buffers and OS cache both empty ====='
SELECT count(*) FROM t_cache;
\echo '===== warm run: OS page cache holds the file ====='
SELECT count(*) FROM t_cache;
\echo '===== shared_buffers residency after both runs ====='
SELECT count(*) AS buffers_held
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_cache');
