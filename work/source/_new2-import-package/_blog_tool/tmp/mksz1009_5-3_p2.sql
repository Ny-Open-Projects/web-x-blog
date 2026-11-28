\set ON_ERROR_STOP on
\pset footer off

\connect pagedb

-- fillfactor controls how much space a page leaves for future updates
CREATE TABLE demo_ff (id int, note text) WITH (fillfactor = 50);
INSERT INTO demo_ff SELECT g, 'row_' || g FROM generate_series(1, 5) g;
VACUUM demo_ff;
SELECT pg_freespace('demo_ff');

VACUUM demo;
SELECT pg_freespace('demo');
