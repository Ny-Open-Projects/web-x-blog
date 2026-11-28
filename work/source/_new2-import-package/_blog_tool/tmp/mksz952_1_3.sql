-- 企业知识库（向量数据库）的检索雏形：文档表 + 向量列 + 余弦相似度检索
-- 真实系统的 embedding 是 1024/1536 维，此处用 3 维玩具向量演示机制

DROP TABLE IF EXISTS kb_document;

CREATE TABLE kb_document (
    id        serial PRIMARY KEY,
    title     text      NOT NULL,
    content   text      NOT NULL,
    embedding float8[]  NOT NULL
);

INSERT INTO kb_document (title, content, embedding) VALUES
('桥梁设计规范摘要', '桥梁荷载设计标准与安全系数要求', ARRAY[0.9, 0.1, 0.2]),
('铁路施工合同条款', '某铁路项目施工合同付款条款',     ARRAY[0.2, 0.8, 0.3]),
('办公楼装修合同',   '办公楼装修工程合同与验收标准',   ARRAY[0.1, 0.7, 0.9]);

-- 用户问题「桥梁的荷载安全要求」先被 embedding 模型转成向量，
-- 再与库中每条文档向量逐一计算余弦相似度，取 TopK 作为上下文
WITH q AS (
    SELECT ARRAY[0.85, 0.15, 0.25]::float8[] AS qvec
),
scored AS (
    SELECT
        d.title,
        (SELECT sum(d.embedding[i] * q.qvec[i])
           FROM generate_series(1, 3) AS t(i)) AS dot,
        (SELECT sum(d.embedding[i] * d.embedding[i])
           FROM generate_series(1, 3) AS t(i)) AS norm_doc,
        (SELECT sum(q.qvec[i] * q.qvec[i])
           FROM generate_series(1, 3) AS t(i)) AS norm_q
    FROM kb_document d CROSS JOIN q
)
SELECT title,
       round((dot / (sqrt(norm_doc) * sqrt(norm_q)))::numeric, 4) AS cosine_similarity
FROM scored
ORDER BY cosine_similarity DESC
LIMIT 2;
