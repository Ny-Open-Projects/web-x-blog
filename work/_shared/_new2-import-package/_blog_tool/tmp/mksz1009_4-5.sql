-- Lesson 4-5 demo: advanced queries
DROP TABLE IF EXISTS student;
DROP TABLE IF EXISTS class;

CREATE TABLE class (
    id      SERIAL PRIMARY KEY,
    name    varchar(50) NOT NULL,
    teacher varchar(50) NOT NULL
);
CREATE TABLE student (
    id       SERIAL PRIMARY KEY,
    name     varchar(50) NOT NULL,
    class_id int REFERENCES class(id),
    score    numeric(5,2),
    age      int
);

INSERT INTO class (name, teacher) VALUES
    ('Class A', 'Mr. Zhang'), ('Class B', 'Ms. Li'),
    ('Class C', 'Mr. Wang'), ('Class D', 'Ms. Sun');
INSERT INTO student (name, class_id, score, age) VALUES
    ('Alice', 1, 95.5, 18), ('Bob', 1, 82.0, 17), ('Cathy', 1, 76.5, 18),
    ('David', 1, 90.0, 19), ('Ella', 2, 88.0, 17), ('Frank', 2, 92.5, 18),
    ('Grace', 2, 66.0, 19), ('Helen', 3, 59.0, 18), ('Ian', 3, 73.5, 17),
    ('Jack', 3, 84.0, 18),
    ('Nina', 4, 90.0, 18), ('Oscar', 4, 90.0, 19), ('Peter', 4, 80.0, 17),
    ('Kim',  NULL, 70.0, 18);

\echo '=== join family ==='
SELECT 'inner' AS join_type, count(*) FROM student s JOIN class c ON s.class_id = c.id
UNION ALL
SELECT 'left',  count(*) FROM class c LEFT JOIN student s ON s.class_id = c.id
UNION ALL
SELECT 'right', count(*) FROM class c RIGHT JOIN student s ON s.class_id = c.id
UNION ALL
SELECT 'full',  count(*) FROM class c FULL OUTER JOIN student s ON s.class_id = c.id
UNION ALL
SELECT 'cross', count(*) FROM class c CROSS JOIN student s;

SELECT c.name AS class_name, s.name AS student_name, s.score
FROM class c LEFT JOIN student s ON s.class_id = c.id
WHERE c.id = 4 OR s.class_id IS NULL;

\echo '=== group by + having ==='
SELECT c.name AS class_name, count(*) AS stu_cnt, avg(s.score) AS avg_score
FROM student s JOIN class c ON s.class_id = c.id
GROUP BY c.name HAVING avg(s.score) > 80;

\echo '=== window: rank in class ==='
SELECT name, class_id, score,
       rank() OVER (PARTITION BY class_id ORDER BY score DESC) AS rnk
FROM student WHERE class_id IS NOT NULL ORDER BY class_id, rnk, name LIMIT 8;

\echo '=== top2 per class via row_number ==='
SELECT name, class_id, score FROM (
    SELECT name, class_id, score,
           row_number() OVER (PARTITION BY class_id ORDER BY score DESC) AS rn
    FROM student WHERE class_id IS NOT NULL
) t WHERE rn <= 2 ORDER BY class_id, rn;

\echo '=== rank vs dense_rank vs row_number on ties ==='
SELECT name, score,
       rank() OVER w AS rnk,
       dense_rank() OVER w AS dense_rnk,
       row_number() OVER w AS rn
FROM student WHERE class_id = 4
WINDOW w AS (ORDER BY score DESC);

\echo '=== cumulative average ==='
SELECT name, score,
       round(avg(score) OVER (PARTITION BY class_id ORDER BY id), 2) AS running_avg
FROM student WHERE class_id = 1;

\echo '=== lag and lead ==='
SELECT name, score,
       lag(score) OVER (PARTITION BY class_id ORDER BY score DESC) AS prev_score,
       lead(score) OVER (PARTITION BY class_id ORDER BY score DESC) AS next_score
FROM student WHERE class_id = 2;

\echo '=== CTE ==='
WITH class_avg AS (
    SELECT class_id, avg(score) AS avg_score FROM student
    WHERE class_id IS NOT NULL GROUP BY class_id
)
SELECT c.name AS class_name, round(ca.avg_score, 2) AS avg_score
FROM class_avg ca JOIN class c ON c.id = ca.class_id;

\echo '=== generate_series ==='
SELECT * FROM generate_series(1, 10);
SELECT * FROM generate_series(1, 10, 2);
SELECT g::date AS day FROM generate_series('2026-01-01'::date, '2026-01-08'::date, '1 day'::interval) g;

\echo '=== filter ==='
SELECT count(*) AS total,
       count(*) FILTER (WHERE score > 90) AS above_90,
       round(avg(score) FILTER (WHERE class_id = 1), 2) AS class_a_avg,
       round(avg(score) FILTER (WHERE class_id = 2), 2) AS class_b_avg
FROM student;
