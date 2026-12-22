// fA004 行为断言 —— 协议/依赖图/预算/索引/embedding/路由/闸门/双写 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-126（改动）心跳两次未响应判失联', async () => {
  const c = block('AGT-126').code;
  ok(c.includes('--this.missed <= 0'), '递减到 0 才判失联（修前 >= 2 永远不成立）');
  ok(!c.includes('--this.missed >= 2'), '旧条件已清理');
  ok(c.includes('private missed = 2;'), '仍为容忍两次连续超时');
});

await T('AGT-1220（改动）依赖图示例不再双写失效列表', async () => {
  const mod = load('AGT-1220', ['invalidateEvent', 'calls'], {});
  ok(mod.calls.length === 2 && mod.calls[0] === 'order.detail' && mod.calls[1] === 'stats.daily',
    'calls 与注释一致为 [order.detail, stats.daily]（修前同数组兼作 log 导致每项双写）');
  const log = [];
  mod.invalidateEvent({ a: ['on:b'], b: ['on:a'] }, 'a', { invalidate: (p) => log.push(p) });
  ok(log.length === 0, '环依赖经 visited 终止不输出');
  const log2 = [];
  mod.invalidateEvent({ a: ['P1', 'P2'] }, 'a', { invalidate: (p) => log2.push(p) });
  ok(log2.join(',') === 'P1,P2', '普通节点按序失效');
});

await T('AGT-1235（改动）产物 URI 解析与悬空/环检测', async () => {
  const { buildGraph } = load('AGT-1235', ['buildGraph'], {});
  const g = buildGraph([{ id: 'a1' }, { id: 'a2' }], [
    { from: 'a1', to: 'art://t/a2?v=1' },
    { from: 'a2', to: 'art://t/a9?v=1' },
  ]);
  ok(g.dangling.length === 1 && g.dangling[0].from === 'a2', '仅 a2->a9 悬空（修前 index 2 取到 task 段，全部悬空）');
  ok(g.edges.length === 1 && g.edges[0][0] === 'a1' && g.edges[0][1] === 'a2', 'a1->a2 边正确');
  const cyc = buildGraph([{ id: 'a1' }, { id: 'a2' }], [
    { from: 'a1', to: 'art://t/a2?v=1' },
    { from: 'a2', to: 'art://t/a1?v=1' },
  ]);
  ok(Array.isArray(cyc.cycle) && cyc.cycle[0] === 'a1' && cyc.cycle[cyc.cycle.length - 1] === 'a1',
    '引用环给出环路径');
});

await T('AGT-1248（改动）步数预算不超支且按权重分配', async () => {
  const { allocateSteps } = load('AGT-1248', ['allocateSteps'], {});
  const r1 = allocateSteps([{ id: 'c', complexity: 3 }, { id: 'd', complexity: 1 }], 4);
  const sum1 = [...r1.alloc.values()].reduce((s, n) => s + n, 0);
  ok(sum1 <= 4, '总分配不超预算（修前 c3+d2=5 > 4）');
  ok(r1.alloc.get('c') === 2 && r1.alloc.get('d') === 2, '保底 2 步吃满预算时各 2 步');
  const r2 = allocateSteps([{ id: 'a', complexity: 3 }, { id: 'b', complexity: 2 }, { id: 'c', complexity: 1 }], 10);
  ok(r2.alloc.get('a') === 5 && r2.alloc.get('b') === 3 && r2.alloc.get('c') === 2, '保底后余量按 4:2:1 分配（5/3/2）');
  ok([...r2.alloc.values()].reduce((s, n) => s + n, 0) === 10, '余量用净');
  const r3 = allocateSteps([{ id: 'a', complexity: 3 }, { id: 'b', complexity: 1 }], 3);
  ok(r3.trimmed.join(',') === 'b' && r3.alloc.get('a') === 3, '预算不足砍低复杂度');
});

await T('AGT-1257（改动）三态索引更新项浅层优先', async () => {
  const { indexDiff } = load('AGT-1257', ['indexDiff'], {});
  const r = indexDiff(
    { a: '0', 'q/w/e': '0', 'r/s/t': '0', r: '0' },
    { 'q/w/e': '1', a: '1', n: '1' },
  );
  ok(r.updated[0] === 'a' && r.updated[1] === 'q/w/e', 'updated 按深度升序（修前保持 newMap 插入序）');
  ok(r.added.join(',') === 'n' && r.removed.join(',') === 'r/s/t,r', '增删集合正确');
  ok(r.plan[0] === 'r/s/t' && r.plan[1] === 'r', 'plan 先删（深的先删）');
  const depths = r.plan.slice(2).map((p) => p.split('/').length);
  ok(depths.every((d, i) => i === 0 || d >= depths[i - 1]), 'plan 后段浅层先建');
});

await T('AGT-1265（改动）embedBatch 声明为 async 且去重批量', async () => {
  const c = block('AGT-1265').code;
  ok(c.includes('async function embedBatch('), '声明 async（修前 await 在普通函数内 SYNTAX）');
  const { embedBatch } = load('AGT-1265', ['embedBatch'], {});
  const cache = new Map([['a', [1]]]);
  const calls = [];
  const embed = async (list) => { calls.push([...list]); return list.map((t) => [t === 'b' ? 2 : 3]); };
  const res = await embedBatch(['a', 'b', 'a', 'c'], cache, embed);
  ok(calls.length === 1 && calls[0].join(',') === 'b,c', '未命中去重后一次批量调用');
  ok(JSON.stringify(res) === '[[1],[2],[1],[3]]', '结果按原顺序还原');
  ok(cache.get('b')[0] === 2 && cache.get('c')[0] === 3, '结果回填缓存');
  const res2 = await embedBatch(['a', 'b'], cache, embed);
  ok(calls.length === 1 && JSON.stringify(res2) === '[[1],[2]]', '二次全命中不再调用 embed');
});

await T('AGT-1267（改动）中文区段正则正确识别汉字', async () => {
  const { routeLang } = load('AGT-1267', ['routeLang'], {});
  const zh = routeLang('这是中文测试');
  ok(zh.ratios.zh === 1 && zh.lang === 'zh', '纯中文识别为 zh（修前正则缺方括号，zh 恒 0）');
  const mix = routeLang('中文abcd');
  ok(Math.abs(mix.ratios.zh - 0.333) < 1e-9 && mix.lang === 'zh-mixed', '中英混合识别为 zh-mixed');
  ok(routeLang('hello world').lang === 'en', '纯拉丁识别为 en');
  ok(routeLang('こんにちは').lang === 'ja', '假名识别为 ja');
  ok(routeLang('안녕하세요').lang === 'ko', '谚文识别为 ko');
});

await T('AGT-1268（改动）并发闸门 release 后真正唤醒队首', async () => {
  const { makeGate } = load('AGT-1268', ['makeGate'], {});
  const gate = makeGate(2);
  let r1, r2, r3, got3 = false;
  gate.acquire('t').then((r) => { r1 = r; });
  gate.acquire('t').then((r) => { r2 = r; });
  gate.acquire('t').then((r) => { r3 = r; got3 = true; });
  await new Promise((r) => setTimeout(r, 0));
  ok(typeof r1 === 'function' && typeof r2 === 'function' && !got3, '前两个立即执行，第三个排队');
  ok(gate.stats().t.active === 2 && gate.stats().t.queued === 1, 'active=2 queued=1');
  r1();
  await new Promise((r) => setTimeout(r, 0));
  ok(got3 === true, 'release 后队首被唤醒（修前 pump 先自增导致 tryRun 二次入队、永久饥饿）');
  ok(gate.stats().t.active === 2 && gate.stats().t.queued === 0, '唤醒后名额被占用且队列清空');
  r2(); r3();
  await new Promise((r) => setTimeout(r, 0));
  ok(gate.stats().t.active === 0, '全部释放后 active 归零');
  let otherGot = false;
  gate.acquire('other').then(() => { otherGot = true; });
  await new Promise((r) => setTimeout(r, 0));
  ok(otherGot && gate.stats().other.active === 1, '不同 key 互不影响');
});

await T('AGT-1272（改动）展示流节流 + flush 合并', async () => {
  const { dualWriter } = load('AGT-1272', ['dualWriter'], {});
  const realNow = Date.now;
  let t = 1000000;
  Date.now = () => t;
  try {
    const w = dualWriter();
    w.push('abc');
    ok(w.getDisplay() === '', '未达阈值不更新展示（修前 display 立即累加）');
    ok(w.getPersist() === 'abc', '持久化立即原样累积');
    w.push('x'.repeat(20));
    ok(w.getDisplay() === 'abc' + 'x'.repeat(20), '累计 >= 20 字符触发展示');
    w.push('tail');
    ok(w.getDisplay() === 'abc' + 'x'.repeat(20), '未达阈值且未超时保持原展示');
    t += 150;
    w.push('z');
    ok(w.getDisplay() === 'abc' + 'x'.repeat(20) + 'tailz', '距上次刷新 >= 100ms 触发展示');
    const full = 'abc' + 'x'.repeat(20) + 'tailz' + 'end';
    w.push('end');
    w.flush();
    ok(w.getDisplay() === full, 'flush 合并 pending 到展示');
    ok(w.getPersist() === full, 'getPersist 始终等于全量文本');
  } finally {
    Date.now = realNow;
  }
});

H.done(9);
})();
