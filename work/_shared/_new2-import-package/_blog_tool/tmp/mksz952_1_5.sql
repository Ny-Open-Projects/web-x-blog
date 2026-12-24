-- 向量数据库应用场景流程全链路演示（PostgreSQL 16 实测）
-- Split（段落表）→ Embeddings（3 维玩具向量）→ TOPN 相似检索 → Prompt 组装

DROP TABLE IF EXISTS kb_paragraph;

CREATE TABLE kb_paragraph (
    id        serial PRIMARY KEY,
    doc_title text     NOT NULL,
    content   text     NOT NULL,
    embedding float8[] NOT NULL
);

-- 模拟 Split：企业文档切分出的段落；embedding 列模拟 Embeddings 向量化结果
INSERT INTO kb_paragraph (doc_title, content, embedding) VALUES
('桥梁设计规范', '桥梁建设需先明确车道数与跨径长度',         ARRAY[0.9, 0.2, 0.1]),
('桥梁设计规范', '主桥跨径超过800米时应进行风洞试验',         ARRAY[0.8, 0.3, 0.2]),
('预算编制手册', '预算按人工、材料、机械三项分别估算',         ARRAY[0.1, 0.6, 0.8]),
('预算编制手册', '跨径每增加100米，预算系数上调0.15',          ARRAY[0.2, 0.5, 0.9]),
('项目管理制度', '单项合同额超过1亿元需成立专项小组',          ARRAY[0.3, 0.7, 0.4]);

-- 用户问题「已知桥长、宽度和车道数，怎么建桥并估预算」
-- 问题先被 Embeddings 转成向量（此处用常量数组模拟），再在库中做 TOPN 检索
DROP TABLE IF EXISTS topn;
CREATE TEMP TABLE topn AS
WITH q AS (
    SELECT ARRAY[0.85, 0.35, 0.5]::float8[] AS qvec
),
scored AS (
    SELECT p.doc_title, p.content,
           (SELECT sum(p.embedding[i] * q.qvec[i])
              FROM generate_series(1, 3) AS t(i)) AS dot,
           (SELECT sum(p.embedding[i] * p.embedding[i])
              FROM generate_series(1, 3) AS t(i)) AS nd,
           (SELECT sum(q.qvec[i] * q.qvec[i])
              FROM generate_series(1, 3) AS t(i)) AS nq
    FROM kb_paragraph p CROSS JOIN q
)
SELECT doc_title, content,
       round((dot / (sqrt(nd) * sqrt(nq)))::numeric, 4) AS score
FROM scored
ORDER BY score DESC
LIMIT 3;

-- 查看一：TOPN 检索得分
SELECT doc_title, content, score
FROM topn
ORDER BY score DESC;

-- 查看二：TOPN 段落 + 用户问题组装成最终提示词
SELECT '【用户问题】' || chr(10)
       || '已知桥长、宽度和车道数，请给出设计要点与预算编制依据。' || chr(10) || chr(10)
       || '【参考资料 TOP3】' || chr(10)
       || string_agg('(' || doc_title || ') ' || content, chr(10) ORDER BY score DESC) AS final_prompt
FROM topn;
