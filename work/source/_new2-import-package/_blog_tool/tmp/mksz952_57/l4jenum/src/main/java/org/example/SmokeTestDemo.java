package org.example;

import java.util.List;

import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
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
 * 课程 7-4 的机制验证：基础环境三项检查——对话、工具调用、会话记忆。
 * 脚本模型回放两轮对话：第一轮报名字，第二轮同时请求两个探针工具并复述姓名。
 * 观察消息账本增长与一次 AiMessage 携带两个工具请求的执行方式。
 */
public class SmokeTestDemo {

    public static class TestTools {

        @Tool(name = "getUserName", value = "获取用户所在班级")
        public String getUserName(String userName) {
            System.out.println("[本地工具] getUserName 被调用: userName=" + userName);
            return userName + "所在班级为四班";
        }

        @Tool(name = "getWeather", value = "获取今天的天气")
        public String getWeather(String address) {
            System.out.println("[本地工具] getWeather 被调用: address=" + address);
            return address + "今天天气晴朗";
        }
    }

    interface AIAssistant {
        String chat(@MemoryId String id, @UserMessage String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final java.util.ArrayDeque<Object> script = new java.util.ArrayDeque<>();
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求（共")
                    .append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                sb.append("[").append(m.type()).append("] ").append(m).append("\n");
            }
            System.out.print(sb);

            Object next = script.poll();
            if (next instanceof List) {
                @SuppressWarnings("unchecked")
                List<ToolExecutionRequest> reqs = (List<ToolExecutionRequest>) next;
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder().toolExecutionRequests(reqs).build())
                        .build();
            }
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from(String.valueOf(next)))
                    .build();
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        AIAssistant assistant = AiServices.builder(AIAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .tools(new TestTools())
                .build();

        model.script.add("你好，张三！有什么我能为你做的吗？");
        System.out.println("===== 第1轮（userId=111）: 你好，我叫张三 =====");
        String a1 = assistant.chat("111", "你好，我叫张三");
        System.out.println(">> 第1轮回答 -> " + a1);

        model.script.add(List.of(
                ToolExecutionRequest.builder().id("call_1").name("getUserName")
                        .arguments("{\"userName\": \"张三\"}").build(),
                ToolExecutionRequest.builder().id("call_2").name("getWeather")
                        .arguments("{\"address\": \"北京\"}").build()));
        model.script.add("张三，你在四班。北京今天天气晴朗。");
        System.out.println("===== 第2轮（userId=111）: 我是谁？我在几班？今天天气怎么样？ =====");
        String a2 = assistant.chat("111", "我是谁？我在几班？今天天气怎么样？");
        System.out.println(">> 第2轮回答 -> " + a2);
    }
}
