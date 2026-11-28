package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.memory.ChatMemory;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 记忆组件与假模型的 bean 定义，对应课程 MemoryChatConfig 的角色。
 */
@Configuration
public class FakeModelConfig {

    @Bean
    ChatMemory chatMemory() {
        return MessageWindowChatMemory.withMaxMessages(10);
    }

    @Bean
    ChatLanguageModel fakeChatModel() {
        return new ChatLanguageModel() {
            int counter = 0;

            @Override
            public ChatResponse chat(ChatRequest request) {
                counter++;
                System.out.println("[FakeModel] 第" + counter + "次请求，实际收到 " + request.messages().size() + " 条消息：");
                for (ChatMessage m : request.messages()) {
                    String text = "";
                    if (m.type() == ChatMessageType.USER) {
                        text = ((UserMessage) m).singleText();
                    } else if (m.type() == ChatMessageType.AI) {
                        text = ((AiMessage) m).text();
                    }
                    System.out.println("    " + m.type() + " -> " + text);
                }
                return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "轮消息。")).build();
            }
        };
    }
}
