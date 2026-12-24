package com.itzixi.controller;

import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 验证用控制器（非课程代码）：
 * raw  —— 用与课程完全相同的 HttpUrl 构建方式发起请求，返回 SearXNG 的原始 JSON 报文
 * bad  —— 负面对照：字符串手拼 URL，观察 HttpUrl.get 的行为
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

    @GetMapping("/raw")
    public Map<String, Object> raw(@RequestParam("query") String query) throws Exception {
        HttpUrl url = HttpUrl.get(SEARXNG_URL)
                .newBuilder()
                .addQueryParameter("q", query)
                .addQueryParameter("format", "json")
                .build();

        Request request = new Request.Builder().url(url).build();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("builtUrl", url.url().toString());
        result.put("encodedQuery", url.queryParameter("q"));
        try (Response response = okHttpClient.newCall(request).execute()) {
            result.put("status", response.code());
            result.put("body", response.body() != null ? response.body().string() : "");
        }
        return result;
    }

    @GetMapping("/bad")
    public Map<String, Object> bad(@RequestParam("query") String query) {
        String handMade = SEARXNG_URL + "?q=" + query + "&format=json";
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("handMadeUrl", handMade);
        try {
            HttpUrl parsed = HttpUrl.get(handMade);
            result.put("httpUrlGet", "OK（宽松解析，不报错）");
            result.put("parsedQ", parsed.queryParameter("q"));
            result.put("querySize", parsed.querySize());
        } catch (IllegalArgumentException e) {
            result.put("httpUrlGet", "IllegalArgumentException: " + e.getMessage());
        }
        return result;
    }

}
