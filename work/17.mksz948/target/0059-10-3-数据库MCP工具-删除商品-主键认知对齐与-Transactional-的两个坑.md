---
disableNunjucks: true
title: "数据库MCP工具：删除商品——主键认知对齐与 @Transactional 的两个坑"
date: 2026-11-23 10:56:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 数据库MCP工具：删除商品——主键认知对齐与 @Transactional 的两个坑

有了创建工具，删除看起来是五分钟的事：一个 `productId` 参数，一行 delete，完事。课程偏偏在这五分钟里踩出了两个含金量很高的坑——**MyBatis-Plus 的 deleteById 并不总认识你的主键**，以及**写操作工具在 SSE 异步调用链里抛出 SqlSession 失效**。本节把 `deleteProduct` 工具的正确姿势（`@Transactional` + `QueryWrapper` 显式按列删除）讲透，并附上一次容器化复刻的完整实测：错误现场、修复后的 SQL 日志、数据库前后的行数变化，全部真实可查。

## 一、工具本身：一个字符串参数的删除工具

删除比创建简单得多，不需要请求对象，模型只需要拿到商品编号（来源：仓库 `mcp-server/.../mcp/tool/ProductTool.java`）：

```java
@Transactional
@Tool(description = "根据商品id删除商品记录")
public String deleteProduct(String productId) {

    log.info("========== 调用MCP工具：deleteProduct() ==========");
    log.info(String.format("| 参数 productId 为： %s", productId));
    log.info("========== End ==========");

    QueryWrapper<Product> queryWrapper = new QueryWrapper<>();
    queryWrapper.eq("product_id", productId);

    productMapper.delete(queryWrapper);

    return "商品信息删除成功";
}
```

三个关键点：

1. **`@Transactional` 压阵**。写操作必须开事务，原因见下一节的真实报错。
2. **入参是裸字符串** `productId`，连 `@ToolParam` 都可以省（单个简单参数时 Spring AI 会用参数名生成 Schema），模型填这个参数几乎没有歧义空间。
3. **删除走 `QueryWrapper.eq("product_id", productId)` + `productMapper.delete(wrapper)`**，显式点名数据库列。为什么不直接 `productMapper.deleteById(productId)`？这正是本节的头号坑。

## 二、坑一：deleteById 的主键认知对不齐

第一版工具的直觉写法是 `productMapper.deleteById(productId)`——「按主键删除」，听起来天经地义。但课程实测时，SQL 日志里没有出现预期的 DELETE、数据库里的记录纹丝不动。原因藏在表结构与实体定义的错位里：这张表的主键列叫 **`product_id`**，而不是 MyBatis-Plus 默认认的 **`id`**；当时的 `Product` 实体也没有用 `@TableId` 声明「哪个属性映射主键列」。框架对「主键是谁」一无所知，按主键删除自然就落了空。

本节的容器化复刻把这条坑完整踩了一遍，证据比视频里更「响」。复刻工程的 `Product` 实体同样不带 `@TableId`，调用 `deleteById` 工具后，MCP 返回了 `isError: true` 的工具结果（实测原文）：

```text
### Error updating database.  Cause: java.lang.IllegalArgumentException:
    Mapped Statements collection does not contain value for
    com.itzixi.mapper.ProductMapper.deleteById
```

错误含义很直白：MyBatis-Plus 的 SQL 注入器在启动时根本**没有注册 deleteById 这条语句**：主键信息缺失，语句无从生成。再往 SQL 层钉一钉，在 mysql 容器里手动执行「按 id 删」：

```text
mysql> DELETE FROM product WHERE id = '886407673312';
ERROR 1054 (42S22): Unknown column 'id' in 'where clause'
```

`Unknown column 'id'`：表里压根没有 `id` 这一列。两条证据合起来，坑的全貌就清楚了：**deleteById 的语义是「按框架认定的主键删」，而框架认定的主键来自 @TableId 注解（或名为 id 的字段），不是你以为的主键**。修复有两条路：把 10-1 的 `@TableId(value = "product_id", type = IdType.ASSIGN_ID)` 补回实体，让框架认识主键；或者像课程最终版那样，干脆绕开主键推理，用 QueryWrapper 显式点名列名——所见即所得，也更不容易在「表改了、注解忘了」时翻车。

## 三、坑二：SqlSession 失效与 @Transactional

第二个坑出现在调用链上。课程第一次联调删除时，后端日志抛出 **SqlSession `is not active`**：MyBatis 的会话在 MCP 工具执行的时机上已经关闭。背景是：这个 MCP 服务配置为 `type: async`，工具方法跑在异步调用链上，不在常规 Web 请求的事务边界内，MyBatis-Spring 没有为它准备事务性的 SqlSession。给方法加上 `@Transactional` 后，Spring 的事务管理器会在方法入口开事务、绑定全新的 SqlSession，执行完毕统一提交关闭，问题消失。

本节复刻的删除实测日志正好能看清这套机制在背后的动作（节选实测原文）：

```text
INFO com.itzixi.mcp.tool.ProductTool : ========== 调用MCP工具：deleteProduct() ==========
Creating a new SqlSession
Registering transaction synchronization for SqlSession [...DefaultSqlSession@3142c429]
==>  Preparing: DELETE FROM product WHERE (product_id = ?)
Transaction synchronization committing SqlSession [...DefaultSqlSession@3142c429]
Transaction synchronization closing SqlSession [...DefaultSqlSession@3142c429]
```

`Creating a new SqlSession` → `Registering transaction synchronization` → 执行 SQL → `committing` → `closing`，这就是 @Transactional 给异步工具方法补上的完整事务生命周期。所以本节的第一条纪律是：**凡是写库的 MCP 工具方法，@Transactional 不要省**：课程里创建工具没加也侥幸跑通了，但删除在异步链路上直接暴露了会话问题，与其赌运行时机，不如统一加注解。

## 四、实测：从错误现场到删干净

复刻环境沿用本章配方：MCP 服务（Spring Boot 3.5.0 + Spring AI 1.0.0，`spring-ai-starter-mcp-server-webflux`）+ MyBatis-Plus 3.5.10.1 + mysql:8.0 一次性容器，应用与数据库同处一个 Docker 网络。初始化脚本预置三条商品：`886407673312` 耐克飞人篮球鞋、`518812030015` 亚瑟士跑鞋、`233117904456` New Balance 574。验证脚本以 MCP 客户端身份走 SSE + JSON-RPC（arguments 由脚本按 Schema 构造，等价于模型抽参后的产物）。

`tools/list` 返回三个工具：`deleteProductById`（对照实验）、`createNewProduct`、`deleteProduct`。随后两次调用、一次对照：

- `tools/call deleteProductById {"productId": "518812030015"}` → **isError: true**，「Mapped Statements collection does not contain value for ...deleteById」（第二节已引）；
- `tools/call deleteProduct {"productId": "886407673312"}` → `{"content": [{"type": "text", "text": "\"商品信息删除成功\""}], "isError": false}`，应用日志出现 `Preparing: DELETE FROM product WHERE (product_id = ?)`；
- 再查库，`remaining = 2`：耐克那条没了，亚瑟士（deleteById 失败的那次没删掉）与 New Balance 还在。

前后对照一目了然：

```mermaid
flowchart LR
    A[deleteById 路线] -->|实体缺 @TableId| B[语句未注入 报错/删不动]
    C[QueryWrapper 路线] -->|eq product_id 显式点名| D[DELETE FROM product WHERE product_id = ?]
    D --> E[受影响 1 行 记录消失]
```

整条修复链路是：直觉写法失败 → 从报错和 SQL 层定位到「主键认知错位」 → 补事务注解解决会话问题 → 换 QueryWrapper 显式按列删除 → SQL 日志与数据库行数双重验证通过。

## 小结

- 删除工具入参简单（裸字符串 productId），但写操作一律加 `@Transactional`：MCP 异步调用链没有现成的事务边界，缺注解会撞上 SqlSession is not active。
- `deleteById` 的前提是框架认识主键（@TableId 或名为 id 的字段）；主键列叫 `product_id` 且实体未标注时，语句可能根本没被注入，或 SQL 打到不存在的 `id` 列上（实测 `Unknown column 'id' in 'where clause'`）。
- 更稳的姿势是 `QueryWrapper.eq("product_id", productId)` + `delete(wrapper)`，显式点名数据库列，不依赖主键推理。
- 实测闭环：三个工具注册 → deleteById 失败现场（isError: true）→ QueryWrapper 版删除成功（`DELETE FROM product WHERE (product_id = ?)`）→ 库内 remaining 从 3 变 2。
