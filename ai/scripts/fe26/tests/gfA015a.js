// fA015 行为断言 —— Agent 工程化 · 前端接入 · 笔试手写
const H = require('../lib/hooks.js');
const { ok, T, load, block, throws, tick } = H;

(async () => {
await T('AGT-980（改动）令牌桶 tryTakeFor 声明为 async', async () => {
  const c = block('AGT-980').code;
  ok(c.includes('async tryTakeFor(n, waitMs)'), 'tryTakeFor 为 async（修前方法内 await 直接 SyntaxError）');
  const { TokenBucket } = load('AGT-980', ['TokenBucket'], {
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2))),
  });
  const b = new TokenBucket(1, 500);
  ok(b.take(1) === true && b.take(1) === false, '容量语义：取空后拒绝');
  const got = await b.tryTakeFor(1, 300);
  ok(got === true, '等待补满后拿到令牌');
  const b2 = new TokenBucket(1, 0.01);
  b2.take(1);
  const got2 = await b2.tryTakeFor(1, 20);
  ok(got2 === false, '时限内补不够则超时返回 false');
});

await T('AGT-984（改动）SSE 服务端/客户端收进行函数', async () => {
  const c = block('AGT-984').code;
  ok(c.includes('async function sseHandler(res, llmStream)'), 'res/llmStream 收进函数（修前顶层引用 res 报 ReferenceError）');
  ok(c.includes('function connectChat(EventSource)'), 'EventSource 客户端同样收进函数');
  const { sseHandler } = load('AGT-984', ['sseHandler'], {
    append: () => {},
  });
  const writes = []; let head = null;
  const res = { writeHead: (code, h) => { head = { code, h }; }, write: (s) => writes.push(s) };
  async function* gen() { yield { t: 'a' }; yield { t: 'b' }; }
  await sseHandler(res, gen());
  ok(head.code === 200 && head.h['Content-Type'] === 'text/event-stream', 'SSE 响应头正确');
  ok(writes.length === 3 && writes[0].includes('"a"') && writes[2].startsWith('event: done'), '逐 chunk 写 delta 并以 done 收尾');
});

await T('AGT-988（改动）输出上限逻辑收进 async 函数', async () => {
  const c = block('AGT-988').code;
  ok(c.includes('async function callLimited(prompt)'), '顶层 await 收进函数（修前 cjs 不支持顶层 await）');
  const { callLimited } = load('AGT-988', ['callLimited'], {
    llm: async () => ({ stop_reason: 'length', finishSafe: false, text: '{"a":' }),
    degradeWithPartial: (t) => ({ degraded: t }),
  });
  const r1 = await callLimited('p');
  ok(r1.degraded === '{"a":', '截断且不可安全解析时走降级');
});

await T('AGT2-003（改动）去抖缓存调用器不再顶层引用未定义 debounce', async () => {
  const c = block('AGT2-003').code;
  ok(c.includes('function debounce(fn, ms)'), '补上 debounce 实现（修前顶层 ReferenceError）');
  const { debounce, keyOf } = load('AGT2-003', ['debounce', 'keyOf'], {
    simpleHash: (s) => s.length,
    route: () => 'fast',
    report: () => {},
    rawAsk: async () => ({ usage: 1 }),
  });
  let n = 0;
  const d = debounce((x) => { n++; return x; }, 10);
  const rs = await Promise.all([d(1), d(2), d(3)]);
  ok(n === 1 && rs.every((v) => v === 3), '同窗口多次调用合并为一次且全部拿到结果');
  ok(keyOf('abc', 'fast') === 'fast:3', 'key = 模型 + prompt hash');
});

await T('AGT2-011（改动）上下文裁剪：tool 必须随宿主 assistant 同保同丢', async () => {
  const c = block('AGT2-011').code;
  ok(c.includes('const units = []'), '按原顺序成组后再从新到旧分配（修前逆序扫描把 tool 全当孤儿）');
  const { clip } = load('AGT2-011', ['clip']);
  const sys = { role: 'system', tokens: 1 };
  const a1 = { role: 'assistant', tokens: 5 };
  const t1 = { role: 'tool', tokens: 20 };
  const r1 = clip([sys, a1, t1], 10);
  ok(r1.kept.length === 1 && r1.kept[0] === sys && r1.dropped.length === 2, 'assistant 放得下但 tool 放不下时成对丢弃');
  const uOld = { role: 'user', tokens: 30 };
  const uNew = { role: 'user', tokens: 5 };
  const r2 = clip([sys, uOld, uNew], 10);
  ok(r2.kept.length === 2 && r2.kept[1] === uNew && r2.dropped[0] === uOld && r2.usedTokens === 6, '最近优先且保持原顺序');
  const a2 = { role: 'assistant', tokens: 3 };
  const t2 = { role: 'tool', tokens: 4 };
  const r3 = clip([sys, uNew, a2, t2], 10);
  ok(r3.kept.length === 3 && r3.usedTokens === 8 && r3.kept.map((m) => m.role).join(',') === 'system,assistant,tool' && r3.dropped[0] === uNew, '助手+工具整组放入、较旧消息让位且顺序不变');
  const msg = await throws(async () => clip([sys, { role: 'user', pinned: true, tokens: 8 }], 5));
  ok(String(msg).includes('超预算'), '必保项超预算抛 RangeError');
  const empty = clip([], 10);
  ok(empty.kept.length === 0 && empty.dropped.length === 0 && empty.usedTokens === 0, '空数组边界');
});

await T('AGT2-012（改动）生成中断控制器：resume 从已收长度续传、失配从头重生成', async () => {
  const c = block('AGT2-012').code;
  ok(c.includes('doRun(text.length)'), 'resume 以当前文本长度为 offset（修前 offset 恒为 0 会清空已收内容）');
  const { createGenTask } = load('AGT2-012', ['createGenTask']);
  const calls = [];
  const task = createGenTask(async ({ payload, offset, signal, onChunk }) => {
    calls.push({ payload, offset });
    if (calls.length === 1) {
      onChunk({ from: 0, chunk: 'abc' });
      await new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    } else {
      onChunk({ from: offset, chunk: 'def' });
    }
  });
  const p1 = task.start({ q: 'x' });
  await tick(5);
  task.stop();
  await p1;
  ok(task.state === 'stopped' && task.text === 'abc', 'stop 保留已收内容并置 stopped');
  await task.resume();
  ok(calls.length === 2 && calls[1].offset === 3 && calls[1].payload && calls[1].payload.q === 'x', 'resume 带 payload 并以已收长度 3 续传');
  ok(task.text === 'abcdef' && task.state === 'done', '续传拼接不重不漏');
  const m1 = await throws(async () => task.resume());
  ok(String(m1).includes('finished'), 'done 后 resume 抛 finished');
  const t2 = createGenTask(() => new Promise(() => {}));
  t2.start({});
  const m2 = await throws(async () => t2.start({}));
  ok(String(m2).includes('busy'), '运行中重复 start 抛 busy');

  let n = 0; const offsets = [];
  const t3 = createGenTask(async ({ offset, signal, onChunk }) => {
    n++; offsets.push(offset);
    if (n === 1) {
      const aborted = new Promise((_, reject) => {
        if (signal.aborted) reject(new Error('aborted'));
        else signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
      onChunk({ from: 0, chunk: 'ab' });
      onChunk({ from: 99, chunk: 'zz' });          // 服务端状态失效
      await aborted;
    } else {
      onChunk({ from: 0, chunk: 'ok' });
    }
  });
  await t3.start({});
  ok(offsets.length === 2 && offsets[1] === 0 && t3.text === 'ok' && t3.state === 'done', 'offset 失配时清空从头重生成并完成');
});

H.done(6);
})();
