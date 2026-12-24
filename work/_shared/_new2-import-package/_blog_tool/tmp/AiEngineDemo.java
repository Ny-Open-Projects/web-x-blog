import java.util.HashMap;
import java.util.Map;

/**
 * 用 60 行纯 JDK 代码模拟课程核心闭环：
 * 用户聊天 -> 大模型决策 -> 调用工具（MCP 工具）-> 操作数据 -> 结合会话记忆回答
 * Java 21 下可直接编译运行，无需任何第三方依赖。
 */
public class AiEngineDemo {

    // MCP 工具契约：每个工具自述“名字 + 能力描述 + 执行逻辑”，大模型据此挑选
    interface McpTool {
        String name();
        String description();
        String execute(String args);
    }

    // 用 HashMap 模拟一张极简商品表（真实项目里是 MySQL）
    static final Map<String, Double> PRODUCT_TABLE = new HashMap<>(Map.of(
            "机械键盘", 399.00,
            "无线鼠标", 129.00));

    static final McpTool QUERY_PRODUCT = new McpTool() {
        public String name() { return "queryProduct"; }
        public String description() { return "按商品名查询价格，参数是商品名称"; }
        public String execute(String product) {
            Double price = PRODUCT_TABLE.get(product);
            return price == null ? "商品[" + product + "]不存在"
                    : "商品[" + product + "]价格=" + price + "元";
        }
    };

    static final McpTool SEND_EMAIL = new McpTool() {
        public String name() { return "sendEmail"; }
        public String description() { return "把一段内容发送到指定邮箱，参数格式：邮箱|正文"; }
        public String execute(String args) {
            int cut = args.indexOf('|');
            return "已向 " + args.substring(0, cut) + " 发送邮件，正文 "
                    + args.substring(cut + 1).length() + " 字";
        }
    };

    // 模拟大模型的工具决策：真实场景由 LLM 阅读工具描述自行选择，这里用规则演示
    static String decideTool(String question) {
        if (question.contains("发送到") || question.contains("发邮件")) return "sendEmail";
        if (question.contains("多少钱") || question.contains("查询")) return "queryProduct";
        return null;
    }

    public static void main(String[] args) {
        StringBuilder memory = new StringBuilder(); // 会话记忆：累积对话与工具结果
        String[] questions = {"查一下机械键盘多少钱？", "把查询结果发送到 user@example.com"};

        for (String q : questions) {
            memory.append("用户：").append(q).append('\n');
            System.out.println("用户：" + q);

            String toolName = decideTool(q);
            if ("queryProduct".equals(toolName)) {
                String product = q.contains("机械键盘") ? "机械键盘" : "无线鼠标";
                String result = QUERY_PRODUCT.execute(product);
                System.out.println("  [调用工具] " + QUERY_PRODUCT.name() + " -> " + result);
                memory.append("工具结果：").append(result).append('\n'); // 写入记忆
            } else if ("sendEmail".equals(toolName)) {
                // 邮件正文取自会话记忆：模型因此“记得”上一步查到的数据
                String result = SEND_EMAIL.execute("user@example.com|" + memory);
                System.out.println("  [调用工具] " + SEND_EMAIL.name() + " -> " + result);
            } else {
                System.out.println("  [大模型直接回答]");
            }
        }
    }
}
