---
disableNunjucks: true
title: "根据提问搜索知识库：similaritySearch 一行与 Top-4 实测"
date: 2026-11-23 10:06:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 根据提问搜索知识库：similaritySearch 一行与 Top-4 实测

知识库已经在 Redis 里躺了 13 个分块，这一节实现第二段流程的「检索」半程：一个 GET 接口加一行 `similaritySearch(question)`，就能拿到与提问最相似的分块列表，每条还带相似度分数。注意这里的「查」不是精确匹配，而是**相似检索**：把语义相近的内容都拉出来。实测用两个提问验证检索行为：默认返回条数（Top-4）、最高分是否命中正确分块，并讨论课程演示里「正确答案排在末位」的现象，它背后是 RAG 的一条重要设计哲学。

## 一、接口与实现：一行检索

控制器新增查询端点，加上业务层的一行实现，检索能力就齐了（来源：课程源码 `RagController.java` / `DocumentService.java` / `DocumentServiceImpl.java`）：

```java
/**
 * 根据提问从知识库中查询相应的知识/资料（相似）
 */
@GetMapping("/doSearch")
public LeeResult doSearch(@RequestParam String question) {
    return LeeResult.ok(documentService.doSearch(question));
}
```

```java
@Override
public List<Document> doSearch(String question) {
    return redisVectorStore.similaritySearch(question);
}
```

`similaritySearch` 是 Spring AI 向量库的标准检索方法：传入一句自然语言提问，返回 `List<Document>`。参数名也从惯用的 query 改成了 question：与知识库的交互几乎总是「以问题的形式」发起。返回的每个 Document 都带一个 `score`（相似度分数，越接近 1 越相似），列表按分数从高到低排好。还有一个默认值值得记住：**不指定条数时默认返回 4 条**（Top-4）。

## 二、一次检索背后发生了什么

`similaritySearch(question)` 这一行内部做了三件事：

```mermaid
sequenceDiagram
    participant F as 前端/调用方
    participant S as Java 服务端
    participant E as Embedding 模型
    participant R as Redis 向量库

    F->>S: GET /rag/doSearch?question=...
    S->>E: 问题文本向量化
    E-->>S: 问题向量
    S->>R: KNN 检索（与库内向量算相似度）
    R-->>S: Top-4 文档（含 score）
    S-->>F: List<Document> 按分数降序
```

问题文本先被 embedding 模型转成向量，然后到 Redis 里和所有文档向量做 KNN（K 近邻）计算，最后把最相似的 4 条按分数降序返回。实测中 mock 端每次检索只收到 1 次 embedding 调用（`MOCKEMB n=1`）：向量化的是「问题」，文档向量在入库时就已经算好存着了，这正是「入库慢、检索快」的分工。

## 三、实测语料：两份文档，13 个分块

验证环境延续前两节（Redis Stack 容器 + OpenAI 兼容 mock）。本次 embedding 用的是**词表词频向量**（30 维，统计 30 个业务词在文本中的出现次数并归一化），它是真实语义向量（transformers/OpenAI 模型）的词法级替代品：共享词汇的分块会真的相似，真实模型则还能认出「请假」与「年假」这类同义表达。上传两份文档：

- `staff-handbook.txt`（员工手册）：切分出 4 块（实测 mock 收到一次 `n=4` 的批量嵌入调用）；
- `iphone-manual.txt`（iPhone 说明书，**一问一答形态**，8 组问答）：切分出 9 块（标题块 + 8 个问答块，一次 `n=9` 批量调用）。

合计 13 个分块在库。

## 四、实测：两个提问，四个分数

**提问一：「调整屏幕亮度」**：这正对应 iPhone 说明书里的第一组问答：

```text
results=4（默认 Top-4）
score=0.971  问：如何调整屏幕亮度？答：进入设置-显示与亮度，拖动亮度滑条即可调整屏幕亮度。
score=0.789  问：如何拍出更好的照片？答：打开相机，点击屏幕对焦后上滑调整曝光……
score=0.629  问：如何调整音量？答：按机身侧面的音量加键或减键调整音量……
score=0.500  员工入职手册
```

Top-1 精准命中目标问答块，且分数梯度真实可解释：第二名共享「屏幕、调整」两个词（相机那题也提到屏幕对焦），第三名共享「调整」，员工手册与提问零词汇交集，分数垫底。一次检索，相关性从强到弱的排布完全符合直觉。

**提问二：「年假有几天？怎么申请」**：

```text
results=4
score=0.887  一、考勤制度：员工入职满一年可享五天年假，入职满十年可享十天年假……
score=0.500  员工入职手册
score=0.500  三、机房管理：进入机房需要工牌和公司管理员审批……
score=0.500  iPhone 说明书（问答版）
```

Top-1 命中考勤制度分块（年假出现两次），而 iPhone 相关的分块因为与提问零共享词，连前四都没进，13 个分块里只回来了 4 条，「Top-4 默认条数」也同时得到实证。

## 五、课程的关键洞察：分数会撒谎，汇总交给大模型

课程演示时出现了一个耐人寻味的现象：问「入职流程是什么」，明明有一条分块就是正确答案，它却排在结果末位。这不是 bug，而是相似度检索的固有局限——**分数衡量的是「文本层面的接近程度」，不是「对提问的有用程度」**：分块里的杂讯、提问与答案的用词差异，都会稀释分数。所以向量的排序只能当参考，不能当裁决。

由此引出 RAG 的分工哲学：**向量库的职责是「召回」，大模型的职责是「裁决与汇总」**。把 Top-K 分块全部塞进提示词上下文，让大模型通读后挑出真正相关的内容、组织成人话回答，这正是下一节的主题。检索质量的优化空间也由此清晰：整理一问一答的资料形态、换更强的 embedding 模型、用 `SearchRequest.builder().query(question).topK(3).similarityThreshold(0.7).build()` 调整 topK 与相似度阈值（低于阈值的结果直接过滤），都是切实有效的抓手。

## 小结

- `/rag/doSearch` + `redisVectorStore.similaritySearch(question)` 一行完成相似检索；默认返回 Top-4，按 score 降序，score 越接近 1 越相似。
- 检索时只向量化「问题」（实测每次 1 次 embedding 调用），文档向量在入库时已算好——入库慢、检索快的分工。
- 实测两问：Top-1 均正确命中目标分块（0.971 与 0.887），分数梯度与词汇相关性一致；13 块只回 4 条，Top-4 默认值得证。
- 相似度排序会「撒谎」：正确答案可能排在末位——向量库管召回不管裁决，Top-K 全量交给大模型汇总是 RAG 的标准姿势（下一节实现）。
- 检索质量优化抓手：问答式资料形态、更强 embedding 模型、调整 topK 与相似度阈值。
