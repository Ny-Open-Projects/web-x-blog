package org.example.factory;

import org.example.factory.service.LLMService;
import org.example.factory.service.OpenAiLLMService;
import org.example.factory.service.QwenLLMService;

public class LLMFactory {

    public enum modelType{
        OPENAI,QWEN
    }

    public static LLMService createLLMService(modelType type){
        return switch (type){
            case QWEN -> new QwenLLMService();
            case OPENAI -> new OpenAiLLMService();
        };
    }


}
