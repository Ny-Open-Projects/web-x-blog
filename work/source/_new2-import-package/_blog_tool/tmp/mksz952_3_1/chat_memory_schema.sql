-- 聊天记忆的持久化表设计：一行 = 一条 ChatMessage
CREATE TABLE chat_memory_message (
    id          BIGSERIAL PRIMARY KEY,
    memory_id   VARCHAR(64)  NOT NULL,
    type        VARCHAR(32)  NOT NULL,
    content     TEXT         NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_chat_memory_mid ON chat_memory_message(memory_id);

INSERT INTO chat_memory_message (memory_id, type, content) VALUES
 ('user:1001:session:1', 'USER', '我是玄参'),
 ('user:1001:session:1', 'AI',   '你好，玄参！很高兴认识你。'),
 ('user:1001:session:1', 'USER', '你知道我是谁吗？'),
 ('user:1001:session:1', 'AI',   '你是玄参，38岁，网络安全工程师。'),
 ('user:1002:session:1', 'USER', '推荐一台5000元以内的笔记本'),
 ('user:1002:session:1', 'AI',   '好的，为您推荐以下三款...');

-- 对应 ChatMemoryStore.getMessages：读回一个会话的完整历史
SELECT type, content, created_at
FROM chat_memory_message
WHERE memory_id = 'user:1001:session:1'
ORDER BY id;

-- 对应统计分析诉求：按用户统计消息条数
SELECT split_part(memory_id, ':', 2) AS user_id, count(*) AS message_count
FROM chat_memory_message
GROUP BY split_part(memory_id, ':', 2)
ORDER BY user_id;

-- 对应按时间范围查询：最近活跃的会话
SELECT memory_id, max(created_at) AS last_active, count(*) AS messages
FROM chat_memory_message
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
GROUP BY memory_id
ORDER BY last_active DESC;
