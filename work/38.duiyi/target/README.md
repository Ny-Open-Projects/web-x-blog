# 前端技术精粹

系统性前端技术博客 · 内容经净化与结构化整理

由系统化前端技术资料整理而成的技术博客：完整保留知识脉络与配套源码，内容已做去身份化与结构化重组。**目录结构与源内容文本目录一致**。

## 建议入口

1. 先读「知识域导航」中对应合集的导读与学习路径图；
2. 按合集目录进入实录正文；
3. 需要源码、课件或数据文件时到「资料库」检索。

## 知识域

- **[HTML 与 CSS](./domains/html-css.md)** —— 从文档流到现代布局体系（105 篇）
- **[JavaScript 语言核心](./domains/javascript.md)** —— 从数据类型到异步编程的完整脉络（263 篇）
- **[工具库与函数式实践](./domains/js-libs.md)** —— 把重复问题交给经过检验的实现（40 篇）
- **[浏览器原理与网络协议](./domains/browser-network.md)** —— 渲染管线、HTTP、鉴权与缓存（18 篇）
- **[Vue 生态](./domains/vue.md)** —— 响应式、组件化、SSR 与源码级理解（148 篇）
- **[React 生态](./domains/react.md)** —— 从 JSX 到 Hooks 与服务端渲染（243 篇）
- **[TypeScript](./domains/typescript.md)** —— 类型系统与大型工程实践（99 篇）
- **[Node.js 与服务端](./domains/node-backend.md)** —— Express/Koa/Egg、MongoDB 与 Redis（109 篇）
- **[前端工程化](./domains/engineering.md)** —— 模块化、包管理、构建与部署（126 篇）
- **[移动端与跨端](./domains/mobile.md)** —— 小程序、Hybrid、React Native 与 Taro（314 篇）
- **[数据可视化](./domains/visualization.md)** —— ECharts、WebGL 与 Three.js（99 篇）
- **[UI 框架与组件库](./domains/ui-frameworks.md)** —— Bootstrap、栅格系统与设计规范（33 篇）
- **[算法与数据结构](./domains/algorithm.md)** —— 前端视角的算法训练（56 篇）
- **[设计模式](./domains/patterns.md)** —— 面向对象与架构思维（6 篇）
- **[笔面试专题](./domains/interview.md)** —— 高频考点系统精讲（135 篇）
- **[项目实战](./domains/projects.md)** —— 完整业务项目的架构与实现（89 篇）
- **[职业发展](./domains/career.md)** —— 求职策略与成长方法（17 篇）
- **[资料馆](./domains/reference.md)** —— 直播讲义与拓展资料全集（137 篇）

## 知识域关系图谱

```mermaid
flowchart LR
    subgraph BASE["地基层"]
        A["HTML 与 CSS"] --> B["JavaScript 语言核心"]
        B --> C["浏览器原理与网络"]
    end
    subgraph FW["框架层"]
        D["Vue 生态"]
        E["React 生态"]
        F["TypeScript"]
    end
    subgraph ENG["服务端与工程层"]
        G["Node.js 与服务端"]
        H["前端工程化"]
    end
    subgraph EXT["扩展层"]
        I["移动端与跨端"]
        J["数据可视化"]
        K["UI 框架与组件库"]
        L["工具库实践"]
    end
    subgraph ADV["进阶层"]
        M["算法与数据结构"]
        N["设计模式"]
        O["笔面试专题"]
        P["项目实战"]
        Q["职业发展"]
    end
    B --> D
    B --> E
    B --> F
    B --> L
    C --> H
    D --> I
    E --> I
    G --> H
    H --> P
    D --> P
    E --> P
    G --> P
    M --> O
    F --> O
    P --> Q
```

## 内容阶段（与源目录一致）

- [技术提升](./01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/README.md)（716 篇）
- [就业提升](./02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/README.md)（943 篇）
- [笔面试题](./03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/README.md)（135 篇）
- [项目实战](./04%20%E9%A1%B9%E7%9B%AE%E5%AE%9E%E6%88%98/README.md)（89 篇）
- [闲聊](./05%20%E9%97%B2%E8%81%8A/README.md)（17 篇）
- [资料](./%E8%B5%84%E6%96%99/README.md)（137 篇）

## 其他

- [资料库](./library/README.md)
- [关于本站](./ABOUT.md)
