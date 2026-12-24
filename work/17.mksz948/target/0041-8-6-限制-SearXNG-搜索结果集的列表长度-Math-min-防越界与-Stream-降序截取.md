---
disableNunjucks: true
title: "限制 SearXNG 搜索结果集的列表长度：Math.min 防越界与 Stream 降序截取"
date: 2026-11-23 10:20:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 限制 SearXNG 搜索结果集的列表长度：Math.min 防越界与 Stream 降序截取

上一节搜索链路全通，但还有一个隐患没处理：SearXNG 返回多少条结果，我们就把多少条原样交给大模型。课程实测里一次搜索回来 27 条，有时 26、28 条不等，万一哪次来个五十条、一百多条呢？条数越多，喂给大模型的 token 越多：响应变慢、费用变高，而排在后面的结果相关度往往也越低。所以这一节给结果集加一道「限流闸门」：**截取前 N 条、按 score 降序排列**。这一节把 `dealResults` 补全，并用两组对照实验把 `Math.min` 的必要性、以及「先截取还是先排序」的顺序问题实测清楚，后者是课程代码里一个隐含假设，值得每个读者知道。

## 一、dealResults：截取 + 排序 + 限流的完整实现

最终实现（来源：仓库 `service/impl/SesrXngServiceImpl.java`），search 方法把解析出的结果交给它处理：

```java
/**
 * @Description: 处理结果集，截取限制的个数
 * @Author 风间影月
 * @Version 1.0
 **/
private List<SearchResult> dealResults(List<SearchResult> results) {

    return results.subList(0, Math.min(COUNTS, results.size()))
                    .parallelStream()
                    .sorted(Comparator.comparingDouble(SearchResult::getScore).reversed())
                    .limit(COUNTS).toList();
}
```

四步流水线，一步一个知识点：

**subList 截取，Math.min 防越界。** `subList(0, COUNTS)` 的直觉写法有个坑：如果本次搜索只回来 20 条，而 COUNTS 是 25，`subList(0, 25)` 会直接抛 `IndexOutOfBoundsException`。所以用 `Math.min(COUNTS, results.size())` 取两者中较小的那个——源码逻辑就是「a <= b 取 a，否则取 b」，不论谁大谁小都不会越界。下面这段流程图把整条处理线收拢：

```mermaid
flowchart LR
    A[原始结果集 可能几十上百条] --> B[subList 0 到 min counts size]
    B --> C[parallelStream 并发流]
    C --> D[sorted comparingDouble score reversed]
    D --> E[limit counts]
    E --> F[toList 输出降序结果集]
    F --> G[交给大模型加工]
```

**parallelStream 并发流。** JDK 8 引入的并行流，利用多核处理器并发处理集合元素，数据量大时比普通 stream 更有优势。对几十条的搜索结果来说性能差异可以忽略，用哪个都不影响正确性。

**sorted + comparingDouble + reversed。** 排序键是每个 `SearchResult` 的 `score`。因为 score 是 `double`，用 `Comparator.comparingDouble` 直接按原始类型比较，避免 `comparing` 装箱成 `Double` 对象的开销；`.reversed()` 把自然升序反过来，得到**从高到低**的排列，与 SearXNG 原生返回的排序方向一致（8-5 实测见过 1.411 → 0.5 → 0.1 的次序）。

**limit + toList 收口。** `limit(COUNTS)` 再保险一次条数，`toList()` 终结流（Java 16+ 的 Stream API，等价于旧写法 `collect(Collectors.toList())`）。

## 二、配置落定：counts 从 25 到 10

上节骨架阶段 yml 里的 counts 是个占位值，这节正式定稿。课程讲解时用过 25，权衡「信息量 vs token 成本」后建议区间 15~25，仓库最终落定为 10：

```yaml
internet:
  websearch:
    searxng:
      url: http://localhost:6080/search
      counts: 10
```

改完配置重启应用，浏览器里数一数：一条、两条……正好十条。这就是配置驱动的效果：同一个 `dealResults`，改一个数字就能调整交给大模型的信息量。这个数字的分量可以粗略估算一下：一条搜索结果通常是「标题 + 链接 + 两三句摘要」，中文场景下单条大约几十到一百多个 token，10 条就是数百到上千 token 的额外上下文；如果放任 50 条、100 条结果全部进提示词，不仅费用翻着倍地涨，还会稀释真正相关的内容，模型反而更容易答偏。限流不是抠门，是在给大模型「降噪」；同理，把 score 过低的结果直接过滤掉，也是同一思路，省下的都是无谓的 token。

## 三、两个值得知道的细节

**subList 返回的是视图，不是副本。** `List.subList` 的返回值是原列表内部数据的「窗口」，改这个子列表会直接反映到原列表，反之亦然；如果在持有子列表视图的同时对原列表做结构性修改（add/remove），再访问视图会抛 `ConcurrentModificationException`。这段处理链是「截取后立刻进流、终态生成新列表」，不持有视图，所以安全；但如果哪天把 `subList` 的返回值存进字段长期持有，就要当心这个坑。

**parallelStream 不是免费午餐。** 并行流内部要拆分任务、调度到 ForkJoinPool 公共线程池、再合并结果，数据量小的时候这些协调成本可能超过并行收益。搜索结果几十条的量级用 `stream()` 与 `parallelStream()` 的耗时差异几乎测不出来；真正需要并行的场景是上万条元素的批量计算。课程选 parallelStream 语义上没问题，但读者应当知道：**并行是手段不是目的**，另外在 Web 请求线程里默认共用全局 ForkJoinPool，高并发场景下要留意它和其他并行任务的相互影响。

## 四、实测一：Math.min 不是摆设

在验证工程（按课程代码 1:1 实现，Spring Boot 3.5.0 + Java 21，maven:3.9 容器构建成功 28.5s，temurin:21 容器运行）里加了一个对照端点，构造 3 条结果、分别用「带 Math.min」和「直接 subList(0, take)」两种写法截取前 25 条，真实输出：

```text
GET /probe/sublist?total=3&take=25

{"withMathMin": ["item-0", "item-1", "item-2"],
 "withoutMathMin": "IndexOutOfBoundsException: toIndex = 25"}
```

`toIndex = 25` 越界异常被真实抛出：没有 Math.min 的写法在「结果比期望少」这个常见场景下必崩，而搜索结果条数恰恰不可控。同一个端点 `take=2` 时两种写法都正常返回 2 条，说明 Math.min 只在越界时兜底、不改变正常语义。

## 五、实测二：先截取还是先排序？mock 数据暴露的隐含假设

验证时用本地 mock 服务（显式标注：模拟 SearXNG 响应，非真实引擎）准备了 **5 条 score 乱序**的结果（0.4、1.2、0.9、0.1、0.7），然后以两个 counts 配置各启动一个应用实例。真实输出：

```text
counts=10（>= 结果数）:  1.2 -> 0.9 -> 0.7 -> 0.4 -> 0.1   全量保留，降序正确
counts=2 （<  结果数）:  1.2 -> 0.4                          最高分后的 0.9 丢了
```

counts=2 的结果值得停下来想一想：按 score 降序的前两名应该是 1.2 和 0.9，为什么回来的是 1.2 和 0.4？原因就在处理顺序：`dealResults` **先按原始顺序 subList 截取，再排序**，乱序列表的前 2 条是 0.4 和 1.2，0.9 排在第三位，还没来得及参加排序就被截掉了。同样的两条流水线放在同一组数据上对照（take=2）：

```text
GET /probe/order?take=2

{"truncateThenSort": [1.2, 0.4],
 "sortThenLimit":    [1.2, 0.9]}
```

结论分两层。**在课程场景里这段代码是对的**：SearXNG 原生就按 score 降序返回结果，先截取等于「取 Top-N」，后面的 sorted 只是保险；实测中只要 counts 不小于结果数（如 counts=10），全量排序也正确。**但这个正确性依赖上游顺序**：如果数据源不保证 score 有序（比如自己聚合多个来源），应当改为「先排序后 limit」（`sorted(...).limit(COUNTS).toList()`，去掉前置 subList 或把 subList 放到排序之后）。把「隐含假设」显式写出来，正是这类工程代码最值钱的阅读经验。

## 小结

- 结果集必须限流：条数越多 token 越多、响应越慢，counts 配置化（课程建议 15~25 区间，仓库最终 10）。
- `subList(0, Math.min(COUNTS, size()))`：Math.min 防的是「结果数少于期望数」时的 `IndexOutOfBoundsException`，实测确认无此保护必崩。
- `parallelStream + comparingDouble + reversed + limit + toList`：并发流利用多核、comparingDouble 避免 double 装箱、reversed 得到降序。
- 处理顺序存在隐含假设：课程代码「先截取后排序」在 SearXNG 原生降序返回的前提下正确；上游顺序不保证时应改为「先排序后 limit」，实测对照 `truncateThenSort=[1.2,0.4]` vs `sortThenLimit=[1.2,0.9]`。
- mock（显式标注）用于制造可控数据形态，是验证这类「顺序敏感」逻辑的利器。
