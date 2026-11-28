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
VALUES ('1001', 'Ultraboost 跑鞋', '阿迪', 'Boost 缓震跑鞋', 1999, 50, 2, '2026-11-21 11:00:00', '2026-11-21 11:00:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('886407673312', '耐克飞人篮球鞋', '耐克', '实战缓震篮球鞋', 299, 100, 2, '2026-11-21 12:00:00', '2026-11-21 12:00:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('518812030015', '亚瑟士跑鞋', 'ASICS', '非常柔软舒适的慢跑鞋', 1299, 200, 1, '2026-11-21 12:05:00', '2026-11-21 12:05:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('233117904456', 'New Balance 574', 'New Balance', '复古休闲慢跑鞋', 769, 150, 1, '2026-11-21 12:10:00', '2026-11-21 12:10:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('452011993001', '耐克速干帽', '耐克', '轻量速干运动帽', 99, 299, 2, '2026-11-21 12:15:00', '2026-11-21 12:15:00');

INSERT INTO `product` (`product_id`, `product_name`, `brand`, `description`, `price`, `stock`, `status`, `create_time`, `update_time`)
VALUES ('776655443322', '创世神机箱', '败家之眼', '旗舰水冷全塔机箱', 2999, 2000, 1, '2026-11-21 12:20:00', '2026-11-21 12:20:00');
