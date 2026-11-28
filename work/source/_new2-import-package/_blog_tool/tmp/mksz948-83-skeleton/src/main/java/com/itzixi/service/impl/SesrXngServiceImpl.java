package com.itzixi.service.impl;

import com.itzixi.bean.SearchResult;
import com.itzixi.service.SesrXngService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

/**
 * @ClassName SesrXngServiceImpl
 * @Author 风间影月
 * @Version 1.0
 * @Description SesrXngServiceImpl
 **/
@Service
public class SesrXngServiceImpl implements SesrXngService {

    @Value("${internet.websearch.searxng.url}")
    private String SEARXNG_URL;

    @Value("${internet.websearch.searxng.counts}")
    private Integer COUNTS;

    @Override
    public List<SearchResult> search(String query) {
        // 本节先把架子搭好，真实的请求与解析在后续章节填入
        return Collections.emptyList();
    }

    public String getSearchUrl() {
        return SEARXNG_URL;
    }

    public Integer getCounts() {
        return COUNTS;
    }

}
