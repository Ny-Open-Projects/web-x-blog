package org.example;

import java.util.ArrayDeque;
import java.util.List;
import java.util.Queue;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.agent.tool.ToolMemoryId;
import dev.langchain4j.agent.tool.ToolSpecification;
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
 * 课程 6-3 的机制验证：@Tool / @P / @ToolMemoryId 注解的 spec 级实测。
 * 观察注解缺省时的工具名回退、多行 value 拼接、required 缺省与显式 false、
 * @ToolMemoryId 不进入工具规格但执行时被框架填充、静态方法可用。
 */
public class ToolsSpecDemo {

    public static class MixedTools {

        @Tool
        public static double add(@P(value = "加数1") double a, double b) {
            System.out.println("[本地工具] add 调用: memoryId=无, a=" + a + ", b=" + b);
            return a + b;
        }

        @Tool(name = "multiply", value = {"乘法计算", "返回两数的乘积"})
        double mul(@ToolMemoryId int memoryId,
                   @P(value = "乘数1", required = false) double a,
                   @P(value = "乘数2") double b) {
            System.out.println("[本地工具] multiply 调用: memoryId=" + memoryId + ", a=" + a + ", b=" + b);
            return a * b;
        }
    }

    interface AssistantTools {
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final Queue<Object> script = new ArrayDeque<>();
        int counter = 0;
        boolean dumpSpecs = true;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            if (dumpSpecs) {
                for (ToolSpecification ts : request.toolSpecifications()) {
                    System.out.println("TOOL-SPEC: name=" + ts.name()
                            + " | description=" + ts.description()
                            + " | parameters=" + ts.parameters());
                }
                dumpSpecs = false;
            }
            System.out.println("---- 第" + counter + "次模型请求 ----");
            for (ChatMessage m : request.messages()) {
                System.out.println("[" + m.type() + "] " + m);
            }
            Object next = script.poll();
            if (next instanceof ToolExecutionRequest) {
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of((ToolExecutionRequest) next))
                                .build())
                        .build();
            }
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from(String.valueOf(next)))
                    .build();
        }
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
                .tools(new MixedTools())
                .build();

        model.script.add(ToolExecutionRequest.builder().id("call_1").name("add")
                .arguments("{\"a\": 1, \"b\": 2}").build());
        model.script.add("1加2等于3");

        String answer = assistant.chat(1, "1加2等于多少");
        System.out.println(">> 最终回答 -> " + answer);
    }
}
