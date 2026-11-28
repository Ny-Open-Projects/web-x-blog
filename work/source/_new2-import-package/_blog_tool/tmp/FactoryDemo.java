import java.util.Scanner;

public class FactoryDemo {

    // 统一的服务接口：调用方只认识它
    interface LLMService {
        String chat(String prompt);
    }

    // 支持的模型类型枚举
    enum modelType {
        OPENAI, QWEN
    }

    // 实现 A：本地模拟的 OpenAI 客户端
    static class OpenAiLLMService implements LLMService {
        private final String modelName = "gpt-4o-mini";

        @Override
        public String chat(String prompt) {
            return "[OpenAiLLMService/" + modelName + "] echo: " + prompt;
        }
    }

    // 实现 B：本地模拟的 Qwen 客户端
    static class QwenLLMService implements LLMService {
        private final String modelName = "qwen-max";

        @Override
        public String chat(String prompt) {
            return "[QwenLLMService/" + modelName + "] echo: " + prompt;
        }
    }

    // 工厂：switch 表达式按枚举返回对应实现
    static LLMService createLLMService(modelType type) {
        return switch (type) {
            case QWEN -> new QwenLLMService();
            case OPENAI -> new OpenAiLLMService();
        };
    }

    public static void main(String[] args) {
        for (modelType type : modelType.values()) {
            LLMService service = createLLMService(type);
            System.out.println(type + " -> " + service.getClass().getSimpleName());
            System.out.println("  chat: " + service.chat("你是谁"));
        }
    }
}
