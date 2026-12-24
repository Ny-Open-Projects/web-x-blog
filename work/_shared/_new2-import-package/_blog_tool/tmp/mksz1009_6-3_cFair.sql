\pset pager off
\echo '===== C: plain INSERT behind a queued CREATE INDEX ====='
SET lock_timeout = '2s';
INSERT INTO t_lock VALUES (200, 'c');
\echo '===== C done ====='
