-- Lesson 1-1 demo: one engine, many data shapes
CREATE TABLE notes (
    id         serial PRIMARY KEY,
    title      text NOT NULL,
    tags       text[] NOT NULL DEFAULT '{}',
    meta       jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO notes (title, tags, meta) VALUES
    ('Getting started with PostgreSQL', '{db,sql}', '{"author": "xiongcc", "pages": 320}'),
    ('Vector search with pgvector',     '{db,ai}',  '{"author": "xiongcc", "pages": 45}'),
    ('Backup and recovery basics',      '{ops}',    '{"author": "dba", "pages": 88}');

\echo '--- Q1: relational query with ordering ---'
SELECT id, title, meta->>'pages' AS pages FROM notes ORDER BY id;

\echo '--- Q2: array search, notes tagged ai ---'
SELECT title FROM notes WHERE 'ai' = ANY (tags);

\echo '--- Q3: jsonb filter, pages > 50 ---'
SELECT title, meta->>'author' AS author FROM notes WHERE (meta->>'pages')::int > 50;

\echo '--- Q4: full-text search on title ---'
SELECT title FROM notes
WHERE to_tsvector('english', title) @@ plainto_tsquery('english', 'vector search');
