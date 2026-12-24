\pset pager off
\echo '===== diagnosis: advisory locks in pg_locks and waiting sessions ====='
SELECT locktype, objid, mode, granted, pid
FROM pg_locks WHERE locktype = 'advisory';
SELECT pid, wait_event_type, wait_event, left(query, 34) AS q
FROM pg_stat_activity
WHERE wait_event_type = 'Lock' AND backend_type = 'client backend';
