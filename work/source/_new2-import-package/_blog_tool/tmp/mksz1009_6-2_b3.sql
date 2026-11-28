\pset pager off
\echo '===== B (RR demo): concurrent update on same row ====='
BEGIN ISOLATION LEVEL REPEATABLE READ;
UPDATE accounts SET amount = 1100 WHERE id = 1;
ROLLBACK;
\echo '===== B rolled back ====='
