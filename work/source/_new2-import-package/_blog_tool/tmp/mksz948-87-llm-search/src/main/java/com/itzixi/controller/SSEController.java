package com.itzixi.controller;

import com.itzixi.utils.SSEServer;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * @ClassName SSEController（验证工程仅保留 connect 入口，其余方法见仓库原版）
 * @Author 风间影月
 * @Version 1.0
 * @Description SSEController
 **/
@RestController
@RequestMapping("sse")
public class SSEController {

    @GetMapping(path = "connect", produces = {MediaType.TEXT_EVENT_STREAM_VALUE})
    public SseEmitter connect(@RequestParam String userId){
        return SSEServer.connect(userId);
    }

}
