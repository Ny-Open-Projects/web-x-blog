package org.example.aiserivce;

import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.service.spring.AiService;

import static dev.langchain4j.service.spring.AiServiceWiringMode.EXPLICIT;

@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel",chatMemory = "chatMemory")
public interface Assistant {
//    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{it}}")
//    String chat (String userMessage);

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat (@V("userMessage") String userMessage);
}
