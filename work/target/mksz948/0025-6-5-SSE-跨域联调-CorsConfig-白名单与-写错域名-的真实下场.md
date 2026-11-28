---
disableNunjucks: true
title: "SSE 跨域联调：CorsConfig 白名单与「写错域名」的真实下场"
date: 2026-11-23 09:48:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# SSE 跨域联调：CorsConfig 白名单与「写错域名」的真实下场

上一节接口自测全通，浏览器一联调就被 CORS（跨源资源共享，Cross-Origin Resource Sharing）拦在门外，这是前后端分离开发的必经关卡。这一节讲清两件事：浏览器为什么拦、后端白名单怎么配。配置本身只有十行，但坑都藏在细节里：白名单域名差一个都不行；老教程里 `allowedOrigins("*")` 配合 `allowCredentials(true)` 的写法在新版 Spring 里会出事，而且实测发现它**不是启动时报错，而是第一个跨源请求才炸**。这一节把这两种「下场」都抓了现行。

## 一、浏览器为什么拦你：同源策略

浏览器的规矩是：只有**协议、IP（域名）、端口**三者完全一致，才算同源，页面里的脚本才能自由访问。课程的前端页面跑在 `10.0.0.8:5501`（Live Server），后端在 `10.0.0.8:9090`，IP 相同但端口不同，就是跨源：

```mermaid
flowchart LR
    P["页面 http://10.0.0.8:5501"] -->|协议相同 IP相同 端口不同| X["跨源"]
    P -->|"fetch /sse/connect"| B["后端 http://10.0.0.8:9090"]
    B -.->|响应缺 Access-Control-Allow-Origin| K["浏览器拒收 6-4 的报错现场"]
```

这是浏览器的安全机制：防止恶意网站冒充你去读写别家站点的数据。注意它管的是**浏览器**：上一章 Java 服务端调 DeepSeek 完全不受影响，服务器之间不存在同源限制。所以解法只能在后端：服务器明确声明「我允许哪些来源访问」，浏览器看到声明才会放行。

## 二、CorsConfig：给后端开白名单

新建配置类实现 `WebMvcConfigurer`（来源：课程源码 `com/itzixi/CorsConfig.java`）：

```java
package com.itzixi;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * @ClassName CorsConfig
 * @Author 风间影月
 * @Version 1.0
 * @Description CorsConfig
 **/
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Value("${website.domain}")
    private String domain;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(domain)
                .allowedMethods("*")
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(60 * 60);

    }
}
```

五个配置各管一件事：`addMapping("/**")` 表示对所有路径生效（`/sse/connect`、`/sse/sendMessage` 全覆盖）；`allowedOrigins(domain)` 是**来源白名单**；`allowedMethods("*")` 放行全部请求方法；`allowedHeaders("*")` 允许请求携带任意自定义头，开发中常用的令牌、用户信息都放在请求头里，必须开；`allowCredentials(true)` 允许携带 Cookie 等凭证；`maxAge(60 * 60)` 让浏览器把预检结果缓存一小时，减少重复的协商请求。

白名单域名没有写死，而是用 `@Value("${website.domain}")` 从配置注入，在 `application-dev.yml` 里声明（来源：课程源码）：

```yaml
website:
  domain: http://10.0.0.8:5501
```

这正是 4-4 多环境配置的用武之地：本地联调是 `http://10.0.0.8:5501`，生产环境是正式域名，各自在 dev/prod 配置文件里写各自的值，代码零改动。

## 三、实测一：没有配置，就是 6-4 的报错现场

先验证「不配会怎样」。把 CorsConfig 移出工程重新打包启动，模拟浏览器行为，带上 `Origin: http://10.0.0.8:5501` 请求头调用接口：

```text
[A] no-cors-config + Origin -> HTTP 200 | has ACAO: False | body: OK
```

响应本身完全正常（200、body 正确），但**响应头里没有 `Access-Control-Allow-Origin`**。同源策略下，浏览器的 JavaScript 收到这种响应会直接拒收并抛出红色跨域错误，所以那个报错看起来凶，其实服务端自始至终「响应成功」，缺的只是一个声明头。这也是很多初学者困惑的点：curl/Postman 一切正常，唯独浏览器报错，因为只有浏览器执行同源策略。

## 四、实测二：白名单是精确匹配，差一点都不行

把 CorsConfig 加回来（白名单 `http://10.0.0.8:5501`），三组对照：

```text
[B1] Origin: http://10.0.0.8:5501  -> HTTP 200 | ACAO: http://10.0.0.8:5501 | ACAC: true
[B2] Origin: http://10.0.0.1:5501  -> HTTP 403 | body: Invalid CORS request
[B3] OPTIONS 预检请求              -> HTTP 200 | ACAO: ... | Access-Control-Max-Age: 3600
```

B1：来源与白名单一致，响应头带上了 `Access-Control-Allow-Origin: http://10.0.0.8:5501`（回显来源），并附 `Access-Control-Allow-Credentials: true`，浏览器看到声明即放行。

B2：来源差了一个数字（`10.0.0.1` 对 `10.0.0.8`），直接 **403 Invalid CORS request**。这就是课程实测里「配置完还报错」的原因：白名单域名与页面实际来源不一致。白名单匹配是协议、域名、端口全等的精确匹配，配置前先用浏览器地址栏核对页面真实来源。

B3 是预检请求：浏览器对跨源请求有时会先发一个 `OPTIONS` 探路，问清「能不能用这个方法、能不能带这些头」，服务端按白名单答复后才发正式请求。实测响应里 `Access-Control-Max-Age: 3600` 正是 `maxAge(60*60)` 的落地，浏览器会把这个答复缓存一小时，期间同源请求不再重复预检。

## 五、实测三：老写法的真实下场——启动正常，请求才炸

早期教程常用通配符一把梭：`allowedOrigins("*")` 配 `allowCredentials(true)`，表示「所有来源都允许、还带凭证」。课程提到「新版本不允许这么写了」。实测把这个「不允许」精确化了：把白名单改成 `"*"` 后重新打包启动：

```text
[C] 应用启动: 成功（Tomcat started，无任何报错）
[C] 第一个带 Origin 的请求 -> HTTP 500
ERROR ...java.lang.IllegalArgumentException: When allowCredentials is true,
allowedOrigins cannot contain the special value "*" since that cannot be set
on the "Access-Control-Allow-Origin" response header. To allow credentials
to a set of origins, list them explicitly without the special "*" value, or
switch to "allowedOriginPatterns"...
```

与直觉相反，**应用启动完全正常，错误延迟到第一个跨源请求才爆出**（Spring 在请求期做校验，而 CORS 又只在真有 Origin 头时才介入）。这比启动即失败更危险，测试时没人点界面就发现不了。规范做法有两条：像课程那样明确列出允许的来源；或改用 `allowedOriginPatterns("*")`（通配符语义，兼容 credentials）。生产环境强烈建议前者，白名单宁窄勿宽。

## 六、课上的第二个插曲：open 通了，message 却收不到

课程里 CORS 配好后还有一段值得记住的排障：页面 `open` 事件正常触发，`sendMessage` 调用也返回 OK，但前端就是收不到消息，控制台还不报错。讲师用断点逐层追踪（这也是课程强调的程序员必备技能），最后发现 AI 代码补全把事件名写成了 `.name(msgType.value())`，把中文描述「消息完成」当成了事件名发出去，前端监听的是 `message`，名字对不上自然进不了监听器。改回 `.name(msgType.type)` 后消息立即到达。这份验证工程从第一天就用的 `msgType.type`，所以 6-4 的消息一推就到。两个插曲合起来就是这一节的完整教训：**白名单要精确匹配，AI 生成的代码要核对细节**。

## 小结

- 同源策略只约束浏览器：协议+IP+端口全等才是同源；跨源报错时服务端往往「响应正常」，缺的只是 `Access-Control-Allow-Origin` 声明头。
- `CorsConfig implements WebMvcConfigurer` 重写 `addCorsMappings`：`/**` 全路径、来源白名单、放行方法与头、凭证开关、预检缓存时长；白名单域名用 `@Value` 注入，dev/prod 各配各的。
- 实测三态：无配置 → 200 但无 ACAO（浏览器拒收）；来源匹配 → ACAO 回显放行；来源差一个数字 → 403 Invalid CORS request。白名单是精确匹配。
- 预检 OPTIONS 请求实测返回 `Access-Control-Max-Age: 3600`，浏览器缓存预检结果减少重复协商。
- `allowedOrigins("*")` + `allowCredentials(true)` 在 Spring Boot 3.5 下启动正常、首个跨源请求 500（`IllegalArgumentException`），排查时应直接检查日志中的该异常；替代方案是明确列出来源或改用 `allowedOriginPatterns`。
