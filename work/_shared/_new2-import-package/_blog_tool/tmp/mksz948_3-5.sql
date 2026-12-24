-- 数据库名含连字符，必须用反引号包裹
CREATE DATABASE IF NOT EXISTS `springai-items-mcp` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `springai-items-mcp`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `product`;
CREATE TABLE `product` (
  `product_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品编号',
  `product_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品名称',
  `brand` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '品牌',
  `price` int NOT NULL COMMENT '销售价格(单位:分)',
  `stock` int unsigned NOT NULL DEFAULT '0' COMMENT '库存数量',
  `description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '商品简介',
  `status` int NOT NULL DEFAULT '1' COMMENT '状态(0-下架 1-上架 2-预售)',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`product_id`),
  KEY `idx_product_name` (`product_name`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='商品表';

SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO product (product_id, product_name, brand, price, stock, status)
VALUES ('260407879212', '鞋子', '耐克', 39900, 2, 1),
       ('348470117405', '鞋子', '耐克', 12900, 5, 2),
       ('481523069001', '羽绒服', '优衣库', 49900, 10, 1);

-- 模拟后续 MCP 场景的三类条件查询
-- 1) 按商品名称查询
SELECT product_id, product_name, brand, price, stock, status FROM product WHERE product_name = '鞋子';
-- 2) 按品牌 + 价格区间（"不高于 500 元" -> price <= 50000 分）
SELECT product_id, product_name, brand, price, status FROM product WHERE brand = '优衣库' AND price <= 50000;
-- 3) 按状态枚举（"正在预售的商品" -> status = 2）
SELECT product_id, product_name, brand, price, stock FROM product WHERE status = 2;
