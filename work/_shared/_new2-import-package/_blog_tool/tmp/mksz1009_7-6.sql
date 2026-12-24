\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

\echo '===== A. log related GUC ====='
SHOW log_min_duration_statement;
SHOW log_duration;
SHOW log_statement;

\echo '===== B. funnel top: one index turns 200ms into sub-ms ====='
DROP TABLE IF EXISTS wl;
CREATE TABLE wl (id int PRIMARY KEY, val text, cat int);
INSERT INTO wl SELECT g, md5(g::text), g % 100 FROM generate_series(1, 1000000) AS g;
ANALYZE wl;
EXPLAIN (ANALYZE, TIMING OFF) SELECT * FROM wl WHERE cat = 42;
CREATE INDEX idx_wl_cat ON wl (cat);
ANALYZE wl;
EXPLAIN (ANALYZE, TIMING OFF) SELECT * FROM wl WHERE cat = 42;

\echo '===== C. partition pruning: only one partition touched ====='
DROP TABLE IF EXISTS events;
CREATE TABLE events (id int, ts timestamp) PARTITION BY RANGE (ts);
CREATE TABLE events_2026_01 PARTITION OF events FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE events_2026_02 PARTITION OF events FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE events_2026_03 PARTITION OF events FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
INSERT INTO events SELECT g, '2026-01-10'::timestamp + (g % 80 || ' days')::interval FROM generate_series(1, 300000) AS g;
ANALYZE events;
EXPLAIN (ANALYZE, COSTS OFF) SELECT count(*) FROM events WHERE ts < '2026-02-01';

\echo '===== D. parallel scan ====='
EXPLAIN (ANALYZE, COSTS OFF) SELECT count(*) FROM wl WHERE cat % 2 = 0;
SHOW max_parallel_workers_per_gather;

\echo '===== E. batch insert: COPY vs row-by-row ====='
DROP TABLE IF EXISTS bt;
CREATE TABLE bt (id int, val text);
INSERT INTO bt SELECT g, md5(g::text) FROM generate_series(1, 100000) AS g;
COPY bt TO '/tmp/bt.csv' WITH (FORMAT csv);
TRUNCATE bt;
\timing on
INSERT INTO bt SELECT g, md5(g::text) FROM generate_series(1, 100000) AS g;
TRUNCATE bt;
COPY bt FROM '/tmp/bt.csv' WITH (FORMAT csv);
TRUNCATE bt;
INSERT INTO bt VALUES (1, 'a'), (2, 'b'), (3, 'c');
\timing off
SELECT count(*) FROM bt;
