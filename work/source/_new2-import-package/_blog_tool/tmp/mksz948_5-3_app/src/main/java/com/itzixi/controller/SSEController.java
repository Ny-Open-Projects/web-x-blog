package com.itzixi.controller;

import com.itzixi.enums.SSEMsgType;
import com.itzixi.utils.SSEServer;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * SSE 连接与消息入口（课程 6-3/6-4）；
 * short/default 两个端点仅用于 6-2 的超时机制实验验证。
 */
@RestController
@RequestMapping("/sse")
public class SSEController {

    /**
     * 前端发送连接的请求，连接 SSE 服务
     */
    @GetMapping(path = "/connect", produces = {MediaType.TEXT_EVENT_STREAM_VALUE})
    public SseEmitter connect(@RequestParam String userId) {
        return SSEServer.connect(userId);
    }

    /**
     * SSE 发送单个消息
     */
    @GetMapping("/sendMessage")
    public Object sendMessage(@RequestParam String userId, @RequestParam String message) {
        SSEServer.sendMsg(userId, message, SSEMsgType.MESSAGE);
        return "OK";
    }

    /**
     * SSE 发送单个消息 - add（循环 10 条模拟流式追加）
     */
    @GetMapping("/sendMessageAdd")
    public Object sendMessageAdd(@RequestParam String userId, @RequestParam String message) throws Exception {
        for (int i = 0; i < 10; i++) {
            Thread.sleep(200);
            SSEServer.sendMsg(userId, message, SSEMsgType.ADD);
        }
        return "OK";
    }

    /**
     * SSE 发送群消息
     */
    @GetMapping("/sendMessageAll")
    public Object sendMessageAll(@RequestParam String message) {
        SSEServer.sendMsgToAllUsers(message);
        return "OK";
    }

    @GetMapping("/connect/short")
    public SseEmitter connectShort(@RequestParam String userId) {
        SseEmitter emitter = new SseEmitter(3000L);
        emitter.onTimeout(SSEServer.timeoutCallback(userId));
        emitter.onCompletion(SSEServer.completionCallback(userId));
        emitter.onError(SSEServer.errorCallback(userId));
        return emitter;
    }

    @GetMapping("/connect/default")
    public SseEmitter connectDefault(@RequestParam String userId) {
        SseEmitter emitter = new SseEmitter();
        emitter.onTimeout(SSEServer.timeoutCallback(userId));
        emitter.onCompletion(SSEServer.completionCallback(userId));
        emitter.onError(SSEServer.errorCallback(userId));
        return emitter;
    }
}
