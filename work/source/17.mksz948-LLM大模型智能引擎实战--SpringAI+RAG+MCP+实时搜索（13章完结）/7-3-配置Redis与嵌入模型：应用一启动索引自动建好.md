# 7-3 配置 Redis 与嵌入模型：应用一启动，索引自动建好

上一节装好了 Redis Stack 本体，这一节把它接进项目：四个 Maven 坐标、application.yml 里两块配置，然后应用一启动，向量索引就自动建好——课程的验收标准是"启动成功就代表集成没问题"。本文的实测给出比"没报错"更强的证据：应用启动时自动调用了一次 embedding 接口探测维度，Redis 里真实出现了 `lee-vectorstore` 索引，HNSW、FLOAT32、COSINE、`embedding:` 前缀全部就位，与配置逐项对应。

## 一、四个 Maven 坐标各管什么

课程在 `mcp-client/pom.xml` 中新增的依赖（来源：课程源码，版本由 spring-ai-bom 1.0.0 统一管理）：

```xml
<!-- 检索增强问答顾问（7-7 把向量库接进 ChatClient 时使用） -->
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-advisors-vector-store</artifactId>
</dependency>

<!-- Redis 向量库：连接客户端与自动配置 -->
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-starter-vector-store-redis</artifactId>
</dependency>

<!-- 本地嵌入文本模型（embedding）：默认从 HuggingFace 下载模型文件 -->
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-starter-model-transformers</artifactId>
</dependency>

<!-- 文档解析读取（7-4 上传文档用；tika 支持 txt/pdf/word 等多格式） -->
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-tika-document-reader</artifactId>
</dependency>
```

四者分工明确：`advisors-vector-store` 是桥（把检索结果接进对话流）；`starter-vector-store-redis` 是向量库本体；`starter-model-transformers` 是本地 embedding 模型——文档入库和提问检索都要靠它把文字变成向量，课程选它意味着模型文件首次启动时要从 HuggingFace 下载，比较慢；也可以改用 Ollama 加载本地模型；`tika-document-reader` 是文档解析器，7-4 的上传读取全靠它。本文实测时为了避免 HuggingFace 大模型下载，embedding 一侧用 OpenAI 协议兼容的 mock 服务替代（协议真实、向量维度可控），Redis 侧行为全部真实，下文明确标注。

## 二、yml 两块配置：同一个 Redis 的两种身份

配置分两块写在 `application.yml`（来源：课程源码）：

```yaml
spring:
  ai:
    vectorstore:
      redis:
        initialize-schema: true         # 是否初始化所需的模式
        index-name: lee-vectorstore     # 用于存储向量的索引名称
        prefix: 'embedding:'            # Redis 键的前缀
  data:
    redis:
      host: 127.0.0.1
      port: 9379
      password: 123456
```

`spring.data.redis` 是 Spring Data 的连接配置——缓存库身份，host/port/password 对应 7-2 容器的映射端口与 `--requirepass` 密码。`spring.ai.vectorstore.redis` 是向量库身份：`initialize-schema: true` 让应用启动时**自动创建向量索引**，免去手工 FT.CREATE；`index-name` 自定义索引名；`prefix` 是这个向量库写入 Redis 的键前缀。

一个容易被忽略的语法细节在 `prefix: 'embedding:'` 上：值里带冒号时必须加单引号。YAML 会把不带引号的 `key: embedding:` 里的冒号当成分隔符歧义来源，加单引号才能让整串"embedding:"作为一个字符串值被读取，并与后面的键名正确拼接。`host/port/password` 三个值按自己容器的映射端口与密码来写，课程是 9379/123456，与 7-2 的容器参数一一对应。

```mermaid
flowchart LR
    A[Spring Boot 应用] -->|spring.data.redis<br>缓存库连接| R[(Redis Stack)]
    A -->|spring.ai.vectorstore.redis<br>向量库连接| R
    R --> R1[普通键值 缓存数据]
    R --> R2[embedding: 前缀键 知识向量]
    R --> R2x[FT 索引 lee-vectorstore]
```

## 三、启动即建索引的机制

`initialize-schema: true` 触发的动作发生在 `RedisVectorStore` Bean 初始化阶段：它先调用 embedding 模型问一句"你的向量是多少维"（实际会发起一次真实的 embedding 请求），拿到维度后执行 `FT.CREATE` 在 Redis 里建索引。索引长相很有意思——实测输出显示它的 `key_type` 是 **JSON** 而不是 7-2 手工实验用的 HASH，字段路径是 `$.content`（TEXT）和 `$.embedding`（VECTOR HNSW）。原因：Spring AI 的 Redis 向量库把"文本 + 元数据 + 向量"打包成一个 JSON 文档存进 Redis（键形如 `embedding:xxx`），JSON 结构便于整存整取一个文档；而 7-2 手工建的 HASH 索引只是 Redis 的另一种可行形态。两者都是向量索引，Spring AI 选择了 JSON 方案并自动管理。

## 四、实测：真实 Redis Stack + mock embeddings

实测组合（都带 mksz948 命名、用完即删）：Redis Stack 容器 `mksz948-redis-stack`（26379:6379，密码 123456，`MODULE LIST` 确认 search 模块在列）；验证工程加入第一节三个依赖（transformers 替换为 mock embedding），yml 按第二节配置但 host/port/password 走环境变量（`host.docker.internal:26379`）；embedding mock 提供 OpenAI 协议的 `/v1/embeddings` 端点，返回确定性 8 维向量。应用启动后：

```text
[app] started: True | error lines: 0
mock 收到 embeddings 调用: n=1 enc=float      <- 维度探测请求
```

应用零报错启动，并且**确实向 embedding 端点发了一次调用**——这就是"探测向量维度"的那一次请求，拿到了 8 维。随即在 Redis 侧验证索引：

```text
FT.INFO lee-vectorstore
  index_name  lee-vectorstore
  key_type    JSON
  prefixes    embedding:
  $.content   TEXT WEIGHT 1
  $.embedding VECTOR HNSW  data_type FLOAT32  dim 8  distance_metric COSINE
  num_docs    0
```

索引自动创建成功，且与配置逐项对应：名字是 `index-name` 配的 `lee-vectorstore`，前缀是 `prefix` 配的 `embedding:`，维度 8 来自 embedding 探测（换成课程的真实 transformers 模型，维度就是模型的输出维度，如 1024）。`num_docs 0` 表示还没有文档入库——`embedding:*` 键也是空的，文档的写入正是下一节的主题。课程用"启动成功"判断集成是否 OK，本实测把判断升级成了可检查的具体证据。

## 四、存进去的文档长什么样

既然选了 JSON 键，每份知识文档入库后在 Redis 里的形态就不难推演——一个 `embedding:` 前缀的键，对应这样一份 JSON 文档：

```json
{
  "content": "员工入职满一年可享五天年假，入职满十年可享十天年假。",
  "metadata": { "fileName": "员工入职手册.txt" },
  "embedding": [0.023, -0.117, 0.098, "..."]
}
```

三个字段正好对应索引里的两条属性：`content` 是文档文本（TEXT 字段，可全文检索），`embedding` 是向量（VECTOR 字段，KNN 检索用），`metadata` 是随行的元数据字典——写入时不参与索引、读取时随文档一起返回，用来携带"这段内容来自哪个文件"这类溯源信息。这个结构解释了框架选 JSON 的合理性：一次取出就是"原文 + 来源 + 向量"三件套，检索后无需二次回表。而 `metadata` 里的 `fileName` 从哪来？正是 7-4 上传文档时塞进去的——两节课在这里接上了头。

维度与规模的代价也值得提一句：向量的每一维都是一个 float32，维度越高语义表达越强，但单条文档占用的内存也线性增长（1024 维约 4KB 纯向量），所以 embedding 模型的选择是存储成本与检索质量之间的权衡，这也是课程让 embedding 模型可替换（transformers/Ollama/OpenAI 协议皆可）的深层原因。

## 小结

- 四个依赖各就各位：advisors（对话桥）、vector-store-redis（向量库）、model-transformers（本地 embedding，模型文件来自 HuggingFace）、tika（文档解析）。
- yml 两块配置对应 Redis 的两种身份：`spring.data.redis` 缓存库连接、`spring.ai.vectorstore.redis` 向量库（initialize-schema / index-name / prefix）；`'embedding:'` 带冒号的值必须加单引号。
- `initialize-schema: true` 让应用启动时自动建索引：先发起一次 embedding 调用探测维度，再 FT.CREATE——实测维度 8 与 mock 输出一致。
- 实测索引结构与手工实验不同：Spring AI 的 Redis 向量库用 JSON 键打包"文本 + 元数据 + 向量"（`$.content` TEXT、`$.embedding` VECTOR HNSW COSINE），是框架的自动管理形态。
- 验收从"启动没报错"升级为"Redis 里出现配置指定的索引"——这是本章后续写入文档的检查基准。
