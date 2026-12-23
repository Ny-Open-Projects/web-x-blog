---
title: [MFW-522] Partial Prerendering：静态壳与动态洞的编译期切分
date: 2026-11-22
categories: [全栈元框架]
tags: [前端面试, 面试题, MFW]
type: 面试题
---

## MFW-522：Partial Prerendering：静态壳与动态洞

**答**：
- PPR 的编译期切分：渲染一次，遇到动态 API（cookies/headers/未缓存 fetch）的「洞」被截断为 Suspense 边界——静态部分构建期预渲染成 HTML+payload，动态洞运行时流式填充；「切分点 = 动态 API 访问点」。
- 切分的实现原理：按「动态 API 访问点」二分——静态子树进 shell（instant，CDN 缓存）；动态子树必须由开发者用 Suspense 边界包住（框架不会自动插入边界），动态 API 落在 Suspense 之外会把整条路由拉成动态——「每个动态洞 = 一个显式 Suspense 边界」。
- 与纯静态/纯动态的对比：纯静态（构建期全部）× 纯动态（每请求全量）→ PPR = 静壳 TTFB + 动态内容的个性化——「粒度从路由级到边界级」（RBL-510 粒度演进）。
- 工程约束：动态洞内不能触发「整树动态」（洞内 fetch 必须显式缓存策略）；洞的粒度影响流式成本（洞越小 patch 越多——网络开销 vs 个性化粒度）。
- 追问钩子：既然动态洞要开发者手写 Suspense，PPR 的「切分」到底自动了什么？——自动的是「静态壳的预渲染与缓存」：构建期遇到动态 API 就把该 Suspense 边界之前的静态部分固化成 shell，运行时再流式补洞；开发者只表达意图（在哪里放边界），编译器决定哪些内容能进 shell、哪些必须留洞——边界位置写错（动态 API 在 Suspense 外）整页退化动态，这是 PPR 最常见的误用。

```jsx
// PPR 页面
export const experimental_ppr = true;
export default async function Page({ params }) {
  return (
    <>
      <Header />                                         {/* 静态：构建期 */}
      <Suspense>                                          {/* 编译器标记：动态洞 */}
        <UserAvatar />                                    {/* 内部读 cookies → 洞 */}
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <ProductList params={params} />                   {/* 动态 fetch → 洞 */}
      </Suspense>
      <Footer />                                           {/* 静态 */}
    </>
  );
}
// 构建产物：静态壳（Header+Footer+fallbacks）CDN 缓存
// 请求时：静态壳立即返回（instant TTFB）→ 动态洞流式补齐
```
