package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.structured.Description;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 7-7 的机制验证：失物登记功能 = LostRegisterOutput 结构化输出 + registerLost.txt 提示词。
 * 脚本模型回放两轮登记对话：第一轮信息不全 finish=false，第二轮补齐 finish=true，
 * 观察消息账本、JSON 指令与布尔解析。
 */
public class RegisterDemo {

    public static class LostRegisterOutput {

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

        @SystemMessage(fromResource = "registerLost.txt")
        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        LostRegisterOutput registerLost(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        String reply;
        String lastDump;

        @Override
        public ChatResponse chat(ChatRequest request) {
            StringBuilder sb = new StringBuilder();
            sb.append("---- 模型请求（共").append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = "（registerLost.txt 全文，共" + ((dev.langchain4j.data.message.SystemMessage) m).text().length() + "字符）";
                } else {
                    text = m.toString();
                }
                sb.append("[").append(m.type()).append("] ").append(text).append("\n");
            }
            lastDump = sb.toString();
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        RegisterAssistant assistant = AiServices.builder(RegisterAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(id -> MessageWindowChatMemory.builder()
                        .id(id)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(20)
                        .build())
                .build();

        System.out.println("===== 第1轮: 我丢失了一个钱包 =====");
        model.reply = "{\"output\": \"好的，请问您怎么称呼？手机号是多少？\", "
                + "\"lostName\": \"钱包\", \"lostType\": \"白色\", \"finish\": false}";
        LostRegisterOutput o1 = assistant.registerLost("111", "我丢失了一个钱包");
        System.out.print(model.lastDump);
        System.out.println(">>> 第1轮: output=" + o1.getOutput()
                + " | lostName=" + o1.getLostName()
                + " | lostType=" + o1.getLostType()
                + " | username=" + o1.getUsername()
                + " | finish=" + o1.getFinish());

        System.out.println("===== 第2轮: 我叫张三，手机号13961289321 =====");
        model.reply = "{\"output\": \"张三先生，您的白色钱包已登记完成，我们会尽快帮您留意招领信息\", "
                + "\"username\": \"张三\", \"phone\": \"13961289321\", "
                + "\"lostName\": \"钱包\", \"lostType\": \"白色的钱包\", \"finish\": true}";
        LostRegisterOutput o2 = assistant.registerLost("111", "我叫张三，手机号13961289321");
        System.out.print(model.lastDump);
        System.out.println(">>> 第2轮: output=" + o2.getOutput()
                + " | username=" + o2.getUsername()
                + " | phone=" + o2.getPhone()
                + " | finish=" + o2.getFinish());
    }
}
