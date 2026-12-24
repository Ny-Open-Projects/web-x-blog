#!/bin/bash
# Lesson 4-7 demo: logical backup tools
cd /tmp
psql -d postgres -q <<'EOSQL'
CREATE TABLE t1 (id int, info text);
INSERT INTO t1 SELECT g, md5(g::text) FROM generate_series(1, 10) g;
EOSQL

echo '=== 1) pg_dump -Fp plain text (head 40) ==='
pg_dump -Fp -t t1 -d postgres | head -n 40

echo '=== 2) data only (-a) ==='
pg_dump -a -t t1 -d postgres | head -n 20

echo '=== 3) schema only (-s) ==='
pg_dump -s -t t1 -d postgres | head -n 24

echo '=== 4) custom format + pg_restore -l ==='
pg_dump -Fc -t t1 -f t1.dump -d postgres
pg_restore -l t1.dump

echo '=== 5) directory format -Fd -j 2 ==='
rm -rf mybackup && mkdir mybackup
pg_dump -Fd -j 2 -f mybackup -d postgres
ls -l mybackup
pg_restore -l mybackup | head -n 14

echo '=== 6) pipe dump into a new db ==='
createdb mydb
pg_dump -d postgres | psql -d mydb -q
psql -d mydb -qc 'SELECT count(*) AS rows_in_mydb FROM t1'

echo '=== 7) pg_dumpall -g (globals) ==='
pg_dumpall -g | head -n 12

echo '=== 8) COPY export csv ==='
psql -d postgres -qc "COPY (SELECT * FROM t1 WHERE id < 5) TO '/tmp/t1.csv' WITH (FORMAT csv, HEADER true)"
cat t1.csv
psql -d postgres -qc "COPY (SELECT id, info FROM t1 WHERE id <= 2) TO '/tmp/t1_sep.csv' WITH (FORMAT csv, DELIMITER '|', HEADER true)"
cat t1_sep.csv

echo '=== 9) COPY import ==='
psql -d postgres -qc 'CREATE TABLE t2 (id int, info text)'
psql -d postgres -qc "COPY t2 FROM '/tmp/t1.csv' WITH (FORMAT csv, HEADER true)"
psql -d postgres -qc 'SELECT count(*) AS rows_imported FROM t2'

echo '=== 10) COPY error behavior before v17 ==='
printf '1,abc\nxx,def\n3,ghi\n' > bad.csv
psql -d postgres -qc 'CREATE TABLE bad_t (id int, info text)'
psql -d postgres -c "COPY bad_t FROM '/tmp/bad.csv' WITH (FORMAT csv)" || true
psql -d postgres -qc 'SELECT count(*) AS visible_rows FROM bad_t'

echo '=== 11) client-side backslash copy ==='
psql -d postgres -c "\copy (SELECT * FROM t1 WHERE id <= 3) TO '/tmp/t1_client.csv' WITH (FORMAT csv, HEADER true)"
cat t1_client.csv
