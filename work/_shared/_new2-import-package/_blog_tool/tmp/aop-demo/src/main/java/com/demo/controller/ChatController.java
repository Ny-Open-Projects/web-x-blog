package com.demo.controller;

import com.demo.service.ChatService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/hello/chat")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/fast")
    public String fast() {
        return chatService.chatTest("hi");
    }

    @GetMapping("/slow")
    public String slow() {
        return chatService.chatSlow("hi");
    }

    @GetMapping("/longer")
    public String longer() {
        return chatService.chatLonger("hi");
    }
}
