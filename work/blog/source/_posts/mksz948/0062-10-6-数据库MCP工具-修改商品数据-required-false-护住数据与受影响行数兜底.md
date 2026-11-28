---
disableNunjucks: true
title: "数据库MCP工具：修改商品数据——required=false 护住数据与受影响行数兜底"
date: 2026-11-23 11:02:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 数据库MCP工具：修改商品数据——required=false 护住数据与受影响行数兜底

增、删、查都通了，CRUD 只剩最后一格：改。修改工具看似只是「查询的参数 + 删除的条件 + 一句 update」，但它藏着一个最容易毁数据的陷阱：**修改请求里如果沿用默认的 `required = true`，模型会替用户编造值，一次「改价格」可能把整行记录改得面目全非**。本节讲透 `ModifyProductRequest` 为什么每个字段都要 `required = false`、`update(entity, wrapper)` 如何自动跳过 null 字段、以及「受影响行数 <= 0」时如何把失败体面地返回给模型。照例附上容器化实测：更新前后的数据库行对照、真实的 UPDATE SQL、以及修改不存在商品的兜底响应。

## 一、修改请求对象：不填的字段就「不动它」

修改和查询在参数形态上是近亲：用户可能只改价格、只改库存，也可能改名又改状态，每个字段都应该是可选的。课程从查询请求复制了一份改造为 `ModifyProductRequest`，并且反复强调（来源：仓库 `mcp-server/.../mcp/tool/ProductTool.java`）：

```java
@Data
@ToString
@NoArgsConstructor
@AllArgsConstructor
public static class ModifyProductRequest {

    @ToolParam(description = "商品的编号", required = false)
    private String productId;
    @ToolParam(description = "商品的名称", required = false)
    private String productName;
    @ToolParam(description = "商品的品牌", required = false)
    private String brand;
    @ToolParam(description = "商品的简介", required = false)
    private String description;
    @ToolParam(description = "具体商品价格大小", required = false)
    private Integer price;
    @ToolParam(description = "商品的库存数量", required = false)
    private Integer stock;
    @ToolParam(description = "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）", required = false)
    private Integer status;
}
```

课程对 required 的警告值得原样记下：**如果用默认值（true），模型会自动填充**：比如价格字段模型可能顺手填一个 0，后续 update 一执行，商品价格就被改成 0 元，事故现场从此展开。修改场景的 required=false 不是「礼仪」，是**数据安全**。另外两点取舍：查询用的两个枚举字段（排序、价格比较）在修改场景没有意义，被删除；简介的「可以为空」标注也去掉了，修改时传不传简介由模型决定，不再有创建时那种「新商品没简介」的强约束。如果业务需要「按条件批量修改」，课程建议再构建一个专用的修改条件请求对象，思路与查询相同。

## 二、工具方法：copyProperties + setUpdateTime + update(entity, wrapper)

工具本体延续仓库代码（来源：仓库 `ProductTool.java`）：

```java
@Tool(description = "根据商品的ID/编号修改商品信息")
public String modifyProduct(ModifyProductRequest modifyProductRequest) {

    log.info("========== 调用MCP工具：modifyProduct() ==========");
    log.info(String.format("| 参数 modifyProductRequest 为： %s", modifyProductRequest.toString()));
    log.info("========== End ==========");

    Product product = new Product();
    BeanUtils.copyProperties(modifyProductRequest, product);

    product.setUpdateTime(LocalDateTime.now());

    QueryWrapper<Product> queryWrapper = new QueryWrapper<>();
    queryWrapper.eq("product_id", modifyProductRequest.getProductId());

    int update = productMapper.update(product, queryWrapper);
    if (update <= 0) {
        return "商品信息更新失败，或商品可能不存在";
    }

    return "商品信息更新成功";
}
```

四个动作各司其职：

1. **new 一个空实体 + copyProperties**：请求对象里非 null 的字段被拷进实体，null 字段保持 null。实体在这里是「变更集」，不是完整记录。
2. **setUpdateTime(now)**：更新时间是程序职责，每次修改都刷新。
3. **update(product, wrapper)**：MyBatis-Plus 的实体+条件更新。这里刻意没用 `updateById`：它与 `deleteById` 同源，都按「名为 id 的主键」操作，而这张表的主键列是 `product_id`，主键认知对不齐时 updateById 同样会落空（10-3 已踩过一遍）。条件更新的另一个关键是它对 null 字段的处理，默认字段策略 `NOT_NULL` 下，**null 字段不会出现在 SET 子句里**，「没填就不改」由框架兜底实现（10-1 配置的 `update-strategy: not_empty` 更进一步，连空串也会跳过）。
4. **受影响行数兜底**：`update <= 0` 说明编号不存在或数据没变化，返回一句「商品信息更新失败，或商品可能不存在」。注意这是**业务失败通过正常返回值表达**：工具没有抛异常，isError 仍是 false，模型能拿到这句话并向用户转述，比让协议层报错友好得多。

`@Tool` 描述「根据商品的ID/编号修改商品信息」同样要写清楚：这是模型判断「要不要调这个工具」的唯一依据。

## 三、实测：一行数据的更新前后对照

复刻工程（Spring AI 1.0.0 MCP SSE + MyBatis-Plus 3.5.10.1 + mysql:8.0 一次性容器）预置六条商品，选取 `886407673312 耐克飞人篮球鞋`（299/库存100/状态2）作为修改目标。验证脚本按 Schema 构造参数（等价于模型抽参后的产物），复刻课程演示场景：「把商品名称改成太阳神机箱，价格 1999，库存 777，改成下架」。

**更新前**（docker exec 查库，实测原文）：

```text
  product_id: 886407673312
product_name: 耐克飞人篮球鞋
       brand: 耐克
       price: 299
       stock: 100
      status: 2
 update_time: 2026-11-21 12:00:00
```

**调用**：`tools/call modifyProduct`，参数 `{"modifyProductRequest": {"productId": "886407673312", "productName": "太阳神机箱", "price": 1999, "stock": 777, "status": 0}}`，返回 `{"text": "\"商品信息更新成功\"", "isError": false}`。应用日志里反序列化对象与 SQL 同框（实测原文）：

```text
| 参数 modifyProductRequest 为： ProductTool.ModifyProductRequest(
    productId=886407673312, productName=太阳神机箱, brand=null,
    description=null, price=1999, stock=777, status=0)
==>  Preparing: UPDATE product SET product_id=?, product_name=?, price=?,
        stock=?, status=?, update_time=? WHERE (product_id = ?)
```

SET 列表里只有请求对象填过的字段加上 update_time，**brand 与 description 是 null，被字段策略挡在了 SET 之外**，「没填就不改」生效。

**更新后**（查库实测原文）：

```text
  product_id: 886407673312
product_name: 太阳神机箱
       brand: 耐克
       price: 1999
       stock: 777
      status: 0
 update_time: 2026-11-21 07:45:57
```

名称、价格、库存、状态全部落库，brand=耐克 原样保留，update_time 从 12:00:00 刷新为 07:45:57。

**兜底实测**：把 productId 换成不存在的 `000000000000`、只传 `price=1`，返回 `{"text": "\"商品信息更新失败，或商品可能不存在\"", "isError": false}`——SQL 照常生成（`UPDATE product SET price=?, update_time=? WHERE (product_id = ?)`），只是影响行数为 0，走进了 `update <= 0` 分支。模型拿到的是一句可转述的业务说明，而不是一个协议错误。

```mermaid
flowchart TD
    A[tools/call modifyProduct] --> B[new Product + copyProperties]
    B --> C[setUpdateTime now]
    C --> D[QueryWrapper eq product_id]
    D --> E[update entity wrapper]
    E -->|update >= 1| F[商品信息更新成功]
    E -->|update <= 0| G[商品信息更新失败 或商品可能不存在]
```

## 四、CRUD 收官

到这里，第 10 章的四个数据库 MCP 工具全部完成：createNewProduct（10-2）、deleteProduct（10-3）、queryProductListByCondition（10-4/10-5）、modifyProduct（本节）。它们共享同一套底座（@Tool/@ToolParam 描述驱动、POJO 入参、QueryWrapper 显式点列、@Transactional 保护写操作），也共享同一个设计哲学：**语义判断交给模型，字段纪律写进代码**。下一章离开本机，把这套 MCP 服务连同 MySQL、Redis、SearXNG 一起部署到云服务器上。

## 小结

- 修改请求对象所有字段 required=false 是数据安全线：默认 true 会让模型编造值（如价格填 0）直接毁数据。
- update(entity, wrapper) 默认跳过 null 字段，实测 SET 子句只含非空字段 + update_time；「没填就不改」由框架字段策略兜底。
- update <= 0 时返回业务级失败文案（isError 仍为 false），模型可向用户转述「商品可能不存在」，优于协议报错。
- 实测闭环：更新前后行对照（299/100/2 → 1999/777/0）、UPDATE SQL 日志、不存在编号的兜底响应。
- 第 10 章 CRUD 四工具闭环，下一章进入云服务器部署。
