\pset pager off
\echo '===== B: blocked update on the same row ====='
BEGIN;
UPDATE wl SET val = val WHERE id = 500;
COMMIT;
\echo '===== B done ====='
