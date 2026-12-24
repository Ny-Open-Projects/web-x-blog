\pset pager off
\echo '===== B2: CREATE INDEX with lock_timeout = 2s ====='
SET lock_timeout = '2s';
CREATE INDEX idx_t_lock_val ON t_lock (val);
\echo '===== B2 done ====='
