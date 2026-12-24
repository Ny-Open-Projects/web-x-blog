# 7-1 RAG 知识库原理：检索增强生成的两段流程与玩具实现

上一章结束时，用户已经能和大模型流式聊天了。但如果问它"我们公司年假怎么规定"，它会怎么办？要么承认不知道，要么一本正经地编一套——大模型的知识来自训练语料，有截止时间，更不可能包含你公司的内部制度。这一节讲本章主角 RAG（Retrieval-Augmented Generation，检索增强生成）：给大模型"外挂"一个知识库，先检索、后生成。除了讲清两段流程，本文还会用一段在容器里真实跑通的玩具实现，把"文档变向量、相似度检索、拼装提示词"三步完整演示一遍——下一节再把这些玩具零件换成真家伙（Redis 向量库 + embedding 模型）。

## 一、为什么需要 RAG：模型的"私域盲区"

大模型对通识问题对答如流，但对两类内容无能为力：训练截止日期之后发生的事，以及根本不在训练语料里的私域内容——公司制度、产品手册、行业内部规范。强行问，轻则答非所问，重则产生"幻觉"（一本正经地编造）。解法不是重新训练模型（成本天文数字），而是**外挂知识库**：把私域资料预先处理好存起来，提问时先查出相关资料，连同问题一起交给模型，让它"看着资料答题"。这也是当前机构和企业私有化部署大模型应用的主流形式。

课程给了一个非常贴切的类比：把大模型比作父母，客户端比作小朋友。问"天为什么是蓝的"这类通识问题，父母张口就答——这对应现有的直接对话；问"人体骨骼有多少块"这种垂直问题，父母得先**查资料**，查完也不可能照本宣科地念——资料太枯燥，小朋友听不懂——而是先自我消化，再用听得懂的白话**汇总转述**。"查资料 + 汇总转述"两个动词，恰好就是 RAG 的"检索"和"生成"。

## 二、流程一：资料入库（文档 → 向量 → 向量库）

RAG 系统的第一段流程发生在**提问之前**：用户（或运维人员）把资料上传给服务器——Markdown 文档、纯文本等都可以；服务器解析后做**向量化**（embedding，把一段文字映射成一串浮点数，这段数字人完全看不懂，但机器可以计算"两段话有多相似"），最后连同原始内容存入**向量库**。本项目选的向量库是 Redis（向量扩展），课程工程里的配套在上一章就已埋好：pom 里引入了 `spring-ai-starter-vector-store-redis` 与本地 embedding 模型依赖，`application.yml` 里已经有向量库的初始化配置（索引名 `lee-vectorstore`、键前缀 `embedding:`、`initialize-schema: true`）。入库流程如图：

```mermaid
flowchart LR
    U[用户] -->|上传 MD/Text 文档| S[Java 服务端]
    S -->|解析| P[文本切分]
    P -->|embedding 向量化| V[一串浮点数 人眼不可读]
    V -->|写入| R[(Redis 向量库)]
```

## 三、流程二：检索增强问答（查资料 → 交模型汇总）

第二段流程发生在**提问时**，关键变化是：客户端不再直接问大模型。同一个问题会先被向量化，去向量库里算相似度、取最相关的几段资料，然后把资料塞进提示词的"上下文"区域，连同问题一起交给大模型。模型的职责从"知识库"变成了"汇总转述者"——看着资料、组织成人话、回答用户：

```mermaid
sequenceDiagram
    participant F as 用户
    participant S as Java 服务端
    participant V as Redis 向量库
    participant M as 大模型

    F->>S: 提问
    S->>V: 问题向量化后查相似文档
    V-->>S: Top-K 相关资料
    S->>M: 提示词 = 上下文(资料) + 问题
    M-->>F: 基于资料汇总后的回答
```

提示词的模板课程源码里已经写好了（来源：课程源码 `ChatServiceImpl.java` 中的 `ragPROMPT`）：

```java
private static final String ragPROMPT = """
        基于上下文的知识库内容回答问题：
        【上下文】
        {context}

        【问题】
        {question}

        【输出】
        如果没有查到，请回复：不知道。
        如果查到，请回复具体的内容。不相关的近似内容不必提到。
        """;
```

`{context}` 和 `{question}` 两个占位符就是"检索结果"与"用户问题"的落点；"查不到请回复不知道"一句则是在约束模型别瞎编。到这里，"检索 → 增强 → 生成"的闭环已经齐了，就差真实的向量库和 embedding 模型。

## 四、玩具实现：把三步真实跑一遍

在引入真家伙之前，先用一段无依赖的 Java 代码把机制演示透。真实的 embedding 模型（下一节引入）输出几百上千维的语义向量，这里用 16 维"词频向量"替代——机制完全同构：文档变向量、存入"库"、按余弦相似度检索、拼装提示词。代码来源为本文自写演示（`RagToyDemo.java`），完整如下：

```java
import java.util.*;
import java.util.stream.*;

/**
 * RAG 原理玩具演示：词频向量代替 embedding 模型，
 * 演示 入库(文档->向量) -> 检索(余弦相似度) -> 组装提示词 三步。
 */
public class RagToyDemo {

    // 词表（真实系统由 embedding 模型动态生成，这里手工固定便于演示）
    static final String[] VOCAB = {
        "年假", "入职", "报销", "发票", "机房", "门禁", "出差",
        "工牌", "满一年", "满十年", "五天", "十天", "七天", "审批", "公司", "员工"
    };

    record Doc(String title, String text) {}

    public static void main(String[] args) {
        List<Doc> docs = List.of(
            new Doc("考勤制度", "员工入职满一年可享五天年假，入职满十年可享十天年假。"),
            new Doc("报销制度", "员工出差后需在七天内提交发票完成报销审批。"),
            new Doc("机房管理", "进入机房需要工牌和公司管理员审批，门禁记录保存三个月。")
        );

        // 1) 入库：文档 -> 向量（模拟 embedding 模型的输出，人眼不可读）
        Map<String, double[]> store = new LinkedHashMap<>();
        for (Doc d : docs) {
            double[] v = embed(d.text());
            store.put(d.title(), v);
            System.out.println("入库 " + d.title() + "  向量前6维=" + preview(v));
        }

        // 2) 检索：问题 -> 向量 -> 与库内向量的余弦相似度，按分数排序
        String question = "入职两年能请几天年假？";
        double[] qv = embed(question);
        record Scored(String title, double score) {}
        List<Scored> ranked = store.entrySet().stream()
            .map(e -> new Scored(e.getKey(), cosine(qv, e.getValue())))
            .sorted((a, b) -> Double.compare(b.score(), a.score()))
            .toList();
        System.out.println("\n问题: " + question);
        ranked.forEach(r -> System.out.printf("  相似度  %-6s %.3f%n", r.title(), r.score()));

        // 3) 检索增强：命中文档拼进提示词上下文，交给大模型汇总
        String context = ranked.subList(0, 2).stream()
            .map(r -> docs.stream().filter(d -> d.title().equals(r.title()))
                    .findFirst().orElseThrow().text())
            .collect(Collectors.joining("\n"));
        String prompt = """
                基于上下文的知识库内容回答问题：
                【上下文】
                %s

                【问题】
                %s

                【输出】
                如果没有查到，请回复：不知道。如果查到，请回复具体的内容。
                """.formatted(context, question);
        System.out.println("\n---- 组装后的提示词（将交给大模型做知识汇总） ----");
        System.out.println(prompt);
    }

    /** 简易向量化：统计词表中每个词的出现次数，再做 L2 归一化 */
    static double[] embed(String text) {
        double[] v = new double[VOCAB.length];
        for (int i = 0; i < VOCAB.length; i++) {
            long c = 0;
            int idx = 0;
            while ((idx = text.indexOf(VOCAB[i], idx)) >= 0) {
                c++;
                idx += VOCAB[i].length();
            }
            v[i] = c;
        }
        double norm = Math.sqrt(Arrays.stream(v).map(x -> x * x).sum());
        if (norm > 0) {
            for (int i = 0; i < v.length; i++) {
                v[i] /= norm;
            }
        }
        return v;
    }

    /** 向量已归一化，点积即余弦相似度 */
    static double cosine(double[] a, double[] b) {
        double dot = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
        }
        return dot;
    }

    static String preview(double[] v) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < 6; i++) {
            sb.append(String.format("%.3f ", v[i]));
        }
        return sb.append("...]").toString();
    }
}
```

在 temurin:21 容器里编译运行（`javac -encoding UTF-8` + `java`），真实输出如下：

```text
入库 考勤制度  向量前6维=[0.555 0.555 0.000 0.000 0.000 0.000 ...]
入库 报销制度  向量前6维=[0.000 0.000 0.408 0.408 0.000 0.000 ...]
入库 机房管理  向量前6维=[0.000 0.000 0.000 0.000 0.447 0.447 ...]

问题: 入职两年能请几天年假？
  相似度  考勤制度   0.784
  相似度  报销制度   0.000
  相似度  机房管理   0.000

---- 组装后的提示词（将交给大模型做知识汇总） ----
基于上下文的知识库内容回答问题：
【上下文】
员工入职满一年可享五天年假，入职满十年可享十天年假。
员工出差后需在七天内提交发票完成报销审批。

【问题】
入职两年能请几天年假？

【输出】
如果没有查到，请回复：不知道。如果查到，请回复具体的内容。
```

三个观察点把原理"钉死"。**其一**，入库后的向量是 `0.555 0.555 0.000...` 这样的浮点数组——这正是"保存成一堆看不懂的数据"的直观版本，人不需要读懂它，机器靠它算相似度。**其二**，检索干净利落：问题命中"入职""年假"两个词，只有考勤制度的相似度非零（0.784），报销制度和机房管理都是 0.000——相似度天然完成了"该看哪份资料"的筛选。**其三**，组装出的提示词与课程源码的 `ragPROMPT` 模板完全同构，区别只是 `{context}` 占位符被真实命中的文档替换。真实系统里，embedding 模型把"语义相近"也纳入向量（"请假"和"年假"不共享字面也会相近），检索质量远高于词频匹配，但流程分毫不差。

## 五、下一节预告

本章后续的推进路线：7-2 用 Docker 安装 Redis Stack 作为真实向量库；7-3 在项目中配置 Redis 与 embedding 模型；7-4/7-5 上传文档并做自定义文本切分后入库；7-6/7-7 按用户提问检索知识库并交由大模型汇总输出——玩具里的每一个零件都会被换成生产级组件，而流程图不再变化。

## 小结

- 大模型存在"私域盲区"：训练截止时间之外的、企业内部的知识它不知道，强行问会产生幻觉；RAG 用"外挂知识库"解决，是企业私有化部署的主流形式。
- 流程一（入库）：上传文档 → 解析切分 → embedding 向量化 → 存入向量库；本项目选 Redis 向量库，工程依赖与配置已提前埋好。
- 流程二（问答）：提问 → 向量化 → 相似度检索 Top-K → 塞进提示词上下文 → 大模型汇总转述；模型的职责从"知识库"变为"看着资料的转述者"。
- 提示词模板 `ragPROMPT`（上下文/问题/查不到回复不知道）已在课程源码中就位，是防止模型瞎编的约束。
- 玩具实现用 16 维词频向量完整复刻了三步流程，真实输出证明：向量人眼不可读、相似度天然完成资料筛选、组装后的提示词与课程模板同构。
