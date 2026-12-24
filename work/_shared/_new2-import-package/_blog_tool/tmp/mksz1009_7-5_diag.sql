\pset pager off
\echo '===== diagnosis: waiting sessions in pg_stat_activity ====='
SELECT pid, pg_blocking_pids(pid) AS blocked_by,
       wait_event_type, wait_event,
       left(query, 40) AS sql_now
FROM pg_stat_activity
WHERE wait_event_type = 'Lock' AND backend_type = 'client backend';
