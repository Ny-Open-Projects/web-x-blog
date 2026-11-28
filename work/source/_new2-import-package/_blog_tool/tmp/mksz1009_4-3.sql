-- Lesson 4-3 demo: subqueries and nested queries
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
    score    numeric(5,2) NOT NULL,
    age      int
);

INSERT INTO class (name, teacher) VALUES
    ('Class A', 'Mr. Zhang'), ('Class B', 'Ms. Li'), ('Class C', 'Mr. Wang');
INSERT INTO student (name, class_id, score, age) VALUES
    ('Alice', 1, 95.5, 18), ('Bob', 1, 82.0, 17), ('Cathy', 1, 76.5, 18),
    ('David', 1, 90.0, 19), ('Ella', 2, 88.0, 17), ('Frank', 2, 92.5, 18),
    ('Grace', 2, 66.0, 19), ('Helen', 3, 59.0, 18), ('Ian', 3, 73.5, 17),
    ('Jack', 3, 84.0, 18);

SELECT max(score) AS max_score FROM student;
SELECT name, score FROM student WHERE score = (SELECT max(score) FROM student);

SELECT name, score FROM student
WHERE class_id IN (SELECT id FROM class WHERE name = 'Class A') ORDER BY id;

SELECT name, score, class_id FROM student
WHERE class_id NOT IN (SELECT id FROM class WHERE name = 'Class A') ORDER BY id;

SELECT name AS class_name FROM class AS c
WHERE EXISTS (SELECT 1 FROM student s WHERE s.class_id = c.id AND s.score > 90);

SELECT name, score FROM student
WHERE score > ALL (SELECT avg(score) FROM student GROUP BY class_id) ORDER BY score DESC;

SELECT name, score FROM student
WHERE score > ANY (SELECT avg(score) FROM student GROUP BY class_id) ORDER BY score DESC;

SELECT s.name, s.score, t.class_avg
FROM student s
JOIN (SELECT class_id, avg(score) AS class_avg FROM student GROUP BY class_id) t
  ON s.class_id = t.class_id
WHERE t.class_avg > 80
ORDER BY s.score DESC;
