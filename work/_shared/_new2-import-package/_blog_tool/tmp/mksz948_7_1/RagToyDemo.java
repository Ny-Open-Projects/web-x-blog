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

        // 2) 检索：问题 -> 向量 -> 与库内向量算余弦相似度，按分数排序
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
