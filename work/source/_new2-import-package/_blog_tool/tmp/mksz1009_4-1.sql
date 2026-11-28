-- Lesson 4-1 demo: DDL, constraints and data types (errors are intentional)
CREATE TABLE student (
    id        int PRIMARY KEY,
    name      varchar(50) NOT NULL,
    age       int,
    email     text UNIQUE,
    score     numeric(5,2) CHECK (score >= 0 AND score <= 100),
    create_at timestamp DEFAULT now()
);

INSERT INTO student VALUES (1, 'alice', 20, 'alice@x.com', 96.5, DEFAULT);
SELECT * FROM student;

-- check constraint violation (intentional error)
INSERT INTO student VALUES (2, 'bob', 22, 'bob@x.com', 105.5, DEFAULT);

-- unique violation (intentional error)
INSERT INTO student VALUES (3, 'carol', 21, 'alice@x.com', 88.0, DEFAULT);

CREATE TABLE test1 (id int, info varchar(10));
INSERT INTO test1 VALUES (1, 'hello');
-- int column rounds a decimal literal (intentional demo, no error)
INSERT INTO test1 VALUES (1.1, 'x');
-- too long (intentional error)
INSERT INTO test1 VALUES (2, 'hellohello');

SELECT length('hello') AS len;

SELECT pg_column_size(info) AS varchar_hello FROM test1 WHERE info = 'hello';

CREATE TABLE t2 (c char(10));
INSERT INTO t2 VALUES ('hello');
SELECT pg_column_size(c) AS char_hello FROM t2;

SELECT now() AS now_full,
       now()::date AS as_date,
       now()::timestamp(1) AS ts_precision_1;
