\pset pager off
\echo '===== B: SKIP LOCKED grabs only the acquirable rows ====='
SELECT id FROM t1 ORDER BY id FOR UPDATE SKIP LOCKED;
\echo '===== B done ====='
