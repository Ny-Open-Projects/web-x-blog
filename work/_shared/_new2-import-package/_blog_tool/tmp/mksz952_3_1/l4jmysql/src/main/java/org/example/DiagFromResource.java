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
 * 诊断 fromResource 与 {{current_date}} 的组合行为：
 * 变体1: fromResource + 含 {{current_date}}
 * 变体2: fromResource + 纯文本
 * 变体3: 内联 {{current_date}}
 */
public class DiagFromResource {

    interface Assistant {
        @SystemMessage(fromResource = "my_sysMessage.txt")
        String v1(@MemoryId int memoryId, @UserMessage String userMessage);

        @SystemMessage(fromResource = "my_sysMessage_plain.txt")
        String v2(@MemoryId int memoryId, @UserMessage String userMessage);

        @SystemMessage("内联日期: {{current_date}} 结束")
        String v3(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.SYSTEM) {
                    System.out.println("[V" + counter + "] len=" + ((dev.langchain4j.data.message.SystemMessage) m).text().length()
                            + " text=[" + ((dev.langchain4j.data.message.SystemMessage) m).text() + "]");
                }
            }
            return ChatResponse.builder().aiMessage(AiMessage.from("ok")).build();
        }
    }

    public static void main(String[] args) {
        FakeChatModel fakeModel = new FakeChatModel();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(new InMemoryChatMemoryStore()).maxMessages(10).build();

        Assistant assistant = AiServices.builder(Assistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();

        assistant.v1(1, "hi");
        assistant.v2(1, "hi");
        assistant.v3(1, "hi");
    }
}
