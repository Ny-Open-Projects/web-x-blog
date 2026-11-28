-- Lesson 4-2 demo: constraints, DML, TCL, DQL basics (errors are intentional)
CREATE TABLE student (
    id        int PRIMARY KEY,
    name      varchar(50) NOT NULL,
    age       int,
    email     text UNIQUE,
    score     numeric(5,2) CHECK (score >= 0 AND score <= 100),
    create_at timestamp DEFAULT now()
);

INSERT INTO student (id, name, age, email, score, create_at) VALUES (1, 'xiongcc', 30, '111', 100, now());

-- PK violation: null id (intentional error)
INSERT INTO student (id, name) VALUES (NULL, 'nobody');

-- CHECK violation: score 150 (intentional error)
INSERT INTO student (id, name, age, email, score) VALUES (2, 'xiaoming', 30, '112', 150);

-- DEFAULT kicks in when create_at omitted
INSERT INTO student (id, name, age, email, score) VALUES (3, 'wangwu', 25, '113', 88);
SELECT id, name, age, score, create_at FROM student ORDER BY id;

-- DML
DELETE FROM student WHERE id = 3;
UPDATE student SET age = 31 WHERE name = 'xiongcc';
UPDATE student SET age = 20;  -- no WHERE: touches every row
SELECT id, name, age, score FROM student ORDER BY id;
UPDATE student SET age = 30 WHERE id = 1;

-- TCL
BEGIN;
INSERT INTO student (id, name, age, email, score) VALUES (4, 'xiaohong', 28, '114', 95);
ROLLBACK;
SELECT count(*) AS rows_after_rollback FROM student;
BEGIN;
INSERT INTO student (id, name, age, email, score) VALUES (4, 'xiaohong', 28, '114', 95);
COMMIT;
INSERT INTO student (id, name, age, email, score) VALUES (5, 'xiaoming', 30, '115', 99);
INSERT INTO student (id, name, age, email, score) VALUES (6, 'xiaoming', 30, '116', 95);

-- DQL
SELECT id, name, score FROM student WHERE score <= 100 ORDER BY id;
SELECT * FROM student GROUP BY name;  -- intentional error
SELECT name, avg(score) AS avg_score, max(score) AS max_score, sum(score) AS sum_score
FROM student GROUP BY name;
SELECT DISTINCT name FROM student;
SELECT id, name, score FROM student ORDER BY score DESC;
SELECT id, name, score FROM student ORDER BY score DESC LIMIT 2 OFFSET 1;
