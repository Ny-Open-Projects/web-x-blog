package com.itzixi.controller;

import jakarta.annotation.Resource;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.itzixi.service.ChatService;

@RestController
@RequestMapping("/hello")
public class HelloController {

    @Resource
    private ChatService chatService;

    @GetMapping("/chat")
    public String helloChat(String message) {
        return chatService.chatTest(message);
    }
}
