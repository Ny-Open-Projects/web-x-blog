import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Proxy;

/**
 * 用纯 JDK 代码演示 LangChain4j AiServices 的核心机制：
 * 业务代码只声明接口，框架在运行时生成动态代理，
 * 把「方法调用」翻译成「大模型请求」。
 */
public class AiServiceDemo {

    /** 模拟 LangChain4j 的 @UserMessage 注解：标记该方法对应哪句提示词模板 */
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface UserMessage {
        String value();
    }

    /** 1. 业务视角：只声明接口，不写任何实现类 */
    interface Assistant {
        @UserMessage("用一句话介绍 {{it}} 是什么")
        String chat(String topic);
    }

    /** 2. 框架视角：运行时生成动态代理，拦截方法调用并翻译成模型请求 */
    static class MiniAiServices {
        static <T> T create(Class<T> iface) {
            Object proxy = Proxy.newProxyInstance(
                    iface.getClassLoader(),
                    new Class<?>[] { iface },
                    (p, method, args) -> {
                        UserMessage um = method.getAnnotation(UserMessage.class);
                        String prompt = um.value().replace("{{it}}", String.valueOf(args[0]));
                        // 真实的 LangChain4j 在这里会：组装 HTTP 请求 -> 调用大模型 -> 解析响应文本
                        return "[代理已拦截] 本次将发送给大模型的提示词: " + prompt;
                    });
            return iface.cast(proxy);
        }
    }

    /** 3. 使用视角：拿到代理对象后，就像调用普通 Java 方法一样「调用大模型」 */
    public static void main(String[] args) {
        Assistant assistant = MiniAiServices.create(Assistant.class);
        System.out.println(assistant.chat("LangChain4j"));
        System.out.println(assistant.chat("RAG"));
    }
}
