\pset pager off
\echo '===== diagnosis: who is waiting, blocked by whom ====='
SELECT pid,
       pg_blocking_pids(pid) AS blocked_by,
       wait_event_type,
       wait_event,
       left(query, 46) AS sql_now
FROM pg_stat_activity
WHERE wait_event_type = 'Lock' AND backend_type = 'client backend';
