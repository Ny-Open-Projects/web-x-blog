# 5-3 AOP 环绕切面：给大模型调用自动计时

前两节把 DeepSeek 模型接进了 Spring Boot 项目，同步调用和流式输出都跑通了。但工程上马上会冒出一个新问题：大模型的响应时间很不稳定——简单问题几百毫秒就回，复杂问题可能要十几秒。如果想监控每一次模型调用的耗时，难道要在每个 service 方法首尾各写一遍计时代码？这一节用 Spring AOP（面向切面编程，Aspect Oriented Programming）优雅地解决：一个切面类加一行切点表达式，让包下所有方法自动计时，并按耗时长短自动选择日志级别。文末还会揭晓一个流式调用的反直觉陷阱——切面测出 3 毫秒的接口，客户端实际读了 9 秒。

## 先看不优雅的写法，再谈为什么用 AOP

最直接的办法是在每个方法里手工计时：

```java
// 暴力做法：每个方法都要重复这一套
long begin = System.currentTimeMillis();
String result = chatClient.prompt(prompt).call().content();
long cost = System.currentTimeMillis() - begin;
log.info("chatTest 耗时 {} 毫秒", cost);
```

`System.currentTimeMillis()` 返回当前时间的毫秒数，前后相减就是这段代码的执行耗时。方法少的时候这么写没问题，但项目里有十几个 service 方法时，同样的四行代码就要复制十几遍，而且以后想把"打印日志"改成"写入监控平台"，就得改十几处。

计时这种"每个方法都需要、又不属于业务本身"的逻辑，在架构上叫**横切关注点**（cross-cutting concern）。Spring 的答案就是 AOP：把这段横切逻辑写成一个**切面**（Aspect），声明它要"包住"哪些方法，剩下的事交给框架。像下面这样，计时代码只存在一份，却对所有匹配的方法生效：

```mermaid
graph LR
    A[Controller] --> P[动态代理对象]
    P -->|进入前: 记录开始时间| ASP[AOP 切面]
    ASP --> T[真正的 ChatServiceImpl 方法]
    T --> ASP
    ASP -->|返回前: 计算耗时 打分级日志| P
    P --> A
```

关键在于：Spring 容器注入 Controller 的并不是你写的 `ChatServiceImpl` 原始对象，而是一个代理对象。调用先落在代理上，代理再调用切面逻辑和真实方法——这就是 AOP 能"插在方法外面"的原理。

## 第一步：引入 AOP 依赖

课程工程 `mcp-client/pom.xml` 中加入（来源：课程源码 `mcp-client/pom.xml`）：

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-aop</artifactId>
</dependency>
```

注意 groupId 是 `org.springframework.boot`，别和 Spring AI 的 starter 混淆。这个 starter 会带入 AspectJ 的织入库（aspectjweaver），Spring 正是借它来解析切点表达式。pom 保存后刷新 Maven，依赖下载完成即可，不需要任何额外配置——Spring Boot 的自动配置已经把切面机制准备好了。

## 第二步：写切面类 ServiceLogAspect

在根包 `com.itzixi` 下新建切面类。下面是本节使用的完整实现（基于课程源码 `com/itzixi/ServiceLogAspect.java`——仓库里该文件在下一节之后升级成了 StopWatch 版本，本节先讲手工计时版本，便于看清原理）：

```java
package com.itzixi;

import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

/**
 * 以日志的形式统计 service 包下所有方法的执行耗时
 */
@Slf4j      // lombok 提供的日志对象 log
@Component  // 交给 Spring 容器扫描，切面必须是被容器管理的 Bean 才会生效
@Aspect     // 声明这是一个切面类
public class ServiceLogAspect {

    /**
     * AOP 环绕切面：
     * 第一个 *              —— 返回任意类型，void 也匹配
     * com.itzixi.service.impl —— 要切的 class 所在的包
     * ..                    —— 匹配当前包及子包
     * 第二个 *              —— 匹配当前包及子包下的任意 class
     * 第三个 *              —— 匹配任意方法名
     * (..)                  —— 匹配任意方法参数
     */
    @Around("execution(* com.itzixi.service.impl..*.*(..))")
    public Object recordTimeLog(ProceedingJoinPoint joinPoint) throws Throwable {

        // 1. 开始时间
        long beginTime = System.currentTimeMillis();

        // 2. 让切点继续往下执行，service 方法在这里才真正被调用
        Object proceed = joinPoint.proceed();

        // 3. 切点描述：类全限定名.方法名
        String point = joinPoint.getTarget().getClass().getName()
                + "." + joinPoint.getSignature().getName();

        // 4. 结束时间与耗时
        long endTime = System.currentTimeMillis();
        long takeTime = endTime - beginTime;

        // 5. 按耗时分级别打印
        if (takeTime > 3000) {
            log.error("{} 耗时偏长：{} 毫秒", point, takeTime);
        } else if (takeTime > 2000) {
            log.warn("{} 耗时中等：{} 毫秒", point, takeTime);
        } else {
            log.info("{} 耗时：{} 毫秒", point, takeTime);
        }

        // 6. 把真实方法的返回值抛出去，调用方才能拿到结果
        return proceed;
    }
}
```

有三个容易踩坑的地方：

- `joinPoint.proceed()` 是环绕通知的心脏。只有调用了它，被切到的 service 方法才会执行；忘了调用，方法就永远不会跑。
- 最后必须 `return proceed`。环绕通知的返回值会替换掉原方法的返回值，不返回，Controller 拿到的就是 null。
- 方法签名要 `throws Throwable`，因为 `proceed()` 声明了抛出 Throwable，代理层需要放行原方法可能抛出的任何异常。

## 切点表达式逐符号拆解

`@Around` 的值是一段 AspectJ 的 `execution` 表达式，它决定了哪些方法会被切到。别把它当咒语背，拆开看每个符号都有明确含义：

```mermaid
flowchart LR
    A["execution( * com.itzixi.service.impl .. * . * (..) )"] --> B1["* 返回任意类型"]
    A --> B2["com.itzixi.service.impl 目标包名"]
    A --> B3[".. 包含子包"]
    A --> B4["* 任意类"]
    A --> B5["* 任意方法名"]
    A --> B6["(..) 任意参数"]
```

| 片段 | 含义 |
|---|---|
| `execution(...)` | 匹配"方法执行"这个事件（还有按注解匹配等其他写法） |
| 第一个 `*` | 返回值任意，可以是 void、String、Flux 等任何类型 |
| `com.itzixi.service.impl` | 要切的类所在的包 |
| `..` | 当前包及其所有子包（以后往 impl 下加子包也会被切到） |
| 第二个 `*` | 任意类名 |
| 第三个 `*` | 任意方法名 |
| `(..)` | 任意参数列表，零个或多个参数都匹配 |

IDEA 里有个立等可取的验证技巧：表达式写对了，编辑器左侧会出现一个可以点击的跳转图标，点一下能直接跳到被切中的方法；如果表达式写错或者一个方法都匹配不上，这个图标就是无效的。不用启动项目，写完表达式就能确认切面是否生效。

## 环绕通知的执行时序

一次请求进来，完整的调用链是这样的：

```mermaid
sequenceDiagram
    participant C as Controller
    participant P as AOP 代理
    participant A as ServiceLogAspect
    participant S as ChatServiceImpl

    C->>P: chatService.chatTest(prompt)
    P->>A: 进入环绕通知
    A->>A: beginTime = 当前毫秒
    A->>S: joinPoint.proceed() 真正执行
    S-->>A: 返回大模型回答
    A->>A: endTime = 当前毫秒 计算 takeTime
    A->>A: 按阈值选择 INFO / WARN / ERROR
    A-->>C: return proceed 原样返回结果
```

这条链说明两件事：切面是在方法"外面"包了一层，业务代码完全无感知；耗时统计精确覆盖了 `proceed()` 前后，也就是真实方法执行的完整窗口。

## 实测：三个日志分支全部命中

验证环境：Spring Boot 3.5.0 + Spring AI 1.0.0（与课程工程同版本），本地用 Docker 起了一个 OpenAI 协议兼容的 mock 服务替代 DeepSeek 做真实 HTTP 调用——真实 DeepSeek 需要 API Key，该部分链路协议一致但未做真机验证。工程用 maven 容器打包成 jar，再用 temurin:21 容器运行，通过 HTTP 接口发起请求。

为了把三个日志分支都触发，测试时给方法临时注入了 `Thread.sleep(6000)` 和 `Thread.sleep(2500)` 模拟慢调用（真实场景里慢调用来自复杂提问）。容器里的真实日志输出如下：

```text
INFO  ... com.itzixi.ServiceLogAspect : com.itzixi.service.impl.ChatServiceImpl.chatTest 耗时：443 毫秒
ERROR ... com.itzixi.ServiceLogAspect : com.itzixi.service.impl.ChatServiceImpl.chatTest 耗时偏长：6541 毫秒
WARN  ... com.itzixi.ServiceLogAspect : com.itzixi.service.impl.ChatServiceImpl.streamStr 耗时中等：2504 毫秒
```

443 毫秒是 mock 服务真实响应一次同步调用的耗时（低于 2000，走 INFO）；6541 和 2504 毫秒分别命中"大于 3000"和"大于 2000"两个分支。阈值的设定逻辑也值得借鉴：ERROR 通常绑定告警，留给真正需要人处理的慢调用；2000 到 3000 毫秒属于"值得留意但不用半夜爬起来"的中等区间。

## 陷阱：流式调用切面测出 3 毫秒，客户端却读了 9 秒

这是本节最重要的实测发现。同一个切面对流式方法 `streamStr` 计时：

```text
INFO  ... ChatServiceImpl.streamStr 耗时：3 毫秒
```

但客户端从 `/hello/chat/stream/str` 接口完整读完全部回答，实测花了 9.08 秒。切面没坏，是计时窗口和真实传输窗口根本不重合：

```mermaid
sequenceDiagram
    participant A as 切面计时窗口
    participant S as streamStr 方法
    participant F as Flux 数据流

    A->>S: beginTime
    S->>S: 组装 Flux 立即 return
    A->>A: endTime 耗时 3 毫秒
    Note over F: 以下都是切面看不到的异步过程
    F->>F: Reactor 订阅触发真实 HTTP 请求
    F->>F: 大模型分片逐个到达 共 9.08 秒
```

原因在于：`chatClient.prompt(prompt).stream().content()` 返回的 `Flux` 只是"一条待拉取的数据流水线"，方法 return 时真正的网络请求、分片接收都还没发生——它们要等下游订阅（Controller 把 Flux 写回 HTTP 响应时）才会异步执行。环绕切面只能量到 return 那一刻，所以流式接口的"切面耗时"接近 0 毫秒，并不代表用户感知的耗时。想统计流式调用的端到端耗时，需要在 SSE 推送层或前端去做，这也是后面 SSE 章节会接上的话题。

## 小结

- 计时、日志这类横切关注点不该复制进每个方法；一个 `@Aspect` 类加 `@Around` 环绕通知就能统一包住整个包的方法。
- 切点表达式 `execution(* com.itzixi.service.impl..*.*(..))` 拆开是：任意返回值 + 指定包（含子包）+ 任意类 + 任意方法 + 任意参数；IDEA 的跳转图标可以在不启动项目的情况下验证表达式。
- `joinPoint.proceed()` 是方法真正执行的位置，环绕通知必须返回它的结果，否则调用方拿到 null。
- 按 3000/2000 毫秒两个阈值把耗时分成 ERROR/WARN/INFO 三级，告警和普通观察各得其所。
- 环绕切面对流式方法测得的是"组装 Flux 的时间"而不是传输时间——本节实测 3 毫秒对 9.08 秒。流式接口的端到端耗时要在 SSE 层统计。
- 手工 `currentTimeMillis` 相减只是第一步，下一节会用 Spring 自带的 StopWatch 把这段计时写得更优雅。
