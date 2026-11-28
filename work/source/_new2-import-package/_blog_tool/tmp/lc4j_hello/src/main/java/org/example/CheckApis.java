package org.example;

/**
 * 用真实依赖验证官方文档的论断：
 * 「LanguageModel（String 进 String 出）已废弃，ChatModel 是推荐接口」。
 * 通过反射检查相关类在 langchain4j-open-ai 1.0.0-beta3 中的存在性与 @Deprecated 标记。
 */
public class CheckApis {
    public static void main(String[] args) {
        String[] names = {
                "dev.langchain4j.model.language.LanguageModel",
                "dev.langchain4j.model.chat.ChatLanguageModel",
                "dev.langchain4j.model.chat.ChatModel",
                "dev.langchain4j.model.openai.OpenAiChatModel"
        };
        for (String n : names) {
            try {
                Class<?> c = Class.forName(n);
                System.out.println(n + " -> 存在, @Deprecated="
                        + c.isAnnotationPresent(Deprecated.class));
            } catch (ClassNotFoundException e) {
                System.out.println(n + " -> 不存在");
            }
        }
        System.out.println("runtime jar: "
                + dev.langchain4j.model.openai.OpenAiChatModel.class
                        .getProtectionDomain().getCodeSource().getLocation());
    }
}
