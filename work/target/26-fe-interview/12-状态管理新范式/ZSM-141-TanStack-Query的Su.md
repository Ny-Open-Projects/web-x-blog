---
title: [ZSM-141] TanStack Query 的 Suspense 模式怎么用？throwOnError 和 ErrorBoundary 怎么配合？
date: 2026-11-19
categories: [状态管理新范式]
tags: [前端面试, 面试题, ZSM]
type: 面试题
---

## ZSM-141：TanStack Query 的 Suspense 模式怎么用？throwOnError 和 ErrorBoundary 怎么配合？
**答**：
- `useSuspenseQuery` 用 Promise 集成 React Suspense：数据未就绪抛 Promise 给最近的 Suspense 兜 loading，组件内代码里 data 永远非 undefined（TS 类型直接有值），消掉一堆判空。
- 错误路径：`useSuspenseQuery` 在「没有数据」时出的错默认就会抛给最近的 ErrorBoundary（v5 中 throwOnError 默认 true）；需要按错误类型选择性抛时传函数式 `throwOnError: (error) => boolean`。
- 分级边界：页面级 Suspense 兜首屏、模块级 Suspense 兜局部，ErrorBoundary 同理分级；401 这类要走重定向的错误不靠 throwOnError 拦（它拦不住无数据错误），在 ErrorBoundary 的 fallbackRender 里分流去登录页。
- 收益：组件逻辑退化成单纯的「纯成功态渲染」，加载/错误 UI 全部上提到边界层组件，代码量与心智负担都显著降下来了。

```jsx
import { useSuspenseQuery } from '@tanstack/react-query'

function GoodsSection({ id }) {
  // data 类型不含 undefined，无需判空
  const { data: goods } = useSuspenseQuery({
    queryKey: ['goods', id],
    queryFn: () => api.goods(id),
    throwOnError: true,                            // 没有数据时的错误一律抛给最近的 ErrorBoundary
  })
  return <Detail goods={goods}/>
}

// 页面组合：分级边界
export function Page({ id }) {
  return (
    <ErrorBoundary fallbackRender={({ error, resetErrorBoundary }) =>
      // 401 不展示错误页：在边界里分流去登录（throwOnError 拦不住「没有数据的错误」）
      error.status === 401 ? <RedirectLogin/> : <ErrorView error={error} retry={resetErrorBoundary}/>}>
      <Suspense fallback={<DetailSkeleton/>}>
        <GoodsSection id={id}/>
      </Suspense>
    </ErrorBoundary>
  )
}
```
