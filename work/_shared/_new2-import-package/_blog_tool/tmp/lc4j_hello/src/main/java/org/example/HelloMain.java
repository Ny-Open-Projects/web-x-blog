package org.example;

import dev.langchain4j.model.openai.OpenAiChatModel;

/**
 * 课程 2-2 的 HelloWorld：与 LLMTest.helloWorld 完全相同的构建与调用方式。
 * baseUrl 使用 LangChain4j 官方提供的免 Key 演示端点。
 */
public class HelloMain {
    public static void main(String[] args) {
        OpenAiChatModel model = OpenAiChatModel.builder()
                .baseUrl("http://langchain4j.dev/demo/openai/v1")
                .modelName("gpt-4o-mini") //设置模型名称
                .build();
        String answer = model.chat("你是谁");
        System.out.println(answer);
    }
}
