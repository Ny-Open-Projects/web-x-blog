package org.example;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class App implements CommandLineRunner {

    @Autowired
    private Assistant assistant;

    public static void main(String[] args) {
        SpringApplication.run(App.class, args);
    }

    @Override
    public void run(String... args) {
        System.out.println("assistant 实际类型 = " + assistant.getClass().getName());

        // 与课程 chatMemory4 同构：两轮对话，业务代码不拼历史
        String answer = assistant.chat("我是玄参");
        System.out.println("answer  = " + answer);

        String answer2 = assistant.chat("你知道我是谁吗？");
        System.out.println("answer2 = " + answer2);
    }
}
