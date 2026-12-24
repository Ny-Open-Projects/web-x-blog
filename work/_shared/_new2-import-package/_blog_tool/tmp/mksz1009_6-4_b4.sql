\pset pager off
\echo '===== B: waits for the same xact advisory lock, gets it after A commits ====='
BEGIN;
SELECT pg_advisory_xact_lock(1) AS got_after_wait;
COMMIT;
\echo '===== B done ====='
