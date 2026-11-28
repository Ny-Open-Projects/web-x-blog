---
disableNunjucks: true
title: "构建 SearXNG 的 URL 请求地址：HttpUrl 参数编码与 OkHttpClient 装配"
date: 2026-11-23 10:16:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 构建 SearXNG 的 URL 请求地址：HttpUrl 参数编码与 OkHttpClient 装配

上一节把 OkHttp 依赖、配置项和 SearchResult 实体搭成了骨架，但 `search()` 还是空的。这一节让请求真正「发得出去」：先把 OkHttpClient 装配成 Spring Bean，再用 HttpUrl 构建器把查询词安全地拼进 URL，最后加上控制器测试入口。别小看「拼 URL」这件事：查询词里出现中文、空格、`&` 符号时，手拼字符串会悄悄产出错误的请求，而本节实测把这个坑真实复现了出来。

## 一、先把 OkHttpClient 装配成 Bean

服务里要发请求，就需要拿到一个 OkHttpClient 实例。课程的做法不是每次 `new OkHttpClient()`，而是在根包下建一个配置类，把它注册成 Spring 容器里的单例 Bean（来源：仓库 `OKHttpConfig.java`）：

```java
package com.itzixi;

import okhttp3.OkHttpClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.concurrent.TimeUnit;

@Configuration
public class OKHttpConfig {

    @Bean
    public OkHttpClient okHttpClient() {
        return new OkHttpClient.Builder()
                .connectTimeout(30, TimeUnit.SECONDS)
                .readTimeout(60, TimeUnit.SECONDS)
                .build();
    }

}
```

两个超时值得分清：`connectTimeout(30)` 是**建立 TCP 连接**最多等 30 秒，`readTimeout(60)` 是连接建立后**等待响应数据**最多等 60 秒。搜索这种场景响应可能较慢，读超时给得比连接超时更宽裕。为什么坚持用 Bean 而不是到处 new？OkHttpClient 内部维护连接池和线程池，全局共享一个实例才能复用连接、集中调参，每个请求 new 一个客户端是典型反模式。

服务实现类用 Lombok 的 `@RequiredArgsConstructor` 配合 `private final` 声明依赖（来源：仓库 `SesrXngServiceImpl.java`，本节阶段）：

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

    // ...
}
```

`private final` 意味着这个字段必须在构造时就有值，`@RequiredArgsConstructor` 会为所有 final 字段生成构造函数，Spring 于是走构造器注入。写完那一刻 IDEA 里会出现红色波浪线，提示「找不到 OkHttpClient 这个 Bean」，这正是上一节骨架启动不了它的原因；补上 OKHttpConfig 之后波浪线消失，依赖链闭合。

## 二、HttpUrl 构建器：查询词的「安全拼装」

拿到客户端后，请求的第一步是构建 URL。课程用 OkHttp 的 `HttpUrl` 而不是字符串拼接（来源：仓库 `SesrXngServiceImpl.java`）：

```java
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

    // 发送请求（响应体的解析在下一节完成，本节先验证URL构建与请求可达）
    try (Response response = okHttpClient.newCall(request).execute()) {
        log.info("SearXNG响应状态码：{}", response.code());
    } catch (IOException e) {
        throw new RuntimeException(e);
    }

    return Collections.emptyList();
}
```

三段式：`HttpUrl.get(配置的地址)` 先解析出基址，`newBuilder()` 在其上叠加查询参数，`build()` 产出最终 URL。`addQueryParameter("q", query)` 做的不只是拼键值对，它会对参数值做 **URL 编码（百分号编码）**，中文、空格、`&`、`?` 这些在 URL 里有特殊含义的字符都会被转成安全的 `%XX` 形式。`log.info` 打印最终地址是个值得保留的习惯：联调阶段一眼就能确认请求长什么样。

整条调用链如下，注意每一次「传递」都是参数从用户输入到线上字节的旅程：

```mermaid
sequenceDiagram
    participant U as Browser
    participant C as InternetController
    participant S as SesrXngServiceImpl
    participant H as HttpUrl构建器
    participant O as OkHttpClient
    participant X as SearXNG

    U->>C: GET /internet/test?query=风间影月
    C->>S: search(query)
    S->>H: addQueryParameter q=format=json
    H->>S: URL中q被编码为%E9%A3%8E...
    S->>O: newCall(request).execute()
    O->>X: GET /search?q=%E9%A3%8E...&format=json
    X->>O: 200 + JSON
    O->>S: Response
    S->>C: List SearchResult
```

## 三、InternetController：给搜索一个测试入口

骨架要能被浏览器触发，加一个控制器（来源：仓库 `controller/InternetController.java`）：

```java
@RestController
@RequestMapping("internet")
public class InternetController {

    @Resource
    private SesrXngService sesrXngService;

    @GetMapping("/test")
    public Object test(@RequestParam("query") String query){
        return sesrXngService.search(query);
    }

}
```

`GET /internet/test?query=搜索词` 直接在浏览器地址栏就能测，`@RequestParam` 会把 URL 里编码过的查询词解码回原始字符串，交给 service。

## 四、实测：编码往返成功，手拼 URL 静默翻车

本机用两个一次性 Docker 容器复现了这条链路：SearXNG 容器（`mksz948-searxng-84`，映射 26084，挂载开启 json 的 settings.yml）+ 按上述代码构建的应用（Spring Boot 3.5.0 + Java 21，maven:3.9 容器 `mvn package` 构建成功，temurin:21 容器启动，`Started Application in 3.569 seconds`）。应用容器内访问宿主机的 SearXNG 用的是 `host.docker.internal`（本机开发时写 `localhost:6080` 即可，见上一节 yml）。

**验证一：中文查询词的编码往返。** 请求 `GET /internet/test?query=风间影月`，应用日志真实输出：

```text
c.i.s.i.SesrXngServiceImpl  : 搜索的url地址为：http://host.docker.internal:26084/search?q=%E9%A3%8E%E9%97%B4%E5%BD%B1%E6%9C%88&format=json
c.i.s.i.SesrXngServiceImpl  : SearXNG响应状态码：200
```

`风间影月` 四个汉字被 `addQueryParameter` 编码成 `%E9%A3%8E%E9%97%B4%E5%BD%B1%E6%9C%88`（正是这四个字的 UTF-8 字节），SearXNG 收到后返回 200，且响应 JSON 里 `"query": "\u98ce\u95f4\u5f71\u6708"` 的回显解码回来就是「风间影月」——编码往返完整无损。接口返回 `[]` 是预期行为：本节的 `search()` 还没解析响应体，8-5 才填上。

**验证二：手拼 URL 会「静默」出错。** 加了一个对照实验：查询词 `tom & jerry`（含空格和 `&`），用字符串手拼出 `…/search?q=tom & jerry&format=json`，再交给 `HttpUrl.get()` 解析。真实输出：

```text
handMadeUrl : http://host.docker.internal:26084/search?q=tom & jerry&format=json
httpUrlGet  : OK（宽松解析，不报错）
parsedQ     : "tom "
querySize   : 3
```

三个结果都不对劲：OkHttp 的解析器是**宽松的，根本不抛异常**；`q` 参数被截成了 `"tom "`，`&` 之后的内容被当成了第二个参数；`querySize` 变成 3，凭空多出一个名为 ` jerry` 的伪参数。没有报错、没有异常，搜索结果却已经悄悄变成了「搜 tom」——这类 bug 上线后极难排查。而同一查询词走 `addQueryParameter` 构建，实测输出：

```text
builtUrl    : http://host.docker.internal:26084/search?q=tom%20%26%20jerry&format=json
status      : 200
SearXNG响应 : {"query": "tom & jerry", "results": [], ...}
```

`&` 被编码成 `%26`、空格成 `%20`，SearXNG 回显的 query 完整保留 `tom & jerry`。这就是「构建 URL 请求地址」这节课的真正分量：**不是能不能拼出来，而是参数值永远不该由人手拼**。

如实记录：本环境的 SearXNG 容器依旧拿不到外部引擎的真实结果（`unresponsive_engines` 报告 brave/duckduckgo/google cse 超时，与 8-2、8-3 相同），但 URL 构建、编码往返、请求可达三件事的验证不依赖结果回流，全部成立。

## 小结

- OkHttpClient 注册为单例 Bean：连接池复用、超时集中管理；`connectTimeout` 管建连、`readTimeout` 管等响应。
- `@RequiredArgsConstructor` + `private final` 是构造器注入的 Lombok 写法；红色波浪线提示 Bean 缺失，补配置类即解。
- URL 构建交给 `HttpUrl.get(基址).newBuilder().addQueryParameter(...)`：百分号编码由库负责，不要手拼。
- 实测证明手拼 URL 的危害是**静默**的：`&` 截断查询词、多出伪参数、解析器还不报错；builder 版编码往返完整。
- 打印最终 URL 的日志是联调利器：一眼确认请求形态，复制到浏览器即可单独验证。
