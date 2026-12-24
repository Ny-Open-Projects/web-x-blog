package org.example;

import cn.hutool.db.Db;
import cn.hutool.db.Entity;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.ChatMemoryProvider;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;
import lombok.SneakyThrows;

/**
 * 课程 5-5 的业务场景验证：业务参数从数据库读取，经 @V 参数进入系统提示词模板。
 * user_profile 表(name, age) -> Db 读取 -> chat2(memoryId, question, name, age) -> 模板渲染。
 */
public class DbBackedPromptDemo {

    interface SeparateMySqlAssistant {

        @SystemMessage(fromResource = "my_sysMessage2.txt")
        String chat2(@MemoryId int memoryId,
                     @UserMessage String userMessage,
                     @V("name") String name,
                     @V("age") int age);
    }

    static class FakeChatModel implements ChatLanguageModel {
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                }
                System.out.println("[FakeModel] 第" + counter + "次请求 " + m.type() + " = [" + text + "]");
            }
            return ChatResponse.builder().aiMessage(AiMessage.from("好的，已收到第" + counter + "次请求。")).build();
        }
    }

    public static void main(String[] args) {
        FakeChatModel fakeModel = new FakeChatModel();
        ChatMemoryProvider provider = memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId).chatMemoryStore(new InMemoryChatMemoryStore()).maxMessages(10).build();

        SeparateMySqlAssistant assistant = AiServices.builder(SeparateMySqlAssistant.class)
                .chatLanguageModel(fakeModel).chatMemoryProvider(provider).build();

        // 业务第一步：从数据库读用户档案（真实 MySQL 查询）
        Entity profile = readProfile(1);
        String name = profile.getStr("name");
        int age = profile.getInt("age");
        System.out.println("[业务层] 从数据库读到 name=" + name + ", age=" + age);

        // 业务第二步：业务参数经 @V 参数交给模型
        String answer = assistant.chat2(1, "我是谁？我多大了？", name, age);
        System.out.println("answer = " + answer);
    }

    @SneakyThrows
    static Entity readProfile(int id) {
        return Db.use().get(Entity.create("user_profile").set("id", id));
    }
}
