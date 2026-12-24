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
 * 课程 7-13 的机制验证：记忆即工具——去掉 chatMemory，用 @Tool 让模型自行查询 chat_history。
 * 脚本模型先调用 getChatHistory 工具（框架真实执行、从模拟库里取本会话最新记录），
 * 再给出最终回答。观察工具结果的序列化形态与消息账本。
 */
public class MemoryToolDemo {

    /** chat_history 表行（模拟 findTop20BySessionIdOrderByIdDesc 的查询结果，已按 id 倒序） */
    record Row(String sessionId, String role, String content) {
    }

    /** 工具出参 Bean：只给模型看角色与内容 */
    public static class ChatHistory {
        private String role;
        private String content;

        public ChatHistory(String role, String content) {
            this.role = role;
            this.content = content;
        }

        public String getRole() {
            return role;
        }

        public void setRole(String role) {
            this.role = role;
        }

        public String getContent() {
            return content;
        }

        public void setContent(String content) {
            this.content = content;
        }
    }

    public static class ChatHistoryTools {

        /** 模拟 chat_history 表（等价于 findTop20BySessionIdOrderByIdDesc 的结果，最新在前） */
        private static final List<Row> DB_DESC = List.of(
                new Row("111", "1", "已为您登记丢失物品：钱包"),
                new Row("111", "0", "我丢失了一个钱包"),
                new Row("111", "1", "你好张三！我是失物招领助手"),
                new Row("111", "0", "你好，我叫张三"),
                new Row("222", "1", "欢迎！"));

        @Tool(name = "getChatHistory", value = "获取用户聊天历史对话")
        List<ChatHistory> getChatHistory(@P(value = "会话ID") String sessionId) {
            System.out.println("[本地工具] getChatHistory 被调用: sessionId=" + sessionId);
            List<ChatHistory> result = new ArrayList<>();
            for (Row row : DB_DESC) {
                if (row.sessionId().equals(sessionId)) {
                    result.add(new ChatHistory(row.role(), row.content()));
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
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求（共")
                    .append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                    sb.append("[").append(m.type()).append("] ").append(m).append("\n");
                } else if (m.type() == ChatMessageType.USER) {
                    sb.append("[").append(m.type()).append("] ")
                            .append(((dev.langchain4j.data.message.UserMessage) m).singleText()).append("\n");
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    sb.append("[").append(m.type()).append("] （系统提示词）\n");
                } else {
                    sb.append("[").append(m.type()).append("] ").append(m).append("\n");
                }
            }
            System.out.print(sb);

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
        ScriptedModel model = new ScriptedModel();
        UnifiedAssistant assistant = AiServices.builder(UnifiedAssistant.class)
                .chatLanguageModel(model)
                .tools(new ChatHistoryTools())
                .build();

        model.script.add(ToolExecutionRequest.builder().id("call_1").name("getChatHistory")
                .arguments("{\"sessionId\": \"111\"}").build());
        model.script.add("你好张三！根据历史记录，您之前登记过一个丢失的钱包，目前还没有招领消息，我会持续帮您留意。");

        System.out.println("===== 会话111 新一轮提问（无 chatMemory，历史由工具供给） =====");
        String answer = assistant.chat("111", "我之前登记的钱包有消息了吗");
        System.out.println(">> 最终回答 -> " + answer);
    }
}
