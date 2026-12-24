package org.example;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ToolExecutionResultMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 7-17 的机制验证：幻觉参数被工具真实执行，以及工具侧参数校验兜底。
 * 场景1：模型幻觉编造的"格式正确"手机号 13800138000 -> 工具真实查询 -> 空结果；
 * 场景2：格式不合法的参数 12345 -> 工具侧格式校验拦截，不查库；
 * 场景3：真实登记过的手机号 -> 查到记录。
 */
public class HallucinationDemo {

    record Row(long id, String username, String phone, String lostName, String lostType) {
    }

    public static class LostRegisterEntity {
        private Long id;
        private String username;
        private String phone;
        private String lostName;
        private String lostType;

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPhone() {
            return phone;
        }

        public void setPhone(String phone) {
            this.phone = phone;
        }

        public String getLostName() {
            return lostName;
        }

        public void setLostName(String lostName) {
            this.lostName = lostName;
        }

        public String getLostType() {
            return lostType;
        }

        public void setLostType(String lostType) {
            this.lostType = lostType;
        }
    }

    public static class LostRegisterTools {
        private static final List<Row> TABLE = List.of(
                new Row(2, "张三", "13851881808", "钱包", "白色LV牌子"));
        private static final Pattern PHONE = Pattern.compile("^1\\d{10}$");

        @Tool(name = "queryLostRegisterByPhone", value = "根据手机号码查询丢失信息")
        List<LostRegisterEntity> queryLostRegisterByPhone(@P(value = "手机号") String phone) {
            System.out.println("[本地工具] queryLostRegisterByPhone 被调用: phone=" + phone);
            if (!PHONE.matcher(phone).matches()) {
                System.out.println("[本地工具] 参数格式不合法，拒绝查库");
                return List.of();
            }
            List<LostRegisterEntity> result = new ArrayList<>();
            for (Row row : TABLE) {
                if (row.phone().equals(phone)) {
                    LostRegisterEntity e = new LostRegisterEntity();
                    e.setId(row.id());
                    e.setUsername(row.username());
                    e.setPhone(row.phone());
                    e.setLostName(row.lostName());
                    e.setLostType(row.lostType());
                    result.add(e);
                }
            }
            return result;
        }
    }

    interface UnifiedAssistant {

        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        String chat(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final List<Object> script = new ArrayList<>();

        @Override
        public ChatResponse chat(ChatRequest request) {
            for (var m : request.messages()) {
                if (m.type() == dev.langchain4j.data.message.ChatMessageType.TOOL_EXECUTION_RESULT) {
                    String text = ((ToolExecutionResultMessage) m).text();
                    System.out.println("[工具结果] " + text);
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

    static UnifiedAssistant build(ScriptedModel model) {
        return AiServices.builder(UnifiedAssistant.class)
                .chatLanguageModel(model)
                .tools(new LostRegisterTools())
                .build();
    }

    static void runCase(String title, ScriptedModel model, String arguments) {
        System.out.println("===== " + title + " =====");
        UnifiedAssistant assistant = build(model);
        model.script.add(ToolExecutionRequest.builder().id("cx").name("queryLostRegisterByPhone")
                .arguments(arguments).build());
        model.script.add("（最终话术占位）");
        assistant.chat("111", "我要补充失物登记信息");
        System.out.println();
    }

    public static void main(String[] args) {
        runCase("场景1: 幻觉参数（格式正确的编造手机号 13800138000）",
                new ScriptedModel(), "{\"phone\": \"13800138000\"}");

        runCase("场景2: 幻觉参数（格式不合法 12345）",
                new ScriptedModel(), "{\"phone\": \"12345\"}");

        runCase("场景3: 真实登记过的手机号 13851881808",
                new ScriptedModel(), "{\"phone\": \"13851881808\"}");
    }
}
