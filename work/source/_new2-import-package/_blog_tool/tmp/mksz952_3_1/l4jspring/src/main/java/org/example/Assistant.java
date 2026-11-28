package org.example;

import dev.langchain4j.service.spring.AiService;

import static dev.langchain4j.service.spring.AiServiceWiringMode.EXPLICIT;

@AiService(wiringMode = EXPLICIT, chatModel = "fakeChatModel", chatMemory = "chatMemory")
public interface Assistant {
    String chat(String userMessage);
}
