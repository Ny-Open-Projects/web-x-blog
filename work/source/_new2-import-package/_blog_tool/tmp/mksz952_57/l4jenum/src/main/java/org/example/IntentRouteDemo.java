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
 * 课程 7-2 的机制验证：意图识别层 = 结构化输出枚举 + 分发表。
 * 脚本模型按utterance回放意图分类结果，框架真实解析并驱动 switch 分发。
 */
public class IntentRouteDemo {

    interface RouterAssistant {

        @UserMessage("判断以下用户消息的意图类别，只返回类别：{{it}}")
        Intent classify(String utterance);

        enum Intent {
            LOST_REGISTER,   // 丢失信息登记
            FOUND_REGISTER,  // 捡到失物登记
            LOST_QUERY,      // 失物查询
            OTHER            // 其他意图
        }
    }

    static class ScriptedModel implements ChatLanguageModel {
        String reply;
        String lastPrompt;

        @Override
        public ChatResponse chat(ChatRequest request) {
            StringBuilder sb = new StringBuilder();
            for (ChatMessage m : request.messages()) {
                if (m.type() == ChatMessageType.USER) {
                    lastPrompt = ((dev.langchain4j.data.message.UserMessage) m).singleText();
                }
            }
            return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
        }
    }

    static String dispatch(RouterAssistant.Intent intent, String utterance) {
        switch (intent) {
            case LOST_REGISTER:
                return "进入丢失登记流程：先按手机号查 lost_register 防重复，再多轮收集信息";
            case FOUND_REGISTER:
                return "进入捡到登记流程：先按手机号查 found_register，再走登记确认";
            case LOST_QUERY:
                return "进入失物查询流程：向量库语义匹配（RAG，后章实现）";
            case OTHER:
            default:
                return "闲聊兜底：提示词引导用户回到失物招领场景";
        }
    }

    public static void main(String[] args) {
        ScriptedModel model = new ScriptedModel();
        RouterAssistant router = AiServices.builder(RouterAssistant.class)
                .chatLanguageModel(model)
                .build();

        String[] utterances = {
                "我丢失了一个钱包",
                "我捡到了一个钱包",
                "我丢的钱包有人捡到吗",
                "今天天气不错"
        };
        String[] canned = {"LOST_REGISTER", "FOUND_REGISTER", "LOST_QUERY", "OTHER"};

        System.out.println("===== 意图识别请求的实际提示词（首次） =====");
        model.reply = canned[0];
        router.classify(utterances[0]);
        System.out.println(model.lastPrompt);

        for (int i = 0; i < utterances.length; i++) {
            model.reply = canned[i];
            RouterAssistant.Intent intent = router.classify(utterances[i]);
            System.out.println("utterance: " + utterances[i]
                    + " -> intent=" + intent + " -> " + dispatch(intent, utterances[i]));
        }
    }
}
