\set ON_ERROR_STOP on
\pset footer off

-- ===== Part 2: template database demo =====
\connect template1
CREATE TABLE demo_in_template (id int);
INSERT INTO demo_in_template VALUES (100);

\connect postgres
CREATE DATABASE mydb2;

\connect mydb2
\dt
SELECT * FROM demo_in_template;

\connect postgres
-- create db with C collation, must use template0
CREATE DATABASE mydb3 LC_COLLATE = 'C' TEMPLATE template0;
