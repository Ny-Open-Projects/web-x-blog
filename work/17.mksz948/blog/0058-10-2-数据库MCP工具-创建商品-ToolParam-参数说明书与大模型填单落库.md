---
disableNunjucks: true
title: "数据库MCP工具：创建商品——@ToolParam 参数说明书与大模型填单落库"
date: 2026-11-23 10:54:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 数据库MCP工具：创建商品——@ToolParam 参数说明书与大模型填单落库

上一节把 MyBatis-Plus 持久层接进了 mcp-server 模块，product 表已经立好、Mapper 已经能读写。本节在此基础上写出第一个真正操作数据库的 MCP 工具：`createNewProduct`——用户说一句「请创建一个耐克鞋子商品，299 元，库存 100 双，预售」，大模型自己抽取参数、调用工具、把一条记录写进 MySQL。读完你会拿到三样东西：请求对象（POJO）作为工具入参的完整写法、`@ToolParam` 的 description 如何充当「给大模型看的参数说明书」，以及一次从 SSE 握手到数据库落行的全链路实测记录。

## 一、入参设计：把六个参数收拢成一个请求对象

创建商品需要哪些信息？商品名称、品牌、简介、价格、库存、状态，六个字段。如果工具方法写成六个平铺的 `String`/`Integer` 参数，方法的签名会非常难看，而且模型每次调用都要对齐六个名字。课程的做法是照上一章邮件工具的样式，把参数收拢成一个**请求对象** `CreateProductRequest`，作为工具方法的唯一入参（来源：仓库 `mcp-server/.../mcp/tool/ProductTool.java`）：

```java
@Data
@ToString
@NoArgsConstructor
@AllArgsConstructor
public static class CreateProductRequest {
    @ToolParam(description = "商品的名称")
    private String productName;
    @ToolParam(description = "商品的品牌")
    private String brand;
    @ToolParam(description = "商品的简介（可以为空）")
    private String description;

    @ToolParam(description = "商品的价格")
    private Integer price;
    @ToolParam(description = "商品的库存数量")
    private Integer stock;
    @ToolParam(description = "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）")
    private Integer status;
}
```

注意这个类没有把 `Product` 实体的全部字段都搬进来，**id 和两个时间字段被刻意排除了**。原因很直接：主键要程序生成、时间要取当下，这两类字段让用户（或模型）来填既多余又危险。工具入参只暴露「真正需要从自然语言里抽出来的」字段，这是设计工具参数的第一条纪律。

`@ToolParam` 的 `description` 是整个机制的灵魂：Spring AI 会把它写进工具的 JSON Schema 里，模型读 Schema 决定传什么。它不是注释，是**说明书**：后面第四节会看到一个真实案例：说明书少写一个状态值，模型就会自作主张。

## 二、工具方法：copyProperties 拷贝、程序字段补齐、insert 落库

工具方法本体同样来自仓库 `ProductTool.java`：

```java
@Component
@Slf4j
public class ProductTool {

    @Resource
    private ProductMapper productMapper;

    @Tool(description = "创建/新增商品信息记录")
    public String createNewProduct(CreateProductRequest createProductRequest) {

        log.info("========== 调用MCP工具：createNewProduct() ==========");
        log.info(String.format("| 参数 createProductRequest 为： %s", createProductRequest.toString()));
        log.info("========== End ==========");

        Product product = new Product();
        BeanUtils.copyProperties(createProductRequest, product);

        // 生成12位的随机数字作为商品主键
        product.setProductId(RandomStringUtils.randomNumeric(12));

        product.setCreateTime(LocalDateTime.now());
        product.setUpdateTime(LocalDateTime.now());

        productMapper.insert(product);

        return "商品信息创建成功";
    }
}
```

方法体是教科书式的三段：

1. **拷贝**：`BeanUtils.copyProperties(createProductRequest, product)` 把请求对象的同名属性复制进实体。方向要记牢：第一个参数是**源**，第二个是**目标**，写反了会把空对象当源、什么都拷不到。
2. **补齐程序字段**：主键用 `RandomStringUtils.randomNumeric(12)` 生成 12 位随机数字（来自 commons-lang3，课程里特意没用时间戳方案，避免同一毫秒创建两条记录时撞号）；`createTime`/`updateTime` 用 `LocalDateTime.now()`，比手动换算时区直接得多。
3. **落库**：`productMapper.insert(product)` 就是 10-1 集成的 BaseMapper 能力，一行插入。

返回值是一个字符串「商品信息创建成功」——这个字符串会作为工具结果回传给模型，再由模型组织成给用户的回答。实体与 Mapper 沿用 10-1 的形态（`Product` 带 `@TableId(value = "product_id", type = IdType.ASSIGN_ID)`，`ProductMapper extends BaseMapper<Product>`），此处不再重复。

字段流动的全貌如下：

```mermaid
flowchart LR
    A[CreateProductRequest 请求对象] -->|BeanUtils.copyProperties| B[Product 实体]
    B -->|insert| C[(MySQL product 表)]
    D[RandomStringUtils.randomNumeric 12] -->|setProductId| B
    E[LocalDateTime.now] -->|setCreateTime / setUpdateTime| B
    A -.->|不含 id 和时间字段| F[程序生成字段]
```

六个用户字段走 copyProperties，三个程序字段走 setter，两条通路最后汇进同一条 INSERT。

## 三、注册：@Tool 不等于已注册，两个启动期的坑

`@Tool` 注解只是让方法**具备**成为工具的资格，真正把它挂上 MCP 服务的是启动类里的注册 Bean（来源：仓库 `Application.java`）：

```java
@MapperScan("com.itzixi.mapper")
@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    /**
     * 注册MCP工具
     */
    @Bean
    public ToolCallbackProvider registMCPTools(ProductTool productTool) {
        return MethodToolCallbackProvider.builder()
                .toolObjects(productTool)
                .build();
    }
}
```

课程实录里这里翻了两次车，都是启动期问题，值得背下来：

- **坑一：忘了把 ProductTool 塞进 toolObjects。** 第一次测试时，前端问「请创建一个耐克鞋子的商品」，模型直接回答「当前我无法直接创建」。工具方法写得再漂亮，没有出现在 `toolObjects(...)` 参数列表里，Schema 就不会下发，模型根本不知道它的存在。修复只需把 `productTool` 加进 builder。
- **坑二：dev 配置的 `spring.ai.mcp.server` 节点粘错了位置**，`server.port: 9060` 失效，服务回落到默认的 8080 端口。客户端死活连不上，日志一看「Tomcat started on port 8080」才恍然大悟。修复是把节点挪回 `spring` 层级之下（`spring.ai.mcp.server` 与 `server.port` 各归各位）。教训：yml 的层级错位不会报错，只会让配置静默失效。

## 四、description 的魔法：状态枚举的演进

`status` 字段的说明书是逐步长出来的。第一版只写了「上架的值为1，下架的值为0」，测试时课程故意在需求里加了一句「商品是预售」，结果模型映射不出值，因为它知道的映射表里根本没有「预售」。修复后的最终版把三种状态全部写进 description，并用括号和斜杠把取值边界围清楚：

```java
@ToolParam(description = "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）")
private Integer status;
```

这是一条可以推广的经验：**模型不会读你的数据库字典，它只读 description**。取值域有几种、每种对应什么、什么可以为空，都要在 description 里说满。课程里「耐克鞋子」四个字被模型正确拆成品牌=耐克、名称=鞋子，靠的也是同一条通路：语义理解交给模型，程序只负责接住它填好的表单。

## 五、实测：从 SSE 握手到 MySQL 落行

本机用容器化复刻工程做了全链路验证：`spring-ai-starter-mcp-server-webflux`（Spring Boot 3.5.0 + Spring AI 1.0.0）+ MyBatis-Plus 3.5.10.1 + mysql:8.0 一次性容器，maven:3.9-eclipse-temurin-21 容器构建，eclipse-temurin:21 容器运行，验证脚本以 MCP 客户端身份走 SSE + JSON-RPC（注意：arguments 由验证脚本按 Schema 构造，等价于模型抽参后的产物；真实大模型侧的语义抽取来自课程演示，本机未复跑云端模型）。

**第一步，握手。** `GET /sse` 返回 `HTTP 200, Content-Type: text/event-stream;charset=UTF-8`，首帧下发消息端点 `/mcp/message?sessionId=...`；`initialize` 后即可列工具。

**第二步，看 Schema。** `tools/list` 返回的 inputSchema（节选，实测原文）：

```json
{"type": "object", "properties": {"createProductRequest":
  {"type": "object", "properties": {
     "brand": {"type": "string", "description": "商品的品牌"},
     "description": {"type": "string", "description": "商品的简介（可以为空）"},
     "price": {"type": "integer", "format": "int32", "description": "商品的价格"},
     "productName": {"type": "string", "description": "商品的名称"},
     "status": {"type": "integer", "format": "int32", "description": "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）"},
     "stock": {"type": "integer", "format": "int32", "description": "商品的库存数量"}},
   "required": ["brand", "description", "price", "productName", "status", "stock"]}},
 "required": ["createProductRequest"], "additionalProperties": false}
```

`@ToolParam` 的描述逐字出现在 Schema 里，模型看到的「说明书」就是它。另一个重要事实：六个字段全部进了 `required` 列表，`required` 默认为 true，这点在下一节做查询工具时会反过来用（查询条件都该是可选的）。

**第三步，调用。** `tools/call createNewProduct`，参数：

```json
{"createProductRequest": {"productName": "耐克飞人篮球鞋", "brand": "耐克",
  "description": "实战缓震篮球鞋", "price": 299, "stock": 100, "status": 2}}
```

返回 `{"content": [{"type": "text", "text": "\"商品信息创建成功\""}], "isError": false}`。应用日志里能看到工具被调用、INSERT 语句生成：

```text
INFO com.itzixi.mcp.tool.ProductTool : ========== 调用MCP工具：createNewProduct() ==========
==>  Preparing: INSERT INTO product ( product_id, product_name, brand, description,
        price, stock, status, create_time, update_time ) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ? )
```

**第四步，查库。** `docker exec` 进 MySQL 容器 `SELECT`，落行结果（实测原文）：

```text
  product_id: 978175692375
product_name: 耐克飞人篮球鞋
       brand: 耐克
 description: 实战缓震篮球鞋
       price: 299
       stock: 100
      status: 2
 create_time: 2026-11-21 07:22:23
 update_time: 2026-11-21 07:22:23
```

`978175692375` 正是 `randomNumeric(12)` 产出的 12 位随机主键，`status` 存的是 2——「预售」被说明书正确引导成了 2。

**第五步，负向对照。** 用错误名 `createProduct` 调用，服务端返回 JSON-RPC 错误：`{"code": -32603, "message": "Tool not found: createProduct"}`，工具名一个字都不能差，也从反面印证了「名字即接口」。

整条链路时序如下：

```mermaid
sequenceDiagram
    participant U as 用户
    participant M as 大模型
    participant S as mcp-server SSE
    participant T as ProductTool
    participant D as MySQL
    U->>M: 创建耐克鞋子商品，299元，100双，预售
    M->>S: tools/call createNewProduct（按Schema填参）
    S->>T: JSON反序列化为CreateProductRequest
    T->>D: INSERT（随机主键+now时间）
    D-->>T: 1 row affected
    T-->>M: 商品信息创建成功
    M-->>U: 组织成自然语言回答
```

## 六、延伸：价格用 Integer 还是 BigDecimal

课程里 `price` 定义为 `Integer`（单位：元，取整），并主动留了个尾巴：如果要支持小数，改成 `BigDecimal` 即可。更实用的是**单位换算思路**：如果数据库存「分」，只需把 description 改成「商品的价格（单位为分，若用户以元描述请乘以100转换）」，换算工作同样交给模型完成。这再次呼应了本节主题：能写进说明书的规则，就不要写成代码。

## 小结

- 工具入参用 POJO 收拢，只暴露需要从自然语言抽取的字段；id 与时间由程序生成。
- `BeanUtils.copyProperties(源, 目标)` 方向固定；`RandomStringUtils.randomNumeric(12)` 生成主键，`LocalDateTime.now()` 补时间。
- `@Tool` 只是资格，`MethodToolCallbackProvider.builder().toolObjects(...)` 才是注册；漏注册模型会「拒绝办理」，yml 层级错位会让端口静默回落 8080。
- `@ToolParam` 的 description 是模型唯一的取值依据：状态三值（1/0/2）、可空标记、单位换算规则都写在说明书里。
- 实测闭环：SSE 握手 → Schema 下发（required 默认全真）→ tools/call → INSERT 落行（主键 978175692375、status=2）→ 错名调用返回 -32603 Tool not found。
