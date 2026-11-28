\pset pager off
\echo '===== B: CREATE INDEX while A holds ROW EXCLUSIVE ====='
SELECT pg_backend_pid() AS pid_b;
CREATE INDEX idx_t_lock_val ON t_lock (val);
\echo '===== B index created ====='
