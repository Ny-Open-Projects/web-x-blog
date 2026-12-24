\set ON_ERROR_STOP on
\pset pager off

\echo '===== A. keyword-only search misses semantics ====='
DROP TABLE IF EXISTS articles;
CREATE TABLE articles (id serial, title text, content text);
INSERT INTO articles (title, content) VALUES
  ('索引优化指南', '通过创建合适的索引、调整随机读成本参数、分析执行计划来加快数据库的查询速度'),
  ('慢查询排查手册', '定位慢查询、解读执行计划、使用 pg_stat_statements 找到瓶颈'),
  ('周末露营攻略', '帐篷、烧烤与星空，离线充电与防蚊技巧');
SELECT title FROM articles WHERE content LIKE '%如何加快数据库的查询速度%';
SELECT title FROM articles WHERE content LIKE '%查询%' OR content LIKE '%数据库%';

\echo '===== B. vector teaser: nearest neighbor gets the semantics ====='
CREATE EXTENSION IF NOT EXISTS vector;
DROP TABLE IF EXISTS docs;
CREATE TABLE docs (id serial, title text, embedding vector(3));
INSERT INTO docs (title, embedding) VALUES
  ('索引优化指南',   '[0.90, 0.80, 0.10]'),
  ('慢查询排查手册', '[0.85, 0.75, 0.20]'),
  ('周末露营攻略',   '[0.10, 0.10, 0.90]');
SELECT title FROM docs ORDER BY embedding <=> '[0.92, 0.80, 0.12]' LIMIT 2;
