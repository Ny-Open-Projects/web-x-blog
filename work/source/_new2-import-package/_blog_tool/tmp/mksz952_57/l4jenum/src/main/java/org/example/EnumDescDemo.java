package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.structured.Description;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.UserMessage;

/**
 * 课程 5-7 补充验证：枚举常量上的 @Description 是否会进入格式指令。
 */
public class EnumDescDemo {

    interface SentimentAnalyzer {

        @UserMessage("分析{{it}}的情感倾向")
        Sentiment classify(String text);

        enum Sentiment {
            @Description("好评，用户表达满意或推荐")
            POSITIVE,
            @Description("差评，用户表达不满或投诉")
            NEGATIVE,
            @Description("既有优点又有缺点")
            MIXED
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
        SentimentAnalyzer analyzer = AiServices.builder(SentimentAnalyzer.class)
                .chatLanguageModel(model)
                .build();

        model.reply = "NEGATIVE";
        SentimentAnalyzer.Sentiment s = analyzer.classify("用了三天就坏了，客服也不理人");
        System.out.println(">> classify -> " + s);
        System.out.println("PROMPT>>>");
        System.out.println(model.lastPrompt);
        System.out.println("<<<");
    }
}
