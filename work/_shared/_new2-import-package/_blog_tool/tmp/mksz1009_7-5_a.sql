\pset pager off
\echo '===== A: hold row lock 6s ====='
BEGIN;
UPDATE wl SET val = val WHERE id = 500;
SELECT pg_sleep(6);
COMMIT;
\echo '===== A done ====='
