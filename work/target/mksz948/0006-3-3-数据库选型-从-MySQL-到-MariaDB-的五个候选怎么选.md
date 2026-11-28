---
disableNunjucks: true
title: "数据库选型：从 MySQL 到 MariaDB 的五个候选怎么选"
date: 2026-11-23 09:10:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 数据库选型：从 MySQL 到 MariaDB 的五个候选怎么选

技术选型很少出现在代码里，却决定项目未来几年的运维成本。这一课把常见的关系型数据库候选摆上桌面逐一分析：MySQL、MariaDB、Oracle、PostgreSQL、SQL Server，各自适合什么场景、有哪些历史包袱，最后课程选定 MySQL 8 作为项目数据库。读完这篇，你会拿到一张选型地图，还会看到一个有趣的事实：MariaDB 可以零成本替换 MySQL，同一份 SQL 已在两个数据库上做了实测验证。

## 五个候选，一张地图

```mermaid
flowchart TB
    Choice["关系型数据库选型"]
    Choice --> M["MySQL 5 / 8<br/>互联网主流，课程采用"]
    Choice --> MD["MariaDB<br/>MySQL 同源分支，可无缝替换"]
    Choice --> O["Oracle<br/>商业收费，传统与政企场景"]
    Choice --> PG["PostgreSQL<br/>功能强大，国内互联网使用较少"]
    Choice --> SS["SQL Server<br/>微软生态，.NET 与桌面应用"]
```

## 主力选手：MySQL 5 与 MySQL 8

MySQL 是当下互联网行业的默认选项，绝大多数大厂和中小公司的项目都建在它上面。版本线上有两个常用节点：**MySQL 5** 是经典版本，大量存量老项目（甚至部分新项目）仍跑在 5.x 上；**MySQL 8** 是目前的最新大版本，功能与性能都有实质提升：默认字符集直接换成 utf8mb4（5.x 默认是 latin1），中文与 emoji 字符不再需要手动指定；引入窗口函数、CTE（`WITH` 子句）等现代 SQL 能力；DDL 支持原子操作，建表中途失败不再留下半残表。有一个兼容坑值得留意：8.0 的默认认证插件换成了 caching_sha2_password，老版本的 JDBC 驱动可能连不上，要么升级驱动，要么把账号改回 mysql_native_password。课程选择 MySQL 8，新项目没有理由主动背上旧版本的技术债。

## 备胎变主力：MariaDB 与 MySQL 的血缘

MariaDB（海豹 Logo）和 MySQL（海豚 Logo）长得像不是巧合，它们出自同一作者之手。历史渊源是理解这对「双胞胎」的关键：MySQL 早期完全开源，后来被 Oracle 收购。结合 Java/JDK 高版本商业化收费的先例，社区自然产生担忧：MySQL 会不会有一天闭源或者向开发者收费？出于这种风险预判，MySQL 的原作者另立分支，创建了 MariaDB。

这个「备份方案」有两个实打实的优点：

- **零成本切换**：MariaDB 与 MySQL 高度兼容，从 MySQL 迁移几乎不需要改代码，甚至可以直接覆盖安装替换掉 MySQL。课程作者早期就做过这样的整体迁移。
- **高并发下的稳定性**：实际项目中当并发量上来之后，MySQL 的性能曲线在某些场景下会出现波动，而同等环境与压力下 MariaDB 表现得相当平稳。

维基百科、谷歌等国外组织已逐步采用 MariaDB，国内也有公司把存量项目迁移过去，一些新项目直接从 MariaDB 起步。课程作者本机装的是 MariaDB，虚拟机和 Docker 里跑 MySQL 8，两套都在用。对 MySQL 8 已经很熟的读者，把本项目换成 MariaDB 也完全可行。

## 付费买安心：Oracle

Oracle（甲骨文）体量大、功能强，但商业授权费用高昂，且每年的服务费不菲，换来的是顶级的售后服务与技术支持。它的主场在互联网之外：传统软件、单租户系统，以及大量政企单位。一个典型画像：工商局、派出所这类项目体量不大，却坚持把底层数据库放在 Oracle 上，原因只有一个词：稳定。面向公众服务的系统不允许出事故，愿意为「出事有人兜底」付费，这就是 Oracle 的生存逻辑。

## 两位配角：PostgreSQL 与 SQL Server

**PostgreSQL**（大象 Logo）同样非常优秀，功能全面、标准遵循度高，国外有不少公司在用；但在国内互联网企业中渗透率不高。一个真实的使用经历：十年前做项目时曾考虑并实际使用过 PostgreSQL，中途切换回了 MySQL。它不是不好，而是生态习惯让它在 Java 互联网项目里相对小众。

**SQL Server** 是微软旗下的产品，可以看作 Java 老一辈的「启蒙数据库」：在 MySQL 还没流行起来的年代，学 Java 用的就是它。它的主场很明确：桌面应用开发（Java 或 .NET 皆可）、轻量级小型传统项目，以及微软系技术栈（ASP.NET、WinForm、C#）。如今的 Java 后端项目几乎不会再选它，但知道它的生态位仍有价值，碰到微软系团队对接时你会知道对方为什么离不开它。

## 实测：同一份 SQL，MySQL 8 与 MariaDB 通用

「零成本切换」是本课最有实操价值的结论，值得验证。取课程配套工程的商品表建表语句与演示数据（来源：SpringAI-MCP-RAG-Dev/课程文件/02. 第二章/数据库建表SQL.md，与商品功能演示一节所用相同），在两个一次性容器里分别执行同一份 SQL：MySQL 8.0.46 与 MariaDB 11.8.9。

```sql
-- 同一份脚本，分别在 MySQL 8.0 与 MariaDB 11 容器中执行
CREATE DATABASE IF NOT EXISTS blog_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE blog_demo;

CREATE TABLE `product` (
`product_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品编号',
`product_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '商品名称',
`brand` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '品牌',
`price` int NOT NULL COMMENT '销售价格(单位：分)',
`stock` int unsigned NOT NULL DEFAULT '0' COMMENT '库存数量',
`description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '商品简介',
`status` int NOT NULL DEFAULT '1' COMMENT '状态(0-下架 1-上架 2-预售)',
`create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
`update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
PRIMARY KEY (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='商品表';

INSERT INTO product (product_id, product_name, brand, price, stock, description, status)
VALUES ('260407879212', '鞋子', '耐克', 39900, 0, NULL, 1),
       ('348470117405', '鞋子', '耐克', 12900, 2, NULL, 2);

SELECT product_id, product_name, brand, price, stock, status FROM product;
```

两个容器中的实测输出完全一致（各附一条版本号佐证）：

```text
-- MySQL 8.0 容器：SELECT VERSION(); -> 8.0.46
+--------------+--------------+--------+-------+-------+--------+
| product_id   | product_name | brand  | price | stock | status |
+--------------+--------------+--------+-------+-------+--------+
| 260407879212 | 鞋子         | 耐克   | 39900 |     0 |      1 |
| 348470117405 | 鞋子         | 耐克   | 12900 |     2 |      2 |
+--------------+--------------+--------+-------+-------+--------+

-- MariaDB 11 容器：SELECT VERSION(); -> 11.8.9-MariaDB-ubu2404
+--------------+--------------+--------+-------+-------+--------+
| product_id   | product_name | brand  | price | stock | status |
+--------------+--------------+--------+-------+-------+--------+
| 260407879212 | 鞋子         | 耐克   | 39900 |     0 |      1 |
| 348470117405 | 鞋子         | 耐克   | 12900 |     2 |      2 |
+--------------+--------------+--------+-------+-------+--------+
```

建表、插入、查询三类语句在两个数据库上行为完全一致，这就是「直接覆盖安装即可切换」的技术底气。当然，兼容性覆盖的是绝大多数常规用法，MariaDB 独有的特性或极少数方言差异仍需在真实迁移前评估。

## 课程的选择与小结

课程选定 **MySQL 8**：互联网主流、生态成熟、Docker 部署方便，也与后续 MyBatis-Plus、MCP 数据库工具等章节的演示环境保持一致。

- MySQL 8 是新项目的稳妥默认项；MySQL 5 是大量存量项目的现实。
- MariaDB 与 MySQL 同源，作者创建它是为了对冲 Oracle 收购后的闭源收费风险；高并发下表现平稳，维基百科、谷歌都在用，可零成本替换 MySQL。
- Oracle 靠收费与服务取胜，主场是传统企业与政企单位，关键词是「稳定」。
- PostgreSQL 优秀但在国内互联网圈相对小众；SQL Server 服务于微软生态与桌面应用，Java 后端基本不再选用。
- 同一份 SQL 在 MySQL 8 与 MariaDB 11 上的实测输出完全一致，验证了两者的兼容性。
