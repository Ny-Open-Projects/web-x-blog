\pset pager off
\echo '===== B (lost update demo): read 1000, sleep, then set 1100 ====='
BEGIN;
SELECT amount AS b_read FROM accounts WHERE id = 1;
SELECT pg_sleep(8);
UPDATE accounts SET amount = 1100 WHERE id = 1;
COMMIT;
\echo '===== B committed ====='
