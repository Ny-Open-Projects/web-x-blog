package com.itzixi.controller;

import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.MediaType;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.itzixi.service.ChatService;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/hello")
public class HelloController {

    @Resource
    private ChatService chatService;

    @GetMapping("/chat")
    public String helloChat(String message) {
        return chatService.chatTest(message);
    }

    /**
     * 流式接口一：返回原始 ChatResponse 对象流（信息量大，含元数据）
     */
    @GetMapping("/chat/stream/response")
    public Flux<ChatResponse> chatStreamResponse(String message) {
        return chatService.streamResponse(message);
    }

    /**
     * 流式接口二：只返回文本内容；必须设置 UTF-8，否则中文分片会乱码
     */
    @GetMapping("/chat/stream/str")
    public Flux<String> chatStreamStr(String message, HttpServletResponse response) {
        response.setCharacterEncoding("UTF-8");
        return chatService.streamStr(message);
    }

    /**
     * 流式接口三：SSE 输出。声明 text/event-stream 后，
     * Spring MVC 会把 Flux 的每个元素作为一条 SSE 消息即时推给客户端
     */
    @GetMapping(value = "/chat/stream/sse", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> chatStreamSse(String message) {
        return chatService.streamStr(message);
    }
}
