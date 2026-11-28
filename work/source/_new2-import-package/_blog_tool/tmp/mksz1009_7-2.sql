\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS pageinspect;

\echo '===== A. btree limit: index entry bigger than 1/3 of a page ====='
DROP TABLE IF EXISTS big_val;
CREATE TABLE big_val (id int, txt text);
INSERT INTO big_val VALUES (1, repeat('x', 3000));
DO $$
BEGIN
  CREATE INDEX ON big_val (txt);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'caught: %', SQLERRM;
END $$;

\echo '===== B. brin vs btree size on append-only time-series data ====='
DROP TABLE IF EXISTS ts_data;
CREATE TABLE ts_data (id int, ts timestamp);
INSERT INTO ts_data SELECT g, now() + (g || ' seconds')::interval FROM generate_series(1, 1000000) AS g;
CREATE INDEX idx_ts_btree ON ts_data (ts);
CREATE INDEX idx_ts_brin ON ts_data USING brin (ts);
SELECT indexrelid::regclass AS index_name,
       pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_index WHERE indrelid = 'ts_data'::regclass ORDER BY 1;

\echo '===== C. gin: array containment query ====='
DROP TABLE IF EXISTS art;
CREATE TABLE art (id int, tags int[]);
INSERT INTO art SELECT g, ARRAY[g % 10, g % 100] FROM generate_series(1, 100000) AS g;
ANALYZE art;
EXPLAIN (COSTS OFF) SELECT count(*) FROM art WHERE tags @> ARRAY[5];
CREATE INDEX idx_art_tags ON art USING gin (tags);
EXPLAIN (COSTS OFF) SELECT count(*) FROM art WHERE tags @> ARRAY[5];

\echo '===== D. expression index and its own statistics ====='
DROP TABLE IF EXISTS test;
CREATE TABLE test (id int, info text);
INSERT INTO test SELECT g, md5(g::text) FROM generate_series(1, 100000) AS g;
CREATE INDEX idx_test_info ON test (info);
ANALYZE test;
EXPLAIN (COSTS OFF) SELECT * FROM test WHERE upper(info) = 'HELLO_X';
CREATE INDEX idx_test_upper ON test (upper(info));
ANALYZE test;
EXPLAIN (COSTS OFF) SELECT * FROM test WHERE upper(info) = 'HELLO_X';
SELECT tablename, attname FROM pg_stats WHERE tablename LIKE 'test%' ORDER BY tablename;

\echo '===== E. partial index: size and usage ====='
DROP TABLE IF EXISTS part_t;
CREATE TABLE part_t (id int, val text);
INSERT INTO part_t SELECT g, md5(g::text) FROM generate_series(1, 100000) AS g;
CREATE INDEX idx_part_full ON part_t (id);
CREATE INDEX idx_part_small ON part_t (id) WHERE id < 500;
ANALYZE part_t;
SELECT c.relname, pg_size_pretty(pg_relation_size(c.oid)) AS size
FROM pg_class c WHERE c.relname IN ('idx_part_full', 'idx_part_small') ORDER BY 1;
EXPLAIN (COSTS OFF) SELECT * FROM part_t WHERE id = 300;
EXPLAIN (COSTS OFF) SELECT * FROM part_t WHERE id = 30000;

\echo '===== F. unique index: violation leaves a dead tuple ====='
DROP TABLE IF EXISTS u_t;
CREATE TABLE u_t (id int);
CREATE UNIQUE INDEX ON u_t (id);
INSERT INTO u_t VALUES (1);
DO $$
BEGIN
  INSERT INTO u_t VALUES (1);
EXCEPTION WHEN unique_violation THEN
  RAISE NOTICE 'caught: %', SQLERRM;
END $$;
SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('u_t', 0));
SELECT txid_status(t_xmin) AS tuple2_status
FROM heap_page_items(get_raw_page('u_t', 0)) WHERE lp = 2;

\echo '===== G. correlation: sequential vs shuffled insert ====='
DROP TABLE IF EXISTS c_seq;
DROP TABLE IF EXISTS c_rand;
CREATE TABLE c_seq (id int);
CREATE TABLE c_rand (id int);
INSERT INTO c_seq SELECT g FROM generate_series(1, 100000) AS g;
INSERT INTO c_rand SELECT g FROM generate_series(1, 100000) AS g ORDER BY random();
ANALYZE c_seq;
ANALYZE c_rand;
SELECT tablename, round(correlation::numeric, 4) AS correlation
FROM pg_stats WHERE tablename IN ('c_seq', 'c_rand') AND attname = 'id';
EXPLAIN SELECT * FROM c_seq WHERE id BETWEEN 1000 AND 2000;
EXPLAIN SELECT * FROM c_rand WHERE id BETWEEN 1000 AND 2000;
