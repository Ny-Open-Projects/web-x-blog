\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. checkpoint related GUC ====='
SHOW checkpoint_timeout;
SHOW checkpoint_completion_target;
SHOW max_wal_size;
SHOW min_wal_size;
SHOW wal_recycle;
SHOW wal_segment_size;
SHOW full_page_writes;

\echo '===== B. demo table ====='
DROP TABLE IF EXISTS t_ckpt;
CREATE TABLE t_ckpt (id serial PRIMARY KEY, val text NOT NULL);
INSERT INTO t_ckpt (val) SELECT md5(g::text) FROM generate_series(1, 10000) AS g;
CHECKPOINT;

\echo '===== C. checkpoint stats snapshot1 (PG16: pg_stat_bgwriter) ====='
SELECT checkpoints_timed, checkpoints_req,
       round(checkpoint_write_time::numeric, 1) AS write_ms,
       round(checkpoint_sync_time::numeric, 1)  AS sync_ms,
       buffers_checkpoint
FROM pg_stat_bgwriter;

\echo '===== D. dirty pages then manual CHECKPOINT ====='
UPDATE t_ckpt SET val = md5(val) WHERE id <= 2000;
CHECKPOINT;

\echo '===== E. checkpoint stats snapshot2 ====='
SELECT checkpoints_timed, checkpoints_req,
       round(checkpoint_write_time::numeric, 1) AS write_ms,
       round(checkpoint_sync_time::numeric, 1)  AS sync_ms,
       buffers_checkpoint
FROM pg_stat_bgwriter;

\echo '===== F. FPW demo: record LSN, checkpoint, first-touch update ====='
SELECT pg_current_wal_lsn() AS lsn_before_fpw_demo;
CHECKPOINT;
UPDATE t_ckpt SET val = val WHERE id = 5001;
SELECT pg_current_wal_lsn() AS lsn_after_fpw_demo;

\echo '===== G. heavy WAL load for recycle demo ====='
DROP TABLE IF EXISTS t_bulky;
CREATE TABLE t_bulky (id int, payload text);
INSERT INTO t_bulky SELECT g, repeat(md5(g::text), 50) FROM generate_series(1, 100000) AS g;
SELECT count(*) AS wal_files_before_ckpt,
       pg_size_pretty(sum(size)) AS wal_bytes
FROM pg_ls_waldir();
