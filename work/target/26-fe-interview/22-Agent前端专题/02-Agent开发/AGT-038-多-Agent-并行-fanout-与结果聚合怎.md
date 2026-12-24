---
title: [AGT-038] 多 Agent 并行 fan-out 与结果聚合怎么实现？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-038：多 Agent 并行 fan-out 与结果聚合怎么实现？
**答**：
- fan-out：把同一问题同时交给多个专家 Agent 并行处理，用 `Promise.allSettled` 保证单个失败不拖垮整体。
- 聚合：把各专家结果交给汇总模型去重、取舍、综合，输出统一结论并注明采纳来源。
- 适用场景：多视角评审（架构/成本/运维）、多方案生成后择优、投票式判断。
- 控制并发数（信号量）避免同时打爆 LLM 限流；每个分支独立超时。

```typescript
// 并行 fan-out：多专家同时分析，汇总模型聚合裁决
interface ExpertResult {
  expert: string;
  ok: boolean;
  answer: string;
}

// 并发信号量：同时在跑的专家数不超过 limit，避免同时打爆 LLM 限流
class Semaphore {
  private active = 0;
  private waiting: Array<() => void> = [];
  constructor(private limit: number) {}
  async acquire(): Promise<void> {
    if (this.active < this.limit) { this.active++; return; }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
    // 名额已由 release 直接移交给本等待者，active 不再变化（避免名额被后来者抢走）
  }
  release(): void {
    const next = this.waiting.shift();
    if (next) next();                    // 直接把名额移交给下一个等待者
    else this.active--;
  }
}

async function fanOut(
  question: string,
  experts: Array<{ name: string; run: (q: string) => Promise<string> }>,
  { concurrency = 3, timeoutMs = 30_000 } = {},
): Promise<string> {
  const sem = new Semaphore(concurrency);
  const settled = await Promise.allSettled(
    experts.map((e) => (async () => {
      await sem.acquire();
      try {
        // 每个分支独立超时：某个专家卡死不影响其它专家
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            e.run(question),
            new Promise<never>((_, rej) => {
              timer = setTimeout(() => rej(new Error('专家执行超时')), timeoutMs);
            }),
          ]);
        } finally { clearTimeout(timer); }
      } finally { sem.release(); }
    })()),
  );

  const results: ExpertResult[] = experts.map((e, i) => {
    const s = settled[i];
    return s.status === 'fulfilled'
      ? { expert: e.name, ok: true, answer: s.value }
      // 失败原因取 message：直接把 Error 对象 String() 会带上 "Error: " 前缀，喂给模型是噪声
      : { expert: e.name, ok: false, answer: s.reason?.message ?? String(s.reason) };
  });

  return llmComplete(
    '多位专家对同一问题给出了意见，请去重、取舍后给出综合结论，并注明采纳了谁的观点。\n' +
    results.map((r) => `【${r.expert}】${r.ok ? r.answer : `执行失败：${r.answer}`}`).join('\n\n'),
  );
}

// 用法：三个视角并行评审
const verdict = await fanOut('这个系统该不该拆微服务', [
  { name: '架构专家', run: (q) => agentLoop(q) },
  { name: '成本专家', run: (q) => llmComplete(`从成本角度分析：${q}`) },
  { name: '运维专家', run: (q) => llmComplete(`从运维复杂度角度分析：${q}`) },
]);
```

