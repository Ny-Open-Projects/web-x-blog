package org.example;

import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 模拟课程工程的真实场景：容器里同时存在两个 ChatLanguageModel
 * （OpenAI 标准模型 + 阿里百炼 qwen 模型）。
 */
@Configuration
public class ModelConfig {

    @Bean
    ChatLanguageModel openAiChatModel() {
        return OpenAiChatModel.builder()
                .baseUrl("http://langchain4j.dev/demo/openai/v1")
                .apiKey("demo")
                .modelName("gpt-4o-mini")
                .build();
    }

    @Bean
    ChatLanguageModel qwenChatModel() {
        return OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-invalid-demo-key") // 无有效 Key
                .modelName("qwen-max")
                .build();
    }
}
