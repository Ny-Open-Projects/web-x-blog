\set ON_ERROR_STOP on
\pset footer off

-- ===== Part 3: fork a database via TEMPLATE =====
\connect mydb
CREATE TABLE t3 (name text);
INSERT INTO t3 VALUES ('hello');

\connect postgres
CREATE DATABASE mytest TEMPLATE mydb;

\connect mytest
\dt
SELECT * FROM t2 ORDER BY id;
SELECT * FROM t3;
