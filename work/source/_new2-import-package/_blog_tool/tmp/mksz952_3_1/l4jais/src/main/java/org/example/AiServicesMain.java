package org.example;

import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;
import dev.langchain4j.service.AiServices;

/**
 * 对应课程 AiServiceTest.testChat 的写法：
 * Assistant assistant = AiServices.create(Assistant.class, qwenChatModel);
 * 这里换成 OpenAiChatModel 演示同一套机制。
 */
public class AiServicesMain {
    public static void main(String[] args) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("http://langchain4j.dev/demo/openai/v1")
                .modelName("gpt-4o-mini")
                .build();

        Assistant assistant = AiServices.create(Assistant.class, model);
        System.out.println("assistant 实际类型 = " + assistant.getClass().getName());

        String answer = assistant.chat("hello 你好");
        System.out.println("answer = " + answer);
    }
}
