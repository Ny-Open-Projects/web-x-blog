---
disableNunjucks: true
title: "StopWatch 秒表：从手工计时到优雅分段统计"
date: 2026-11-23 09:34:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# StopWatch 秒表：从手工计时到优雅分段统计

上一节我们用 AOP 切面给大模型调用自动计时，方法体里靠的是 `System.currentTimeMillis()` 前后相减。这招能用，但「手工味」很重：想统计一个方法里的多个业务段，就得维护 N 对 begin/end 变量；想看每段占总耗时的百分比，还得自己拿计算器算。这一节介绍 Spring 官方自带的秒表工具 `org.springframework.util.StopWatch`：它就像运动场上的秒表，按一下 start 开始计时，按一下 stop 暂停，接着再按 start 计下一段。学完之后，我们会回头把切面里的手工计时升级成秒表。

## 为什么 currentTimeMillis 不够优雅

先用一段代码复现上节的写法：

```java
long begin = System.currentTimeMillis();
// ...业务块 A
long middle = System.currentTimeMillis();
// ...业务块 B
long end = System.currentTimeMillis();
long costA = middle - begin;
long costB = end - middle;
```

三个问题：中间变量越加越多且容易写错；想加一段统计就要多一对变量；占比、汇总、任务名这些信息全都没有。而 StopWatch 用「秒表」的心智模型把这些问题一次解决：一个对象管理多段计时，每段有名字，自动算占比和总耗时：

```mermaid
flowchart LR
    S[stopWatch.start 任务1] --> A[业务块A 真实耗时 1000ms]
    A --> T1[stopWatch.stop]
    T1 --> S2[start 任务2]
    S2 --> B[业务块B 真实耗时 300ms]
    B --> T2[stop]
    T2 --> S3[start 任务3]
    S3 --> C[业务块C 真实耗时 100ms]
    C --> T3[stop]
    T3 --> P[prettyPrint 自动输出占比 71% / 21% / 07%]
```

StopWatch 是 `spring-core` 里的工具类，只要项目用了 Spring 就可以直接 import，不需要额外依赖。

## 写一个测试类跑通秒表

课程在 `mcp-client/src/test/java/com/test/TimeTest.java` 中写了一个 JUnit 测试类（来源：课程源码），三个模拟任务分别睡 1000、300、100 毫秒：

```java
package com.test;

import com.itzixi.Application;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.util.StopWatch;

@SpringBootTest(classes = Application.class)
public class TimeTest {

    @Test
    public void testTime() throws InterruptedException {

        StopWatch stopWatch = new StopWatch();
        stopWatch.start("任务1");
        Thread.sleep(1000);
        stopWatch.stop();

        stopWatch.start("任务2");
        Thread.sleep(300);
        stopWatch.stop();

        stopWatch.start("任务3");
        Thread.sleep(100);
        stopWatch.stop();

        // 打印任务的耗时统计
        System.out.println(stopWatch.prettyPrint());
        System.out.println(stopWatch.shortSummary());

        // 任务总览
        System.out.println("所有任务总耗时：" + stopWatch.getTotalTimeMillis());
        System.out.println("任务总数：" + stopWatch.getTaskCount());
    }
}
```

两个细节值得展开。

第一，**`@SpringBootTest(classes = Application.class)` 里的 classes 不是摆设**。 `@SpringBootTest` 默认会从测试类所在包向上层逐级查找 `@SpringBootConfiguration`（也就是启动类）来装配上下文。启动类 `Application` 在 `com.itzixi` 包，而这个测试类在 `com.test` 包，两层向上根本找不到，测试会直接报「无法找到 @SpringBootConfiguration」的启动错误。解法有两种：把测试类挪到与启动类同包或其子包，或者在注解里用 `classes` 显式指定启动类。课程选择了后者，更直观。另外注意测试代码需要 `spring-boot-starter-test` 依赖（JUnit 5 和测试注解都在里面，课程工程的 pom 已引入，scope 为 test）。

第二，**`start()` 可以带任务名参数**。 `start("任务1")` 给这一段计时起了名字，之后的统计报表里就会按这个名字分行展示；不带参数也能用，只是报表里看不出哪段是哪段。

## 实测输出：一张自带占比的报表

我在 Docker 里用 maven 容器执行了 `mvn test -Dtest=TimeTest`（Spring Boot 3.5.0，Java 21），测试真实输出如下：

```text
StopWatch '': 1.4009396 seconds
----------------------------------------
Seconds       %       Task name
----------------------------------------
1.0004186     71%     任务1
0.3002106     21%     任务2
0.1003104     07%     任务3

StopWatch '': 1.4009396 seconds
所有任务总耗时：1400
任务总数：3
```

前两行加中间的表格来自 `prettyPrint()`：第一行是 `shortSummary()` 的内容（秒表 ID 为空串，总耗时 1.4009396 秒），表格逐行列出每个任务名、耗时和占总耗时的百分比。注意一点版本差异：较新的 Spring Framework（实测 6.2.7）里 `prettyPrint()` 已经改用「秒 + 小数」展示，网上一些老资料里贴的是旧版的毫秒整数表格，看到列头是 `Seconds` 还是 `ms` 就知道是哪种。`getTotalTimeMillis()` 返回的总耗时仍是毫秒（1400），`getTaskCount()` 返回任务总数（3）。

这张表最大的价值是**一眼看出瓶颈**：71% 在任务 1 上，要优化先盯它。这正是多段计时场景下 StopWatch 相对两对手工变量的碾压性优势：不用自己算占比，也不用自己求和。

## 回到切面：把手工计时换成秒表

测试类只是练手，最终目的是把上一节的切面升级。下面是课程源码 `com/itzixi/ServiceLogAspect.java` 升级后的完整实现（前后的切点表达式、日志分级逻辑保持不变，只替换计时段）：

```java
package com.itzixi;

import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;
import org.springframework.util.StopWatch;

@Component
@Slf4j
@Aspect
public class ServiceLogAspect {

    /**
     * AOP 环绕切面：
     * 第一个 *  —— 返回任意类型，void，也可以是其他类型的参数
     * com.itzixi.service.impl —— 指定的包名，要切的 class 类的所在包
     * .. 可以匹配到当前包和子包中的类
     * 第二个 * —— 匹配当前包以及子包下的 class 类
     * . 无意义
     * 第三个 * —— 匹配任意方法名
     * (..) 方法的参数，匹配任意参数
     */
    @Around("execution(* com.itzixi.service.impl..*.*(..))")
    public Object recordTimesLog(ProceedingJoinPoint joinPoint) throws Throwable {

        StopWatch stopWatch = new StopWatch();
        stopWatch.start();

        Object proceed = joinPoint.proceed();

        String point = joinPoint.getTarget().getClass().getName()
                        + "."
                        +  joinPoint.getSignature().getName();

        stopWatch.stop();

        long takeTime = stopWatch.getTotalTimeMillis();

        if (takeTime > 3000) {
            log.error("{} 耗时偏长 {} 毫秒", point, takeTime);
        } else if (takeTime > 2000) {
            log.warn("{} 耗时中等 {} 毫秒", point, takeTime);
        } else {
            log.info("{} 耗时 {} 毫秒", point, takeTime);
        }

        return proceed;
    }

}
```

对照上一节的版本：`beginTime` / `endTime` 两个 long 变量没了，`start()` 与 `stop()` 之间正好包住 `proceed()`，最后从秒表里读出 `getTotalTimeMillis()`。计时的语义完全一样，但代码少了两对临时变量，可读性更好。

我把这个重构后的切面放进与课程同版本的工程（Spring Boot 3.5.0 + Spring AI 1.0.0，OpenAI 兼容 mock 服务替代 DeepSeek），maven 容器打包、temurin:21 容器启动后调用同步聊天接口，切面真实输出的日志是：

```text
INFO ... com.itzixi.ServiceLogAspect : com.itzixi.service.impl.ChatServiceImpl.chatTest 耗时 416 毫秒
```

mock 服务这次的真实响应耗时 416 毫秒，低于 2000 毫秒阈值，走 INFO 分支，重构前后行为一致，秒表接管计时成功。

## 什么时候用秒表，什么时候用切面

两个工具解决的是不同粒度的问题，放在一起对比更清楚：

```mermaid
flowchart TD
    Q[需要统计执行耗时] --> Q1{统计什么}
    Q1 -->|单个方法整体耗时 且不想动业务代码| AOP[AOP 环绕切面]
    Q1 -->|一个方法内部多个业务块 分别计时| SW[StopWatch 秒表]
    Q1 -->|临时排查 一次性问题| MAN[手工 currentTimeMillis]
    AOP --> A1[切点表达式圈定范围 零侵入]
    SW --> A2[prettyPrint 自带占比报表 定位瓶颈]
```

切面的优势是零侵入：一个类管所有方法，但每个方法只能得到一个总耗时。秒表的优势是**方法内部的多段细分**：比如一个接口里先查数据库、再调大模型、再写文件，用三个任务名分别 start/stop，`prettyPrint()` 直接告诉你时间花在哪一段，这种细分是切面做不到的，也是手工变量写起来最痛苦的场景。

还有两个使用边界要记住。其一，StopWatch **不是线程安全的**，它的内部状态（当前任务、任务列表）就存在对象字段里，跨线程共用一个实例会串数据；一个方法内自建自用最安全。其二，`stop()` 之后才能再次 `start()`，忘了 stop 就 start 会抛出 `IllegalStateException`，写循环计时时要保证 start/stop 成对出现。

## 小结

- `System.currentTimeMillis()` 相减能计时，但多段统计要维护多对变量、没有占比与汇总信息。
- `org.springframework.util.StopWatch` 是 Spring 自带的秒表工具：`start("名字")` / `stop()` 成对调用，一个对象管理多段计时。
- `prettyPrint()` 输出带百分比的统计表，`shortSummary()` 是单行摘要，`getTotalTimeMillis()` / `getTaskCount()` 给出总耗时和任务总数；新版 Spring 的报表以秒为单位展示。
- 测试类与启动类不同包时，`@SpringBootTest(classes = Application.class)` 显式指定启动类，避免找不到配置类而启动失败。
- 切面里的手工计时升级为秒表后，语义不变、代码更干净；切面管「方法级零侵入」，秒表管「方法内多段细分」，两者互补。
