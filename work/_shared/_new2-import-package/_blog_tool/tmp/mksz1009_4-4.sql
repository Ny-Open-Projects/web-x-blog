-- Lesson 4-4 demo: scalar subquery, LEFT JOIN rewrite, LATERAL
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
    ('Class A', 'Mr. Zhang'), ('Class B', 'Ms. Li'),
    ('Class C', 'Mr. Wang'), ('Class D', 'Ms. Sun');
INSERT INTO student (name, class_id, score, age) VALUES
    ('Alice', 1, 95.5, 18), ('Bob', 1, 82.0, 17), ('Cathy', 1, 76.5, 18),
    ('David', 1, 90.0, 19), ('Ella', 2, 88.0, 17), ('Frank', 2, 92.5, 18),
    ('Grace', 2, 66.0, 19), ('Helen', 3, 59.0, 18), ('Ian', 3, 73.5, 17),
    ('Jack', 3, 84.0, 18);

SELECT c.name AS class_name,
       (SELECT count(*) FROM student s WHERE s.class_id = c.id) AS student_count
FROM class c ORDER BY c.id;

SELECT c.name AS class_name,
       (SELECT max(s.score) FROM student s WHERE s.class_id = c.id) AS max_score
FROM class c ORDER BY c.id;

SELECT c.name AS class_name, max(s.score) AS max_score
FROM class c LEFT JOIN student s ON s.class_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

SELECT c.name AS class_name, t.name AS student_name, t.score
FROM class c
JOIN LATERAL (SELECT s.name, s.score FROM student s
              WHERE s.class_id = c.id ORDER BY s.score DESC LIMIT 2) t ON true
ORDER BY c.id, t.score DESC;

SELECT c.name AS class_name, t.name, t.score
FROM class c
JOIN (SELECT s.name, s.score FROM student s
      WHERE s.class_id = c.id ORDER BY s.score DESC LIMIT 2) t ON true;
