package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.ChatMemoryProvider;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.UserMessage;

// 注：dev.langchain4j.service.UserMessage 是注解，消息类用全限定名区分
// 消息类：dev.langchain4j.data.message.UserMessage

/**
 * 课程 4-3 的同构写法：@MemoryId + ChatMemoryProvider 实现会话隔离。
 * 假模型打印每次请求实际收到的消息，隔离效果一目了然。
 */
public class IsolationDemo {

    interface SeparateAssistant {
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.AI) {
                    text = ((AiMessage) m).text();
                }
                sb.append(m.type()).append(":").append(text).append("  ");
            }
            System.out.println("[FakeModel] 第" + counter + "次请求，收到 " + request.messages().size() + " 条: " + sb);
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "次请求。")).build();
        }
    }

    public static void main(String[] args) {
        ChatLanguageModel fakeModel = new FakeChatModel();

        // 记忆提供者：按 memoryId 按需创建独立窗口，各窗口最多 10 条
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId)
                .maxMessages(10)
                .build();

        SeparateAssistant assistant = AiServices.builder(SeparateAssistant.class)
                .chatLanguageModel(fakeModel)
                .chatMemoryProvider(provider)
                .build();

        // 用户1 第一轮
        assistant.chat(1, "我是玄参");
        // 用户1 第二轮：应携带用户1的历史
        assistant.chat(1, "你知道我是谁吗？");
        // 用户2 第一轮：绝不能看到用户1的历史
        assistant.chat(2, "你知道我是谁吗？");
    }
}
