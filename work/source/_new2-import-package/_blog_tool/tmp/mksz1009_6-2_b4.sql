\pset pager off
\echo '===== B (read committed): two reads in one transaction ====='
BEGIN;
SELECT amount AS first_read_id2 FROM accounts WHERE id = 2;
SELECT pg_sleep(9);
SELECT amount AS second_read_id3 FROM accounts WHERE id = 3;
ROLLBACK;
\echo '===== B finished ====='
