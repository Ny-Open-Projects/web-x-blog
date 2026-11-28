\pset pager off
\echo '===== A (seq scan forward): UPDATE with sleep_n on salary < 3000 ====='
BEGIN;
UPDATE t SET salary = sleep_n(salary) WHERE salary < 3000;
COMMIT;
\echo '===== A finished ====='
