package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;

/**
 * 课程 chatMemory3 的同构写法：AiServices.builder + MessageWindowChatMemory。
 * 模型用"无状态假模型"替代，打印每次请求实际收到的消息列表，
 * 证明记忆组件在自动补历史。
 */
public class BuilderMemoryDemo {

    interface Assistant {
        String chat(String userMessage);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            System.out.println("[FakeModel] 第" + counter + "次请求，实际收到 " + request.messages().size() + " 条消息：");
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.AI) {
                    text = ((AiMessage) m).text();
                }
                System.out.println("    " + m.type() + " -> " + text);
            }
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "轮消息。")).build();
        }
    }

    public static void main(String[] args) {
        ChatLanguageModel fakeModel = new FakeChatModel();

        // 创建 ChatMemory：窗口最多保留 10 条消息
        MessageWindowChatMemory memory = MessageWindowChatMemory.withMaxMessages(10);

        // 用 AiServices 组装代理：模型 + 记忆组件一起挂上
        // 注：1.0.0-beta3 中方法名为 chatLanguageModel()，课程目标版本(beta4)已更名为 chatModel()
        Assistant assistant = AiServices.builder(Assistant.class)
                .chatLanguageModel(fakeModel)
                .chatMemory(memory)
                .build();

        // 三轮对话：业务代码里没有任何手动拼历史的代码
        assistant.chat("我是玄参");
        assistant.chat("你知道我是谁吗？");
        assistant.chat("我今年38岁");
    }
}
