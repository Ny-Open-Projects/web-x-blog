-- Lesson 3-4 demo: psql meta-commands in action
\timing on
SELECT count(*) FROM generate_series(1, 1000000);
\timing off

-- \gexec: turn query output into SQL statements and execute them
CREATE TABLE test_t (a1 int, a2 int, a3 int);
INSERT INTO test_t VALUES (1, 2, 3);

SELECT format('CREATE INDEX ON test_t (%I)', attname) AS ddl
FROM pg_attribute
WHERE attrelid = 'test_t'::regclass AND attnum > 0 AND NOT attisdropped
ORDER BY attnum;

\gexec

\d test_t

\conninfo
