---
disableNunjucks: true
title: "Spring Boot 3 集成 MyBatis-Plus：四件套、@TableId 主键策略与字符集暗坑"
date: 2026-11-23 10:52:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring Boot 3 集成 MyBatis-Plus：四件套、@TableId 主键策略与字符集暗坑

第 10 章的目标是让大模型通过 MCP 工具直接操作数据库，增删改查商品信息。动手之前先打持久层地基：本章第一节课把 **MyBatis-Plus** 集成进 mcp-server 模块。本节覆盖四件套（实体、Mapper、XML、@MapperScan）与数据源配置，并留下两处非常有价值的实测记录：**实体不标 @TableId 时 insert 直接报错**（MyBatis-Plus 主键策略的经典坑），以及**初始化脚本不带 SET NAMES 导致的字符集双重编码**（mysql 命令行完美显示、JDBC 读出来却是乱码的诡异现场）。两个坑都在 mysql:8.0 一次性容器里真实踩过、真实修复。

## 一、依赖：mybatis-spring 版本冲突的排除术

集成持久层前先交代验证基座：MySQL 用官方 `mysql:8.0` 镜像的一次性容器（挂载初始化脚本建库建表、预置两条商品数据），应用与数据库同处一个 Docker 网络内直连，容器用完即删，不占常驻端口。

MyBatis-Plus 相关一共三个坐标（来源：仓库 `mcp-server/pom.xml`）：

```xml
<!-- 数据库 MySql 的坐标 -->
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <version>8.0.33</version>
</dependency>

<!-- MyBatis-Plus 的坐标 -->
<dependency>
    <groupId>com.baomidou</groupId>
    <artifactId>mybatis-plus-boot-starter</artifactId>
    <version>3.5.10.1</version>
    <exclusions>
        <exclusion>
            <groupId>org.mybatis</groupId>
            <artifactId>mybatis-spring</artifactId>
        </exclusion>
    </exclusions>
</dependency>
<dependency>
    <groupId>org.mybatis</groupId>
    <artifactId>mybatis-spring</artifactId>
    <version>3.0.4</version>
</dependency>
```

中间那个 `exclusions` 是课程的明确提醒：**mybatis-plus-boot-starter 3.5.10.1 内置的 mybatis-spring 版本与 Spring Boot 3 存在兼容问题**，所以要把它排除掉，再单独引入升级到 3.0.4 的 mybatis-spring 整合包，这是 Spring Boot 3 + MyBatis-Plus 组合的高频冲突点。如果你用的版本组合已经官方适配，则无需排除。

## 二、数据源与 HikariCP：Spring Boot 默认的「光」

数据源配置（来源：仓库 `application.yml`，host 换成你自己的数据库地址）：

```yaml
spring:
  datasource: # 数据源的相关配置
    type: com.zaxxer.hikari.HikariDataSource      # Spring Boot 默认数据源
    driver-class-name: com.mysql.cj.jdbc.Driver
    url: jdbc:mysql://127.0.0.1:3306/springai-items-mcp?useUnicode=true&characterEncoding=UTF-8&autoReconnect=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
    username: root
    password: root
    hikari:
      pool-name: DataSourceHikariCP
      connection-timeout: 30000      # 等待分配连接的最大时间（毫秒）
      minimum-idle: 5                # 最小空闲连接数
      maximum-pool-size: 20          # 最大连接数
      auto-commit: true
      idle-timeout: 600000           # 空闲连接释放时长（毫秒）
      max-lifetime: 18000000         # 连接最大存活时长（毫秒）
      connection-test-query: SELECT 1
```

HikariCP 是 Spring Boot 2 起的默认数据源，名字取自日语「光」——快。URL 参数逐个认识：`useUnicode=true&characterEncoding=UTF-8` 管中文；`useSSL=false` 本地开发关掉证书校验；`allowPublicKeyRetrieval=true` 是 MySQL 8 用 caching_sha2_password 认证时首次连接取公钥的必需项，缺了会报「Public Key Retrieval is not allowed」；`serverTimezone=UTC` 统一时区。连接池各参数保持课程默认即可。MyBatis-Plus 侧三行配置（来源：仓库 `application.yml`）：`log-impl: StdOutImpl` 把 SQL 打到控制台、`id-type: assign_id` 主键用雪花 ID（主键策略还有 auto 自增、uuid 等可选，雪花 ID 分布式友好，是 3.5.x 的默认值，显式写出更醒目）、`update-strategy: not_empty` 只更新非空字段、`mapper-locations: classpath*:/mappers/*.xml` 指向 XML 目录。

## 三、四件套：实体、Mapper、XML、@MapperScan

**实体**（来源：仓库 `pojo/Product.java`，最终版含本节实测补充的 @TableId）：

```java
@Data
@ToString
public class Product {

    @TableId(value = "product_id", type = IdType.ASSIGN_ID)
    private String productId;

    private String productName;
    private String brand;
    private String description;

    private Integer price;
    private Integer stock;
    private Integer status;

    private LocalDateTime createTime;
    private LocalDateTime updateTime;
}
```

**Mapper 接口**：继承 BaseMapper，一行搞定通用 CRUD（来源：仓库 `mapper/ProductMapper.java`）：

```java
public interface ProductMapper extends BaseMapper<Product> {
}
```

BaseMapper 内置 insert/deleteById/updateById/selectById 等全套方法，不写 SQL 就能用实体对象操作表。**XML 映射**（来源：仓库 `resources/mappers/ProductMapper.xml`）负责数据库列与 Java 属性的映射：

```xml
<mapper namespace="com.itzixi.mapper.ProductMapper">
    <resultMap id="BaseResultMap" type="com.itzixi.pojo.Product">
        <id column="product_id" property="productId" />
        <result column="product_name" property="productName" />
        <result column="brand" property="brand" />
        <result column="description" property="description" />
        <result column="price" property="price" />
        <result column="stock" property="stock" />
        <result column="status" property="status" />
        <result column="create_time" property="createTime" />
        <result column="update_time" property="updateTime" />
    </resultMap>
</mapper>
```

`column` 是数据库字段、`property` 是实体属性，**两侧大小写必须完全一致**，写完在 IDEA 里点 namespace/类型能跳转即配置无误。最后在启动类上**@MapperScan(「com.itzixi.mapper」)**：Spring 的扫描机制把 mapper 包下的接口注册进容器，包名与实际包名务必一致，否则扫描不到。

## 四、实测：mysql 容器建库 + BaseMapper 真实增查

验证环境：mysql:8.0 一次性容器（挂载初始化 SQL：建库 `springai-items-mcp`、建 product 表、预置两条商品），应用经 Docker 网络连接（maven 容器构建成功）。表结构与 3-5 节的商品表一致：`product_id` varchar 主键 + 8 个字段。

**实测一（失败记录）：不标 @TableId 会怎样？** 第一版实体照仓库初始形态写（无注解），插入时应用直接 500，真实错误输出：

```text
### Error updating database.  Cause: java.sql.SQLException:
    Field 'product_id' doesn't have a default value
### SQL: INSERT INTO product ( product_name, brand, description,
        price, stock, status, create_time, update_time ) VALUES ( ?, ?, ?, ?, ?, ?, ?, ? )
```

原因一目了然：生成的 INSERT **根本没有 product_id 这一列**：MyBatis-Plus 默认只把名为 `id` 的字段（或标注 @TableId 的字段）当作主键，`productId` 没被认出来，主键策略（雪花 ID）无从生效，字段又是 null，列被剔除后撞上「主键无默认值」。补上 `@TableId(value = "product_id", type = IdType.ASSIGN_ID)` 后，同一份插入代码立刻成功——这就是 id-type 配置真正生效的前提：**先让框架知道谁是主键**。

**实测二（成功）：插入与查询**。通过 BaseMapper 插入「阳山水蜜桃」，真实响应：

```json
{"generatedProductId": "2124001747278561281", "rows": 1}
```

`rows: 1` 是受影响行数，`generatedProductId` 是 **ASSIGN_ID 生成的雪花 ID 回填到实体**的值（19 位数字字符串）。随后 `selectList(null)` 查全表：

```json
[{"productId": "2124001747278561281", "productName": "阳山水蜜桃", "brand": "阳山", ...},
 {"productId": "p-1001", "productName": "无锡酱排骨", "brand": "老三样", ...},
 {"productId": "p-1002", "productName": "太湖翠竹", "brand": "茶语", ...}]
```

预置数据与新插入数据并存，中文全部正常，BaseMapper 的「零 SQL 增查」成立。

**实测三（bonus）：字符集暗坑，CLI 正常、JDBC 乱码。** 第一轮验证时查询结果全是 `æ— é¡` 式乱码，但 `docker exec` 里的 mysql 命令行却显示正常，极具迷惑性。用 HEX 对比抓出真相：初始化 SQL 未声明字符集，mysql 客户端默认以 **latin1** 执行脚本，UTF-8 中文被当作 latin1 字符**二次编码**入库（`无锡` 的 6 个 UTF-8 字节变成 6 个 latin1 「字符」再转 utf8mb4 存储）；命令行恰好也用 latin1 回读，把错误字节原样吐回终端，反而「看起来正确」；JDBC 以 utf8mb4 连接，才把双重编码暴露出来。修复是在初始化脚本顶部加 `SET NAMES utf8mb4;`，重建容器后 `HEX(product_name)` 返回 `E697A0...`，正是「无锡」的原始 UTF-8 字节，数据落对了。

## 小结

- Spring Boot 3 + MyBatis-Plus 3.5.10.1 需排除内置 mybatis-spring 并补 3.0.4，这是本组合最高频的版本冲突。
- 数据源默认 HikariCP；JDBC URL 的 useSSL=false、allowPublicKeyRetrieval=true、serverTimezone 是本地开发三件套参数。
- 四件套缺一不可：实体（映射列）、Mapper（extends BaseMapper）、XML（BaseResultMap 的 column/property 大小写一致）、@MapperScan（包名精确）。
- 主键策略要「两层配齐」：全局 `id-type: assign_id` + 实体字段 `@TableId`，实测证明只配全局、不标 @TableId 时 insert 会因主键列缺失直接报错；配齐后雪花 ID 自动生成并回填实体。
- 初始化脚本的字符集暗坑：不带 `SET NAMES utf8mb4` 时 UTF-8 中文被 latin1 双重编码入库，且 mysql 命令行会掩盖问题，HEX 查字节是终极排障手段。
- 地基完成，下一节让模型通过 MCP 工具对这张 product 表发起真实的增删改查。
