package com.demo.service.impl;

import com.demo.service.ChatService;
import org.springframework.stereotype.Service;

@Service
public class ChatServiceImpl implements ChatService {

    @Override
    public String chatTest(String prompt) {
        return "answer of: " + prompt;
    }

    @Override
    public String chatSlow(String prompt) {
        try {
            Thread.sleep(2500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return "slow answer of: " + prompt;
    }

    @Override
    public String chatLonger(String prompt) {
        try {
            Thread.sleep(3500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return "longer answer of: " + prompt;
    }
}
