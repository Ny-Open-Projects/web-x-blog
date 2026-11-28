\pset pager off
\echo '===== holder session: plain UPDATE, hold 5s ====='
BEGIN;
UPDATE t_lock SET val = 'x' WHERE id = 1;
SELECT pg_sleep(5);
ROLLBACK;
