-- Lesson 3-5 demo: the SQL behind the GUI features
SELECT version();

SELECT count(*) AS objects FROM pg_class;

CREATE TABLE demo (id int PRIMARY KEY, note text);
INSERT INTO demo SELECT g, 'note ' || g FROM generate_series(1, 1000) AS g;

-- what the pgAdmin Dashboard shows as "sessions"
SELECT count(*) AS sessions FROM pg_stat_activity;

SELECT count(*) AS my_rows FROM demo;
