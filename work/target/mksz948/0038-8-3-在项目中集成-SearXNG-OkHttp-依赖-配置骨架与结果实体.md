---
disableNunjucks: true
title: "在项目中集成 SearXNG：OkHttp 依赖、配置骨架与结果实体"
date: 2026-11-23 10:14:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 在项目中集成 SearXNG：OkHttp 依赖、配置骨架与结果实体

上一节把 SearXNG 这个元搜索引擎装成了本地服务，网页能搜、`/search?format=json` 能吐结构化数据。这一节回答的问题是：**Java 项目怎么「接住」这个搜索能力？** 答案出奇地简单：SearXNG 没有官方 Java SDK，也根本不需要：它本质上就是一个 HTTP 服务，集成它 = 选一个 HTTP 客户端 + 写好配置 + 定义好结果实体，三件事搭出一个可扩展的骨架。本节完成这套骨架并实测：SearXNG 容器返回 200 的 JSON 契约，骨架工程经 Maven 容器构建、JDK 21 容器启动，自定义配置成功注入。

## 一、集成思路：一次 HTTP 请求的事

先想清楚数据要怎么流。SearXNG 部署在本机 6080 端口，应用要做的只是：拼一个带查询词的 URL → 发 HTTP 请求 → 拿回 JSON → 解析成 Java 对象列表 → 交给大模型加工。整条链路没有任何需要「对接」的私有协议：

```mermaid
flowchart LR
    A[SpringBoot 应用] --> B[OkHttp 客户端]
    B --> C[SearXNG 服务 /search?format=json]
    C --> D[聚合上游引擎的结果 JSON]
    D --> E[解析为 SearchResult 列表]
    E --> F[交给大模型加工输出]

    style C fill:#e8f4fd,stroke:#2196f3
```

这张图的关键在于：**SearXNG 对应用是纯接口关系**。网页界面是给人用的，`format=json` 是给程序用的，两者互不影响。也正因为如此，集成它不需要引什么「搜索依赖」，需要的只是一个能发 HTTP 请求的客户端，课程选择了 OkHttp。

## 二、第一步：pom 里引入 OkHttp

OkHttp 是 Square 出品的 HTTP 客户端，轻量、链式 API、同步异步都顺手。在 `mcp-client` 模块的 pom 中加入（来源：仓库 `mcp-client/pom.xml`）：

```xml
<dependency>
    <groupId>com.squareup.okhttp3</groupId>
    <artifactId>okhttp</artifactId>
    <version>4.12.0</version>
</dependency>
```

粘贴后记得刷新 Maven，让坐标加载进来。注意 groupId 是 `com.squareup.okhttp3`，如果写成老的 `com.squareup.okhttp` 会拉到 2.x 旧版，API 完全对不上。

## 三、第二步：把搜索地址和条数写进 yml

发请求需要目标地址。把 SearXNG 的接口地址提取成配置项，而不是硬编码在 Java 里，换个端口、换个服务器只改配置不改代码。在 `application.yml` 里自定义一棵配置树（来源：仓库 `application.yml` 最终版）：

```yaml
internet:
  websearch:
    searxng:
      url: http://localhost:6080/search
      counts: 10
```

`url` 是 SearXNG 的搜索接口；`counts` 是这次搜索要保留的结果条数。这个数字值得单独说：SearXNG 一次搜索可能返回几百上千条，但我们拿到结果是要**交给大模型处理的**：条数太多，数据量庞大，模型响应变慢，消耗的 token 也水涨船高，token 多了花钱就多；条数太少（比如 2 条）信息又不够用。讲课时的参考区间是 15~25 条，最终仓库落定在 10，这是个可调参数，按你模型的上下文窗口和成本预算权衡即可。

## 四、第三步：SearchResult 实体（11 个字段挑 4 个）

8-2 实测过 SearXNG 的 JSON 契约：`results` 数组里每条结果自带 `title`、`url`、`content`、`score`、`parsed_url`、`engines`、`img_src`、`thumbnail`、`priority`、`positions`、`category` 等字段。但 Java 实体不需要照单全收，交给大模型的核心信息就是四样：**标题（title）、链接（url）、摘要（content）、相关度得分（score）**。于是有了这个精简实体（来源：仓库 `bean/SearchResult.java`）：

```java
package com.itzixi.bean;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

/**
 * @ClassName SearchResult
 * @Author 风间影月
 * @Version 1.0
 * @Description SearchResult
 **/
@Data
@ToString
@AllArgsConstructor
@NoArgsConstructor
public class SearchResult {

    private String title;
    private String url;
    private String content;
    private double score;

}
```

四个 Lombok 注解免掉了手写 getter/setter、toString 和两个构造器。`score` 用 `double` 而不是 `float`，理由是知识库搜索那节见过相关度得分的小数位相当长，double 精度更稳；哪怕直接声明成 `String` 也能跑，只是丢了类型语义。

## 五、第四步：Service 接口与实现骨架

先定义接口，一个方法足够（来源：仓库 `service/SesrXngService.java`）：

```java
package com.itzixi.service;

import com.itzixi.bean.SearchResult;

import java.util.List;

public interface SesrXngService {

    /**
     * @Description: 调用本地搜索引擎searxng进行搜索
     * @Author 风间影月
     * @param query
     * @return List<SearchResult>
     */
    public List<SearchResult> search(String query);

}
```

然后是骨架实现。这一节不写请求逻辑（下一节填），先把两个配置变量注入进来：

```java
package com.itzixi.service.impl;

import com.itzixi.bean.SearchResult;
import com.itzixi.service.SesrXngService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class SesrXngServiceImpl implements SesrXngService {

    @Value("${internet.websearch.searxng.url}")
    private String SEARXNG_URL;

    @Value("${internet.websearch.searxng.counts}")
    private Integer COUNTS;

    @Override
    public List<SearchResult> search(String query) {
        // 本节先搭架子，真实的请求与解析在后续章节填入
        return Collections.emptyList();
    }

}
```

`@Value("${...}")` 把 yml 里的值灌进字段。这里有个自检小技巧：在 IDEA 里按住 Ctrl 点注解里的 `${internet.websearch.searxng.url}`，**能跳转到 yml 对应行，说明映射写对了**；跳不过去就是键名拼错了，运行时会报注入失败。

## 六、实测：契约验证 + 骨架验证

**验证一：SearXNG 接口契约。** 本机用 Docker 起一次性容器 `mksz948-searxng-83`（映射 26081，挂载开启 `formats: [html, json]` 的 settings.yml，用完即删）。启动后真实请求输出：

```text
GET http://localhost:26081/                                   -> 200
GET /search?q=spring+ai&format=json                           -> 200

{"query": "spring ai", "results": [], "answers": [],
 "corrections": [], "infoboxes": [], "suggestions": [],
 "unresponsive_engines": [["brave", "timeout"],
                          ["duckduckgo", "timeout"],
                          ["google cse", "timeout"]]}
```

顶层结构与字段名和 8-2 的结论一致，`SearchResult` 要解析的 `results` 数组就在这个 JSON 里。如实记录：`results` 为空、`unresponsive_engines` 报告上游引擎超时——测试容器的网络访问不到外部搜索引擎，这与 8-2 的现象相同。**接口契约成立**（200 + 完整 JSON 结构），结果是否回流取决于部署环境的网络，这也是元搜索「按网络挑引擎」的现实一面。

**验证二：骨架工程可构建、可启动、配置可注入。** 按这套代码搭一个最小工程（Spring Boot 3.5.0 + Java 21 + lombok + okhttp 4.12.0，外加一个检查配置的验证控制器），用 maven:3.9 + JDK 21 容器执行 `mvn package`：

```text
[INFO] BUILD SUCCESS
[INFO] Total time:  01:24 min
```

产物 jar 用 eclipse-temurin:21 容器 `java -jar` 启动，日志关键行：

```text
o.s.b.w.embedded.tomcat.TomcatWebServer  : Tomcat started on port 8080 (http) with context path '/'
com.itzixi.Application                   : Started Application in 3.582 seconds (process running for 4.535)
```

随后真实 HTTP 验证：

```text
GET /internet/config-check       -> 200 {"counts":10,"url":"http://localhost:6080/search"}
GET /internet/search?query=x     -> 200 []
```

第一个接口证明 yml 的两个自定义键被正确解析注入（键名写错应用根本起不来）；第二个返回空数组，正是骨架阶段 `search` 方法的预期行为——等 8-5 填入 OkHttp 请求与 JSON 解析后，再对这条链路做全链路验证。

## 小结

- SearXNG 没有、也不需要官方 SDK：集成 = HTTP 客户端 + 配置项 + 结果实体，三者就位骨架即成。
- pom 引入 `com.squareup.okhttp3:okhttp:4.12.0`，注意 groupId 别拿成 2.x 的旧坐标。
- 自定义配置树 `internet.websearch.searxng.url/counts`：url 提取为可变参数，counts 权衡 token 成本与信息量，参考区间 15~25，仓库最终取 10。
- SearchResult 只挑 title/url/content/score 四个字段，够大模型用就行，score 用 double 保精度。
- `@Value` 注入 + Ctrl 点击跳转是配置映射的快速自检；实测层面，构建、启动、配置注入三关全过，JSON 解析留待 8-5 全链路验证。
