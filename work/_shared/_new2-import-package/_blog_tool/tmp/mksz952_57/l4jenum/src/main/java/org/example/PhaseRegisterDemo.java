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
 * 课程 7-9 的机制验证：失物登记阶段测试——三轮对话的字段渐进收集。
 * 脚本模型按课程剧本回放三轮：缺失姓名手机号 -> 缺失特征 -> 信息齐全 finish=true。
 * 观察 finish 翻转过程与每轮账本长度。
 */
public class PhaseRegisterDemo {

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
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            int sys = 0;
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.SYSTEM) {
                    sys++;
                }
            }
            System.out.println("---- 第" + counter + "次模型请求（共" + request.messages().size()
                    + "条消息, 其中SYSTEM=" + sys + "） ----");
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

        String[] utterances = {
                "我丢失了一个钱包",
                "我叫张三，手机号13851881808",
                "我的钱包是LV牌子",
                "没有了"
        };
        String[] replies = {
                "{\"output\": \"好的，请问您怎么称呼？手机号是多少？\", \"lostName\": \"钱包\", \"finish\": false}",
                "{\"output\": \"好的张三，已记录。请描述钱包的特征，比如颜色、品牌\", \"username\": \"张三\", \"phone\": \"13851881808\", \"lostName\": \"钱包\", \"finish\": false}",
                "{\"output\": \"已记录LV品牌钱包。如果没有更多细节了，我们将完成这次失物信息登记\", \"username\": \"张三\", \"phone\": \"13851881808\", \"lostName\": \"钱包\", \"lostType\": \"LV牌子\", \"finish\": false}",
                "{\"output\": \"张三先生，您的LV钱包已登记完成，有消息我们会第一时间通过手机号联系您\", \"username\": \"张三\", \"phone\": \"13851881808\", \"lostName\": \"钱包\", \"lostType\": \"LV牌子\", \"finish\": true}"
        };

        for (int i = 0; i < utterances.length; i++) {
            model.reply = replies[i];
            LostRegisterOutput out = assistant.registerLost("111", utterances[i]);
            System.out.println("  [turn" + (i + 1) + "] 用户: " + utterances[i]);
            System.out.println("  [turn" + (i + 1) + "] output=" + out.getOutput());
            System.out.println("  [turn" + (i + 1) + "] username=" + out.getUsername()
                    + " | phone=" + out.getPhone()
                    + " | lostName=" + out.getLostName()
                    + " | lostType=" + out.getLostType()
                    + " | finish=" + out.getFinish());
        }
    }
}
