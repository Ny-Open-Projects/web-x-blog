\set ON_ERROR_STOP on
\pset pager off

\echo '===== D2. per-index properties for the btree index ====='
SELECT prop,
       pg_index_has_property('idx_ios_id'::regclass, prop) AS value
FROM (VALUES ('clusterable'), ('index_scan'), ('bitmap_scan'), ('backward_scan'))
     AS t(prop);

\echo '===== E2. NULLs are indexable in PostgreSQL (10k rows, 1k NULL) ====='
DROP TABLE IF EXISTS tn;
CREATE TABLE tn (id int, val text);
INSERT INTO tn SELECT g, CASE WHEN g % 10 = 0 THEN NULL ELSE md5(g::text) END FROM generate_series(1, 10000) AS g;
CREATE INDEX idx_tn_val ON tn (val);
ANALYZE tn;
EXPLAIN (COSTS OFF) SELECT count(*) FROM tn WHERE val IS NULL;
SELECT prop,
       pg_index_column_has_property('idx_tn_val'::regclass,
           (SELECT attnum FROM pg_attribute WHERE attrelid = 'idx_tn_val'::regclass AND attname = 'val'),
           prop) AS value
FROM (VALUES ('asc'), ('desc'), ('nulls_first'), ('nulls_last'), ('orderable'),
             ('distance_orderable'), ('search_array'), ('search_nulls'), ('searchable'))
     AS t(prop);

\echo '===== F. cluster: physical order follows the index ====='
DROP TABLE IF EXISTS tc;
CREATE TABLE tc (id int);
INSERT INTO tc VALUES (5), (1), (3), (2), (8);
SELECT id, ctid FROM tc ORDER BY ctid;
CREATE INDEX idx_tc_id ON tc (id);
CLUSTER tc USING idx_tc_id;
SELECT id, ctid FROM tc ORDER BY ctid;
