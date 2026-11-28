package com.itzixi.controller;

import com.itzixi.bean.SearchResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 验证用控制器（非课程代码）：
 * sublist —— subList 越界对照实验
 * order   —— 同一组乱序数据，「先截取后排序」vs「先排序后 limit」
 **/
@RestController
@RequestMapping("probe")
public class ProbeController {

    @GetMapping("/sublist")
    public Map<String, Object> sublist(@RequestParam("total") int total, @RequestParam("take") int take) {
        List<String> results = new ArrayList<>();
        for (int i = 0; i < total; i++) {
            results.add("item-" + i);
        }

        Map<String, Object> map = new HashMap<>();
        try {
            map.put("withMathMin", results.subList(0, Math.min(take, results.size())));
        } catch (RuntimeException e) {
            map.put("withMathMin", e.getClass().getSimpleName());
        }
        try {
            map.put("withoutMathMin", results.subList(0, take));
        } catch (RuntimeException e) {
            map.put("withoutMathMin", e.getClass().getSimpleName() + ": " + e.getMessage());
        }
        return map;
    }

    @GetMapping("/order")
    public Map<String, Object> order(@RequestParam("take") int take) {
        // 与 mock 相同的乱序 score 序列：0.4, 1.2, 0.9, 0.1, 0.7
        double[] scores = {0.4, 1.2, 0.9, 0.1, 0.7};
        List<SearchResult> results = new ArrayList<>();
        for (int i = 0; i < scores.length; i++) {
            results.add(new SearchResult("item-" + i, "https://example.com/" + i, "mock", scores[i]));
        }

        Map<String, Object> map = new HashMap<>();
        List<Double> truncateFirst = results.subList(0, Math.min(take, results.size()))
                .parallelStream()
                .sorted(Comparator.comparingDouble(SearchResult::getScore).reversed())
                .limit(take)
                .map(SearchResult::getScore).toList();
        map.put("truncateThenSort", truncateFirst);

        List<Double> sortFirst = results.stream()
                .sorted(Comparator.comparingDouble(SearchResult::getScore).reversed())
                .limit(take)
                .map(SearchResult::getScore).toList();
        map.put("sortThenLimit", sortFirst);
        return map;
    }

}
