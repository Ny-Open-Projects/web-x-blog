\set ON_ERROR_STOP on
\pset pager off
\timing on
\echo '===== D. cold run after restart and drop_caches ====='
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM t_big;
\echo '===== E. warm run again ====='
EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM t_big;
