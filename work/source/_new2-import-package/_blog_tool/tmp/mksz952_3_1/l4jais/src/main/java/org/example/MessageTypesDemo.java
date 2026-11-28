package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.ToolExecutionResultMessage;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.openai.OpenAiChatModel;

/**
 * 用真实 beta3 依赖实测四种消息类型，并验证
 * chat(String) 的底层展开：UserMessage 包装 -> ChatRequest -> aiMessage().text()。
 */
public class MessageTypesDemo {
    public static void main(String[] args) {
        SystemMessage system = SystemMessage.from("请你扮演一名作家，文风优美。");
        UserMessage user = UserMessage.from("帮我写一篇关于秋天的作文开头");
        AiMessage ai = AiMessage.from("秋，以它独有的从容款款而来。");
        ToolExecutionResultMessage tool = ToolExecutionResultMessage.from(
                "tool-call-001", "queryWeather", "{\"city\":\"上海\",\"temp\":\"22C\"}");

        System.out.println("SystemMessage type=" + system.type() + " text=" + system.text());
        System.out.println("UserMessage   type=" + user.type() + " text=" + user.singleText());
        System.out.println("AiMessage     type=" + ai.type() + " text=" + ai.text()
                + " hasToolRequests=" + ai.hasToolExecutionRequests());
        System.out.println("ToolResult    type=" + tool.type() + " toolName=" + tool.toolName()
                + " text=" + tool.text());

        // 与 chat(String) 等价的底层写法：SystemMessage + UserMessage 一起装进 ChatRequest
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-invalid-demo-key") // 无有效 Key
                .modelName("qwen-max")
                .build();

        ChatRequest request = ChatRequest.builder()
                .messages(system, user)
                .build();
        try {
            model.chat(request);
        } catch (Exception e) {
            System.out.println("真实请求异常类型: " + e.getClass().getName());
            System.out.println("真实响应内容: " + e.getMessage());
        }
    }
}
