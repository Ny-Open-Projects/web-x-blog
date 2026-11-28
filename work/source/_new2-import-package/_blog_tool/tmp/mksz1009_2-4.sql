-- Lesson 2-4 demo: what extensions ship with stock PostgreSQL 16
SELECT count(*) AS available_extensions
FROM pg_available_extensions;

SELECT name, default_version, comment
FROM pg_available_extensions
WHERE name IN ('plpgsql', 'pgcrypto', 'pg_stat_statements', 'postgis', 'pgvector')
ORDER BY name;
