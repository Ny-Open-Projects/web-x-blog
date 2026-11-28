\pset pager off
\echo '===== B: try advisory lock while A holds it, then after A unlocks ====='
SELECT pg_try_advisory_lock(12345) AS try_during_hold;
SELECT pg_sleep(9);
SELECT pg_try_advisory_lock(12345) AS try_after_unlock;
SELECT pg_advisory_unlock(12345) AS cleanup_unlock;
\echo '===== B done ====='
