package com.itzixi.service;

import com.itzixi.bean.ChatEntity;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.document.Document;
import reactor.core.publisher.Flux;

import java.util.List;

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

    /**
     * 和大模型交互（前端 doChat 入口的业务实现）
     *
     * @param chatEntity 前端封装的聊天请求体
     */
    void doChat(ChatEntity chatEntity);

    /**
     * Rag知识库检索汇总给大模型输出
     *
     * @param chatEntity 前端封装的聊天请求体
     * @param ragContext 知识库检索命中的文档上下文
     */
    void doChatRagSearch(ChatEntity chatEntity, List<Document> ragContext);
}
