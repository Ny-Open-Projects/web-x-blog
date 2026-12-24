package org.example;

import java.util.ArrayDeque;
import java.util.List;
import java.util.Queue;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.agent.tool.ToolMemoryId;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 6-2 的机制验证：函数调用完整流程剖析。
 * 脚本模型按队列回放两轮「工具调用 + 最终回答」，并回放一次幻觉工具名，
 * 打印每轮请求的完整消息列表，观察记忆累积与异常策略。
 */
public class FlowDemo {

    public static class CalculatorTools {

        @Tool(name = "sum", value = "加法计算")
        double sum(@ToolMemoryId int memoryId,
                   @P(value = "加数1", required = true) double a,
                   @P(value = "加数2", required = true) double b) {
            System.out.println("[本地工具] 加法调用: memoryId=" + memoryId + ", a=" + a + ", b=" + b);
            return a + b;
        }
    }

    interface AssistantTools {
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final Queue<Object> script = new ArrayDeque<>();
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求（共")
                    .append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                } else {
                    text = m.toString();
                }
                sb.append("[").append(m.type()).append("] ").append(text).append("\n");
            }
            System.out.print(sb);

            Object next = script.poll();
            if (next instanceof ToolExecutionRequest) {
                ToolExecutionRequest req = (ToolExecutionRequest) next;
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of(req))
                                .build())
                        .build();
            }
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from(String.valueOf(next)))
                    .build();
        }
    }

    static ToolExecutionRequest sumReq(String args) {
        return ToolExecutionRequest.builder().id("call_x").name("sum").arguments(args).build();
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        AssistantTools assistant = AiServices.builder(AssistantTools.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(memoryId -> MessageWindowChatMemory.builder()
                        .id(memoryId)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(10)
                        .build())
                .tools(new CalculatorTools())
                .build();

        model.script.add(sumReq("{\"a\": 123, \"b\": 321}"));
        model.script.add("123+321等于444");
        model.script.add(sumReq("{\"a\": 456, \"b\": 654}"));
        model.script.add("456+654等于1110");
        model.script.add(ToolExecutionRequest.builder().id("call_h").name("unknown_tool").arguments("{}").build());

        System.out.println("===== 第1轮提问: 123+321等于多少 =====");
        String a1 = assistant.chat(1, "123+321等于多少");
        System.out.println(">> 第1轮最终回答 -> " + a1);

        System.out.println("===== 第2轮提问: 456+654等于多少（同一会话） =====");
        String a2 = assistant.chat(1, "456+654等于多少");
        System.out.println(">> 第2轮最终回答 -> " + a2);

        System.out.println("===== 第3轮提问: 模型请求不存在的工具 =====");
        try {
            assistant.chat(1, "随便调用一个工具");
        } catch (Exception e) {
            System.out.println(">> 框架抛出 " + e.getClass().getName());
            System.out.println(">> message: " + e.getMessage());
        }
    }
}
