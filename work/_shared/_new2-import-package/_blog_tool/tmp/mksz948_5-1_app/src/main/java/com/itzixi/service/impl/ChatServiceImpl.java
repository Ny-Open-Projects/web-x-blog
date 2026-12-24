package com.itzixi.service.impl;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import com.itzixi.service.ChatService;

@Service
public class ChatServiceImpl implements ChatService {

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
        return chatClient
                .prompt(prompt)
                .call()
                .content();
    }
}
