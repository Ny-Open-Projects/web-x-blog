package org.example;

import java.util.List;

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
 * 课程 6-1 的机制验证：AiServices 整合 Tool 函数调用。
 * 脚本化模型第一次请求返回工具调用指令，框架真实执行本地 @Tool 方法，
 * 第二次请求携带工具结果，模型返回最终回答。打印每一轮请求的完整内容。
 */
public class ToolsDemo {

    public static class CalculatorTools {

        @Tool(name = "sum", value = "加法计算")
        double sum(@ToolMemoryId int memoryId,
                   @P(value = "加数1", required = true) double a,
                   @P(value = "加数2", required = true) double b) {
            System.out.println("[本地工具] 加法调用: memoryId=" + memoryId + ", a=" + a + ", b=" + b);
            System.out.println("[本地工具] 返回结果 " + (a + b));
            return a + b;
        }
    }

    interface AssistantTools {
        String chat(@MemoryId int memoryId, @UserMessage String userMessage);
    }

    static class ScriptedModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求 ----\n");
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                } else if (m.type() == ChatMessageType.AI) {
                    text = m.toString();
                } else if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                    text = m.toString();
                }
                sb.append("[").append(m.type()).append("] ").append(text).append("\n");
            }
            for (ToolSpecification ts : request.toolSpecifications()) {
                sb.append("TOOL-SPEC: name=").append(ts.name())
                        .append(", description=").append(ts.description())
                        .append(", parameters=").append(ts.parameters())
                        .append("\n");
            }
            System.out.print(sb);

            if (counter == 1) {
                ToolExecutionRequest req = ToolExecutionRequest.builder()
                        .id("call_1")
                        .name("sum")
                        .arguments("{\"a\": 123, \"b\": 321}")
                        .build();
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of(req))
                                .build())
                        .build();
            }
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from("123 + 321 = 444。（最终话术由脚本模型给出，非真实模型输出）"))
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
                .tools(new CalculatorTools())
                .build();

        System.out.println("===== 用户提问: 123+321等于多少 =====");
        String answer = assistant.chat(1, "123+321等于多少");
        System.out.println(">> 最终回答 -> " + answer);
    }
}
