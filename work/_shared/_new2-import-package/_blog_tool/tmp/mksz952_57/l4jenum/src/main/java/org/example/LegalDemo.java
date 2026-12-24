package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.input.structured.StructuredPrompt;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 5-8 的机制验证：法律咨询助手的提示词组装。
 * 受控假模型打印每次请求的完整消息列表（角色 + 文本），
 * 验证三种入参方式的实际渲染：POJO + @StructuredPrompt、@UserMessage + @V、POJO 无注解。
 */
public class LegalDemo {

    static final String SYS = "你是一位专业的中国法律顾问，只回答与中国法律相关的问题，"
            + "输出限制：其他领域的问题禁止回答，直接返回 抱歉，我只能回答中国法律相关问题";

    interface LegalAdvisor {

        @SystemMessage(SYS)
        String answerLegalQuestion(LegalPrompt legalPrompt);

        @SystemMessage(SYS)
        @UserMessage("请回答以下法律问题：{{question}}")
        String answerLegalQuestion2(@V("question") String question);
    }

    @StructuredPrompt("根据中国{{legal}}法律,解答以下问题，{{question}}，"
            + "如果问题与法律无关，请回答：抱歉，我只能回答中国法律相关问题")
    public static class LegalPrompt {
        private String legal;
        private String question;

        public LegalPrompt() {
        }

        public LegalPrompt(String legal, String question) {
            this.legal = legal;
            this.question = question;
        }

        public String getLegal() {
            return legal;
        }

        public void setLegal(String legal) {
            this.legal = legal;
        }

        public String getQuestion() {
            return question;
        }

        public void setQuestion(String question) {
            this.question = question;
        }
    }

    public static class PlainPrompt {
        private String legal;
        private String question;

        public PlainPrompt(String legal, String question) {
            this.legal = legal;
            this.question = question;
        }

        public String getLegal() {
            return legal;
        }

        public String getQuestion() {
            return question;
        }

        @Override
        public String toString() {
            return "PlainPrompt{legal=" + legal + ", question=" + question + "}";
        }
    }

    interface PlainAdvisor {

        @SystemMessage(SYS)
        String answerLegalQuestion(PlainPrompt plainPrompt);
    }

    static class CannedModel implements ChatLanguageModel {
        String reply;
        String lastRequest;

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
            lastRequest = sb.toString();
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    static void dump(String tag, CannedModel model) {
        System.out.println("===== " + tag + " =====");
        System.out.print(model.lastRequest);
        System.out.println("<<<");
    }

    public static void main(String[] args) {
        CannedModel model = new CannedModel();
        LegalAdvisor advisor = AiServices.builder(LegalAdvisor.class)
                .chatLanguageModel(model)
                .build();

        model.reply = "抱歉，我只能回答中国法律相关问题";
        try {
            String a1 = advisor.answerLegalQuestion(
                    new LegalPrompt("著作权", "LGPL协议是什么"));
            System.out.println(">> answerLegalQuestion -> " + a1);
        } catch (Exception e) {
            System.out.println(">> answerLegalQuestion threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }
        dump("CASE 1: POJO + @StructuredPrompt", model);

        model.reply = "著作权是指作者对其创作的文学、艺术和科学作品依法享有的专有权利。"
                + "（示例回答，仅演示提示词组装路径，非真实模型输出）";
        try {
            String a2 = advisor.answerLegalQuestion2("什么是著作权");
            System.out.println(">> answerLegalQuestion2 -> " + a2);
        } catch (Exception e) {
            System.out.println(">> answerLegalQuestion2 threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }
        dump("CASE 2: @SystemMessage + @UserMessage + @V", model);

        try {
            PlainPrompt plain = new PlainPrompt("著作权", "LGPL协议是什么");
            PlainAdvisor plainAdvisor = AiServices.builder(PlainAdvisor.class)
                    .chatLanguageModel(model)
                    .build();
            String a4 = plainAdvisor.answerLegalQuestion(plain);
            System.out.println(">> answerLegalQuestion(plain) -> " + a4);
            dump("CASE 3: plain POJO (no @StructuredPrompt)", model);
        } catch (Exception e) {
            System.out.println(">> plain POJO threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }
    }
}
