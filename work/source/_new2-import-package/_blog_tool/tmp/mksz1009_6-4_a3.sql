\pset pager off
\echo '===== A: session-level advisory lock 12345, hold 7s, then unlock ====='
SELECT pg_advisory_lock(12345);
SELECT pg_sleep(7);
SELECT pg_advisory_unlock(12345) AS unlocked;
\echo '===== A done ====='
