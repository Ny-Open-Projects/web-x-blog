\set ON_ERROR_STOP on
\pset pager off
\echo '===== session A2: insert 40 W, hold transaction open 10s ====='
BEGIN;
INSERT INTO t2 VALUES (40, 'W');
SELECT txid_current() AS tx_a2;
SELECT pg_sleep(10);
COMMIT;
\echo '===== session A2 committed ====='
