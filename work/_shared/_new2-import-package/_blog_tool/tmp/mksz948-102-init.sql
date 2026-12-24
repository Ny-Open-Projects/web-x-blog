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
