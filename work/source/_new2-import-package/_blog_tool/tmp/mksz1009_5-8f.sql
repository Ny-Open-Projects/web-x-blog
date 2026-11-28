\set ON_ERROR_STOP on
\pset pager off
\echo '===== clean insert demo: txid assigned inside the same transaction ====='
DROP TABLE IF EXISTS t0;
CREATE TABLE t0 (id int, info text);
BEGIN;
INSERT INTO t0 VALUES (1, 'A');
SELECT txid_current() AS tx_insert;
COMMIT;
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_bits FROM heap_page_items(get_raw_page('t0', 0));
