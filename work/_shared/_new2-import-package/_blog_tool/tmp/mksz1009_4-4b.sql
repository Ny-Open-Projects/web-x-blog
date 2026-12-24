-- Lesson 4-4b: InitPlan vs SubPlan, IN vs EXISTS on bigger data
\echo '=== non-correlated: InitPlan ==='
EXPLAIN (COSTS OFF) SELECT * FROM student s1
WHERE s1.score > (SELECT avg(score) FROM student);

\echo '=== correlated: SubPlan ==='
EXPLAIN (COSTS OFF) SELECT * FROM student s1
WHERE s1.score > (SELECT avg(s2.score) FROM student s2 WHERE s2.class_id = s1.class_id);

CREATE TABLE tbl1 (id serial PRIMARY KEY, c1 int, val text);
CREATE TABLE tbl2 (id serial PRIMARY KEY, c1 int, val text);
INSERT INTO tbl1 (c1, val) SELECT g % 100, 'v' || g FROM generate_series(1, 10000) g;
INSERT INTO tbl2 (c1, val) SELECT g % 100, 'v' || g FROM generate_series(1, 10000) g;
ANALYZE tbl1;
ANALYZE tbl2;

\timing on
\echo '=== correlated IN ==='
SELECT count(*) FROM tbl1
WHERE id IN (SELECT id FROM tbl2 WHERE c1 = tbl1.c1);

\echo '=== EXISTS rewrite ==='
SELECT count(*) FROM tbl1
WHERE EXISTS (SELECT 1 FROM tbl2 WHERE c1 = tbl1.c1 AND id = tbl1.id);

\echo '=== plan of correlated IN ==='
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT count(*) FROM tbl1 WHERE id IN (SELECT id FROM tbl2 WHERE c1 = tbl1.c1);
