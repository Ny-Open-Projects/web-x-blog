-- 失物招领智能助手：三张核心表的建库脚本（课程 7-1 演示配套）
CREATE DATABASE IF NOT EXISTS lostfound DEFAULT CHARACTER SET utf8mb4;
USE lostfound;

-- 丢失登记表
CREATE TABLE lost_register (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    username     VARCHAR(64)  NOT NULL COMMENT '丢失人姓名',
    phone        VARCHAR(32)  NOT NULL COMMENT '丢失人手机号',
    lost_name    VARCHAR(128) NOT NULL COMMENT '丢失物品名称',
    lost_type    VARCHAR(128) NULL COMMENT '物品特征类型'
) ENGINE=InnoDB;

-- 捡到物品登记表（与丢失表同构）
CREATE TABLE found_register (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    username     VARCHAR(64)  NOT NULL COMMENT '拾到人姓名',
    phone        VARCHAR(32)  NOT NULL COMMENT '拾到人手机号',
    found_name   VARCHAR(128) NOT NULL COMMENT '捡到物品名称',
    found_type   VARCHAR(128) NULL COMMENT '物品特征类型'
) ENGINE=InnoDB;

-- 会话记忆持久化表
CREATE TABLE chat_history (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    session_id   VARCHAR(64) NOT NULL COMMENT '会话ID（用户ID）',
    role         VARCHAR(16) NOT NULL COMMENT '角色：user / assistant',
    content      TEXT NOT NULL COMMENT '消息内容'
) ENGINE=InnoDB;

-- 课程演示的样例数据
INSERT INTO lost_register (username, phone, lost_name, lost_type)
VALUES ('张三', '13961289321', '钱包', '白色');

INSERT INTO found_register (username, phone, found_name, found_type)
VALUES ('李四', '13961289999', '钱包', '白色');

-- 课程演示中的两条典型操作
UPDATE lost_register SET lost_name = '白色的LV牌子的钱包' WHERE username = '张三';

INSERT INTO chat_history (session_id, role, content) VALUES
('111', 'user',      '你是谁'),
('111', 'assistant', '我是失物招领智能小助手，可以帮你登记丢失或捡到的物品'),
('111', 'user',      '张三，手机号为：13961289321，丢失了一个白色钱包'),
('111', 'assistant', '已为您登记丢失物品：钱包，请补充物品特征以便招领'),
('111', 'user',      '白色的LV牌子的钱包'),
('111', 'assistant', '已更新登记信息为白色的LV牌子的钱包');
