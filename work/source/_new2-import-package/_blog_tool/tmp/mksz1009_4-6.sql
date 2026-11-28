-- Lesson 4-6 demo A: index speed, PK vs unique index
\timing on
CREATE TABLE t1 (id int);
INSERT INTO t1 SELECT generate_series(1, 1000000);

SELECT * FROM t1 WHERE id = 999999;

CREATE INDEX myidx ON t1 (id);

SELECT * FROM t1 WHERE id = 999999;

CREATE TABLE t_pk (id int PRIMARY KEY);
INSERT INTO t_pk VALUES (NULL);

CREATE TABLE t_uni (id int);
CREATE UNIQUE INDEX ON t_uni (id);
INSERT INTO t_uni VALUES (1);
INSERT INTO t_uni VALUES (1);
INSERT INTO t_uni VALUES (NULL);
SELECT count(*) AS rows_total, count(id) AS rows_not_null FROM t_uni;
