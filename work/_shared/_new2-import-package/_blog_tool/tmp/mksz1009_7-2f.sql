\pset pager off
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DROP TABLE IF EXISTS big_val;
CREATE TABLE big_val (id int, txt text);
INSERT INTO big_val
SELECT 1, string_agg(encode(gen_random_bytes(1024), 'base64'), '')
FROM generate_series(1, 5);
SELECT length(txt) AS txt_len FROM big_val;
CREATE INDEX ON big_val (txt);
