---
disableNunjucks: true
title: "实现 OKHttp 基于 SearXNG 的实时搜索：execute 同步调用、JSON 反序列化与 toString 陷阱"
date: 2026-11-23 10:18:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 实现 OKHttp 基于 SearXNG 的实时搜索：execute 同步调用、JSON 反序列化与 toString 陷阱

上一节验证了 URL 构建与请求可达，但响应体还没被「接住」。这一节补上最后一块拼图：同步执行请求、判断响应状态、把 JSON 报文反序列化成 `List<SearchResult>`，让 `/internet/test?query=xxx` 真正吐出搜索结果。这节还有一个价值极高的翻车现场：`response.body().toString()` 险些让整个转换崩溃，而它来自 AI 编程助手的自动补全。按课程代码完整实现并双路实测：真实 SearXNG 容器 + 形状一致的本地 mock（显式标注）。

## 一、外层 Bean：SearXNGResponse 的 results 不是裸数组

先看要解析的目标。8-2、8-3 实测过 SearXNG 的响应结构：最外层是一个大 JSON 对象，`results` 数组只是其中一个字段，旁边还有 `query`、`answers`、`infoboxes`、`suggestions`、`unresponsive_engines` 等。所以不能直接把报文转成 `List<SearchResult>`，得先包一个外层对象（来源：仓库 `bean/SearXNGResponse.java`）：

```java
package com.itzixi.bean;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.util.List;

/**
 * @ClassName SearXNGResponse
 * @Author 风间影月
 * @Version 1.0
 * @Description SearXNGResponse
 **/
@Data
@ToString
@AllArgsConstructor
@NoArgsConstructor
public class SearXNGResponse {

    private String query;
    private List<SearchResult> results;

}
```

只声明 `query` 和 `results` 两个字段：前者用于确认回显的查询词，后者才是业务要的结果集。其余字段一律不声明，反序列化时自动忽略，外层 Bean 是「按需取材」，不是全量映射。

## 二、search() 完整实现：发送、判断、取报文、转换

完整的实现类如下（来源：仓库 `service/impl/SesrXngServiceImpl.java`）：

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class SesrXngServiceImpl implements SesrXngService {

    @Value("${internet.websearch.searxng.url}")
    private String SEARXNG_URL;

    @Value("${internet.websearch.searxng.counts}")
    private Integer COUNTS;

    private final OkHttpClient okHttpClient;

    @Override
    public List<SearchResult> search(String query) {

        // 构建url
        HttpUrl url = HttpUrl.get(SEARXNG_URL)
                .newBuilder()
                .addQueryParameter("q", query)
                .addQueryParameter("format", "json")
                .build();

        log.info("搜索的url地址为：" + url.url());

        // 构建request
        Request request = new Request.Builder()
                .url(url)
                .build();

        // 发送请求
        try (Response response = okHttpClient.newCall(request).execute()) {

            // 判断请求是否成功还是失败
            if (!response.isSuccessful()) throw new RuntimeException("请求失败: HTTP " + response.code());

            // 获得响应的数据
            if (response.body() != null) {
                String responseBody = response.body().string();

                SearXNGResponse searXNGResponse = JSONUtil.toBean(responseBody, SearXNGResponse.class);

                return dealResults(searXNGResponse.getResults());
            }
            log.error("搜索失败：{}", response.message());
        } catch (IOException e) {
            throw new RuntimeException(e);
        }

        return Collections.emptyList();
    }

    /**
     * @Description: 处理结果集，截取限制的个数
     * @Author 风间影月
     * @param results
     * @return List<SearchResult>
     */
    private List<SearchResult> dealResults(List<SearchResult> results) {

        return results.subList(0, Math.min(COUNTS, results.size()))
                        .parallelStream()
                        .sorted(Comparator.comparingDouble(SearchResult::getScore).reversed())
                        .limit(COUNTS).toList();
    }
}
```

四个关键点，逐个说透：

**execute() 是同步调用。** `newCall(request)` 返回一个 Call 对象，`execute()` 挡在原地直到响应回来；对应的 `enqueue()` 是异步回调。这里的场景是用户提问后等着看结果，同步语义更直观。

**try-with-resources 不是随手写的。** Response 底层持有一个活跃的 HTTP 连接，必须关闭；把 `execute()` 放进 try 的资源声明位，语句块结束自动释放——这就是上一节「把这一行挪到上方、加上括号」的那个改动。`execute()` 声明抛出的 `IOException` 也顺势被 catch 包住，转成 RuntimeException 向上抛。

**isSuccessful() 是 2xx 检查。** 失败直接抛 `RuntimeException` 并带上 HTTP 状态码，例如 502 一眼可知是网关问题。走到后面的代码，说明响应一定成功，无需重复判断；`body()` 再判空是防御 Response 没有携带实体的情况，此时用 `log.error("搜索失败：{}", response.message())` 记录原因（日志用占位符而不是字符串拼接，是 slf4j 的推荐姿势），并返回 `Collections.emptyList()`：返回空列表比返回 null 更安全，调用方不必到处判空，遍历一个空集合天然无事发生。

**body().string() 只能调用一次。** 响应体是一个只能消费一次的流，读过一次缓冲区就空了，第二次 `string()` 会抛 `IllegalStateException`。所以代码里只读一次，先把内容存进 `responseBody` 变量再反复使用。反序列化用的是 Hutool 的 `JSONUtil.toBean`，一行把 JSON 字符串灌进 SearXNGResponse。

整个流程一张图收束：

```mermaid
flowchart TD
    A[构建 HttpUrl 并编码参数] --> B[Request.Builder 封装请求]
    B --> C[execute 同步执行]
    C --> D{isSuccessful 2xx}
    D -- 否 --> E[抛 RuntimeException 带 HTTP 状态码]
    D -- 是 --> F{body 是否为空}
    F -- 为空 --> G[log.error 记录 message] --> H[返回空列表]
    F -- 有数据 --> I[string 读取报文 只能读一次]
    I --> J[JSONUtil.toBean 转 SearXNGResponse]
    J --> K[dealResults 截取并按 score 降序]
    K --> L[返回 List SearchResult]
```

`dealResults` 里的 `subList` 截取、按 `score` 降序排序与 counts 参数的取舍是下一节的正题，这里先记住结论：SearXNG 原始结果已经按相关度从高到低排好（实测见 score 1.411 → 0.5 → 0.1 的次序），这层处理保证**条数可控、次序稳定**。

## 三、实测一：toString 陷阱——AI 补全也会埋雷

课程里真实发生过一次 500 错误：转换那行 `JSONUtil.toBean` 抛异常，断点调试发现报文压根没取对：`response.body()` 被写成了 `.toString()` 而不是 `.string()`（IDE 编程助手自动补全的锅）。`toString()` 是 Object 的默认实现，返回的是**对象的引用描述**，不是报文内容，拿它去解析 JSON 必然失败。测试工程里复现了这个对比，真实输出：

```text
GET /probe/tostring?query=spring ai

bodyToString     : okhttp3.internal.http.RealResponseBody@5a5cd9b9
bodyStringPrefix : {
  "query": "spring ai",
  "results": [
    {
      "title": "[MOCK] Spring AI 入门教程",
```

同一个 body 对象：`toString()` 给出的是 `okhttp3.internal.http.RealResponseBody@5a5cd9b9` 这样一个类名加哈希码的描述串；`string()` 才是真正的 JSON 报文。调试这类问题时，断点里 evaluate 的应该是 `body().string()`（注意它消费流），或者干脆在代码里先 `String responseBody = response.body().string()` 存下来再看。

## 四、实测二：全链路——真实 SearXNG 与 mock 双路验证

本机起一次性 SearXNG 容器（`mksz948-searxng-85`，26087 端口）与应用容器（maven:3.9 容器构建成功 27.8s，temurin:21 容器启动），按课程代码完整实现了 search 链路。**结果层如实记录**：真实 SearXNG 返回 `[]`，`unresponsive_engines` 报告上游引擎超时（测试容器访问不到外网搜索引擎，与 8-2/8-3/8-4 同因），日志里构建的请求是 `…/search?q=spring%20ai&format=json`，编码与可达性无恙。

为了让「JSON → 对象 → 降序列表」这段解析链路有数据可验，另起了一个**本地 mock 服务**（显式标注：这是模拟的 SearXNG 响应，非真实引擎；报文字段形状与真实响应一致，`title` 带有 [MOCK] 标记），并故意把三条结果的 score 写成乱序（0.5、1.411、0.1）输入。应用指向 mock 后的真实输出：

```text
GET /internet/test?query=spring ai

[{"title":"[MOCK] Spring AI 官方参考文档","url":"https://docs.spring.io/spring-ai/reference/",
  "content":"Spring AI reference documentation, version 1.0.0 GA.","score":1.411},
 {"title":"[MOCK] Spring AI 入门教程","url":"https://example.com/spring-ai-tutorial",
  "content":"Spring AI 是面向 AI 工程的应用框架，提供 ChatClient、向量库等统一抽象。","score":0.5},
 {"title":"[MOCK] GitHub - spring-projects/spring-ai","url":"https://github.com/spring-projects/spring-ai",
  "content":"An Application Framework for AI Engineering, mirror of the official repository.","score":0.1}]
```

mock 服务器侧收到的请求：`/search?q=spring%20ai&format=json`。三个证据链完整：乱序输入被 `dealResults` 排成 **1.411 → 0.5 → 0.1 的降序**（与课程观察到的 SearXNG 原生排序一致）；Hutool 的 `toBean` 把只声明了 `query`/`results` 的外层 Bean 映射成功，未声明的 `answers`、`infoboxes` 等字段被忽略；每个 `SearchResult` 的四个字段（title/url/content/score）都正确落位。

## 小结

- 响应解析三步走：`isSuccessful()` 判状态、`body().string()` 取报文（只能读一次）、`JSONUtil.toBean` 反序列化；外层 Bean 只声明 `query` + `results`，其余字段自动忽略。
- `execute()` 同步等待响应，`try-with-resources` 保证 Response 持有的连接必然关闭；失败路径抛带状态码的异常，body 缺失时记日志返回空列表，`emptyList` 比 `null` 对调用方更友好。
- `body().toString()` 是真实踩过的坑：返回对象引用描述而非报文，拿去解析必崩；来源是编程助手的自动补全，AI 建议要过一遍脑子。
- SearXNG 原生结果按 score 从高到低排列；`dealResults` 用 subList 截取 + Stream 排序保证条数与次序可控，counts 参数在下一节展开。
- 全链路实测：真实 SearXNG 契约可达（结果回流取决于网络环境），mock 数据（显式标注）验证了乱序到降序的完整解析链路。
