package com.itzixi;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 验证工程：tools 与 memory 双开关。
 * 课程原版（仓库 ChatServiceImpl）：
 *   构造器注入 ChatClient.Builder + ToolCallbackProvider + ChatMemory，
 *   defaultToolCallbacks(tools) + defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build()) + build()。
 */
@Service
@Slf4j
public class ChatService {

    private ChatClient chatClient;

    public ChatService(ChatClient.Builder chatClientBuilder,
                       ToolCallbackProvider tools,
                       ChatMemory chatMemory,
                       @Value("${chat.tools.enabled:true}") boolean toolsEnabled,
                       @Value("${chat.memory.enabled:true}") boolean memoryEnabled) {
        ChatClient.Builder builder = chatClientBuilder;
        if (toolsEnabled) {
            builder = builder.defaultToolCallbacks(tools);
            log.info("chat.tools.enabled=true，已把 MCP 工具集交给 ChatClient");
        }
        if (memoryEnabled) {
            builder = builder.defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build());
            log.info("chat.memory.enabled=true，已挂载记忆 Advisor（MessageChatMemoryAdvisor）");
        }
        this.chatClient = builder.build();
    }

    public String chat(String message) {
        return chatClient.prompt(message).call().content();
    }
}
