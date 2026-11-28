package demo;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * AOP 环绕切面：统计 service.impl 包下所有方法的执行耗时
 */
@Component
@Aspect
public class ServiceLogAspect {

    private static final Logger log = LoggerFactory.getLogger(ServiceLogAspect.class);

    /**
     * execution(* demo.service.impl..*.*(..)) 表达式拆解：
     *   *                      返回任意类型（void 也可以）
     *   demo.service.impl      要切的 class 所在包
     *   ..                     匹配当前包和子包中的类
     *   *                      匹配任意类名
     *   .                      分隔符，无意义
     *   *                      匹配任意方法名
     *   (..)                   匹配任意方法参数
     */
    @Around("execution(* demo.service.impl..*.*(..))")
    public Object recordTimesLog(ProceedingJoinPoint joinPoint) throws Throwable {

        long begin = System.currentTimeMillis();

        Object proceed = joinPoint.proceed();

        String point = joinPoint.getTarget().getClass().getName()
                + "."
                + joinPoint.getSignature().getName();

        long end = System.currentTimeMillis();
        long takeTime = end - begin;

        if (takeTime > 3000) {
            log.error("{} 耗时偏长 {} 毫秒", point, takeTime);
        } else if (takeTime > 2000) {
            log.warn("{} 耗时中等 {} 毫秒", point, takeTime);
        } else {
            log.info("{} 耗时 {} 毫秒", point, takeTime);
        }

        return proceed;
    }
}
