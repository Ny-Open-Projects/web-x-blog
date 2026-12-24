DELETE FROM chat_history WHERE session_id = '222';
SELECT session_id, COUNT(*) AS cnt FROM chat_history GROUP BY session_id;
SELECT id, session_id, role, content FROM chat_history WHERE session_id = '111' ORDER BY id DESC LIMIT 2 OFFSET 0;
