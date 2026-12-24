\set ON_ERROR_STOP on
\pset pager off
DROP TABLE IF EXISTS t1;
CREATE TABLE t1 (id int PRIMARY KEY, info text);
INSERT INTO t1 SELECT g, 'row' FROM generate_series(1, 5) AS g;
DROP TABLE IF EXISTS upd;
CREATE TABLE upd (id int PRIMARY KEY, cnt int DEFAULT 0);
INSERT INTO upd SELECT g, 0 FROM generate_series(1, 100000) AS g;
SELECT count(*) AS upd_rows FROM upd;
