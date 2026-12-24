/**
 * 演示大模型应用开发的两件基础工作（纯 JDK，无任何第三方依赖）：
 * 1. 提示词工程：把模糊的用户问题改造成角色明确、约束清晰的结构化提示词；
 * 2. RAG 上下文组装：当模型缺乏企业内部知识时，把检索到的资料拼进提示词。
 * 真实的 LangChain4j 用 @SystemMessage / @UserMessage 注解完成同样的组装。
 */
public class PromptAssemblyDemo {

    /** 用户原始输入：典型的问题——模糊、缺时间范围、缺口径 */
    static final String RAW_QUESTION = "你们的房子多少钱";

    /** 第一步：提示词工程——补角色、补日期、补约束，让问题变得可回答 */
    static String engineerPrompt(String question, String today) {
        return """
                你是一个严谨的房产咨询助手。
                当前日期：%s。
                回答要求：1) 只回答与房产相关的问题；2) 无法确定的信息必须明确说“不知道”。
                用户问题：%s
                """.formatted(today, question);
    }

    /** 第二步：RAG 上下文组装——企业内部数据不在模型训练语料里，靠检索结果补齐 */
    static String assembleRagPrompt(String engineeredPrompt, String retrievedContext) {
        return engineeredPrompt
                + "\n以下是检索到的企业内部资料，回答时必须以此为准：\n【参考资料】\n" + retrievedContext;
    }

    public static void main(String[] args) {
        System.out.println("===== 第0步：用户原始输入 =====");
        System.out.println(RAW_QUESTION);

        System.out.println();
        System.out.println("===== 第1步：提示词工程后的提示词 =====");
        String engineered = engineerPrompt(
                "2025年6月北京90平米二手房的平均挂牌价是多少", "2025-06-01");
        System.out.println(engineered);

        System.out.println("===== 第2步：再叠加 RAG 检索到的内部资料 =====");
        String ragPrompt = assembleRagPrompt(
                engineered, "《2025年6月北京二手房行情月报》：90平米二手房平均挂牌价 5.8 万元/平米。");
        System.out.println(ragPrompt);
    }
}
