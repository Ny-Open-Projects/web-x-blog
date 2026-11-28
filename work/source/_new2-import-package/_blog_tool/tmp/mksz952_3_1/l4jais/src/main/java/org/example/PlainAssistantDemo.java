package org.example;

import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;
import dev.langchain4j.service.AiServices;

/**
 * 与课程 3-2 同构的最小用例：无注解接口 + AiServices.create 绑定模型。
 * 端点使用阿里云百炼的 OpenAI 兼容模式（课程 qwenChatModel 背后的真实端点）。
 */
public class PlainAssistantDemo {
    interface Assistant {
        String chat(String prompt);
    }

    public static void main(String[] args) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-invalid-demo-key") // 无有效 Key
                .modelName("qwen-max")
                .build();

        Assistant assistant = AiServices.create(Assistant.class, model);
        System.out.println("assistant 实际类型 = " + assistant.getClass().getName());

        String answer = assistant.chat("你好，世界！");
        System.out.println("answer = " + answer);
    }
}
