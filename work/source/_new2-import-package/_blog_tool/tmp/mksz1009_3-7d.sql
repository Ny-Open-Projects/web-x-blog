CREATE TABLESPACE my_spc LOCATION '/tmp/myts';

\db

CREATE TABLE ts_t (id int, note text) TABLESPACE my_spc;

SELECT pg_relation_filepath('ts_t'::regclass::oid) AS ts_t_file;
