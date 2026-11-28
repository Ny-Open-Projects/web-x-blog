/** 演示「统一 API」的核心思想：业务代码面向统一接口，换模型供应商不改业务代码 */
public class UnifiedApiDemo {

    /** 统一 API：所有模型适配器都实现这一个接口 */
    interface ChatModel {
        String chat(String userMessage);
    }

    /** 适配器一：OpenAI 标准兼容端点（ChatGPT、DeepSeek 等都遵循此标准） */
    static class OpenAiCompatibleModel implements ChatModel {
        private final String baseUrl;
        private final String modelName;

        OpenAiCompatibleModel(String baseUrl, String modelName) {
            this.baseUrl = baseUrl;
            this.modelName = modelName;
        }

        public String chat(String userMessage) {
            // 真实实现：组装 OpenAI 格式 HTTP 请求 -> 调用 -> 解析响应
            return "[OpenAI标准] " + baseUrl + " / " + modelName + " 已受理: " + userMessage;
        }
    }

    /** 适配器二：DashScope（阿里百炼 / 通义千问） */
    static class DashScopeModel implements ChatModel {
        private final String modelName;

        DashScopeModel(String modelName) {
            this.modelName = modelName;
        }

        public String chat(String userMessage) {
            return "[DashScope] " + modelName + " 已受理: " + userMessage;
        }
    }

    /** 业务代码：只依赖统一接口，完全不感知具体供应商 */
    static String runCustomerService(ChatModel model, String question) {
        return model.chat(question);
    }

    public static void main(String[] args) {
        String question = "帮我总结这段合同条款";
        System.out.println(runCustomerService(
                new OpenAiCompatibleModel("https://api.openai.com/v1", "gpt-4o-mini"), question));
        System.out.println(runCustomerService(
                new DashScopeModel("qwen-max"), question));
    }
}
