\set ON_ERROR_STOP on
\pset pager off

\echo '===== A2. show the exact btree limit error ====='
DO $$
BEGIN
  CREATE INDEX ON big_val (txt);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'caught: %', SQLERRM;
  RAISE NOTICE 'detail: %', SQLERRM;
END $$;

\echo '===== D2. expression index has its own pg_stats entry ====='
SELECT tablename, attname, n_distinct
FROM pg_stats WHERE tablename IN ('idx_test_upper', 'idx_test_info');

\echo '===== F2. status of the violating tuple ====='
SELECT lp, t_xmin, txid_status(t_xmin::text::bigint) AS status
FROM heap_page_items(get_raw_page('u_t', 0));
