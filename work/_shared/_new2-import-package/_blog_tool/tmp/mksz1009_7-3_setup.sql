\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS pgstattuple;

\echo '===== setup ci (for failed CIC unique index) ====='
DROP TABLE IF EXISTS ci;
CREATE TABLE ci (id int, code text);
INSERT INTO ci VALUES (1, 'a'), (2, 'a');

\echo '===== setup t_cor + index (for corruption demo) ====='
DROP TABLE IF EXISTS t_cor;
CREATE TABLE t_cor (id int);
INSERT INTO t_cor SELECT g FROM generate_series(1, 100000) AS g;
CREATE INDEX idx_cor ON t_cor (id);
SELECT pg_relation_filepath('idx_cor') AS idx_cor_file;

\echo '===== setup lt (for LIKE demo) ====='
DROP TABLE IF EXISTS lt;
CREATE TABLE lt (info text);
INSERT INTO lt SELECT md5(g::text) FROM generate_series(1, 100000) AS g;
CREATE INDEX idx_lt ON lt (info);
ANALYZE lt;
EXPLAIN (COSTS OFF) SELECT count(*) FROM lt WHERE info LIKE 'abc%';

\echo '===== setup bloat table: insert then delete half, vacuum ====='
DROP TABLE IF EXISTS bloat_t;
CREATE TABLE bloat_t (id int);
INSERT INTO bloat_t SELECT g FROM generate_series(1, 500000) AS g;
CREATE INDEX idx_bloat ON bloat_t (id);
DELETE FROM bloat_t WHERE id % 2 = 0;
VACUUM bloat_t;
SELECT avg_leaf_density, leaf_fragmentation
FROM pgstatindex('idx_bloat');

\echo '===== setup ht (for hypopg demo) ====='
DROP TABLE IF EXISTS ht;
CREATE TABLE ht (id int);
INSERT INTO ht SELECT g FROM generate_series(1, 100000) AS g;
ANALYZE ht;
EXPLAIN (COSTS OFF) SELECT * FROM ht WHERE id = 999;
