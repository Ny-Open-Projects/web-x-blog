-- Lesson 3-3 demo: how tuning parameters take effect
SHOW shared_buffers;

SHOW work_mem;

-- session-level override: only this connection
SET work_mem TO '8MB';
SHOW work_mem;

-- ALTER SYSTEM writes to postgresql.auto.conf, reload applies to new sessions
ALTER SYSTEM SET work_mem = '16MB';
SELECT pg_reload_conf();

\c
SHOW work_mem;

-- restore the default
ALTER SYSTEM RESET work_mem;
SELECT pg_reload_conf();

\c
SHOW work_mem;
