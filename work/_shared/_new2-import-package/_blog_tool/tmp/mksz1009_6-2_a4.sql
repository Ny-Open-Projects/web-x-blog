\pset pager off
\echo '===== A (transfer): move 100 from bob acc2 to acc3 ====='
BEGIN;
UPDATE accounts SET amount = amount - 100 WHERE id = 2;
UPDATE accounts SET amount = amount + 100 WHERE id = 3;
SELECT pg_sleep(6);
COMMIT;
\echo '===== A transfer committed ====='
