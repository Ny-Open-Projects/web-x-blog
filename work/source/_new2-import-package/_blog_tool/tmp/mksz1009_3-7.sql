SELECT oid, datname FROM pg_database ORDER BY oid;

CREATE TABLE oid_demo (id int, note text);
INSERT INTO oid_demo SELECT g, 'note ' || g FROM generate_series(1, 2000) AS g;
SELECT 'oid_demo'::regclass AS table_oid;

VACUUM oid_demo;
INSERT INTO oid_demo VALUES (9999, 'one more row');
