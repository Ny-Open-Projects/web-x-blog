\pset pager off
\echo '===== A (lost update demo): read 1000, sleep, then set 1100 ====='
BEGIN;
SELECT amount AS a_read FROM accounts WHERE id = 1;
SELECT pg_sleep(6);
UPDATE accounts SET amount = 1100 WHERE id = 1;
COMMIT;
\echo '===== A committed ====='
