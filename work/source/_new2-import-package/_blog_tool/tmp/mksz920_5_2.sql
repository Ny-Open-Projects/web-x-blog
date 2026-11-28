-- mksz920 lesson 5-2: PostgreSQL + pgvector "traditional DB + vector extension" demo
-- Same 4-dim simulated embeddings as the 5-1 python demo, for cross-validation.
\echo === extension and table ===
CREATE EXTENSION IF NOT EXISTS vector;

DROP TABLE IF EXISTS docs;
CREATE TABLE docs (
    id        serial PRIMARY KEY,
    content   text NOT NULL,
    embedding vector(4) NOT NULL
);

INSERT INTO docs (content, embedding) VALUES
    ('annual leave policy: 5 paid days after one year',    '[0.9, 0.1, 0.2, 0.0]'),
    ('reimbursement needs invoice and manager approval',   '[0.1, 0.9, 0.3, 0.0]'),
    ('business trip allowance covers hotel and transport', '[0.2, 0.7, 0.1, 0.4]'),
    ('server room access requires security clearance',     '[0.0, 0.2, 0.1, 0.9]'),
    ('overtime pay follows labor law rules',               '[0.7, 0.2, 0.0, 0.1]');

SELECT id, content, embedding
FROM docs
ORDER BY id;

\echo === top-3 cosine search for query vector [0.9, 0.0, 0.1, 0.0] ===
SELECT id,
       content,
       1 - (embedding <=> '[0.9, 0.0, 0.1, 0.0]') AS cosine_sim
FROM docs
ORDER BY embedding <=> '[0.9, 0.0, 0.1, 0.0]'
LIMIT 3;
