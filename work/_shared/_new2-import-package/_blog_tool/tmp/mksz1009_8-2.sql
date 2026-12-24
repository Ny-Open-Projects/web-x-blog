\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS vector;

\echo '===== A. three distance operators ====='
DROP TABLE IF EXISTS v3;
CREATE TABLE v3 (id int, v vector(3));
INSERT INTO v3 VALUES (1, '[1,0,0]'), (2, '[0,1,0]'), (3, '[1,1,0]');
SELECT id,
       round((v <-> '[1,1,0]')::numeric, 3)   AS l2_distance,
       round((v <#> '[1,1,0]')::numeric, 3)   AS neg_inner_product,
       round((v <=> '[1,1,0]')::numeric, 3)   AS cosine_distance
FROM v3 ORDER BY id;

\echo '===== B. exact scan vs ivfflat vs hnsw on 100k vectors ====='
DROP TABLE IF EXISTS vk;
CREATE TABLE vk (id int, v vector(3));
INSERT INTO vk SELECT g,
       ('[' || g % 100 || ',' || (g * 7) % 100 || ',' || (g * 13) % 100 || ']')::vector
FROM generate_series(1, 100000) AS g;
ANALYZE vk;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM vk ORDER BY v <=> '[50,50,50]' LIMIT 5;
CREATE INDEX vk_ivf ON vk USING ivfflat (v vector_cosine_ops) WITH (lists = 100);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM vk ORDER BY v <=> '[50,50,50]' LIMIT 5;
CREATE INDEX vk_hnsw ON vk USING hnsw (v vector_cosine_ops);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT id FROM vk ORDER BY v <=> '[50,50,50]' LIMIT 5;

\echo '===== C. index dimension limit: 2001 dims ====='
DROP TABLE IF EXISTS vbig;
CREATE TABLE vbig (v vector(2001));
DO $$
BEGIN
  CREATE INDEX ON vbig USING hnsw (v vector_cosine_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'caught: %', SQLERRM;
END $$;
