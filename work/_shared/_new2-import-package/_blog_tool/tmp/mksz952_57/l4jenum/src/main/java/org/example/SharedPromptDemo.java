package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 7-8 的机制验证：多个系统提示词共用一个 AiService 的问题。
 * 场景 A：一个接口两个方法各带不同 @SystemMessage，共用同一 memoryId——
 *         观察系统提示词在记忆里的堆积与位置。
 * 场景 B：类级 @SystemMessage——观察系统提示词的归位方式。
 */
public class SharedPromptDemo {

    interface MultiAssistant {

        @SystemMessage("回答要简洁")
        String concise(@MemoryId String id, @UserMessage String message);

        @SystemMessage("请详细解释原理")
        String detailed(@MemoryId String id, @UserMessage String message);
    }

    @SystemMessage("统一系统提示词：你是失物招领助手")
    interface UnifiedAssistant {

        String chat(@MemoryId String id, @UserMessage String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        String reply = "（模拟回答）";
        String lastDump;

        @Override
        public ChatResponse chat(ChatRequest request) {
            StringBuilder sb = new StringBuilder();
            int sysCount = 0;
            for (int i = 0; i < request.messages().size(); i++) {
                ChatMessage m = request.messages().get(i);
                if (m.type() == ChatMessageType.SYSTEM) {
                    sysCount++;
                    String text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                    sb.append("  msg[").append(i).append("]=SYSTEM(\"").append(text).append("\")\n");
                } else if (m.type() == ChatMessageType.USER) {
                    sb.append("  msg[").append(i).append("]=USER(\"")
                            .append(((dev.langchain4j.data.message.UserMessage) m).singleText()).append("\")\n");
                } else if (m.type() == ChatMessageType.AI) {
                    sb.append("  msg[").append(i).append("]=AI(\"")
                            .append(((AiMessage) m).text()).append("\")\n");
                }
            }
            lastDump = "---- 请求（共" + request.messages().size() + "条消息, 其中SYSTEM=" + sysCount + "） ----\n" + sb;
            System.out.print(lastDump);
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();

        System.out.println("========== 场景A: 方法级提示词，两个方法共用同一 memoryId ==========");
        MultiAssistant multi = AiServices.builder(MultiAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .build();

        System.out.println(">> 第1次: concise(1, 什么是量子计算)");
        multi.concise("1", "什么是量子计算");
        System.out.println(">> 第2次: detailed(1, 请解释量子计算的原理)");
        multi.detailed("1", "请解释量子计算的原理");
        System.out.println(">> 第3次: concise(1, 再问一次)");
        multi.concise("1", "再问一次");

        System.out.println("========== 场景B: 类级提示词，同一方法多次调用 ==========");
        UnifiedAssistant unified = AiServices.builder(UnifiedAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .build();

        System.out.println(">> 第1次: chat(1, 你好)");
        unified.chat("1", "你好");
        System.out.println(">> 第2次: chat(1, 再聊一句)");
        unified.chat("1", "再聊一句");

        System.out.println("========== 场景C: 拆成两个 AiService（各自的记忆与提示词） ==========");
        interface ConciseAssistant {
            @SystemMessage("回答要简洁")
            String chat(@MemoryId String id, @UserMessage String message);
        }
        interface DetailedAssistant {
            @SystemMessage("请详细解释原理")
            String chat(@MemoryId String id, @UserMessage String message);
        }

        ConciseAssistant concise = AiServices.builder(ConciseAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .build();
        DetailedAssistant detailed = AiServices.builder(DetailedAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .build();

        System.out.println(">> concise.chat(1, 什么是量子计算)");
        concise.chat("1", "什么是量子计算");
        System.out.println(">> detailed.chat(1, 请解释量子计算的原理)（独立记忆，与concise无关）");
        detailed.chat("1", "请解释量子计算的原理");
        System.out.println(">> concise.chat(1, 再问一次)");
        concise.chat("1", "再问一次");
    }
}
