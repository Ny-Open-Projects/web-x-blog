\set ON_ERROR_STOP on
\pset footer off

CREATE TABLE t1 (id int);
INSERT INTO t1 VALUES (1), (2), (3);
CHECKPOINT;
SELECT pg_current_wal_lsn();
