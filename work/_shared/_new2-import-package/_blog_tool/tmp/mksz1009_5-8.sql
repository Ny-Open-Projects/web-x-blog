\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. create table, insert one row ====='
CREATE EXTENSION IF NOT EXISTS pageinspect;
DROP TABLE IF EXISTS t1;
DROP TABLE IF EXISTS t2;
CREATE TABLE t1 (id int, info text);
INSERT INTO t1 VALUES (1, 'A');
SELECT txid_current() AS tx_insert;

\echo '===== B. raw page: after INSERT ====='
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_infomask2, t_bits
FROM heap_page_items(get_raw_page('t1', 0));

\echo '===== C. UPDATE info A -> B, then raw page ====='
BEGIN;
SELECT txid_current() AS tx_update;
UPDATE t1 SET info = 'B';
COMMIT;
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_infomask2, t_bits
FROM heap_page_items(get_raw_page('t1', 0));

\echo '===== D. insert a NULL: watch t_bits ====='
INSERT INTO t1 VALUES (2, NULL);
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_infomask2, t_bits
FROM heap_page_items(get_raw_page('t1', 0));

\echo '===== E. two inserts in ONE transaction: cmin = 0,1 ====='
BEGIN;
INSERT INTO t1 VALUES (3, 'C');
INSERT INTO t1 VALUES (4, 'D');
COMMIT;
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_infomask2, t_bits
FROM heap_page_items(get_raw_page('t1', 0));

\echo '===== F. CLOG: committed vs aborted, and vacuum ====='
CREATE TABLE t2 (id int, info text);
INSERT INTO t2 VALUES (10, 'X');
SELECT txid_current() AS tx_x \gset
SELECT txid_status(:tx_x) AS status_of_x;
BEGIN;
INSERT INTO t2 VALUES (20, 'Y');
SELECT txid_current() AS tx_y \gset
ROLLBACK;
SELECT txid_status(:tx_x) AS status_x, txid_status(:tx_y) AS status_y;
SELECT * FROM t2;
SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('t2', 0));
VACUUM t2;
SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('t2', 0));
