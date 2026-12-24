package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.openai.OpenAiChatModel;

import java.util.Arrays;

/**
 * 与课程 ChatMemoryTest.chatMemory2 完全同构的真实模型版：
 * 第一轮单独请求，第二轮把历史一并带回。
 */
public class RealHistoryDemo {
    public static void main(String[] args) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-invalid-demo-key") // 无有效 Key
                .modelName("qwen-max")
                .build();

        //构建第一次会话给大模型
        UserMessage userMessage1 = UserMessage.userMessage("我是玄参");
        try {
            ChatResponse chat = model.chat(userMessage1);
            AiMessage aiMessage = chat.aiMessage();
            System.out.println(aiMessage.text());
        } catch (Exception e) {
            System.out.println("第一轮真实请求: " + e.getMessage());
        }

        //构建第二次会话（把第一轮请求与响应一并带回）
        UserMessage userMessage2 = UserMessage.userMessage("你知道我是谁吗？");
        AiMessage aiMessage1 = AiMessage.from("你好，玄参！很高兴认识你。");
        try {
            ChatResponse chat2 = model.chat(Arrays.asList(userMessage1, aiMessage1, userMessage2));
            AiMessage aiMessage2 = chat2.aiMessage();
            System.out.println(aiMessage2.text());
        } catch (Exception e) {
            System.out.println("第二轮真实请求: " + e.getMessage());
        }
    }
}
