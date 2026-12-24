package org.example;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;

import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.agent.tool.ToolSpecification;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.ChatMessageType;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;

/**
 * 课程 6-4 的机制验证：电商助手 = 系统提示词 + 工具 + 会话记忆。
 * 工具类取自课程源码（Map 模拟商品库），脚本模型按队列回放模型侧行为，
 * 打印每轮请求消息列表与工具规格，验证中文工具名、记忆上下文、未找到商品路径。
 */
public class ShopDemo {

    public static class ProductInfo {
        private final String name;
        private final boolean isStock;
        private final String deliveryTime;

        public ProductInfo(String name, boolean isStock, String deliveryTime) {
            this.name = name;
            this.isStock = isStock;
            this.deliveryTime = deliveryTime;
        }

        public String getName() {
            return name;
        }

        public boolean getIsStock() {
            return isStock;
        }

        public String getDeliveryTime() {
            return deliveryTime;
        }
    }

    public static class ProductTools {

        private static final Map<String, ProductInfo> productDatabase = new HashMap<>();

        static {
            productDatabase.put("iphone16手机", new ProductInfo("iphone16手机", true, "3-5个工作日"));
            productDatabase.put("苹果笔记本电脑", new ProductInfo("苹果笔记本电脑", false, "7-10个工作日"));
            productDatabase.put("苹果耳机", new ProductInfo("苹果耳机", true, "2-3个工作日"));
        }

        @Tool(name = "检查库存")
        public String checkStock(String productName) {
            System.out.println("[本地工具] 检查库存被调用: productName=" + productName);
            ProductInfo productInfo = productDatabase.get(productName);
            if (productInfo == null) {
                return "抱歉，没有找到" + productName + "相关信息";
            }
            return productInfo.getIsStock() ? productInfo.getName() + "目前有库存，可以下单"
                    : productInfo.getName() + "目前没有库存,我们会尽快补货";
        }

        @Tool(name = "用于查询配送时间")
        public String getDeliveryTime(String productName) {
            System.out.println("[本地工具] 查询配送时间被调用: productName=" + productName);
            ProductInfo productInfo = productDatabase.get(productName);
            if (productInfo == null) {
                return "抱歉，没有找到" + productName + "相关信息";
            }
            return productInfo.getName() + "的配送时间为" + productInfo.getDeliveryTime();
        }
    }

    @SystemMessage("你是一个电商平台的机器人，帮助用户查询商品信息和配送详情，请记住用户之前询问过的商品，"
            + "以便在后续对话中提供相关的信息")
    interface ProductAssistant {
        String chat(@MemoryId String memoryId, @UserMessage String message);
    }

    static class ScriptedModel implements ChatLanguageModel {
        final Queue<Object> script = new ArrayDeque<>();
        int counter = 0;

        @Override
        public ChatResponse chat(ChatRequest request) {
            counter++;
            StringBuilder sb = new StringBuilder();
            sb.append("---- 第").append(counter).append("次模型请求（共")
                    .append(request.messages().size()).append("条消息） ----\n");
            for (ChatMessage m : request.messages()) {
                sb.append("[").append(m.type()).append("] ").append(m).append("\n");
            }
            boolean first = true;
            for (ToolSpecification ts : request.toolSpecifications()) {
                if (first) {
                    sb.append("TOOL-SPECS:\n");
                    first = false;
                }
                sb.append("  name=").append(ts.name()).append(" | description=").append(ts.description()).append("\n");
            }
            System.out.print(sb);

            Object next = script.poll();
            if (next instanceof ToolExecutionRequest) {
                return ChatResponse.builder()
                        .aiMessage(AiMessage.builder()
                                .toolExecutionRequests(List.of((ToolExecutionRequest) next))
                                .build())
                        .build();
            }
            return ChatResponse.builder()
                    .aiMessage(AiMessage.from(String.valueOf(next)))
                    .build();
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        ProductAssistant assistant = AiServices.builder(ProductAssistant.class)
                .chatLanguageModel(model)
                .chatMemoryProvider(memoryId -> MessageWindowChatMemory.builder()
                        .id(memoryId)
                        .chatMemoryStore(new InMemoryChatMemoryStore())
                        .maxMessages(10)
                        .build())
                .tools(new ProductTools())
                .build();

        model.script.add(ToolExecutionRequest.builder().id("call_1").name("检查库存")
                .arguments("{\"productName\": \"iphone16手机\"}").build());
        model.script.add("iphone16手机目前有库存，可以下单");
        System.out.println("===== 会话1 第1轮: iphone16手机有库存吗？ =====");
        String a1 = assistant.chat("1", "iphone16手机有库存吗？");
        System.out.println(">> 第1轮回答 -> " + a1);

        model.script.add(ToolExecutionRequest.builder().id("call_2").name("用于查询配送时间")
                .arguments("{\"productName\": \"iphone16手机\"}").build());
        model.script.add("iphone16手机的配送时间为3-5个工作日");
        System.out.println("===== 会话1 第2轮: 当前商品的配送时间是多少？ =====");
        String a2 = assistant.chat("1", "当前商品的配送时间是多少？");
        System.out.println(">> 第2轮回答 -> " + a2);

        model.script.add(ToolExecutionRequest.builder().id("call_3").name("检查库存")
                .arguments("{\"productName\": \"诺基亚手机\"}").build());
        model.script.add("抱歉，没有找到诺基亚手机相关信息");
        System.out.println("===== 会话2: 诺基亚手机有货吗？ =====");
        String a3 = assistant.chat("2", "诺基亚手机有货吗？");
        System.out.println(">> 会话2回答 -> " + a3);
    }
}
