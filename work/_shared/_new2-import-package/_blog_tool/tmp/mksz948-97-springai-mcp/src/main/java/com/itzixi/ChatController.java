package com.itzixi;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    public record ChatRequest(String message) {
    }

    @PostMapping("chat")
    public Map<String, Object> chat(@RequestBody ChatRequest req) {
        String answer = chatService.chat(req.message());
        return Map.of("answer", answer);
    }

    @GetMapping("ping")
    public String ping() {
        return "pong";
    }

}
