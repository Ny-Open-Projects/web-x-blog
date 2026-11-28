\set ON_ERROR_STOP on
\pset pager off
\echo '===== session B (read committed): snapshot while A is running ====='
SELECT txid_current_snapshot() AS snapshot_during;
SELECT id, info FROM t2 ORDER BY id;
SELECT pg_sleep(9);
\echo '===== after A committed: new statement gets a new snapshot ====='
SELECT txid_current_snapshot() AS snapshot_after;
SELECT id, info FROM t2 ORDER BY id;
