package com.itzixi.service;

import org.springframework.ai.chat.model.ChatResponse;
import reactor.core.publisher.Flux;

public interface ChatService {

    /**
     * 测试大模型交互聊天（同步调用）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 大模型返回的文本内容
     */
    String chatTest(String prompt);

    /**
     * 流式响应（原始 ChatResponse 对象流）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 分片到达的 ChatResponse 流
     */
    Flux<ChatResponse> streamResponse(String prompt);

    /**
     * 流式响应（仅文本内容）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 分片到达的文本流
     */
    Flux<String> streamStr(String prompt);
}
