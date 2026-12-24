\pset pager off
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DROP TABLE IF EXISTS big_val;
CREATE TABLE big_val (id int, txt text);
INSERT INTO big_val VALUES (1, encode(gen_random_bytes(4000), 'base64'));
SELECT length(txt) AS txt_len FROM big_val;
CREATE INDEX ON big_val (txt);
