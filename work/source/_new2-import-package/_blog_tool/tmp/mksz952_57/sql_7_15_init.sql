-- 课程 7-15：JPA save 带主键 -> UPDATE WHERE id 语义验证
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

INSERT INTO lost_register (username, phone, lost_name, lost_type)
VALUES ('张三', '13851881808', '钱包', 'LV牌子');
