\set ON_ERROR_STOP on
\pset pager off
\echo '===== reset bob accounts to 100 / 900 for next demo ====='
UPDATE accounts SET amount = 100.00 WHERE id = 2;
UPDATE accounts SET amount = 900.00 WHERE id = 3;
SELECT id, client, amount FROM accounts ORDER BY id;
