-- mksz920 lesson 5-5: index vs no-index on 100k synthetic vectors
\echo === create 100000 synthetic 4-dim vectors ===
\timing on
DROP TABLE IF EXISTS big_docs;
CREATE TABLE big_docs (id serial PRIMARY KEY, content text, embedding vector(4) NOT NULL);
INSERT INTO big_docs (content, embedding)
SELECT 'synthetic doc ' || g,
       ('[' || random()::text || ',' || random()::text || ',' || random()::text || ',' || random()::text || ']')::vector
FROM generate_series(1, 100000) AS g;

\echo === cosine query WITHOUT vector index ===
EXPLAIN ANALYZE
SELECT id, content FROM big_docs
ORDER BY embedding <=> '[0.5, 0.5, 0.5, 0.5]'
LIMIT 5;

\echo === build IVFFLAT index (lists = 100) ===
CREATE INDEX big_docs_ivfflat
    ON big_docs USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

\echo === cosine query WITH ivfflat index ===
SET LOCAL enable_seqscan = off;
EXPLAIN ANALYZE
SELECT id, content FROM big_docs
ORDER BY embedding <=> '[0.5, 0.5, 0.5, 0.5]'
LIMIT 5;
