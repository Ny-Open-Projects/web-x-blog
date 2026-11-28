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
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

import java.lang.reflect.Field;
import java.util.List;

/**
 * 课程 4-6 的同构验证：
 * 1) 默认仓库 vs 显式指定 InMemoryChatMemoryStore，反射查看内部 store 类型；
 * 2) 换 store 后业务代码与隔离行为完全不变（1 -> 3 -> 1）。
 */
public class StoreSwitchDemo {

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

    public static void main(String[] args) throws Exception {
        // 第一部分：两种构造方式，内部 store 类型对比
        MessageWindowChatMemory defaultMemory = MessageWindowChatMemory.withMaxMessages(10);
        MessageWindowChatMemory explicitMemory = MessageWindowChatMemory.builder()
                .id(1)
                .chatMemoryStore(new InMemoryChatMemoryStore())
                .maxMessages(10)
                .build();

        Field storeField = MessageWindowChatMemory.class.getDeclaredField("store");
        storeField.setAccessible(true);
        System.out.println("withMaxMessages(10) 默认 store = "
                + storeField.get(defaultMemory).getClass().getName());
        System.out.println("builder().chatMemoryStore(...) 指定 store = "
                + storeField.get(explicitMemory).getClass().getName());

        // InMemoryChatMemoryStore.getMessages 懒创建的列表类型
        List<ChatMessage> lazyList = new InMemoryChatMemoryStore().getMessages("probe");
        System.out.println("InMemoryChatMemoryStore 按ID懒创建的列表类型 = " + lazyList.getClass().getName());

        System.out.println("-------------------------------------------------");

        // 第二部分：换 store 后，装配与隔离行为完全同构
        ChatLanguageModel fakeModel = new FakeChatModel();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId)
                .chatMemoryStore(new InMemoryChatMemoryStore())
                .maxMessages(10)
                .build();

        SeparateAssistant assistant = AiServices.builder(SeparateAssistant.class)
                .chatLanguageModel(fakeModel)
                .chatMemoryProvider(provider)
                .build();

        assistant.chat(1, "我是玄参");
        assistant.chat(1, "你知道我是谁吗？");
        assistant.chat(2, "你知道我是谁吗？");
    }
}
