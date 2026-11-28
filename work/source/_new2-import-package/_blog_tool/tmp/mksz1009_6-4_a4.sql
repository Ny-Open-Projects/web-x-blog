\pset pager off
\echo '===== A: transaction-level advisory lock 1, hold 7s ====='
BEGIN;
SELECT pg_advisory_xact_lock(1) AS locked;
SELECT pg_sleep(7);
COMMIT;
\echo '===== A committed lock auto-released ====='
