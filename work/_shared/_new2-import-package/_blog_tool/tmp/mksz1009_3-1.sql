CREATE TABLE demo (id int PRIMARY KEY, note text);

INSERT INTO demo VALUES (1, 'first');

INSERT INTO demo VALUES (1, 'duplicate');

\errverbose
