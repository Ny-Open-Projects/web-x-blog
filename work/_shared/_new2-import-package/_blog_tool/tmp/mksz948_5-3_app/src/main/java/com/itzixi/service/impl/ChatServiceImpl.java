package com.itzixi.service.impl;

import cn.hutool.json.JSONUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.document.Document;
import org.springframework.stereotype.Service;

import com.itzixi.bean.ChatEntity;
import com.itzixi.bean.ChatResponseEntity;
import com.itzixi.enums.SSEMsgType;
import com.itzixi.service.ChatService;
import com.itzixi.utils.SSEServer;
import reactor.core.publisher.Flux;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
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

    @Override
    public void doChat(ChatEntity chatEntity) {

        String userId = chatEntity.getCurrentUserName();
        String prompt = chatEntity.getMessage();
        String botMsgId = chatEntity.getBotMsgId();

        Flux<String> stringFlux = chatClient.prompt(prompt).stream().content();

        List<String> list = stringFlux.toStream().map(chatResponse -> {
            String content = chatResponse.toString();
            SSEServer.sendMsg(userId, content, SSEMsgType.ADD);
            log.info("content: {}", content);
            return content;
        }).collect(Collectors.toList());

        String fullContent = list.stream().collect(Collectors.joining());

        ChatResponseEntity chatResponseEntity = new ChatResponseEntity(fullContent, botMsgId);

        SSEServer.sendMsg(userId, JSONUtil.toJsonStr(chatResponseEntity), SSEMsgType.FINISH);
    }

    private static final String ragPROMPT = """
            基于上下文的知识库内容回答问题：
            【上下文】
            {context}

            【问题】
            {question}

            【输出】
            如果没有查到，请回复：不知道。
            如果查到，请回复具体的内容。不相关的近似内容不必提到。
            """;

    @Override
    public void doChatRagSearch(ChatEntity chatEntity, List<Document> ragContext) {

        String userId = chatEntity.getCurrentUserName();
        String question = chatEntity.getMessage();
        String botMsgId = chatEntity.getBotMsgId();

        // 构建提示词
        String context = null;
        if (ragContext != null && ragContext.size() > 0) {
            context = ragContext.stream()
                    .map(Document::getText)
                    .collect(Collectors.joining("\n"));
        }

        // 组装提示词
        Prompt prompt = new Prompt(ragPROMPT
                .replace("{context}", context)
                .replace("{question}", question));

        System.out.println(prompt.toString());

        Flux<String> stringFlux = chatClient.prompt(prompt).stream().content();

        List<String> list = stringFlux.toStream().map(chatResponse -> {
            String content = chatResponse.toString();
            SSEServer.sendMsg(userId, content, SSEMsgType.ADD);
            log.info("content: {}", content);
            return content;
        }).collect(Collectors.toList());

        String fullContent = list.stream().collect(Collectors.joining());

        ChatResponseEntity chatResponseEntity = new ChatResponseEntity(fullContent, botMsgId);

        SSEServer.sendMsg(userId, JSONUtil.toJsonStr(chatResponseEntity), SSEMsgType.FINISH);
    }
}
