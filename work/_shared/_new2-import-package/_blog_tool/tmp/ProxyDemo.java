import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;

public class ProxyDemo {

    // 业务接口：调用方只声明，不写实现
    interface Assistant {
        String chat(String userMessage);
    }

    public static void main(String[] args) {
        Assistant assistant = (Assistant) Proxy.newProxyInstance(
                Assistant.class.getClassLoader(),
                new Class[]{Assistant.class},
                new InvocationHandler() {
                    @Override
                    public Object invoke(Object proxy, Method method, Object[] a) throws Throwable {
                        String userMessage = (String) a[0];
                        // 这里模拟"代理里做的前后处理"：格式化输入
                        String prompt = "你是我的好朋友，请用上海话来回答我的问题." + userMessage;
                        // 模拟调用大模型后解析输出
                        return "[assistant reply] 已格式化输入并调用模型: " + prompt;
                    }
                });

        String reply = assistant.chat("今天天气怎么样？");
        System.out.println(reply);
        System.out.println("assistant 实际类型 = " + assistant.getClass().getName());
    }
}
