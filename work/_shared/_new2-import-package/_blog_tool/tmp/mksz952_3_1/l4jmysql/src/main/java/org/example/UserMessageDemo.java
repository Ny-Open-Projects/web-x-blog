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
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 5-3 的同构验证：
 * 1) 单参数默认占位符 {{it}}；2) @V 命名占位符 {{userMessage}}；
 * 3) @SystemMessage 与 @UserMessage 的粒度对比。
 */
public class UserMessageDemo {

    interface ItAssistant {
        @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{it}}")
        String chat(String userMessage);
    }

    interface VAssistant {
        @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
        String chat(@V("userMessage") String userMessage);
    }

    interface BothAssistant {
        @SystemMessage("你是我的好朋友，请用上海话来回答我的问题")
        @UserMessage("【每次对话都会带上这句】{{it}}")
        String chat(String userMessage);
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
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(new InMemoryChatMemoryStore()).maxMessages(10).build();

        ItAssistant itAssistant = AiServices.builder(ItAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();
        itAssistant.chat("我是玄参");
        itAssistant.chat("你知道我是谁吗？");

        VAssistant vAssistant = AiServices.builder(VAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();
        vAssistant.chat("我是玄参");

        BothAssistant both = AiServices.builder(BothAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();
        both.chat("我是玄参");
    }
}
