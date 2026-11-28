SELECT pg_backup_start('demo_backup', false) AS backup_lsn;

SELECT * FROM pg_backup_stop();

SELECT pg_backup_start('x', false, false);

SELECT pg_start_backup('x');
