package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.UserMessage;

/**
 * 课程 5-7 的机制验证：枚举与 boolean 结构化输出。
 * 受控假模型按约定返回文本，打印框架实际发出的提示词（观察枚举/布尔指令），
 * 并验证正常路径与三类边界行为（大写 TRUE、非法枚举值、小写枚举值）。
 */
public class EnumBoolDemo {

    interface ReviewAnalyzer {

        @UserMessage("分析{{it}}的评价类型")
        ReviewType classifyReview(String review);

        @UserMessage("{{it}}是否为好评？")
        boolean isPositiveReview(String review);

        enum ReviewType {
            POSITIVE, NEGATIVE, MIXED, NEUTRAL
        }
    }

    static class CannedModel implements ChatLanguageModel {
        String reply;
        String lastPrompt;

        @Override
        public ChatResponse chat(ChatRequest request) {
            StringBuilder sb = new StringBuilder();
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.USER) {
                    sb.append(((dev.langchain4j.data.message.UserMessage) m).singleText());
                }
            }
            lastPrompt = sb.toString();
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    public static void main(String[] args) {
        CannedModel model = new CannedModel();
        ReviewAnalyzer analyzer = AiServices.builder(ReviewAnalyzer.class)
                .chatLanguageModel(model)
                .build();

        System.out.println("===== CASE 1: enum 正常路径 =====");
        model.reply = "MIXED";
        ReviewAnalyzer.ReviewType t = analyzer.classifyReview("这款耳机音质一般，但是佩戴还不错");
        System.out.println(">> classifyReview -> " + t);
        System.out.println("PROMPT>>>");
        System.out.println(model.lastPrompt);
        System.out.println("<<<");

        System.out.println("===== CASE 2: boolean 正常路径 =====");
        model.reply = "true";
        boolean b = analyzer.isPositiveReview("这款手机拍照效果很棒，电池续航也不错");
        System.out.println(">> isPositiveReview -> " + b);
        System.out.println("PROMPT>>>");
        System.out.println(model.lastPrompt);
        System.out.println("<<<");

        System.out.println("===== CASE 3: boolean 返回大写 TRUE =====");
        model.reply = "TRUE";
        try {
            boolean b2 = analyzer.isPositiveReview("这款手机拍照效果很棒");
            System.out.println(">> isPositiveReview(TRUE) -> " + b2);
        } catch (Exception e) {
            System.out.println(">> isPositiveReview(TRUE) threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }

        System.out.println("===== CASE 4: enum 返回列表外的 UNKNOWN =====");
        model.reply = "UNKNOWN";
        try {
            ReviewAnalyzer.ReviewType t2 = analyzer.classifyReview("随便说说");
            System.out.println(">> classifyReview(UNKNOWN) -> " + t2);
        } catch (Exception e) {
            System.out.println(">> classifyReview(UNKNOWN) threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }

        System.out.println("===== CASE 5: enum 返回小写 mixed =====");
        model.reply = "mixed";
        try {
            ReviewAnalyzer.ReviewType t3 = analyzer.classifyReview("这款耳机音质一般");
            System.out.println(">> classifyReview(mixed) -> " + t3);
        } catch (Exception e) {
            System.out.println(">> classifyReview(mixed) threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }

        System.out.println("===== CASE 6: enum 返回带方括号 [MIXED] =====");
        model.reply = "[MIXED]";
        try {
            ReviewAnalyzer.ReviewType t4 = analyzer.classifyReview("这款耳机音质一般");
            System.out.println(">> classifyReview([MIXED]) -> " + t4);
        } catch (Exception e) {
            System.out.println(">> classifyReview([MIXED]) threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }

        System.out.println("===== CASE 7: enum 返回 JSON 字符串 \"NEGATIVE\" =====");
        model.reply = "\"NEGATIVE\"";
        try {
            ReviewAnalyzer.ReviewType t5 = analyzer.classifyReview("用了三天就坏了");
            System.out.println(">> classifyReview(quoted) -> " + t5);
        } catch (Exception e) {
            System.out.println(">> classifyReview(quoted) threw "
                    + e.getClass().getName() + ": " + e.getMessage());
        }
    }
}
