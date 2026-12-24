\set ON_ERROR_STOP on
\pset footer off

\connect pagedb

SELECT lower, upper, pagesize, version FROM page_header(get_raw_page('demo', 0));

SELECT pg_freespace('demo');

CREATE TABLE demo_null (a int, b text, c int);
INSERT INTO demo_null VALUES (1, 'x', NULL), (2, NULL, 3), (3, 'y', 5);
SELECT lp, t_ctid, t_infomask, t_bits FROM heap_page_items(get_raw_page('demo_null', 0)) ORDER BY lp;
