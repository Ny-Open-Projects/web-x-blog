\set ON_ERROR_STOP on
\pset footer off

-- ===== Part 4: tablespace demo =====
\connect mydb
CREATE TABLESPACE myspc LOCATION '/var/lib/postgresql/myspc';

\db

CREATE TABLE hot_t (id int) TABLESPACE myspc;
INSERT INTO hot_t VALUES (10), (20);
SELECT * FROM hot_t;

SELECT oid, spcname FROM pg_tablespace;

SELECT datname, oid, datcollate FROM pg_database ORDER BY oid;
