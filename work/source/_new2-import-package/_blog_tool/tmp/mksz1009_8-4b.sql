\set ON_ERROR_STOP on
\pset pager off

\echo '===== B. dimension enforcement (like varchar(n)) ====='
CREATE TABLE v3 (v vector(3));
DO $$
BEGIN
  INSERT INTO v3 VALUES ('[1,2,3,4]');
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'caught: %', SQLERRM;
END $$;

\echo '===== C. column size of vectors ====='
SELECT pg_column_size('[1,2,3,4]'::vector) AS bytes_4dim,
       pg_column_size('[1,2,3]'::vector)   AS bytes_3dim;
SELECT pg_column_size(('[' || string_agg('1', ',') || ']')::vector) AS bytes_1000dim
FROM generate_series(1, 1000);

\echo '===== D. storage strategy of vector columns ====='
CREATE TABLE v1536 (v vector(1536));
SELECT c.relname, a.attname, a.attstorage,
       CASE a.attstorage WHEN 'p' THEN 'PLAIN'
                         WHEN 'x' THEN 'EXTERNAL'
                         WHEN 'e' THEN 'EXTENDED'
                         WHEN 'm' THEN 'MAIN' END AS storage_name,
       c.reltoastrelid <> 0 AS has_toast_table
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
WHERE c.relname = 'v1536' AND a.attname = 'v';

\echo '===== E. big vector goes to toast: 3072 dims ====='
CREATE TABLE v3072 (v vector(3072));
INSERT INTO v3072 SELECT ('[' || string_agg('1', ',') || ']')::vector FROM generate_series(1, 3072);
SELECT pg_column_size(v) AS stored_bytes, octet_length(v) AS octets FROM v3072;
SELECT reltoastrelid::regclass AS toast_table FROM pg_class WHERE relname = 'v3072';
SELECT pg_column_size(('[' || string_agg('1', ',') || ']')::vector) AS bytes_3072dim
FROM generate_series(1, 3072);
