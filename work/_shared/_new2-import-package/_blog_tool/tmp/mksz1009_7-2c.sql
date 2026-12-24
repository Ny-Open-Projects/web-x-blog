\set ON_ERROR_STOP on
\pset pager off

\echo '===== A3. btree limit with incompressible data ====='
DROP TABLE IF EXISTS big_val;
CREATE TABLE big_val (id int, txt text);
INSERT INTO big_val VALUES (1, repeat(md5(random()::text), 94));
SELECT length(txt) AS txt_len FROM big_val;
DO $$
BEGIN
  CREATE INDEX ON big_val (txt);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'caught: %', SQLERRM;
END $$;
