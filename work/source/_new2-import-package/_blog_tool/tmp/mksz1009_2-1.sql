-- Lesson 2-1 demo: cosine similarity in pure SQL, no extension needed
CREATE TABLE docs (
    id    serial PRIMARY KEY,
    title text NOT NULL,
    vec   float8[] NOT NULL
);

INSERT INTO docs (title, vec) VALUES
    ('PostgreSQL tutorial',      ARRAY[0.2, 0.8, 0.6]::float8[]),
    ('Vector similarity search', ARRAY[0.1, 0.9, 0.5]::float8[]),
    ('Weekend hiking route',     ARRAY[0.9, 0.1, 0.2]::float8[]);

-- query vector: semantically close to "database stuff"
WITH target(vec) AS (
    VALUES (ARRAY[0.0, 1.0, 0.3]::float8[])
)
SELECT d.title,
       round(
         ( (SELECT sum(u.a * u.b) FROM unnest(d.vec, t.vec) AS u(a, b))
           / (SELECT sqrt(sum(x * x)) FROM unnest(d.vec) AS x)
           / (SELECT sqrt(sum(y * y)) FROM unnest(t.vec) AS y)
         )::numeric
       , 4) AS cosine_similarity
FROM docs d CROSS JOIN target t
ORDER BY cosine_similarity DESC;
