package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.UserMessage;

/**
 * 课程 5-6 的机制验证：AiServices 结构化输出。
 * 假模型按约定返回文本/JSON，打印框架实际发出的提示词（观察结构化输出指令），
 * 验证返回值被解析成 int/Long/POJO/boolean/枚举。
 */
public class StructuredOutputDemo {

    interface NumberPrompt {

        @UserMessage("extract a number from {{it}}")
        int extractInt(String text);

        @UserMessage("extract a long number from {{it}}")
        Long extractLong(String text);

        @UserMessage("extract information about a person from {{it}}")
        Person extractPerson(String text);

        @UserMessage("{{it}} 是否为好评？")
        boolean isPositiveReview(String review);

        @UserMessage("分析 {{it}} 的评价类型")
        ReviewType classifyReview(String review);

        enum ReviewType { POSITIVE, NEGATIVE, MIXED, NEUTRAL }
    }

    public static class Person {
        @dev.langchain4j.model.output.structured.Description("用户的姓名")
        private String name;

        @dev.langchain4j.model.output.structured.Description("用户的年龄")
        private int age;

        public Person() {
        }

        public Person(String name, int age) {
            this.name = name;
            this.age = age;
        }

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public int getAge() {
            return age;
        }

        public void setAge(int age) {
            this.age = age;
        }

        @Override
        public String toString() {
            return "Person{name='" + name + "', age=" + age + "}";
        }
    }

    static class CannedModel implements ChatLanguageModel {
        int counter = 0;
        String[] canned = {"1800", "1800", "{\"name\":\"张三\",\"age\":38}", "true", "POSITIVE"};

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            System.out.println("---- 第" + counter + "次请求 ----");
            for (ChatMessage m : request.messages()) {
                String text = "";
                if (m.type() == ChatMessageType.USER) {
                    text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    text = ((dev.langchain4j.data.message.SystemMessage) m).text();
                }
                System.out.println(m.type() + ": " + text);
            }
            return ChatResponse.builder().aiMessage(AiMessage.from(canned[counter - 1])).build();
        }
    }

    public static void main(String[] args) {
        NumberPrompt prompt = AiServices.builder(NumberPrompt.class)
                .chatLanguageModel(new CannedModel())
                .build();

        int n = prompt.extractInt("我这个月赚了1800块钱");
        System.out.println(">> extractInt -> " + n);
        Long l = prompt.extractLong("我这个月赚了1800块钱");
        System.out.println(">> extractLong -> " + l);
        Person p = prompt.extractPerson("这个人的姓名是张三，年龄为38");
        System.out.println(">> extractPerson -> " + p + "  name=" + p.getName() + "  age=" + p.getAge());
        boolean b = prompt.isPositiveReview("这款手机拍照效果很棒，电池续航也不错");
        System.out.println(">> isPositiveReview -> " + b);
        NumberPrompt.ReviewType rt = prompt.classifyReview("这款耳机音质一般，但是佩戴还不错");
        System.out.println(">> classifyReview -> " + rt);
    }
}
