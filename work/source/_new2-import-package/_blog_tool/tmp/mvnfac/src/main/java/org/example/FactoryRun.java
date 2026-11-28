package org.example;

import org.example.factory.LLMFactory;
import org.example.factory.service.LLMService;

public class FactoryRun {
    public static void main(String[] args) {
        LLMService llmService = LLMFactory.createLLMService(LLMFactory.modelType.OPENAI);
        System.out.println("service impl = " + llmService.getClass().getName());
        String chat = llmService.chat("你是谁");
        System.out.println("answer = " + chat);
    }
}
