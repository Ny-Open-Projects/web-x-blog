# UI 框架与组件库：Bootstrap、栅格系统与设计规范

> 共 33 篇实录 ｜ [返回首页](../README.md)

UI 框架的本质是**把设计决策沉淀为代码资产**：间距、字号、颜色、组件形态在团队内统一，新产品不必每次重新发明按钮和表单。Bootstrap 是这个模式的经典样本——它用「栅格系统 + 预设组件 + 工具类」三件套覆盖 80% 的后台界面需求，读懂它就读懂了组件库的通用架构。

栅格系统的实现值得完整拆一遍：容器（container 的响应式断点宽度）、行（row 负 margin 抵消列的内边距）、列（col 的 12 等分与断点前缀 col-md-4）。它全部建立在 float 时代的技术上——这套设计逼你理解负 margin、清除浮动、断点媒体查询三大细节，之后再读 Flexbox 版栅格或任何现代组件库的 grid 实现，都是同一个思想的新载体。

组件部分覆盖 Bootstrap 的常用组件（导航、轮播、模态框、下拉、表单校验）与响应式工具类，并延伸到组件库的通用话题：主题定制（变量覆盖与 SCSS 定制）、按需引入（tree-shaking 与 babel 插件）、以及「组件库源码剖析」的方法论——合集里的 element 源码剖析系列（Vue 生态）演示了从 README 到源码的完整阅读路径。

这个域与 HTML/CSS 域的关系是「规范到实现」：栅格是布局体系的工程化封装，工具类是原子化 CSS 思想的早期形态。学完这里再回头看 Tailwind 这类原子化框架，能看到清晰的传承与演进。

## 精选必读（入门先看这 6 篇）

- [Bootstrap简介](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/01-Bootstrap%E7%AE%80%E4%BB%8B.md)（15 Bootstrap）
- [栅格系统-1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/03-%E6%A0%85%E6%A0%BC%E7%B3%BB%E7%BB%9F-1.md)（15 Bootstrap）
- [栅格系统-2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/04-%E6%A0%85%E6%A0%BC%E7%B3%BB%E7%BB%9F-2.md)（15 Bootstrap）
- [轮播图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/12-%E8%BD%AE%E6%92%AD%E5%9B%BE.md)（15 Bootstrap）
- [表单1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/15-%E8%A1%A8%E5%8D%951.md)（15 Bootstrap）
- [表单2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/16-%E8%A1%A8%E5%8D%952.md)（15 Bootstrap）

## 学习路径

```mermaid
flowchart LR
    A["设计规范与令牌"] --> B["栅格系统实现"]
    B --> C["响应式断点"]
    C --> D["常用组件剖析"]
    D --> E["主题定制"]
    E --> F["按需引入"]
    F --> G["组件库源码阅读法"]
```

## 知识全景

```mermaid
mindmap
  root((UI 框架与组件库))
    设计规范
      间距与字号
      色彩系统
      组件形态
    栅格
      container
      row 负 margin
      col 12 等分
      断点前缀
    组件
      导航与轮播
      模态框
      表单校验
      工具类
    工程化
      主题定制
      按需引入
      源码剖析
      原子化演进
```

## 代表性示例（html，可直接运行）

```html
<!-- 栅格系统的最小复刻：只用 CSS 变量 + calc 实现 12 等分 -->
<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    margin: 0 -12px;              /* 与列的 padding 抵消，形成 gutter */
  }
  [class^="col"] {
    padding: 0 12px;
    box-sizing: border-box;
  }
  /* 12 等分：col-n 占 n/12 宽 —— Bootstrap 栅格的全部数学 */
  .col-1  { width: calc(100% / 12); }
  .col-3  { width: calc(100% / 4); }
  .col-4  { width: calc(100% / 3); }
  .col-6  { width: calc(100% / 2); }
  .col-12 { width: 100%; }

  /* 断点前缀：中屏及以上才生效（Bootstrap 的 md=768px 同理） */
  @media (min-width: 768px) {
    .col-md-8 { width: calc(100% * 8 / 12); }
    .col-md-4 { width: calc(100% / 3); }
  }
</style>

<div class="row">
  <div class="col-12 col-md-8">主内容（移动端占满，桌面端占 8/12）</div>
  <div class="col-12 col-md-4">侧栏（移动端堆叠，桌面端占 4/12）</div>
</div>
```

## 学完本合集，你应该能回答

1. 栅格系统的 gutter 是如何用负 margin 实现的？
2. Bootstrap 的四个断点分别对应什么设备宽度？
3. 组件库按需引入的两种实现方式（入口改造 vs 编译插件）？
4. 主题定制的变量覆盖法与运行时换肤的差别？
5. 从组件库源码里快速定位一个组件实现的路径是什么？

## 合集目录

### 15 Bootstrap（33 篇）

- [Bootstrap简介](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/01-Bootstrap%E7%AE%80%E4%BB%8B.md)
- [响应式原理](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/02-%E5%93%8D%E5%BA%94%E5%BC%8F%E5%8E%9F%E7%90%86.md)
- [栅格系统-1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/03-%E6%A0%85%E6%A0%BC%E7%B3%BB%E7%BB%9F-1.md)
- [栅格系统-2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/04-%E6%A0%85%E6%A0%BC%E7%B3%BB%E7%BB%9F-2.md)
- [重置、排版、代码](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/05-%E9%87%8D%E7%BD%AE%E3%80%81%E6%8E%92%E7%89%88%E3%80%81%E4%BB%A3%E7%A0%81.md)
- [图片、表格、图文](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/06-%E5%9B%BE%E7%89%87%E3%80%81%E8%A1%A8%E6%A0%BC%E3%80%81%E5%9B%BE%E6%96%87.md)
- [边框、颜色、显示、嵌入](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/07-%E8%BE%B9%E6%A1%86%E3%80%81%E9%A2%9C%E8%89%B2%E3%80%81%E6%98%BE%E7%A4%BA%E3%80%81%E5%B5%8C%E5%85%A5.md)
- [Flex](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/08-Flex.md)
- [剩余工具集合](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/09-%E5%89%A9%E4%BD%99%E5%B7%A5%E5%85%B7%E9%9B%86%E5%90%88.md)
- [警告框、徽章、面包屑导航、按钮、按钮组](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/10-%E8%AD%A6%E5%91%8A%E6%A1%86%E3%80%81%E5%BE%BD%E7%AB%A0%E3%80%81%E9%9D%A2%E5%8C%85%E5%B1%91%E5%AF%BC%E8%88%AA%E3%80%81%E6%8C%89%E9%92%AE%E3%80%81%E6%8C%89%E9%92%AE%E7%BB%84.md)
- [卡片](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/11-%E5%8D%A1%E7%89%87.md)
- [轮播图](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/12-%E8%BD%AE%E6%92%AD%E5%9B%BE.md)
- [折叠面板](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/13-%E6%8A%98%E5%8F%A0%E9%9D%A2%E6%9D%BF.md)
- [下拉菜单](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/14-%E4%B8%8B%E6%8B%89%E8%8F%9C%E5%8D%95.md)
- [表单1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/15-%E8%A1%A8%E5%8D%951.md)
- [表单2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/16-%E8%A1%A8%E5%8D%952.md)
- [输入框组](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/17-%E8%BE%93%E5%85%A5%E6%A1%86%E7%BB%84.md)
- [超大屏幕与列表组](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/18-%E8%B6%85%E5%A4%A7%E5%B1%8F%E5%B9%95%E4%B8%8E%E5%88%97%E8%A1%A8%E7%BB%84.md)
- [模态框](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/19-%E6%A8%A1%E6%80%81%E6%A1%86.md)
- [媒体对象](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/20-%E5%AA%92%E4%BD%93%E5%AF%B9%E8%B1%A1.md)
- [导航](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/21-%E5%AF%BC%E8%88%AA.md)
- [导航栏](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/22-%E5%AF%BC%E8%88%AA%E6%A0%8F.md)
- [导航示例](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/23-%E5%AF%BC%E8%88%AA%E7%A4%BA%E4%BE%8B.md)
- [分页](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/24-%E5%88%86%E9%A1%B5.md)
- [提示框与提示工具](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/25-%E6%8F%90%E7%A4%BA%E6%A1%86%E4%B8%8E%E6%8F%90%E7%A4%BA%E5%B7%A5%E5%85%B7.md)
- [进度条与滚动监听](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/26-%E8%BF%9B%E5%BA%A6%E6%9D%A1%E4%B8%8E%E6%BB%9A%E5%8A%A8%E7%9B%91%E5%90%AC.md)
- [旋转加载与推送消息框](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/27-%E6%97%8B%E8%BD%AC%E5%8A%A0%E8%BD%BD%E4%B8%8E%E6%8E%A8%E9%80%81%E6%B6%88%E6%81%AF%E6%A1%86.md)
- [字体图标](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/28-%E5%AD%97%E4%BD%93%E5%9B%BE%E6%A0%87.md)
- [Buttons库](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/29-Buttons%E5%BA%93.md)
- [dateTimePicker](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/30-dateTimePicker.md)
- [layDate](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/31-layDate.md)
- [实战项目-1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/32-%E5%AE%9E%E6%88%98%E9%A1%B9%E7%9B%AE-1.md)
- [实战项目-2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/15%20Bootstrap/33-%E5%AE%9E%E6%88%98%E9%A1%B9%E7%9B%AE-2.md)
