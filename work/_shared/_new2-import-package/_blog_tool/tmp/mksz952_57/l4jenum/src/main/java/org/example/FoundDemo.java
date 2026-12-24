package org.example;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.data.message.ToolExecutionResultMessage;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * 课程 7-19 的机制验证：找到失物登记 = 流式输出 + 提示词内嵌 JSON 约定。
 * 关键对照：方法返回 String（流式场景）时框架不追加结构化指令，
 * JSON 格式约定必须写进系统提示词——实测捕获请求原文验证这一点。
 * 模型按提示词返回 JSON 字符串后，由编排层用 Gson 解析。
 */
public class FoundDemo {

    record Row(long id, String username, String phone, String foundName, String foundType) {
    }

    public static class FoundPropertyTools {
        private static final List<Row> TABLE = List.of(
                new Row(5, "李四", "13961289999", "耳机", "白色无线耳机"));

        @Tool(name = "queryFoundPropertyByPhone", value = "根据手机号码查询物品登记信息")
        List<Row> queryFoundPropertyByPhone(@P(value = "用户手机号") String phone) {
            System.out.println("[本地工具] queryFoundPropertyByPhone 被调用: phone=" + phone);
            List<Row> result = new ArrayList<>();
            for (Row row : TABLE) {
                if (row.phone().equals(phone)) {
                    result.add(row);
                }
            }
            return result;
        }
    }

    interface FoundPropertyAssistant {

        @SystemMessage(fromResource = "foundProperty.txt")
        @UserMessage("当前会话ID：{{sessionId}}。用户消息：{{message}}")
        String registerFoundProperty(@V("sessionId") String sessionId, @V("message") String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final List<Object> script = new ArrayList<>();
        int counter = 0;
        String lastUserText = "";

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            boolean hasGeneratedJsonInstruction = false;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求（共")
                    .append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.USER) {
                    String text = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                    lastUserText = text;
                    if (text.contains("You must answer strictly")) {
                        hasGeneratedJsonInstruction = true;
                    }
                    sb.append("[").append(m.type()).append("] ").append(text).append("\n");
                } else if (m.type() == ChatMessageType.SYSTEM) {
                    sb.append("[").append(m.type()).append("] （foundProperty.txt 全文，共")
                            .append(((dev.langchain4j.data.message.SystemMessage) m).text().length())
                            .append("字符）\n");
                } else if (m.type() == ChatMessageType.TOOL_EXECUTION_RESULT) {
                    sb.append("[").append(m.type()).append("] ")
                            .append(((ToolExecutionResultMessage) m).text()).append("\n");
                } else {
                    sb.append("[").append(m.type()).append("] ").append(m).append("\n");
                }
            }
            sb.append(">> 框架是否自动追加结构化指令: ").append(hasGeneratedJsonInstruction).append("\n");
            System.out.print(sb);

            Object next = script.remove(0);
            if (next instanceof ToolExecutionRequest) {
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of((ToolExecutionRequest) next))
                                .build())
                        .build();
            }
            return ChatResponse.builder().aiMessage(AiMessage.from(String.valueOf(next))).build();
        }
    }

    public static void main(String[] args) throws Exception {
        ScriptedModel model = new ScriptedModel();
        FoundPropertyAssistant assistant = AiServices.builder(FoundPropertyAssistant.class)
                .chatLanguageModel(model)
                .tools(new FoundPropertyTools())
                .build();

        System.out.println("===== 找到失物登记：先查已有登记 =====");
        model.script.add(ToolExecutionRequest.builder().id("c1").name("queryFoundPropertyByPhone")
                .arguments("{\"phone\": \"13961289999\"}").build());
        model.script.add("{\"output\": \"李四先生，已查到您登记的白色无线耳机，我来帮您更新信息\", "
                + "\"username\": \"李四\", \"phone\": \"13961289999\", "
                + "\"foundName\": \"耳机\", \"foundType\": \"白色无线耳机\", "
                + "\"finish\": true, \"id\": 5}");

        String raw = assistant.registerFoundProperty("222", "李四，手机号13961289999，我要补充我捡到的耳机信息");
        System.out.println(">>> 流式文本聚合结果（模型按提示词约定返回的 JSON）:");
        System.out.println("    " + raw);

        System.out.println("===== 编排层用 Jackson 解析并驱动落库 =====");
        JsonNode json = new ObjectMapper().readTree(raw);
        String output = json.get("output").asText();
        long id = json.get("id").asLong();
        boolean finish = json.get("finish").asBoolean();
        System.out.println("    output=" + output);
        System.out.println("    id=" + id + " | finish=" + finish
                + " -> save 带主键执行 UPDATE WHERE id=" + id);
    }
}
