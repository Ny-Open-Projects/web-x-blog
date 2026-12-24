package com.demo.service;

public interface ChatService {

    String chatTest(String prompt);

    String chatSlow(String prompt);

    String chatLonger(String prompt);
}
