\set ON_ERROR_STOP on
\pset pager off
DROP TABLE IF EXISTS t;
CREATE TABLE t (id int PRIMARY KEY, name text, salary numeric);
INSERT INTO t VALUES (1, 'xiong', 1000), (2, 'xiong', 2000), (3, 'xiong', 3000);
CREATE INDEX idx_t_salary_desc ON t (salary DESC);
SHOW deadlock_timeout;
CREATE OR REPLACE FUNCTION sleep_n(n numeric) RETURNS numeric
LANGUAGE sql AS $$
  SELECT pg_sleep(2);
  SELECT n + 100.00;
$$;
SELECT id, name, salary FROM t ORDER BY id;
