-- 课程 7-13：chat_history 派生查询等价 SQL 验证
CREATE DATABASE IF NOT EXISTS lostfound DEFAULT CHARACTER SET utf8mb4;
USE lostfound;

CREATE TABLE IF NOT EXISTS chat_history (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    session_id   VARCHAR(64) NOT NULL,
    role         VARCHAR(16) NOT NULL,
    content      TEXT NOT NULL
) ENGINE=InnoDB;

INSERT INTO chat_history (session_id, role, content) VALUES
('111', '0', '你好，我叫张三'),
('111', '1', '你好张三！我是失物招领助手'),
('111', '0', '我丢失了一个钱包'),
('111', '1', '已为您登记丢失物品：钱包'),
('222', '0', '我是另一个会话的用户'),
('222', '1', '欢迎！');
