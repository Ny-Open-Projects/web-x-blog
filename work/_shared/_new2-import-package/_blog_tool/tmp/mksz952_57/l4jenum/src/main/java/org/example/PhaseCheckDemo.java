package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.structured.Description;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 7-6 的机制验证：意图功能阶段自测。
 * 四类意图 + 兜底透传构成自测矩阵；另测两个边界：
 * 模型返回越界值 5、返回字符串数字 "2" 时的解析与分发行为。
 */
public class PhaseCheckDemo {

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

        @Override
        public ChatResponse chat(ChatRequest request) {
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    static String dispatch(IntentionOutput out) {
        switch (out.getIntention()) {
            case 1:
                return "丢失信息登记流程";
            case 2:
                return "找到失物登记流程";
            case 3:
                return "失物查询流程";
            case 4:
            default:
                return "兜底：透传话术 -> " + out.getOutput();
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        IntentAssistant assistant = AiServices.builder(IntentAssistant.class)
                .chatLanguageModel(model)
                .build();

        String[][] cases = {
                {"我丢失了一个钱包", "{\"intention\": 1, \"output\": \"很抱歉听到您丢失了物品，我来帮您登记\"}"},
                {"我找到了一个衣服", "{\"intention\": 2, \"output\": \"好的，我来帮您登记捡到的物品\"}"},
                {"我丢失的东西找到了吗？我要查一下", "{\"intention\": 3, \"output\": \"我来帮您查询失物信息\"}"},
                {"今天天气如何", "{\"intention\": 4, \"output\": \"抱歉，我只能回答失物招领相关的问题\"}"}
        };

        System.out.println("===== 自测矩阵：四类意图 =====");
        for (String[] c : cases) {
            model.reply = c[1];
            IntentionOutput out = assistant.intention("111", c[0]);
            System.out.println("utterance: " + c[0]);
            System.out.println("  -> intention=" + out.getIntention() + " -> " + dispatch(out));
        }

        System.out.println("===== 边界1：模型返回越界值 5 =====");
        model.reply = "{\"intention\": 5, \"output\": \"这句话不太明白\"}";
        IntentionOutput out5 = assistant.intention("111", "随便说点什么");
        System.out.println("  -> 解析 intention=" + out5.getIntention() + " -> " + dispatch(out5));

        System.out.println("===== 边界2：模型返回字符串数字 \"2\" =====");
        model.reply = "{\"intention\": \"2\", \"output\": \"好的，我来帮您登记捡到的物品\"}";
        try {
            IntentionOutput outS = assistant.intention("111", "我找到了一个衣服");
            System.out.println("  -> 解析 intention=" + outS.getIntention() + " -> " + dispatch(outS));
        } catch (Exception e) {
            System.out.println("  -> 抛出 " + e.getClass().getName() + ": "
                    + String.valueOf(e.getMessage()).substring(0, Math.min(160, String.valueOf(e.getMessage()).length())));
        }
    }
}
