-- 课程 7-16：登记修改端到端验收（课程同款剧本）
CREATE DATABASE IF NOT EXISTS lostfound DEFAULT CHARACTER SET utf8mb4;
USE lostfound;

CREATE TABLE IF NOT EXISTS lost_register (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    username     VARCHAR(100)  NOT NULL,
    phone        VARCHAR(100)  NOT NULL,
    lost_name    VARCHAR(255)  NOT NULL,
    lost_type    VARCHAR(255)  NULL
) ENGINE=InnoDB;

-- 会话A：张三完成首次登记（finish=true 落库）
INSERT INTO lost_register (username, phone, lost_name, lost_type)
VALUES ('张三', '13851881808', '钱包', '白色钱包');
