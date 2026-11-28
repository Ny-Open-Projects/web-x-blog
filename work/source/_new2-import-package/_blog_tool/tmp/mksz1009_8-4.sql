\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. create extension and inspect ====='
CREATE EXTENSION vector;
\dx vector
SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name = 'vector';
CREATE TABLE test (id int, v vector(1300));
INSERT INTO test VALUES (1, ('[' || string_agg(round(random()*100)::int::text, ',') || ']')::vector FROM (SELECT generate_series(1,1300)) s);
\d test

\echo '===== B. dimension enforcement (like varchar(n)) ====='
CREATE TABLE v3 (v vector(3));
DO $$
BEGIN
  INSERT INTO v3 VALUES ('[1,2,3,4]');
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'caught: %', SQLERRM;
END $$;

\echo '===== C. column size of vectors ====='
SELECT pg_column_size('[1,2,3,4]'::vector)  AS bytes_4dim,
       pg_column_size('[1,2,3]'::vector)    AS bytes_3dim;
SELECT pg_column_size(('[' || string_agg('1', ',') || ']')::vector) AS bytes_1000dim
FROM generate_series(1, 1000);
