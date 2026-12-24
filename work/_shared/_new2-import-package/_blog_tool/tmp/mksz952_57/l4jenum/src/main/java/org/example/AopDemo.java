package org.example;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.util.ArrayList;
import java.util.List;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;

/**
 * 课程 7-12 的机制验证：会话记忆 AOP 切面。
 * 自定义 @ChatFlow 注解 + @Around 环绕通知：方法调用前保存用户消息（role=0），
 * proceed 执行目标方法，方法返回后保存 AI 最终话术（role=1），原样返回结果。
 * 用 AspectJProxyFactory 直连代理，模拟落库以内存列表代替。
 */
public class AopDemo {

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    @interface ChatFlow {
    }

    interface AIChatService {
        @ChatFlow
        String chatStream(String userId, String message);
    }

    static class AIChatServiceImpl implements AIChatService {
        @Override
        @ChatFlow
        public String chatStream(String userId, String message) {
            System.out.println("  [目标方法执行] chatStream(" + userId + ", " + message + ")");
            return "张三先生，您的LV钱包已登记完成，有消息我们会第一时间联系您";
        }
    }

    @Aspect
    static class ChatFlowAspect {
        static final String USER_ROLE = "0";
        static final String AI_ROLE = "1";

        /** 模拟 chatHistoryRepository.save：记录 role/content */
        List<String[]> saved = new ArrayList<>();

        @Around("@annotation(org.example.AopDemo.ChatFlow)")
        public Object around(ProceedingJoinPoint joinPoint) throws Throwable {
            Object[] args = joinPoint.getArgs();
            String sessionId = (String) args[0];
            String message = (String) args[1];
            System.out.println("  [切面-前] sessionId=" + sessionId + ", message=" + message);
            saveChatHistory(sessionId, message, USER_ROLE);

            Object result = joinPoint.proceed();

            System.out.println("  [切面-后] sessionId=" + sessionId + ", aiMessage=" + result);
            saveChatHistory(sessionId, String.valueOf(result), AI_ROLE);
            return result;
        }

        private void saveChatHistory(String sessionId, String content, String role) {
            saved.add(new String[]{sessionId, content, role});
        }
    }

    public static void main(String[] args) {
        AspectJProxyFactory factory = new AspectJProxyFactory(new AIChatServiceImpl());
        ChatFlowAspect aspect = new ChatFlowAspect();
        factory.addAspect(aspect);
        AIChatService proxy = factory.getProxy();

        System.out.println("===== 第1轮请求（memoryId=111） =====");
        String answer = proxy.chatStream("111", "我丢失了一个钱包");
        System.out.println(">> 返回给前端 -> " + answer);

        System.out.println("===== chat_history 表新增记录 =====");
        for (String[] row : aspect.saved) {
            System.out.println("  session_id=" + row[0] + " | role=" + row[2] + " | content=" + row[1]);
        }
        System.out.println(">> 一轮请求产生 " + aspect.saved.size() + " 条记录（1 条用户消息 + 1 条 AI 回复）");
    }
}
