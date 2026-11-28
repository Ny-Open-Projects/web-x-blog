\set ON_ERROR_STOP on
\pset pager off

\echo '===== F. parallel planning: 128-dim in-row vs 1536-dim toast ====='
CREATE TABLE t128 (id int, v vector(128));
CREATE TABLE t1536 (id int, v vector(1536));
INSERT INTO t128 SELECT g, ('[' || string_agg(round(random()*100)::int::text, ',') || ']')::vector
FROM (SELECT g, generate_series(1, 128) FROM generate_series(1, 100000) g) s GROUP BY g;
INSERT INTO t1536 SELECT g, ('[' || string_agg(round(random()*100)::int::text, ',') || ']')::vector
FROM (SELECT g, generate_series(1, 1536) FROM generate_series(1, 100000) g) s GROUP BY g;
ANALYZE t128;
ANALYZE t1536;
SELECT relname, relpages, pg_size_pretty(pg_relation_size(oid)) AS main_table_size
FROM pg_class WHERE relname IN ('t128', 't1536');
EXPLAIN SELECT count(*) FROM t128;
EXPLAIN SELECT count(*) FROM t1536;
SET min_parallel_table_scan_size = 1;
EXPLAIN SELECT count(*) FROM t1536;
RESET min_parallel_table_scan_size;
