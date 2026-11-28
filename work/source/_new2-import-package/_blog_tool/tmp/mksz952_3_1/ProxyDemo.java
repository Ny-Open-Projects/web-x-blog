import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;

/**
 * 用纯 JDK 代码还原 LangChain4j AiService 的实现机制：
 * 开发者只声明接口，框架在运行时用动态代理生成实现，
 * 把一次「方法调用」翻译成一次「大模型请求」。
 */
public class ProxyDemo {

    /** 模拟 @UserMessage：标记提示词模板（真实注解在 dev.langchain4j.service 包里） */
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface UserMessage {
        String value();
    }

    /** 1. 业务代码视角：只有一个接口，没有任何实现类 */
    interface Assistant {
        @UserMessage("用一句话向初学者解释 {{it}} 是什么")
        String chat(String topic);
    }

    /** 2. 框架视角：AiServices.create() 内部干的事，本质就是 Proxy.newProxyInstance */
    static <T> T create(Class<T> iface) {
        Object proxy = Proxy.newProxyInstance(
                iface.getClassLoader(),
                new Class<?>[] { iface },
                (p, method, args) -> {
                    if (method.getName().equals("toString")) {
                        return "Assistant(AiService 动态代理)";
                    }
                    UserMessage um = method.getAnnotation(UserMessage.class);
                    System.out.println("[代理拦截到调用] method = " + method.getName());
                    System.out.println("[第 1 步] 模板渲染，得到提示词: " + um.value().replace("{{it}}", String.valueOf(args[0])));
                    System.out.println("[第 2 步] 携带提示词调用大模型（此处用假返回替代 HTTP 请求）");
                    System.out.println("[第 3 步] 把模型返回的文本按方法签名解析为 " + method.getReturnType().getSimpleName());
                    return "(模拟大模型回答) " + args[0] + " 是让程序会思考的技术";
                });
        return iface.cast(proxy);
    }

    public static void main(String[] args) {
        Assistant assistant = create(Assistant.class);

        // 这个 assistant 没有我们写的任何实现类，它运行时的真实身份是：
        System.out.println("运行时类名: " + assistant.getClass().getName());
        System.out.println("实现的接口 : " + String.join(",", classOf(assistant)));
        System.out.println("-------------------------------------------------");

        String answer = assistant.chat("AiService");
        System.out.println("answer = " + answer);
    }

    static String[] classOf(Object o) {
        java.util.List<String> names = new java.util.ArrayList<>();
        for (Class<?> c : o.getClass().getInterfaces()) {
            names.add(c.getSimpleName());
        }
        return names.toArray(new String[0]);
    }
}
