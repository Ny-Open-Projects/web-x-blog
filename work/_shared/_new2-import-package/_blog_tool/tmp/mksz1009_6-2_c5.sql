\pset pager off
\echo '===== C (repeatable read): two reads in one transaction ====='
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT amount AS first_read_id2 FROM accounts WHERE id = 2;
SELECT pg_sleep(9);
SELECT amount AS second_read_id3 FROM accounts WHERE id = 3;
ROLLBACK;
\echo '===== C finished ====='
