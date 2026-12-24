\pset pager off
\echo '===== B2. savepoint with a real error: PK violation then partial rollback ====='
BEGIN;
INSERT INTO t_acid VALUES (99, 'keep');
SAVEPOINT a;
INSERT INTO t_acid VALUES (99, 'dup');
ROLLBACK TO SAVEPOINT a;
SELECT id, val FROM t_acid ORDER BY id;
SAVEPOINT b;
INSERT INTO t_acid VALUES (99, 'dup2');
ROLLBACK;
SELECT id, val FROM t_acid ORDER BY id;
