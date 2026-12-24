\pset pager off

\echo '===== A. atomicity: all or nothing ====='
DROP TABLE IF EXISTS t_acid;
CREATE TABLE t_acid (id int PRIMARY KEY, val text);
BEGIN;
INSERT INTO t_acid VALUES (1, 'a');
INSERT INTO t_acid VALUES (2, 'b');
ROLLBACK;
SELECT count(*) AS rows_after_rollback FROM t_acid;

\echo '===== B. savepoint: partial rollback inside a transaction ====='
BEGIN;
INSERT INTO t_acid VALUES (99, 'keep');
SAVEPOINT a;
INSERT INTO t_acid VALUES (1, 'dup');
ROLLBACK TO SAVEPOINT a;
SELECT id, val FROM t_acid ORDER BY id;
SAVEPOINT b;
INSERT INTO t_acid VALUES (1, 'dup2');
ROLLBACK;
SELECT id, val FROM t_acid ORDER BY id;

\echo '===== C. without ON_ERROR_ROLLBACK: aborted transaction ====='
BEGIN;
INSERT INTO t_acid VALUES (1, 'x');
SELECT 1/0;
INSERT INTO t_acid VALUES (2, 'y');
ROLLBACK;
SELECT count(*) AS rows_now FROM t_acid;

\echo '===== D. with ON_ERROR_ROLLBACK: error does not kill the transaction ====='
\set ON_ERROR_ROLLBACK on
BEGIN;
INSERT INTO t_acid VALUES (1, 'x');
SELECT 1/0;
INSERT INTO t_acid VALUES (2, 'y');
COMMIT;
SELECT id, val FROM t_acid ORDER BY id;
\unset ON_ERROR_ROLLBACK

\echo '===== E. consistency: CHECK constraint protects the table ====='
DROP TABLE IF EXISTS t_chk;
CREATE TABLE t_chk (id int CHECK (id > 0), val text);
INSERT INTO t_chk VALUES (-1, 'bad');
SELECT count(*) AS rows_in_t_chk FROM t_chk;

\echo '===== F. durability related GUC ====='
SHOW synchronous_commit;
SHOW wal_sync_method;
