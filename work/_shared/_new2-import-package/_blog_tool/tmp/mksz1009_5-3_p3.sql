\set ON_ERROR_STOP on
\pset footer off

\connect pagedb

SELECT lp, t_infomask, t_infomask2,
       heap_tuple_infomask_flags(t_infomask, t_infomask2) AS decoded
FROM heap_page_items(get_raw_page('demo_null', 0)) ORDER BY lp;
