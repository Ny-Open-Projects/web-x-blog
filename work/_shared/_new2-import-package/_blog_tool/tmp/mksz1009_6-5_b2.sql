\pset pager off
\echo '===== B (index scan backward on salary DESC): same UPDATE ====='
SET enable_seqscan = off;
BEGIN;
UPDATE t SET salary = sleep_n(salary) WHERE salary < 3000;
COMMIT;
\echo '===== B finished ====='
