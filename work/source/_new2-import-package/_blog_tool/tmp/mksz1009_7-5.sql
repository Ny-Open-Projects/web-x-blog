\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

\echo '===== A. demo workload ====='
DROP TABLE IF EXISTS wl;
CREATE TABLE wl (id int PRIMARY KEY, val text);
INSERT INTO wl SELECT g, md5(g::text) FROM generate_series(1, 200000) AS g;
ANALYZE wl;
SELECT count(*) FROM wl WHERE id % 10 = 0;
SELECT * FROM wl WHERE id = 500;
SELECT count(*) FROM wl WHERE val LIKE 'abc%';

\echo '===== B. cache hit ratio from pg_stat_database ====='
SELECT datname, blks_hit, blks_read,
       round(blks_hit * 100.0 / nullif(blks_hit + blks_read, 0), 2) AS hit_ratio
FROM pg_stat_database WHERE datname = current_database();
