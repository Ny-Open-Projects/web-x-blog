package com.itzixi.controller;

import com.itzixi.mapper.ProductMapper;
import com.itzixi.pojo.Product;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 验证用控制器：通过 BaseMapper 对 product 表做真实的插入与查询
 */
@RestController
@RequestMapping("product")
public class ProductController {

    @Resource
    private ProductMapper productMapper;

    public record ProductRequest(String productName, String brand, String description,
                                 Integer price, Integer stock) {
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody ProductRequest req) {
        Product p = new Product();
        p.setProductName(req.productName());
        p.setBrand(req.brand());
        p.setDescription(req.description());
        p.setPrice(req.price());
        p.setStock(req.stock());
        p.setStatus(1);
        p.setCreateTime(LocalDateTime.now());
        p.setUpdateTime(LocalDateTime.now());

        int rows = productMapper.insert(p);
        return Map.of("rows", rows, "generatedProductId", p.getProductId());
    }

    @GetMapping
    public List<Product> list() {
        return productMapper.selectList(null);
    }

}
