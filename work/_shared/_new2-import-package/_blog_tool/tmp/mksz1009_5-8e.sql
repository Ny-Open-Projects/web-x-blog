\set ON_ERROR_STOP on
\pset pager off
\echo '===== session C (repeatable read): snapshot fixed at first statement ====='
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT txid_current_snapshot() AS snapshot_s1;
SELECT id, info FROM t2 ORDER BY id;
SELECT pg_sleep(9);
\echo '===== after A2 committed: same transaction, same snapshot ====='
SELECT txid_current_snapshot() AS snapshot_s2;
SELECT id, info FROM t2 ORDER BY id;
COMMIT;
\echo '===== new statement after commit: fresh snapshot sees the row ====='
SELECT id, info FROM t2 ORDER BY id;
