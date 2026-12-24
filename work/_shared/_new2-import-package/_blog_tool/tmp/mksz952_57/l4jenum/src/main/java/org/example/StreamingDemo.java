package org.example;

import java.util.List;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.model.chat.StreamingChatLanguageModel;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.StreamingChatResponseHandler;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.TokenStream;

/**
 * 课程 7-3 的机制验证：AiService 的双通道输出——同步 chat 与流式 chatStream。
 * 假流式模型按 token 发射，验证 TokenStream 的 onPartialResponse/onCompleteResponse 链路。
 */
public class StreamingDemo {

    interface StreamAssistant {
        String chat(String message);

        TokenStream chatStream(String message);
    }

    static class CannedSyncModel implements dev.langchain4j.model.chat.ChatLanguageModel {
        @Override
        public ChatResponse chat(dev.langchain4j.model.chat.request.ChatRequest request) {
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from("您好，我是失物招领助手（同步通道）"))
                    .build();
        }
    }

    static class CannedStreamModel implements StreamingChatLanguageModel {
        String[] tokens = {"您好", "，", "我是", "失物招领", "助手", "（流式通道）"};

        @Override
        public void chat(dev.langchain4j.model.chat.request.ChatRequest request,
                         StreamingChatResponseHandler handler) {
            new Thread(() -> {
                try {
                    for (String t : tokens) {
                        Thread.sleep(50);
                        handler.onPartialResponse(t);
                    }
                    handler.onCompleteResponse(ChatResponse.builder()
                            .aiMessage(AiMessage.from(String.join("", tokens)))
                            .build());
                } catch (InterruptedException e) {
                    handler.onError(e);
                }
            }).start();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        StreamAssistant assistant = AiServices.builder(StreamAssistant.class)
                .chatLanguageModel(new CannedSyncModel())
                .streamingChatLanguageModel(new CannedStreamModel())
                .build();

        System.out.println(">> 同步通道 chat() -> " + assistant.chat("你是谁"));

        System.out.println(">> 流式通道 chatStream() 逐 token 输出：");
        StringBuilder joined = new StringBuilder();
        Runnable[] done = new Runnable[1];
        Object lock = new Object();
        final boolean[] finished = {false};
        Thread[] worker = new Thread[1];

        TokenStream ts = assistant.chatStream("你是谁")
                .onPartialResponse(token -> {
                    System.out.println("  [partial] " + token);
                    joined.append(token);
                })
                .onCompleteResponse(resp -> {
                    System.out.println("  [complete] " + resp.aiMessage().text());
                    finished[0] = true;
                })
                .onError(err -> System.out.println("  [error] " + err));

        // TokenStream.start() 在内部线程回调，主线程等待完成
        ts.start();
        while (!finished[0]) {
            Thread.sleep(20);
        }
        System.out.println(">> 拼接结果 -> " + joined);
    }
}
