package com.itzixi.service.impl;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.stereotype.Service;

import com.itzixi.service.ChatService;
import reactor.core.publisher.Flux;

@Service
public class ChatServiceImpl implements ChatService {

    /**
     * 提示词三大类型：
     * 1. system —— 系统提示词，给模型设定人设/规则，每次调用都会带上；
     * 2. user —— 用户提示词，即使用者输入的问题；
     * 3. assistant —— 助手消息，由大模型返回的内容，无法人为定义。
     */
    private static final String SYSTEM_PROMPT =
            "你是一个非常聪明的人工智能助手，可以帮我解决很多问题。我为你取一个名字，你的名字叫'拉狗狗'。";

    private final ChatClient chatClient;

    /**
     * 构造器注入：Spring Boot 自动配置好 ChatClient.Builder，再在此组装 ChatClient
     */
    public ChatServiceImpl(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder
                .defaultSystem(SYSTEM_PROMPT)
                .build();
    }

    @Override
    public String chatTest(String prompt) {
        // 同步调用：阻塞直到模型把完整回答生成完
        return chatClient
                .prompt(prompt)
                .call()
                .content();
    }

    @Override
    public Flux<ChatResponse> streamResponse(String prompt) {
        // 流式调用：把模型吐出的每个 ChatResponse 分片直接往下游推
        return chatClient
                .prompt(prompt)
                .stream()
                .chatResponse();
    }

    @Override
    public Flux<String> streamStr(String prompt) {
        // 流式调用：只要文本内容，不要响应对象里的元数据
        return chatClient
                .prompt(prompt)
                .stream()
                .content();
    }
}
