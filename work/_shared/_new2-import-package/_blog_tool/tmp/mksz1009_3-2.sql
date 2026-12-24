-- Lesson 3-2 demo: compile-time constants readable at runtime
SHOW block_size;

SHOW wal_block_size;

SHOW segment_size;

CREATE TABLE seg_demo (id int);
INSERT INTO seg_demo SELECT generate_series(1, 1000);

SELECT pg_relation_filepath('seg_demo') AS file_path,
       pg_relation_size('seg_demo') AS bytes;
