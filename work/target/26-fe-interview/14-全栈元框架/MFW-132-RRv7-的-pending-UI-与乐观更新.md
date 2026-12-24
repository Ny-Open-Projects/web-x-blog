---
title: [MFW-132] RRv7 里怎么做 pending UI 和乐观更新？
date: 2026-11-18
categories: [全栈元框架]
tags: [前端面试, 面试题, MFW]
type: 面试题
---

## MFW-132：RRv7 里怎么做 pending UI 和乐观更新？
**答**：
- pending UI 原料：`useNavigation()` 给出导航状态与提交的 formData（`navigation.formData`），可精确到「哪个表单在提交」；配合 `useFetcher` 处理局部提交。
- 乐观更新：`useOptimistic`（React 内置）或 RRv7 的 `useAsyncValue` + fetcher 手写，也就是RRv7 文档推荐做法是「fetcher.formData 渲染乐观值 + useOptimistic 包装」。
- 关键区别：乐观值在 **fetcher 进行中**有效，action 失败时自动回落（重新渲染真实数据），无需手写回滚，RRv7 用「数据即真相」的模型替代了手动 rollback。
- 进阶：`useRevalidator` 手动刷新、`shouldRevalidate` 控制哪些 loader 在 mutation 后重跑。

```tsx
import { startTransition, useOptimistic } from 'react';
import { useFetcher, useNavigation } from 'react-router';

function LikeButton({ post }: { post: { id: string; likes: number } }) {
  const fetcher = useFetcher();

  // 「进行中」信号：提交期间 fetcher.formData 存在，action 结束（成功或失败）后自动消失
  const submitting = fetcher.state !== 'idle' && fetcher.formData?.get('postId') === post.id;

  // 乐观值：基座跟着 fetcher 状态走——进行中是 likes + 1，其余时间是真实值。
  // 所以 action 结束、loader 重跑拿到真实数据后会自动回落，不需要手写回滚
  const [optimisticLikes, addOptimistic] = useOptimistic(
    submitting ? post.likes + 1 : post.likes,
    (cur: number, delta: number) => cur + delta,
  );

  function like() {
    // useOptimistic 的更新必须在 transition 里；fetcher.submit 返回 void，不能 await
    startTransition(() => {
      addOptimistic(1); // 点击瞬间先给反馈，fetcher 状态到位后由上面的基座接管
      fetcher.submit(
        { postId: post.id },
        { method: 'post', action: `/posts/${post.id}/like` },
      );
    });
  }

  return (
    <button onClick={like} disabled={submitting}>
      {optimisticLikes} 赞
    </button>
  );
}

// 全局 pending：顶部进度条
function TopBar() {
  const navigation = useNavigation();
  return <div className={navigation.state !== 'idle' ? 'bar active' : 'bar'} />;
}
```
