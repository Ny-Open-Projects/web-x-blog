SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS `springai-items-mcp` DEFAULT CHARACTER SET utf8mb4;
USE `springai-items-mcp`;

CREATE TABLE IF NOT EXISTS `product` (
  `product_id` varchar(64) NOT NULL,
  `product_name` varchar(128) DEFAULT NULL,
  `brand` varchar(64) DEFAULT NULL,
  `description` varchar(512) DEFAULT NULL,
  `price` int DEFAULT NULL,
  `stock` int DEFAULT NULL,
  `status` int DEFAULT NULL,
  `create_time` datetime DEFAULT NULL,
  `update_time` datetime DEFAULT NULL,
  PRIMARY KEY (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('p-1001', '无锡酱排骨', '老三样', '咸甜口味，无锡特产', 4500, 100, 1, '2026-01-01 10:00:00', '2026-01-01 10:00:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('p-1002', '太湖翠竹', '茶语', '明前特级绿茶', 8800, 50, 1, '2026-01-01 10:00:00', '2026-01-01 10:00:00');
