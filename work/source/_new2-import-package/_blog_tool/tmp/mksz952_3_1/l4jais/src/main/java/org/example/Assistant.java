package org.example;

import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 与课程 Assistant.java 同构的 AiService 接口（去掉 Spring 注解，纯 LangChain4j）。
 * 调用方只需要接口，不需要任何实现类。
 */
public interface Assistant {

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat(@V("userMessage") String userMessage);
}
