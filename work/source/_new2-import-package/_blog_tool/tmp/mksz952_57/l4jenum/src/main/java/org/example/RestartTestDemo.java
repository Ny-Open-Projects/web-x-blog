package org.example;

import java.util.ArrayList;
import java.util.List;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.ToolExecutionResultMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 7-14 的机制验证：重启后的持久化记忆取决于工具返回的数据。
 * 复现课程 bug——工具方法遍历了记录但忘记 result.add，导致返回空数组，
 * 模型查不到历史；修复后同一问题即可回答出"丢失了钱包"。
 */
public class RestartTestDemo {

    record Row(String sessionId, String role, String content) {
    }

    public static class ChatHistory {
        private final String role;
        private final String content;

        public ChatHistory(String role, String content) {
            this.role = role;
            this.content = content;
        }

        public String getRole() {
            return role;
        }

        public String getContent() {
            return content;
        }
    }

    public static class ChatHistoryTools {
        /** 重启后仍在数据库里的历史（表数据不随应用重启消失） */
        private static final List<Row> DB_DESC = List.of(
                new Row("111", "1", "已为您登记丢失物品：钱包"),
                new Row("111", "0", "我丢失了一个钱包"),
                new Row("111", "1", "你好张三！我是失物招领助手"),
                new Row("111", "0", "你好，我叫张三"));

        boolean collectBug = true;

        @Tool(name = "getChatHistory", value = "获取用户聊天历史对话")
        List<ChatHistory> getChatHistory(@P(value = "会话ID") String sessionId) {
            List<ChatHistory> result = new ArrayList<>();
            for (Row row : DB_DESC) {
                if (row.sessionId().equals(sessionId)) {
                    if (!collectBug) {
                        result.add(new ChatHistory(row.role(), row.content()));
                    }
                }
            }
            return result;
        }
    }

    interface UnifiedAssistant {

        @SystemMessage("你是失物招领助手。每次回复前，必须先调用 getChatHistory 工具获取当前会话的历史对话，再结合历史回答。")
        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        String chat(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final List<Object> script = new ArrayList<>();
        String lastToolResult = "";

        @Override
        public ChatResponse chat(ChatRequest request) {
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                    lastToolResult = ((ToolExecutionResultMessage) m).text();
                }
            }
            Object next = script.remove(0);
            if (next instanceof ToolExecutionRequest) {
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of((ToolExecutionRequest) next))
                                .build())
                        .build();
            }
            return ChatResponse.builder().aiMessage(AiMessage.from(String.valueOf(next))).build();
        }
    }

    public static void main(String[] args) {
        ChatHistoryTools tools = new ChatHistoryTools();
        ScriptedModel model = new ScriptedModel();
        UnifiedAssistant assistant = AiServices.builder(UnifiedAssistant.class)
                .chatLanguageModel(model)
                .tools(tools)
                .build();

        System.out.println("===== 场景A（collectBug=true，忘记 result.add） =====");
        tools.collectBug = true;
        model.script.add(ToolExecutionRequest.builder().id("c1").name("getChatHistory")
                .arguments("{\"sessionId\": \"111\"}").build());
        model.script.add("抱歉，我没有查到这个会话的历史对话，请问您丢失了什么物品？");
        String a1 = assistant.chat("111", "我丢失了什么？");
        System.out.println("  工具结果 -> " + model.lastToolResult.replaceAll("\\s+", " "));
        System.out.println("  模型回答 -> " + a1);

        System.out.println("===== 场景B（修复后，正常 add） =====");
        tools.collectBug = false;
        model.script.add(ToolExecutionRequest.builder().id("c2").name("getChatHistory")
                .arguments("{\"sessionId\": \"111\"}").build());
        model.script.add("您在之前的对话中登记过：丢失了一个钱包。目前还没有招领消息，我会持续帮您留意。");
        String a2 = assistant.chat("111", "我丢失了什么？");
        System.out.println("  工具结果 -> " + model.lastToolResult.replaceAll("\\s+", " ").substring(0, 120) + "...");
        System.out.println("  模型回答 -> " + a2);
    }
}
