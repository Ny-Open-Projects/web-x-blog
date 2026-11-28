package org.example;

import dev.langchain4j.model.openai.OpenAiChatModel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 验证 LangChain4j starter 自动装配的控制器：
 * /who  证明 OpenAiChatModel Bean 已被 Spring 容器管理；
 * /chat 用该 Bean 真实发起一次模型对话。
 */
@RestController
public class WhoController {

    @Autowired
    private OpenAiChatModel openAiChatModel;

    @GetMapping("/who")
    public String who() {
        return "OpenAiChatModel bean -> " + openAiChatModel.getClass().getName();
    }

    @GetMapping("/chat")
    public String chat() {
        try {
            return openAiChatModel.chat("你是谁");
        } catch (Exception e) {
            return "chat failed: " + e.getMessage();
        }
    }
}
