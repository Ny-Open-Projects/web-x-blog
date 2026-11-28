\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. index only scan: heap fetches before/after vacuum ====='
DROP TABLE IF EXISTS ios;
CREATE TABLE ios (id int, val text);
INSERT INTO ios SELECT g, md5(g::text) FROM generate_series(1, 100000) AS g;
CREATE INDEX idx_ios_id ON ios (id);
ANALYZE ios;
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM ios WHERE id BETWEEN 100 AND 200;
VACUUM ios;
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM ios WHERE id BETWEEN 100 AND 200;
UPDATE ios SET val = val WHERE id BETWEEN 100 AND 200;
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM ios WHERE id BETWEEN 100 AND 200;

\echo '===== B. vacuum full and the visibility map ====='
VACUUM FULL ios;
SELECT relname, relallvisible, relpages FROM pg_class WHERE relname = 'ios';
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM ios WHERE id BETWEEN 100 AND 200;
VACUUM ios;
SELECT relname, relallvisible, relpages FROM pg_class WHERE relname = 'ios';
EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM ios WHERE id BETWEEN 100 AND 200;

\echo '===== C. bitmap scan: combine two single-column indexes ====='
DROP TABLE IF EXISTS bt;
CREATE TABLE bt (id int, name text);
INSERT INTO bt SELECT g % 100 + 1, 'name' || (g % 100 + 1) FROM generate_series(1, 1000000) AS g;
CREATE INDEX idx_bt_id ON bt (id);
CREATE INDEX idx_bt_name ON bt (name);
ANALYZE bt;
EXPLAIN (COSTS OFF) SELECT count(*) FROM bt WHERE id = 42 AND name = 'name42';

\echo '===== D. pg_am: index access method properties ====='
SELECT amname, amcanorder, amcanunique, amcanmulticol, amcanexclude,
       amcluster, amsearcharray, amsearchnulls
FROM pg_am ORDER BY amname;

\echo '===== E. NULLs can be indexed in PostgreSQL ====='
DROP TABLE IF EXISTS tn;
CREATE TABLE tn (id int, val text);
INSERT INTO tn VALUES (1, 'a'), (2, NULL), (3, 'c');
CREATE INDEX idx_tn_val ON tn (val);
EXPLAIN (COSTS OFF) SELECT * FROM tn WHERE val IS NULL;

\echo '===== F. cluster: physical order follows the index ====='
DROP TABLE IF EXISTS tc;
CREATE TABLE tc (id int);
INSERT INTO tc VALUES (5), (1), (3), (2), (8);
SELECT id, ctid FROM tc ORDER BY ctid;
CREATE INDEX idx_tc_id ON tc (id);
CLUSTER tc USING idx_tc_id;
SELECT id, ctid FROM tc ORDER BY ctid;
