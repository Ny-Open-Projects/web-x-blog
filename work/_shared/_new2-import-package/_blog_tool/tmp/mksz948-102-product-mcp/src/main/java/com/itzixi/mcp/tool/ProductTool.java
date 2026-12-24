package com.itzixi.mcp.tool;

import com.itzixi.mapper.ProductMapper;
import com.itzixi.pojo.Product;
import jakarta.annotation.Resource;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.RandomStringUtils;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * @ClassName ProductTool
 * @Author 风间影月
 * @Version 1.0
 * @Description 数据库MCP工具：创建商品信息
 **/
@Component
@Slf4j
public class ProductTool {

    @Resource
    private ProductMapper productMapper;

    @Data
    @ToString
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateProductRequest {
        @ToolParam(description = "商品的名称")
        private String productName;
        @ToolParam(description = "商品的品牌")
        private String brand;
        @ToolParam(description = "商品的简介（可以为空）")
        private String description;

        @ToolParam(description = "商品的价格")
        private Integer price;
        @ToolParam(description = "商品的库存数量")
        private Integer stock;
        @ToolParam(description = "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）")
        private Integer status;
    }

    @Tool(description = "创建/新增商品信息记录")
    public String createNewProduct(CreateProductRequest createProductRequest) {

        log.info("========== 调用MCP工具：createNewProduct() ==========");
        log.info(String.format("| 参数 createProductRequest 为： %s", createProductRequest.toString()));
        log.info("========== End ==========");

        Product product = new Product();
        BeanUtils.copyProperties(createProductRequest, product);

        // 生成12位的随机数字作为商品主键
        product.setProductId(RandomStringUtils.randomNumeric(12));

        product.setCreateTime(LocalDateTime.now());
        product.setUpdateTime(LocalDateTime.now());

        productMapper.insert(product);

        return "商品信息创建成功";
    }

}
