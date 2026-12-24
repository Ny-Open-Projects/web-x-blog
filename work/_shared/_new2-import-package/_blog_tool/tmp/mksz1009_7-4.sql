\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. cost parameters ====='
SELECT name, setting FROM pg_settings WHERE name LIKE '%cost%' ORDER BY name;

\echo '===== B. a basic plan: Sort -> HashAggregate -> Seq Scan ====='
DROP TABLE IF EXISTS users;
CREATE TABLE users (id serial PRIMARY KEY, name text, city text, category_id int);
INSERT INTO users (name, city, category_id)
SELECT 'u' || g, 'city' || (g % 20), g % 100 FROM generate_series(1, 100000) AS g;
ANALYZE users;
EXPLAIN (ANALYZE, BUFFERS) SELECT city, count(*) FROM users GROUP BY city ORDER BY count(*) DESC LIMIT 5;

\echo '===== C. row estimation from histogram ====='
DROP TABLE IF EXISTS t100;
CREATE TABLE t100 (id int);
INSERT INTO t100 SELECT g FROM generate_series(1, 10000) AS g;
ANALYZE t100;
SELECT reltuples::bigint AS reltuples FROM pg_class WHERE relname = 't100';
SELECT left(histogram_bounds::text, 56) AS hist_head FROM pg_stats WHERE tablename = 't100' AND attname = 'id';
EXPLAIN SELECT * FROM t100 WHERE id < 250;
CREATE INDEX idx_t100 ON t100 (id);
ANALYZE t100;

\echo '===== D. estimation from most common values ====='
EXPLAIN SELECT * FROM users WHERE category_id = 42;
SELECT most_common_vals[1] AS mcv_val, most_common_freqs[1] AS mcv_freq
FROM pg_stats WHERE tablename = 'users' AND attname = 'category_id';

\echo '===== E. correlated columns: misestimate then extended statistics ====='
DROP TABLE IF EXISTS places;
CREATE TABLE places (id int, place_name text, community_name text);
INSERT INTO places SELECT g, 'P' || (g % 100), 'C' || (g % 100) FROM generate_series(1, 100000) AS g;
ANALYZE places;
EXPLAIN (ANALYZE, TIMING OFF) SELECT * FROM places WHERE place_name = 'P50' AND community_name = 'C50';
CREATE STATISTICS st_places (dependencies) ON place_name, community_name FROM places;
ANALYZE places;
EXPLAIN (ANALYZE, TIMING OFF) SELECT * FROM places WHERE place_name = 'P50' AND community_name = 'C50';

\echo '===== F. nested loop: outer and inner ====='
EXPLAIN SELECT u.name FROM users u JOIN t100 t ON t.id = u.id WHERE u.id < 100;

\echo '===== G. small work_mem forces external sort ====='
SET work_mem = '64kB';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users ORDER BY name;
RESET work_mem;
