\pset pager off
DROP TABLE IF EXISTS big_val;
CREATE TABLE big_val (id int, txt text);
INSERT INTO big_val VALUES (1, repeat(md5(random()::text), 200));
SELECT length(txt) AS txt_len FROM big_val;
CREATE INDEX ON big_val (txt);
