-- mksz920 lesson 5-4: two similarity metrics in pgvector
-- Same simulated vectors as lessons 5-1/5-2.
\echo === L2 euclidean distance via <-> (smaller = closer) ===
SELECT id,
       content,
       embedding <-> '[0.9, 0.0, 0.1, 0.0]' AS euclidean
FROM docs
ORDER BY embedding <-> '[0.9, 0.0, 0.1, 0.0]'
LIMIT 3;

\echo === cosine distance via <=> (smaller = more similar; 1 - it = cosine similarity) ===
SELECT id,
       content,
       1 - (embedding <=> '[0.9, 0.0, 0.1, 0.0]') AS cosine_sim
FROM docs
ORDER BY embedding <=> '[0.9, 0.0, 0.1, 0.0]'
LIMIT 3;
