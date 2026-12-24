\pset pager off
\echo '===== B: FOR UPDATE NOWAIT must fail fast ====='
SELECT * FROM t1 WHERE id <= 5 FOR UPDATE NOWAIT;
\echo '===== B done ====='
