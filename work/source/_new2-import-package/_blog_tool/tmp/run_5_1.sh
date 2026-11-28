#!/bin/bash
# Lesson 5-1 demo: process tree and memory architecture
PM=$(head -n 1 /tmp/pgdata/postmaster.pid)
echo "postmaster PID: $PM"

echo '=== direct children of postmaster (auxiliary processes) ==='
ps --ppid "$PM" -o pid,cmd

echo '=== pg_stat_activity: backend types ==='
psql -p 5555 -c "SELECT pid, backend_type, coalesce(state, '-') AS state FROM pg_stat_activity ORDER BY pid"

echo '=== open two extra sessions, watch client backends ==='
psql -p 5555 -c "SELECT pg_sleep(6)" >/dev/null 2>&1 &
psql -p 5555 -c "SELECT pg_sleep(6)" >/dev/null 2>&1 &
sleep 2
psql -p 5555 -c "SELECT pid, backend_type, state, left(query, 24) AS query FROM pg_stat_activity WHERE backend_type = 'client backend' ORDER BY pid"
wait

echo '=== memory params ==='
psql -p 5555 -c "SELECT name, setting, unit FROM pg_settings WHERE name IN ('shared_buffers', 'wal_buffers', 'work_mem', 'maintenance_work_mem', 'temp_buffers') ORDER BY name"
