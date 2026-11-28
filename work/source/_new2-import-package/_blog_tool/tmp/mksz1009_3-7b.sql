CREATE TABLE IF NOT EXISTS ts_demo (id int, note text);

BEGIN;
SELECT txid_current() AS xid \gset
INSERT INTO ts_demo VALUES (1, 'inserted just now');
COMMIT;

SELECT pg_xact_commit_timestamp(:'xid'::xid) AS commit_time;
