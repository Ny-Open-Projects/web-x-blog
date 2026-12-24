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
import dev.langchain4j.service.V;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 5-4 的同构验证：多参数提示词。
 * 变体1（课程 chat2 原样）: @SystemMessage(fromResource) 模板 + @UserMessage 参数 + 双 @V。
 * 变体2: @UserMessage 模板本身携带多个命名占位符。
 */
public class MultiParamDemo {

    interface MultiParamAssistant {
        @SystemMessage(fromResource = "my_sysMessage2.txt")
        String chat2(@MemoryId int memoryId,
                     @UserMessage String userMessage,
                     @V("name") String name,
                     @V("age") int age);

        @UserMessage("我叫{{name}}，今年{{age}}岁。我的问题是：{{question}}")
        String ask(@V("name") String name, @V("age") int age, @V("question") String question);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                }
                System.out.println("[FakeModel] 第" + counter + "次请求 " + m.type() + " = [" + text + "]");
            }
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "次请求。")).build();
        }
    }

    public static void main(String[] args) {
        FakeChatModel fakeModel = new FakeChatModel();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(new InMemoryChatMemoryStore()).maxMessages(10).build();

        MultiParamAssistant assistant = AiServices.builder(MultiParamAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();

        // 课程 testUserInfo 同构：memoryId + 用户消息 + name + age
        assistant.chat2(1, "我是谁？我多大了？", "玄参", 38);

        // USER 模板多占位符
        assistant.ask("玄参", 38, "推荐一本书");
    }
}
