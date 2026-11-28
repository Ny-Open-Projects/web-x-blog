package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.structured.Description;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 7-5 的机制验证：用户意图功能三件套——IntentionOutput 结构化输出、
 * fromResource 加载系统提示词、Service 层 switch 编排。
 * 脚本模型回放一段意图 JSON，验证框架解析成 POJO 并驱动分发。
 */
public class IntentionDemo {

    public static class IntentionOutput {

        @Description("意图分类：1代表丢失信息登记，2代表找到失物登记，3代表失物查询，4代表其他意图")
        private int intention;

        @Description("给用户的友好回复")
        private String output;

        public int getIntention() {
            return intention;
        }

        public void setIntention(int intention) {
            this.intention = intention;
        }

        public String getOutput() {
            return output;
        }

        public void setOutput(String output) {
            this.output = output;
        }
    }

    interface IntentAssistant {

        @SystemMessage(fromResource = "intention.txt")
        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        IntentionOutput intention(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        String reply;
        String lastDump;

        @Override
        public ChatResponse chat(ChatRequest request) {
            StringBuilder sb = new StringBuilder();
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                }
                sb.append("[").append(m.type()).append("] ").append(text).append("\n");
            }
            lastDump = sb.toString();
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    static String dispatch(IntentionOutput out) {
        switch (out.getIntention()) {
            case 1:
                return "进入丢失信息登记流程";
            case 2:
                return "进入找到失物登记流程";
            case 3:
                return "进入失物查询流程（RAG，后章实现）";
            case 4:
            default:
                return "其他意图：直接返回模型话术";
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        IntentAssistant assistant = AiServices.builder(IntentAssistant.class)
                .chatLanguageModel(model)
                .build();

        System.out.println("===== 实际请求（观察 fromResource 与 JSON 指令） =====");
        model.reply = "{\"intention\": 2, \"output\": \"好的，我来帮您登记捡到的钱包，请提供您的姓名和手机号\"}";
        IntentionOutput out = assistant.intention("111", "我捡到了一个钱包");
        System.out.println(model.lastDump);
        System.out.println(">>> 解析结果: intention=" + out.getIntention() + ", output=" + out.getOutput());
        System.out.println(">>> switch 编排 -> " + dispatch(out));

        System.out.println("===== 再次分类：丢失登记 =====");
        model.reply = "{\"intention\": 1, \"output\": \"很抱歉听到您丢失了物品，我来帮您登记\"}";
        IntentionOutput out2 = assistant.intention("111", "我丢失了一个钱包");
        System.out.println(">>> 解析结果: intention=" + out2.getIntention() + " -> " + dispatch(out2));
    }
}
