\set ON_ERROR_STOP on
\pset pager off

\echo '===== D. index AM properties (PG9.6+ via pg_indexam_has_property) ====='
SELECT amname,
       pg_indexam_has_property(oid, 'can_order')     AS can_order,
       pg_indexam_has_property(oid, 'can_unique')    AS can_unique,
       pg_indexam_has_property(oid, 'can_multi_col') AS can_multi_col,
       pg_indexam_has_property(oid, 'can_exclude')   AS can_exclude,
       pg_indexam_has_property(oid, 'can_cluster')   AS can_cluster,
       pg_indexam_has_property(oid, 'can_backward')  AS can_backward
FROM pg_am ORDER BY amname;

\echo '===== E. NULLs can be indexed in PostgreSQL ====='
DROP TABLE IF EXISTS tn;
CREATE TABLE tn (id int, val text);
INSERT INTO tn VALUES (1, 'a'), (2, NULL), (3, 'c');
CREATE INDEX idx_tn_val ON tn (val);
EXPLAIN (COSTS OFF) SELECT * FROM tn WHERE val IS NULL;
SELECT prop,
       pg_index_column_has_property('idx_tn_val'::regclass, 'val', prop) AS value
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
