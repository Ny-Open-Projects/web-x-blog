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
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 5-1 的同构验证：
 * 1) @SystemMessage 注入角色；2) 系统提示词去重；3) 修改系统提示词后旧会话"失忆"的机制。
 * 第一阶段用内存仓库，第二阶段换 MySQL 持久化仓库（同一个共享 store 实例模拟"改版上线"）。
 */
public class SystemMessageDemo {

    interface CantoneseAssistant {
        @SystemMessage("你是我的好朋友，请用广东话来回答我的问题")
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    interface NortheastAssistant {
        @SystemMessage("你是我的好朋友，请用东北话来回答我的问题")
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
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                }
                sb.append(m.type()).append(":").append(text).append("  ");
            }
            System.out.println("[FakeModel] 第" + counter + "次请求，收到 " + request.messages().size() + " 条: " + sb);
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "次请求。")).build();
        }
    }

    public static void main(String[] args) {
        FakeChatModel fakeModel = new FakeChatModel();

        // 第一阶段：内存仓库
        ChatMemoryStore memoryStore = new InMemoryChatMemoryStore();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(memoryStore).maxMessages(10).build();

        System.out.println("===== 第一阶段：内存仓库 =====");
        CantoneseAssistant a1 = AiServices.builder(CantoneseAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();
        a1.chat(1, "我是玄参");
        a1.chat(1, "你知道我是谁吗？");

        // "改版上线"：系统提示词换了，但共享同一块存储，memoryId 不变
        NortheastAssistant a2 = AiServices.builder(NortheastAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();
        a2.chat(1, "你知道我是谁吗？");

        // 第二阶段：换 MySQL 持久化仓库（仅换 store，其余不动）
        System.out.println("===== 第二阶段：MySQL 持久化仓库 =====");
        ChatMemoryStore mysqlStore = new org.example.chatmemory.PersistentChatMemoryStore();
        ChatMemoryProvider mysqlProvider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(mysqlStore).maxMessages(10).build();

        CantoneseAssistant b1 = AiServices.builder(CantoneseAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(mysqlProvider).build();
        b1.chat(9, "我是玄参");
        b1.chat(9, "你知道我是谁吗？");
    }
}
