package com.itzixi.controller;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 验证用控制器（非课程代码）：复现课程中的 toString 陷阱
 * body().toString() 返回的是对象引用描述，body().string() 才是报文内容
 **/
@RestController
@RequestMapping("probe")
public class ProbeController {

    @Value("${internet.websearch.searxng.url}")
    private String SEARXNG_URL;

    private final OkHttpClient okHttpClient;

    public ProbeController(OkHttpClient okHttpClient) {
        this.okHttpClient = okHttpClient;
    }

    @GetMapping("/tostring")
    public Map<String, Object> tostring(@RequestParam("query") String query) throws Exception {
        okhttp3.HttpUrl url = okhttp3.HttpUrl.get(SEARXNG_URL)
                .newBuilder()
                .addQueryParameter("q", query)
                .addQueryParameter("format", "json")
                .build();

        Request request = new Request.Builder().url(url).build();

        Map<String, Object> result = new LinkedHashMap<>();
        try (okhttp3.Response response = okHttpClient.newCall(request).execute()) {
            if (response.body() != null) {
                // 先 toString（不消费流），再 string（消费流）
                result.put("bodyToString", response.body().toString());
                result.put("bodyStringPrefix", response.body().string().substring(0, 120));
            }
        }
        return result;
    }

}
