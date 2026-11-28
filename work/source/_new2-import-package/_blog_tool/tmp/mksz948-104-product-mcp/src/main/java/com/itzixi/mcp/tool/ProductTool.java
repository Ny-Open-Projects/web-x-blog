package com.itzixi.mcp.tool;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.itzixi.enums.ListSortEnum;
import com.itzixi.enums.PriceCompareEnum;
import com.itzixi.mapper.ProductMapper;
import com.itzixi.pojo.Product;
import jakarta.annotation.Resource;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * @ClassName ProductTool
 * @Author 风间影月
 * @Version 1.0
 * @Description 数据库MCP工具：枚举映射参数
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
    public static class QueryProductRequest {

        // required = true 默认会自动填充数据，所以查询的时候建议使用 false

        @ToolParam(description = "商品的编号", required = false)
        private String productId;
        @ToolParam(description = "商品的名称", required = false)
        private String productName;
        @ToolParam(description = "商品的品牌", required = false)
        private String brand;

        @ToolParam(description = "具体商品价格大小", required = false)
        private Integer price;
        @ToolParam(description = "商品的状态（上架状态的值为1/下架状态的值为0/预售状态的值为2）", required = false)
        private Integer status;

        @ToolParam(description = "查询列表的排序", required = false)
        private ListSortEnum sortEnum;

        @ToolParam(description = "比较价格的大小", required = false)
        private PriceCompareEnum priceCompareEnum;
    }

    @Transactional
    @Tool(description = "把排序（正序/倒序）转换为对应的枚举")
    public ListSortEnum getSortEnum(String sort) {

        log.info("========== 调用MCP工具：getSortEnum() ==========");
        log.info(String.format("| 参数 sort 为： %s", sort));
        log.info("========== End ==========");

        if (sort.equalsIgnoreCase(ListSortEnum.ASC.value)) {
            return ListSortEnum.ASC;
        } else {
            return ListSortEnum.DESC;
        }

    }

    @Transactional
    @Tool(description = "把商品价格的比较（大于/小于/大于等于/小于等于/高于/低于/不高于/不低于/等于）转换为对应的枚举")
    public PriceCompareEnum getPriceCompareEnum(String priceCompare) {

        log.info("========== 调用MCP工具：getPriceCompareEnum() ==========");
        log.info(String.format("| 参数 priceCompare 为： %s", priceCompare));
        log.info("========== End ==========");

        if (priceCompare.equalsIgnoreCase(PriceCompareEnum.GREATER_THAN.value)) {
            return PriceCompareEnum.GREATER_THAN;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.LESS_THAN.value)) {
            return PriceCompareEnum.LESS_THAN;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.GREATER_THAN_OR_EQUAL_TO.value)) {
            return PriceCompareEnum.GREATER_THAN_OR_EQUAL_TO;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.LESS_THAN_OR_EQUAL_TO.value)) {
            return PriceCompareEnum.LESS_THAN_OR_EQUAL_TO;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.HIGHER_THAN.value)) {
            return PriceCompareEnum.HIGHER_THAN;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.LOWER_THAN.value)) {
            return PriceCompareEnum.LOWER_THAN;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.NOT_HIGHER_THAN.value)) {
            return PriceCompareEnum.NOT_HIGHER_THAN;
        } else if (priceCompare.equalsIgnoreCase(PriceCompareEnum.NOT_LOWER_THAN.value)) {
            return PriceCompareEnum.NOT_LOWER_THAN;
        } else {
            return PriceCompareEnum.EQUAL_TO;
        }

    }

    @Tool(description = "根据条件查询商品（product）信息")
    public List<Product> queryProductListByCondition(QueryProductRequest queryProductRequest) {

        log.info("========== 调用MCP工具：queryProductListByCondition() ==========");
        log.info(String.format("| 参数 queryProductRequest 为： %s", queryProductRequest.toString()));
        log.info("========== End ==========");

        // 本节先验证枚举参数能否正确映射进请求对象；
        // QueryWrapper 的条件组装与排序在下一节完成
        QueryWrapper<Product> queryWrapper = new QueryWrapper<>();

        List<Product> productList = productMapper.selectList(queryWrapper);

        return productList;
    }

}
