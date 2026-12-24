---
title: [AGT-006] 如何封装一个带超时和重试的 LLM 客户端？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-006：如何封装一个带超时和重试的 LLM 客户端？
**答**：
- 超时用 `AbortController` + `setTimeout` 实现，LLM 接口慢是常态，裸 fetch 会挂死请求。
- 只重试可恢复错误：429 限流与 5xx；4xx 参数错误重试没有意义。
- 429 优先读 `Retry-After` 响应头，否则用指数退避（2^n 秒）加抖动，避免重试风暴。
- 重试次数有限（一般 3 次），最终失败要把错误抛给上层做用户可见的降级。

```typescript
// 超时 + 指数退避重试的 LLM 客户端
class HttpError extends Error {}   // 状态码错误：其中重试没意义的（4xx）不再重试

async function chatWithRetry(
  messages: ChatMessage[],
  { retries = 3, timeoutMs = 30_000 }: { retries?: number; timeoutMs?: number } = {},
): Promise<string> {
  // 指数退避（2^n 秒）加抖动：实际等待 50%~100%
  const backoff = (attempt: number) => 2 ** attempt * 1000 * (0.5 + Math.random() / 2);
  for (let attempt = 0; ; attempt++) {                   // 首次 + retries 次重试
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let wait = 0;                                        // 本轮失败后要等多久再重试
    try {
      const res = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const retryable = res.status === 429 || res.status >= 500;   // 只重试限流与 5xx
        if (!retryable || attempt >= retries) throw new HttpError(`HTTP ${res.status}`);
        // 429 优先读 Retry-After（秒），解析不出来或普通 5xx 走退避
        const retryAfter = Number(res.headers.get('retry-after')) * 1000;
        wait = Math.min(retryAfter || backoff(attempt), 30_000);
      } else {
        const data = await res.json();
        return data.choices[0].message.content as string;
      }
    } catch (err) {
      if (err instanceof HttpError || attempt >= retries) throw err;   // 走到这里的才是网络错误、超时
      wait = backoff(attempt);
    } finally {
      clearTimeout(timer);
    }
    await new Promise((r) => setTimeout(r, wait));
  }
}
```
