-- 分页查询等价 SQL：findBySessionId("111", page0 size2, 按 id 倒序)
SELECT COUNT(*) AS total FROM chat_history WHERE session_id = '111';
SELECT id, session_id, role, content FROM chat_history WHERE session_id = '111' ORDER BY id DESC LIMIT 2 OFFSET 0;
-- 派生删除等价 SQL 前置：全表分布
SELECT session_id, COUNT(*) AS cnt FROM chat_history GROUP BY session_id;
