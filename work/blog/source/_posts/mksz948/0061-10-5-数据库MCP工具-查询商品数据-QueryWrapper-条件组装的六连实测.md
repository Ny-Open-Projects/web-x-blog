---
disableNunjucks: true
title: "数据库MCP工具：查询商品数据——QueryWrapper 条件组装的六连实测"
date: 2026-11-23 11:00:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 数据库MCP工具：查询商品数据——QueryWrapper 条件组装的六连实测

上一节把枚举参数接进了查询请求对象，但 `queryProductListByCondition` 还只是个骨架，枚举进来了，SQL 还没有跟着变。本节把这个方法补完：把七个个可选条件逐个翻译成 QueryWrapper 的 `eq`/`like`/`gt`/`le`/`orderBy` 调用，让「价格不高于 1299、按价格正序」这样的口语真正变成一条动态 SQL。文末是本机容器化复刻的**六组条件查询实测**：每一组的入参、反序列化后的请求对象、生成的 SQL、返回的行，全部真实可查。

## 一、条件组装的骨架：先取值，再判空，再拼条件

查询条件全部是可选的（上一节已把 `required = false` 说透），所以方法体必然是「逐个判空、逐个拼接」的形态。先把请求对象的七个字段取出，然后按顺序组装（来源：仓库 `mcp-server/.../mcp/tool/ProductTool.java`）：

```java
String productId = queryProductRequest.getProductId();
String productName = queryProductRequest.getProductName();
String brand = queryProductRequest.getBrand();

Integer status = queryProductRequest.getStatus();
ListSortEnum sortEnum = queryProductRequest.getSortEnum();

Integer price = queryProductRequest.getPrice();
PriceCompareEnum priceCompareEnum = queryProductRequest.getPriceCompareEnum();

QueryWrapper<Product> queryWrapper = new QueryWrapper<>();

if (StringUtils.isNotBlank(productId)) {
    queryWrapper.eq("product_id", productId);
}
if (StringUtils.isNotBlank(productName)) {
    queryWrapper.like("product_name", productName);
}
if (StringUtils.isNotBlank(brand)) {
    queryWrapper.like("brand", brand);
}
if (status != null) {
    queryWrapper.eq("status", status);
}
```

四个基础条件各有一条纪律：**字符串用 `StringUtils.isNotBlank`**（来自 Apache commons-lang3，空串和纯空格一起拦掉；课程偏好 blank 系而不是 empty 系，因为 blank 会把前后空格也剥掉）；**第一个参数必须是数据库列名**：写 Java 属性名 `productId` 是错的，得写 `product_id`；**编号用 `eq`（精确匹配）**，名称和品牌用 **`like`（模糊匹配）**：用户说「查鞋子和帽子」时，模型会把「鞋子」「帽子」抽进 productName，模糊匹配才能命中「耐克飞人篮球鞋」这类名字；**数值类型判空用 `!= null`**，`eq` 对数值和字符串一视同仁。

## 二、价格条件：枚举的 type 翻译成 SQL 符号

价格不能单独处理——「1999」这个数字离开「大于还是不高于」毫无意义，所以 `price` 和 `priceCompareEnum` 必须**捆绑判断**：两个都不为空才进入比较分支，然后用枚举的 `type` 属性（上一节定义的 SQL 符号）做分发：

```java
if (price != null && priceCompareEnum != null) {
    if (priceCompareEnum.type.equals(PriceCompareEnum.GREATER_THAN.type)) {
        queryWrapper.gt("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.LESS_THAN.type)) {
        queryWrapper.lt("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.GREATER_THAN_OR_EQUAL_TO.type)) {
        queryWrapper.ge("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.LESS_THAN_OR_EQUAL_TO.type)) {
        queryWrapper.le("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.HIGHER_THAN.type)) {
        queryWrapper.gt("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.LOWER_THAN.type)) {
        queryWrapper.lt("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.NOT_HIGHER_THAN.type)) {
        queryWrapper.le("price", price);
    } else if (priceCompareEnum.type.equals(PriceCompareEnum.NOT_LOWER_THAN.type)) {
        queryWrapper.ge("price", price);
    } else {
        queryWrapper.eq("price", price);
    }
}
```

这个分支链正是上一节枚举设计的回报现场：九种口语在枚举里已经各自绑定了正确的 SQL 符号，「高于」复用 `>`、「不高于」落到 `<=`、「不低于」落到 `>=`，这里只是把符号翻译成 QueryWrapper 的方法。课程还留了个优化提示：这段分支较长，可以抽成私有方法让查询方法更清爽；同时生成代码要人工复核，AI 补全把 `ge` 写成 `gt` 这类细节错误，只能靠逐行检查兜住。

排序同样消费枚举：

```java
if (sortEnum != null && sortEnum.type.equals(ListSortEnum.ASC.type)) {
    queryWrapper.orderByAsc("price");
}
if (sortEnum != null && sortEnum.type.equals(ListSortEnum.DESC.type)) {
    queryWrapper.orderByDesc("price");
}

List<Product> productList = productMapper.selectList(queryWrapper);
return productList;
```

排序字段固定为 `price`；课程提示排序维度本身也可以再做一枚举（按编号/名称/品牌/价格排序），换汤不换药。最后 `selectList(queryWrapper)` 一发出，BaseMapper 支持分页、条件等多种重载，这里取条件版。

## 三、实测：六组条件，六条真实 SQL

复刻工程沿用本章配方（Spring AI 1.0.0 MCP SSE + MyBatis-Plus 3.5.10.1 + mysql:8.0 一次性容器），库里预置六条商品：Ultraboost 跑鞋 1999/预售、耐克飞人篮球鞋 299/预售、亚瑟士跑鞋 1299/上架、New Balance 574 769/上架、耐克速干帽 99/预售、创世神机箱 2999/上架。验证脚本按 Schema 构造参数直接调用查询工具（等价于模型抽参与编排后的产物；云端模型侧的语义理解来自课程演示）。六组用例与实测 SQL、结果：

| 用例 | arguments（关键部分） | 实测生成 SQL | 返回 |
|---|---|---|---|
| A 无条件 | `{}` | `SELECT ... FROM product` | 6 行 |
| B 预售+倒序 | `status=2, sortEnum=DESC` | `WHERE (status = ?) ORDER BY price DESC` | 3 行：1999、299、99 |
| C 不高于1299+正序 | `price=1299, priceCompareEnum=NOT_HIGHER_THAN, sortEnum=ASC` | `WHERE (price <= ?) ORDER BY price ASC` | 4 行：99、299、769、1299 |
| D 品牌耐克 | `brand=耐克` | `WHERE (brand LIKE ?)` | 2 行：速干帽、篮球鞋 |
| E 名称含机箱 | `productName=机箱` | `WHERE (product_name LIKE ?)` | 1 行：创世神机箱 |
| F 高于1000+倒序 | `price=1000, priceCompareEnum=GREATER_THAN, sortEnum=DESC` | `WHERE (price > ?) ORDER BY price DESC` | 3 行：2999、1999、1299 |

每一次调用前，日志都先打印反序列化后的请求对象，例如 C 用例（实测原文）：

```text
| 参数 queryProductRequest 为： ProductTool.QueryProductRequest(productId=null,
    productName=null, brand=null, price=1299, status=null,
    sortEnum=ASC, priceCompareEnum=NOT_HIGHER_THAN)
==>  Preparing: SELECT product_id,product_name,brand,description,price,stock,
        status,create_time,update_time FROM product WHERE (price <= ?) ORDER BY price ASC
```

`NOT_HIGHER_THAN` 生生变成了 `price <= ?`——枚举到 SQL 符号的整条翻译链在真实日志里闭合。B 用例则验证了枚举排序（`ORDER BY price DESC` 后 1999 → 299 → 99 依次返回），A 用例证明所有字段为 null 时就是一张全表 `SELECT`，没有多余的 WHERE。这一切的编排视图如下：

```mermaid
flowchart LR
    A[QueryProductRequest 七个可选字段] --> B{逐个判空}
    B -->|productId| C[eq product_id]
    B -->|productName / brand| D[like 模糊]
    B -->|status| E[eq status]
    B -->|price + priceCompareEnum| F[gt / lt / ge / le / eq]
    B -->|sortEnum| G[orderByAsc / orderByDesc]
    C & D & E & F & G --> H[selectList queryWrapper]
    H --> I[(MySQL)]
```

条件之间是 AND 拼接：塞进 QueryWrapper 的每个条件都会出现在同一层 WHERE 里，用例 B 同时给 `status` 与排序，SQL 里也确实是 `WHERE (...) ORDER BY ...` 的标准形态。

## 四、回到大模型：一次查询的完整旅程

把前面几节串起来，用户一句「查询价格不高于 1299 的商品，请正序排序」会走完这条链：模型从 Schema 读到查询工具的可选字段与枚举候选 → 调 `getPriceCompareEnum("不高于")` 得 `NOT_HIGHER_THAN` → 调 `getSortEnum("正序")` 得 `ASC` → 把两者连同 `price=1299` 填进 `queryProductListByCondition` → 工具组装出 `WHERE (price <= ?) ORDER BY price ASC` → 返回 4 行，模型再组织成表格或列表回答。课程演示里模型还能顺着记忆把结果「用表格显示」「发到我的邮箱」，查询工具返回的 `List<Product>` 就是后续一切能力的原料。

## 小结

- 条件组装三板斧：先取值、再判空、再拼 QueryWrapper；字符串判空用 isNotBlank，数值用 != null。
- 第一个参数永远是数据库列名（product_id），不是 Java 属性名；编号精确 eq，名称/品牌模糊 like。
- price 与 priceCompareEnum 捆绑判断，九种口语经枚举 type 翻译成 gt/lt/ge/le/eq；sortEnum 翻译成 orderByAsc/orderByDesc。
- 六组实测 SQL 全部符合预期：NOT_HIGHER_THAN→`price <= ?`、GREATER_THAN→`price > ?`、排序落在 ORDER BY、无条件即全表。
- 至此增、删、查已通，下一节补上修改，CRUD 四件套在 MCP 工具层面全部闭环。
