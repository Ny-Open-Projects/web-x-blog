package org.example;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.ToolExecutionResultMessage;

import java.util.List;

import static dev.langchain4j.data.message.ChatMessageDeserializer.messagesFromJson;
import static dev.langchain4j.data.message.ChatMessageSerializer.messagesToJson;

/**
 * 课程 4-8 的同构验证：观察四种消息类型序列化后的 JSON 格式，
 * 以及从 JSON 反序列化回对象的往返一致性。
 */
public class SerializationFormatDemo {

    public static void main(String[] args) {
        List<ChatMessage> messages = List.of(
                SystemMessage.from("请你扮演一名作家，文风优美。"),
                new dev.langchain4j.data.message.UserMessage("帮我写一篇关于秋天的作文开头"),
                AiMessage.from("秋，以它独有的从容款款而来。"),
                ToolExecutionResultMessage.from("tool-call-001", "queryWeather", "{\"city\":\"上海\",\"temp\":\"22C\"}")
        );

        String json = messagesToJson(messages);
        System.out.println("== 四种消息类型序列化后的 JSON ==");
        System.out.println(json);

        System.out.println("== 从 JSON 反序列化回对象（往返一致性） ==");
        List<ChatMessage> restored = messagesFromJson(json);
        for (ChatMessage m : restored) {
            String text = "";
            if (m.type() == ChatMessageType.USER) {
                text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
            } else if (m.type() == ChatMessageType.SYSTEM) {
                text = ((SystemMessage) m).text();
            } else if (m.type() == ChatMessageType.AI) {
                text = ((AiMessage) m).text();
            } else if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                text = ((ToolExecutionResultMessage) m).toolName() + " -> " + ((ToolExecutionResultMessage) m).text();
            }
            System.out.println("  " + m.type() + " : " + text);
        }
    }
}
