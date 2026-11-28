-- Lesson 4-2b demo: join preview (students with classes)
CREATE TABLE classes (id int PRIMARY KEY, cls_name varchar(30));
CREATE TABLE students (id int PRIMARY KEY, name varchar(30), class_id int REFERENCES classes(id), score numeric(5,2));

INSERT INTO classes VALUES (1, 'ban1'), (2, 'ban2');
INSERT INTO students VALUES (1, 'xiongcc', 1, 95), (2, 'xiaoming', 1, 97), (3, 'xiaohong', 2, 88);

SELECT s.name, c.cls_name FROM students s JOIN classes c ON s.class_id = c.id ORDER BY s.id;

SELECT c.cls_name, count(*) AS stu_cnt, avg(s.score) AS avg_score
FROM students s JOIN classes c ON s.class_id = c.id
GROUP BY c.cls_name ORDER BY c.cls_name;
