import java.util.*;
import java.util.stream.*;

/**
 * 元搜索引擎玩具演示：并行查询多个"引擎" -> 按 URL 去重汇总 -> 截取 Top-N
 * -> 组装课程同款的联网搜索提示词（[来源]/[摘要] 上下文块）。
 */
public class MetasearchToyDemo {

    record Hit(String engine, String url, String content) {}

    static final int TOP_N = 4;   // 相当于课程配置里的 searxng.counts

    static final String SEARXNG_PROMPT = """
            你是一个互联网搜索大师，请基于以下互联网返回的结果作为上下文，根据你的理解结合用户的提问综合后，生成并且输出专业的回答：
            【上下文】
            {context}

            【问题】
            {question}

            【输出】
            如果没有查到，请回复：不知道。
            如果查到，请回复具体的内容。
            """;

    public static void main(String[] args) {
        String question = "Spring AI 是什么？";

        // 1) fan-out：同一个查询分发给多个底层引擎（模拟 SearXNG 的分发）
        Map<String, List<Hit>> engines = new LinkedHashMap<>();
        engines.put("百科引擎", List.of(
            new Hit("百科引擎", "https://wiki.example.org/spring-ai",
                "Spring AI 是 Spring 官方推出的 AI 应用开发框架，提供统一的模型调用抽象。"),
            new Hit("百科引擎", "https://wiki.example.org/prompt",
                "提示词工程是通过模板约束大模型输出的一门实践。")));
        engines.put("技术社区", List.of(
            new Hit("技术社区", "https://wiki.example.org/spring-ai",
                "Spring AI 支持 ChatClient 流式调用、向量库与 RAG 知识库。"),
            new Hit("技术社区", "https://blog.example.org/rag",
                "RAG 检索增强生成：先检索资料，再交给大模型汇总回答。")));
        engines.put("新闻聚合", List.of(
            new Hit("新闻聚合", "https://news.example.org/ai-framework",
                "Spring AI 1.0 正式发布，统一了 ChatModel 与 EmbeddingModel 接口。")));

        engines.forEach((name, hits) ->
            System.out.println("[" + name + "] 返回 " + hits.size() + " 条"));

        // 2) 汇总去重：同一 URL 只保留一条，并记录被几个引擎命中
        Map<String, Hit> merged = new LinkedHashMap<>();
        Set<String> multi = new LinkedHashSet<>();
        for (List<Hit> hits : engines.values()) {
            for (Hit h : hits) {
                if (merged.containsKey(h.url())) {
                    multi.add(h.url());
                } else {
                    merged.put(h.url(), h);
                }
            }
        }
        System.out.println("汇总去重后：" + merged.size() + " 条（其中 "
            + multi.size() + " 条被多个引擎同时命中）");

        // 3) 截取 Top-N，并按课程格式组装上下文
        String context = merged.values().stream()
            .limit(TOP_N)
            .map(h -> String.format("<context>\n[来源] %s \n [摘要] %s \n </context>",
                h.url(), h.content()))
            .collect(Collectors.joining("\n"));

        String prompt = SEARXNG_PROMPT
            .replace("{context}", context)
            .replace("{question}", question);

        System.out.println("\n---- 组装后的提示词（将交给大模型汇总） ----");
        System.out.println(prompt);
    }
}
