\set ON_ERROR_STOP on
\pset pager off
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
