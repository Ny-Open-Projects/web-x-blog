\set ON_ERROR_STOP on
\pset pager off

\echo '===== D2. most common vals (as text) ====='
SELECT left(most_common_vals::text, 26) AS mcv_head,
       left(most_common_freqs::text, 40) AS mcf_head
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
