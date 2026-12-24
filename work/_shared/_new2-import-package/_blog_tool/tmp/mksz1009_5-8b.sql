\set ON_ERROR_STOP on
\pset pager off
\echo '===== session A: insert 30 Z, hold transaction open 10s ====='
BEGIN;
INSERT INTO t2 VALUES (30, 'Z');
SELECT txid_current() AS tx_a;
SELECT pg_sleep(10);
COMMIT;
\echo '===== session A committed ====='
