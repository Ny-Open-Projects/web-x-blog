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
 * 课程 5-2 的同构验证：
 * 1) 系统提示词内置占位符 {{current_date}} 的渲染；
 * 2) @SystemMessage(fromResource = ...) 从 classpath 文件加载提示词模板。
 */
public class PromptDateDemo {

    interface DateAssistant {
        @SystemMessage("你是我的好朋友，请用广东话来回答我的问题。今天是{{current_date}}")
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);

        @SystemMessage(fromResource = "my_sysMessage.txt")
        String chat2(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.SYSTEM) {
                    System.out.println("[FakeModel] 第" + counter + "次请求的 SYSTEM 提示词: "
                            + ((dev.langchain4j.data.message.SystemMessage) m).text());
                }
            }
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "次请求。")).build();
        }
    }

    public static void main(String[] args) {
        ChatLanguageModel fakeModel = new FakeChatModel();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(new InMemoryChatMemoryStore()).maxMessages(10).build();

        DateAssistant assistant = AiServices.builder(DateAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();

        // 内联提示词 + 日期占位符
        assistant.chat(1, "今天是几号？");
        // fromResource 从文件加载提示词模板
        assistant.chat2(1, "今天是几号？");
    }
}
