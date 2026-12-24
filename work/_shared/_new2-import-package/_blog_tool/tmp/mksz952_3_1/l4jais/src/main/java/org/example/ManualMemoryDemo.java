package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;

import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 一个"无状态"的假模型：回答只取决于本次请求里带了哪些消息，
 * 用来机械还原真实大模型 API 的无状态特性。
 */
public class ManualMemoryDemo {

    static class FakeChatModel implements ChatLanguageModel {
        private static final Pattern NAME = Pattern.compile("我是(\\S{1,6})");

        @Override
        public ChatResponse chat(ChatRequest request) {
            String name = null;
            String question = null;
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.USER) {
                    String text = ((UserMessage) m).singleText();
                    if (text.contains("我是谁")) {
                        question = text;
                    } else {
                        Matcher matcher = NAME.matcher(text);
                        if (matcher.find()) {
                            name = matcher.group(1);
                        }
                    }
                }
            }
            String answer;
            if (name != null && question != null) {
                answer = "你是" + name + "（本轮请求的历史里带着你的自我介绍）";
            } else if (question != null) {
                answer = "抱歉，在本轮请求中我无法知道你的具体身份";
            } else if (name != null) {
                answer = "你好，" + name + "！很高兴认识你。";
            } else {
                answer = "请说吧，我在听。";
            }
            return ChatResponse.builder().aiMessage(AiMessage.from(answer)).build();
        }
    }

    public static void main(String[] args) {
        ChatLanguageModel model = new FakeChatModel();

        // 场景一：两轮各自独立调用，第二轮不带历史，模型"失忆"
        String round1 = model.chat("我是玄参");
        System.out.println("第一轮回答: " + round1);
        String round2 = model.chat("你知道我是谁吗？");
        System.out.println("第二轮回答（不带历史）: " + round2);

        System.out.println("-------------------------------------------------");

        // 场景二：手动把第一轮的请求与响应一并带入第二轮，模型"有记忆"
        UserMessage userMessage1 = UserMessage.userMessage("我是玄参");
        ChatResponse chat1 = model.chat(userMessage1);
        AiMessage aiMessage1 = chat1.aiMessage();
        System.out.println("第一轮回答: " + aiMessage1.text());

        UserMessage userMessage2 = UserMessage.userMessage("你知道我是谁吗？");
        ChatResponse chat2 = model.chat(Arrays.asList(userMessage1, aiMessage1, userMessage2));
        AiMessage aiMessage2 = chat2.aiMessage();
        System.out.println("第二轮回答（带历史）: " + aiMessage2.text());
    }
}
