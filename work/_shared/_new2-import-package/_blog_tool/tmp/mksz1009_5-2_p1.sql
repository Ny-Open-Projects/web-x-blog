\set ON_ERROR_STOP on
\pset footer off

-- ===== Part 1: first user database in the cluster =====
CREATE DATABASE mydb;

\connect mydb
CREATE TABLE t2 (id int);
INSERT INTO t2 VALUES (1), (2), (3);
SELECT * FROM t2;
