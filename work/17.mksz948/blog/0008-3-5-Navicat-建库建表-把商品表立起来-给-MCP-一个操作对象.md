---
disableNunjucks: true
title: "Navicat 建库建表：把商品表立起来，给 MCP 一个操作对象"
date: 2026-11-23 09:14:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Navicat 建库建表：把商品表立起来，给 MCP 一个操作对象

上一课用 Docker 把 MySQL 跑了起来，这一课补上两件事：给数据库接一个可视化的操作界面（Navicat），并建出课程的核心数据资产：商品表。这张表看起来平平无奇，却是后续「MCP 数据库工具」章节的主角：大模型将把「查一下耐克不高于 500 元的商品」这类自然语言，翻译成对它的查询。读完这篇，你会理解表结构每一处设计为什么这么定，以及它们如何为「让 AI 操作数据库」提前铺路。

## Navicat：不只连 MySQL 的可视化工具

命令行能操作数据库，但日常开发中一个趁手的可视化工具能省一半力气。课程使用 Navicat，它的第一特点是「全」：连接向导里支持的数据库远不止 MySQL，Oracle、PostgreSQL、SQL Server 等主流关系库都在列；除了本地数据库，还内置了云厂商的连接入口：阿里云、腾讯云、华为云，甚至 AWS，填好实例信息就能直连。

连接本地 MySQL 的参数只有四项：连接名（随意，如「MySQL9」）、主机（本机填 localhost；数据库部署在局域网其他机器时填那台机器的内网 IP）、端口（上一课映射的宿主机端口，课程里是 5506）、账号密码（root/root）。点击「测试连接」成功后，Navicat 还会如实报告对端版本号（9.3.0），这本身就是一次连接正确性的佐证：连错端口或密码错误会在这里直接暴露。

## 建库：名字、字符集、排序规则

新建数据库时有两个决定必须显式做出：

- **数据库名**：课程定名 `springai-items-mcp`，名字里写明用途，这张库服务于 MCP 商品工具（items 即商品）。注意名字里带连字符时，SQL 里必须用反引号包裹 `` `springai-items-mcp` ``，否则 MySQL 会把连字符当减号解析报错。
- **字符集与排序规则**：选 `utf8mb4` 与 `utf8mb4_unicode_ci`。MySQL 的 `utf8` 是个历史遗留的「半成品」实现，最多三字节，装不下 emoji 这类四字节字符；`utf8mb4` 才是完整的 UTF-8。排序规则里的 `ci` 表示 case insensitive（大小写不敏感），配合 `_unicode_ci` 让多语言字符串比较更合理；如果业务需要精确区分大小写的比对，则要选 `_bin` 结尾的二进制排序规则。这两项与上一课启动容器时的服务器级参数保持一致，属于「库级再确认」。

## 建表：跑一份现成的建表 SQL

在 Navicat 中新建查询、粘贴建表脚本、运行，product 表即创建完成。完整脚本如下（来源：SpringAI-MCP-RAG-Dev/课程文件/02. 第二章/数据库建表SQL.md，含课程演示中的两个二级索引）：

```sql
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
```

脚本开头两行有讲究：`SET NAMES utf8mb4` 声明客户端本次会话的字符集，避免中文注释或数据被错误转码；`SET FOREIGN_KEY_CHECKS = 0` 暂时关闭外键检查，配合 `DROP TABLE IF EXISTS` 让脚本可以反复重跑（有外键引用时删表会被拦下）。

这张表的设计处处为后续章节埋了伏笔：

```mermaid
erDiagram
    PRODUCT {
        varchar product_id PK "商品编号 主键"
        varchar product_name "商品名称"
        varchar brand "品牌"
        int price "销售价格 单位分"
        int stock "库存数量 无符号"
        varchar description "商品简介 唯一可空字段"
        int status "0下架 1上架 2预售"
        datetime create_time "创建时间 自动填充"
        datetime update_time "更新时间 自动维护"
    }
```

- **主键用 varchar 而非自增 int**：`product_id` 是业务编号（如 `260407879212`），不暴露自增规律；
- **价格用「分」存储**：金额避免浮点误差的常见做法，399 元存成 39900；
- **status 用整型枚举 0/1/2**：对应下架、上架、预售，后续章节要让大模型把「正在预售」这类自然语言映射回数字枚举，这一列就是转换的终点；
- **description 是全表唯一可空字段**：其余全为 NOT NULL；
- **时间字段交给数据库**：`CURRENT_TIMESTAMP` 自动填充，`ON UPDATE CURRENT_TIMESTAMP` 让更新时间随行更新，应用层无需操心；
- **两个二级索引** `idx_product_name`、`idx_status`：按名称查商品、按状态过滤是未来最高频的两种查询，索引让它们不必全表扫描。

## 实测：三类条件查询，预演未来的 MCP 场景

建表并插入样例数据后（手写 INSERT，或用 Navicat 的导入向导从 Excel/CSV 灌入都行），用三条查询模拟后续 MCP 工具要处理的典型请求。本机在一次性 mysql:8.0 容器中执行上述完整脚本与查询，真实输出如下：

```sql
INSERT INTO product (product_id, product_name, brand, price, stock, status)
VALUES ('260407879212', '鞋子', '耐克', 39900, 2, 1),
       ('348470117405', '鞋子', '耐克', 12900, 5, 2),
       ('481523069001', '羽绒服', '优衣库', 49900, 10, 1);

-- 1) 按商品名称查询："有哪些鞋子"
SELECT product_id, product_name, brand, price, stock, status FROM product WHERE product_name = '鞋子';
-- 2) 品牌 + 价格区间："优衣库不高于 500 元的商品"（500 元 = 50000 分）
SELECT product_id, product_name, brand, price, status FROM product WHERE brand = '优衣库' AND price <= 50000;
-- 3) 状态枚举："正在预售的商品"
SELECT product_id, product_name, brand, price, stock FROM product WHERE status = 2;
```

```text
-- 查询 1
+--------------+--------------+--------+-------+-------+--------+
| product_id   | product_name | brand  | price | stock | status |
+--------------+--------------+--------+-------+-------+--------+
| 260407879212 | 鞋子         | 耐克   | 39900 |     2 |      1 |
| 348470117405 | 鞋子         | 耐克   | 12900 |     5 |      2 |
+--------------+--------------+--------+-------+-------+--------+
-- 查询 2
+--------------+--------------+-----------+-------+--------+
| product_id   | product_name | brand     | price | status |
+--------------+--------------+-----------+-------+--------+
| 481523069001 | 羽绒服       | 优衣库    | 49900 |      1 |
+--------------+--------------+-----------+-------+--------+
-- 查询 3
+--------------+--------------+--------+-------+-------+
| product_id   | product_name | brand  | price | stock |
+--------------+--------------+--------+-------+-------+
| 348470117405 | 鞋子         | 耐克   | 12900 |     5 |
+--------------+--------------+--------+-------+-------+
```

三条查询分别命中了名称、品牌加价格区间、状态枚举三种条件，结果符合预期。注意查询 2 的「不高于 500 元」在 SQL 里落成了 `price <= 50000`，单位换算（元到分）正是后续要让大模型自动完成的处理之一。

## 这张表的未来：自然语言到 SQL 的桥梁

课程后续会用大模型把用户的自然语言描述转换为对这张表的操作：按编号查、按名称查、按品牌查、按价格查（大于等于、小于、不高于、不低于这类区间判断）、按库存查，以及把「上架」「预售」等描述转换成 status 的枚举值再拼装查询条件。表结构越清晰、注释越完整，大模型理解并生成正确查询的把握就越大——`COMMENT` 里的每个汉字，都是在给未来的 AI 写说明书。

## 小结

- Navicat 连接四要素：名称、主机（本地或内网 IP）、映射端口、账号密码；测试连接成功即打通，版本号会如实回显。
- 建库必选 utf8mb4 + utf8mb4_unicode_ci；带连字符的库名要用反引号。
- 商品表设计要点：varchar 业务主键、价格以分存储、status 整型枚举、时间字段数据库自动维护、名称与状态建二级索引。
- 脚本可重跑靠 `DROP TABLE IF EXISTS` + 关闭外键检查；`SET NAMES utf8mb4` 保证会话字符集正确。
- 三类条件查询（名称 / 品牌加价格区间 / 状态枚举）实测通过，它们就是后续 MCP 数据库工具要自动生成的查询形态。
