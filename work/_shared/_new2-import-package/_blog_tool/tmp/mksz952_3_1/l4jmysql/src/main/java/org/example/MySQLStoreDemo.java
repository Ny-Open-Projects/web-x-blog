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
import org.example.chatmemory.PersistentChatMemoryStore;

/**
 * 课程 4-7 的同构端到端验证：
 * AiServices + @MemoryId + 自定义 PersistentChatMemoryStore（MySQL）。
 * 假模型打印每次请求收到的消息 —— 第2次请求的历史从 MySQL 读回，证明往返成功。
 */
public class MySQLStoreDemo {

    interface SeparateMySqlAssistant {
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

        ChatMemoryProvider mysqlProvider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId)
                .chatMemoryStore(new PersistentChatMemoryStore())
                .maxMessages(10)
                .build();

        SeparateMySqlAssistant assistant = AiServices.builder(SeparateMySqlAssistant.class)
                .chatLanguageModel(fakeModel)
                .chatMemoryProvider(mysqlProvider)
                .build();

        assistant.chat(1, "我是玄参");
        assistant.chat(1, "你知道我是谁吗？");
        assistant.chat(2, "你知道我是谁吗？");
    }
}
