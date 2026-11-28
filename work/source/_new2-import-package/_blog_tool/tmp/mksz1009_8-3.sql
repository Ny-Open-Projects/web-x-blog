\set ON_ERROR_STOP on
\pset pager off
CREATE EXTENSION IF NOT EXISTS vector;

\echo '===== A. one dimension: body size alone cannot tell them apart ====='
DROP TABLE IF EXISTS dogs1;
CREATE TABLE dogs1 (name text, size numeric);
INSERT INTO dogs1 VALUES
  ('泰迪', 0.05), ('柯基', 0.08), ('柴犬', 0.20), ('边牧', 0.35),
  ('哈士奇', 0.60), ('拉布拉多', 0.62), ('金毛', 0.65),
  ('德牧', 0.75), ('罗威纳', 0.78);
SELECT name, size, round(abs(size - 0.61)::numeric, 2) AS diff_from_query
FROM dogs1 ORDER BY diff_from_query LIMIT 4;

\echo '===== B. two dimensions: size + fur ====='
DROP TABLE IF EXISTS dogs2;
CREATE TABLE dogs2 (name text, emb vector(2));
INSERT INTO dogs2 VALUES
  ('泰迪',    '[0.05, 0.20]'),
  ('柯基',    '[0.08, 0.30]'),
  ('柴犬',    '[0.20, 0.45]'),
  ('边牧',    '[0.35, 0.55]'),
  ('哈士奇',  '[0.60, 0.50]'),
  ('拉布拉多','[0.62, 0.30]'),
  ('金毛',    '[0.65, 0.70]'),
  ('德牧',    '[0.75, 0.65]'),
  ('罗威纳',  '[0.78, 0.60]');
SELECT name, emb, round((emb <-> '[0.76, 0.63]')::numeric, 3) AS dist
FROM dogs2 ORDER BY emb <-> '[0.76, 0.63]' LIMIT 3;

\echo '===== C. three dimensions: the third feature separates them ====='
DROP TABLE IF EXISTS dogs3;
CREATE TABLE dogs3 (name text, emb vector(3));
INSERT INTO dogs3 VALUES
  ('泰迪',    '[0.05, 0.20, 0.50]'),
  ('柯基',    '[0.08, 0.30, 0.50]'),
  ('柴犬',    '[0.20, 0.45, 0.50]'),
  ('边牧',    '[0.35, 0.55, 0.50]'),
  ('哈士奇',  '[0.60, 0.50, 0.50]'),
  ('拉布拉多','[0.62, 0.30, 0.50]'),
  ('金毛',    '[0.65, 0.70, 0.50]'),
  ('德牧',    '[0.75, 0.65, 0.40]'),
  ('罗威纳',  '[0.78, 0.60, 0.85]');
SELECT name, emb, round((emb <-> '[0.76, 0.63, 0.42]')::numeric, 3) AS dist
FROM dogs3 ORDER BY emb <-> '[0.76, 0.63, 0.42]' LIMIT 3;

\echo '===== D. magnitude and distance are plain math ====='
SELECT name, emb,
       round((emb <-> '[0, 0, 0]')::numeric, 2) AS magnitude,
       round((emb <-> '[0.75, 0.65, 0.40]')::numeric, 3) AS dist_to_gs
FROM dogs3 WHERE name IN ('德牧', '罗威纳', '金毛', '泰迪') ORDER BY name;
