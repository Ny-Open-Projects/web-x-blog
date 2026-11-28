package com.itzixi.controller;

import com.itzixi.service.SesrXngService;
import jakarta.annotation.Resource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * 验证用控制器：检查 yml 里的两个自定义配置是否成功注入
 **/
@RestController
@RequestMapping("internet")
public class ConfigCheckController {

    @Value("${internet.websearch.searxng.url}")
    private String SEARXNG_URL;

    @Value("${internet.websearch.searxng.counts}")
    private Integer COUNTS;

    @Resource
    private SesrXngService sesrXngService;

    @GetMapping("/config-check")
    public Map<String, Object> configCheck() {
        Map<String, Object> map = new HashMap<>();
        map.put("url", SEARXNG_URL);
        map.put("counts", COUNTS);
        return map;
    }

    @GetMapping("/search")
    public Object search(String query) {
        // 骨架阶段：search 还是空实现
        return sesrXngService.search(query);
    }

}
