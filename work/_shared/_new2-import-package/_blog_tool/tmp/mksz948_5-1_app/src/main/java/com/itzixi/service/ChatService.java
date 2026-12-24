package com.itzixi.service;

public interface ChatService {

    /**
     * 测试大模型交互聊天（同步调用）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 大模型返回的文本内容
     */
    String chatTest(String prompt);
}
