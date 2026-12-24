-- Lesson 4-6 demo B: function index, partial index, truncation, concurrently
CREATE TABLE t_fn (id int, info text);
INSERT INTO t_fn SELECT g, CASE WHEN g % 2 = 0 THEN 'HELLO' ELSE 'World' END FROM generate_series(1, 100000) g;

CREATE INDEX ON t_fn (lower(info));
EXPLAIN (COSTS OFF) SELECT * FROM t_fn WHERE lower(info) = 'hello';

CREATE INDEX ON t_fn (id, lower(info));

CREATE TABLE t_part (id int);
INSERT INTO t_part SELECT generate_series(1, 100000);
CREATE INDEX ON t_part (id) WHERE id < 50000;

EXPLAIN (COSTS OFF) SELECT * FROM t_part WHERE id = 49999;
EXPLAIN (COSTS OFF) SELECT * FROM t_part WHERE id = 99999;

CREATE INDEX CONCURRENTLY ON t_part (id);

CREATE TABLE this_is_a_really_long_table_name_for_identifier_truncation_demo_purpose (id int);
CREATE INDEX ON this_is_a_really_long_table_name_for_identifier_truncation_demo_purpose (id);
