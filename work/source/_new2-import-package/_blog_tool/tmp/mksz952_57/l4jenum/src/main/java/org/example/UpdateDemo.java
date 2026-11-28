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
import dev.langchain4j.model.output.structured.Description;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import org.springframework.beans.BeanUtils;

/**
 * 课程 7-15 的机制验证：登记修改功能的三块拼装。
 * 1) 两个工具同时挂载（chatHistoryTools + lostRegisterTools），规格随请求下发；
 * 2) 按手机号查询工具真实返回登记记录（含数据库 ID）；
 * 3) 输出结构带回 id -> BeanUtils 拷贝进实体 -> JPA save 带 ID 即更新。
 */
public class UpdateDemo {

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

    /** lost_register 表的模拟数据 */
    record Row(long id, String username, String phone, String lostName, String lostType) {
    }

    public static class LostRegisterTools {
        /** 模拟表数据：张三有一条已登记记录（id=2） */
        private static final List<Row> TABLE = List.of(
                new Row(2, "张三", "13851881808", "钱包", "LV牌子"));

        @Tool(name = "queryLostRegisterByPhone", value = "根据手机号码查询丢失信息")
        List<LostRegisterEntity> queryLostRegisterByPhone(@P(value = "手机号") String phone) {
            System.out.println("[本地工具] queryLostRegisterByPhone 被调用: phone=" + phone);
            List<LostRegisterEntity> result = new ArrayList<>();
            for (Row row : TABLE) {
                if (row.phone().equals(phone)) {
                    LostRegisterEntity entity = new LostRegisterEntity();
                    entity.setId(row.id());
                    entity.setUsername(row.username());
                    entity.setPhone(row.phone());
                    entity.setLostName(row.lostName());
                    entity.setLostType(row.lostType());
                    result.add(entity);
                }
            }
            return result;
        }
    }

    public static class LostRegisterOutput {

        @Description("数据库记录ID：查询到已有登记时必须返回，新登记时为空")
        private Long id;

        @Description("大模型对用户的输出")
        private String output;

        @Description("用户的姓名")
        private String username;

        @Description("用户的手机号")
        private String phone;

        @Description("失物名称")
        private String lostName;

        @Description("失物特征，包括颜色、材质、尺寸、特殊标识等细节")
        private String lostType;

        @Description("是否完成登记：信息齐全并经用户确认后为 true，否则为 false")
        private boolean finish;

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getOutput() {
            return output;
        }

        public void setOutput(String output) {
            this.output = output;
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

        public boolean getFinish() {
            return finish;
        }

        public void setFinish(boolean finish) {
            this.finish = finish;
        }
    }

    interface RegisterAssistant {

        @SystemMessage("你是失物招领登记专员。用户给出手机号时，先调用 queryLostRegisterByPhone 查询已有登记；查到则结合历史确定要修改的记录并返回其数据库记录ID。")
        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        LostRegisterOutput registerLost(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final List<Object> script = new ArrayList<>();
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            int toolCount = 0;
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                    toolCount++;
                    System.out.println("[" + m.type() + "] "
                            + ((ToolExecutionResultMessage) m).text());
                } else if (m.type() == ChatMessageType.USER) {
                    System.out.println("[" + m.type() + "] "
                            + ((dev.langchain4j.data.message.UserMessage) m).singleText());
                }
            }
            System.out.println("---- 第" + counter + "次模型请求（共" + request.messages().size()
                    + "条消息, 工具结果" + toolCount + "条） ----");
            for (var ts : request.toolSpecifications()) {
                System.out.println("TOOL-SPEC: " + ts.name());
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
        ScriptedModel model = new ScriptedModel();
        LostRegisterTools lostTools = new LostRegisterTools();
        RegisterAssistant assistant = AiServices.builder(RegisterAssistant.class)
                .chatLanguageModel(model)
                .tools(lostTools)
                .build();

        System.out.println("===== 登记修改流程（多工具装配） =====");
        model.script.add(ToolExecutionRequest.builder().id("c1").name("queryLostRegisterByPhone")
                .arguments("{\"phone\": \"13851881808\"}").build());
        model.script.add("{\"id\": 2, \"output\": \"张三先生，已查到您之前登记的LV钱包，我来帮您更新信息\", "
                + "\"username\": \"张三\", \"phone\": \"13851881808\", "
                + "\"lostName\": \"钱包\", \"lostType\": \"白色LV牌子\", \"finish\": true}");

        LostRegisterOutput output = assistant.registerLost("111", "我要补充信息，我的钱包其实是白色的LV牌子，手机号13851881808");
        System.out.println(">>> 解析: id=" + output.getId() + " | finish=" + output.getFinish()
                + " | lostType=" + output.getLostType());

        System.out.println("===== BeanUtils 拷贝：id 一并进入实体 =====");
        LostRegisterEntity entity = new LostRegisterEntity();
        BeanUtils.copyProperties(output, entity);
        System.out.println("  entity.id=" + entity.getId() + " | username=" + entity.getUsername()
                + " | lostType=" + entity.getLostType());
        System.out.println("  -> JPA save 带主键 id=2 时，底层执行 UPDATE WHERE id=2（非 INSERT）");
    }
}
