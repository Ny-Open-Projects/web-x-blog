\set ON_ERROR_STOP on
\pset footer off

CREATE DATABASE pagedb;
\connect pagedb

CREATE EXTENSION pageinspect;
CREATE EXTENSION pg_freespacemap;

SHOW block_size;

CREATE TABLE demo (id int, note text);
INSERT INTO demo SELECT g, 'row_' || g FROM generate_series(1, 5) g;

-- ctid: which block, which line pointer
SELECT ctid, id, note FROM demo ORDER BY ctid;

-- tuple-level view of page 0
SELECT lp, lp_off, lp_flags, t_ctid, t_xmin, t_xmax, t_infomask
FROM heap_page_items(get_raw_page('demo', 0)) ORDER BY lp;

-- page header of page 0
SELECT lower, upper, page_size, page_version FROM page_header(get_raw_page('demo', 0));

-- free space per block
SELECT pg_freespace('demo');

-- null bitmap demo: NULLs are stored as bits, not real data
CREATE TABLE demo_null (a int, b text, c int);
INSERT INTO demo_null VALUES (1, 'x', NULL), (2, NULL, 3), (3, 'y', 5);
SELECT lp, t_ctid, t_infomask, t_bits FROM heap_page_items(get_raw_page('demo_null', 0)) ORDER BY lp;
