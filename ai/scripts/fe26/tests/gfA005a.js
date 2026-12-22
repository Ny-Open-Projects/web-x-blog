// fA005 行为断言 —— 看门狗 / diff / checkpoint / 权限过滤 / 提示词组合 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

// 通用 zod 链式桩：任意属性访问/调用都返回自身
const zAny = new Proxy(function () {}, {
  get: () => zAny,
  apply: () => zAny,
});
const zodReq = (n) => {
  if (n === 'zod') return zAny;
  throw new Error('EXT_DEP: ' + n);
};

(async () => {
await T('AGT-137（改动）checkpoint 从首个未成功步骤恢复', async () => {
  const c = block('AGT-137').code;
  ok(c.includes('doneByIndex') && c.includes('while (doneByIndex.get(start)?.status === \'done\')'),
    '按 stepIndex 连续成功前缀计算起点（修前用 done.length，失败步被跳过）');
  const { runWithCheckpoint } = load('AGT-137', ['runWithCheckpoint'], { require: zodReq });
  const db = new Map([
    ['r1:0', { runId: 'r1', stepIndex: 0, kind: 'llm', request: null, result: 'r0', status: 'done', ts: 1 }],
    ['r1:1', { runId: 'r1', stepIndex: 1, kind: 'llm', request: null, result: null, status: 'failed', ts: 2 }],
  ]);
  const store = {
    load: async () => [...db.values()].sort((a, b) => a.stepIndex - b.stepIndex),
    save: async (r) => { db.set(`${r.runId}:${r.stepIndex}`, r); },
  };
  const ran = [];
  const plan = [0, 1, 2].map((i) => ({
    kind: 'llm', input: i,
    run: async (inp) => { ran.push(inp); return 'r' + inp; },
  }));
  const results = await runWithCheckpoint('r1', plan, store);
  ok(ran.join(',') === '1,2', '失败步骤 1 被重放，随后继续步骤 2');
  ok(JSON.stringify(results) === '["r0","r1","r2"]', '结果序列完整且按步骤顺序');
  ok(db.get('r1:1').status === 'done', '失败记录被成功结果覆盖');
});

await T('AGT-142（改动）密级入库写数值 rank 并按 rank 过滤', async () => {
  const c = block('AGT-142').code;
  ok(c.includes('levelRank: LEVEL_ORDER[doc.level]'), '入库 metadata 写入可比较的数值密级');
  ok(c.includes('levelRank: { $lte: LEVEL_ORDER[acl.clearances] }'), '过滤条件比较 levelRank（修前 metadata 是字符串 level 却用数值 $lte 比较）');
  ok(!c.includes('level: { $lte:'), '旧的类型不一致过滤条件已清理');
  const mod = load('AGT-142', ['indexDoc', 'authorizedSearch'], { require: zodReq });
  ok(typeof mod.indexDoc === 'function' && typeof mod.authorizedSearch === 'function', '模块可加载并导出两个入口');
});

await T('AGT-193（改动）include 子资产继承外层变量', async () => {
  const c = block('AGT-193').code;
  ok(c.includes('this.render(inc, vars)'), 'includes 渲染透传 vars（修前传空对象导致子模板必缺变量）');
  const { PromptRegistry } = load('AGT-193', ['PromptRegistry'], { require: zodReq });
  const base = { version: '1', taskTags: [], models: [], variables: ['input'], deprecated: false, evalRef: { suite: 's', passRate: 1, lastRunAt: 0 } };
  const reg = new PromptRegistry(new Map([
    ['child', { ...base, id: 'child', includes: [] }],
    ['parent', { ...base, id: 'parent', includes: ['child'] }],
  ]));
  const out = await reg.render('parent', { input: 'hello' });
  ok(out.includes('hello') && !out.includes('{{input}}'), '父子模板的变量都被替换');
});

await T('AGT-1273（改动）超时回收 partial 并记录 late', async () => {
  const c = block('AGT-1273').code;
  ok(c.includes('lastPartial'), 'report 缓存最近 partial 而不是直接调用 onTimeout');
  const { withWatchdog } = load('AGT-1273', ['withWatchdog'], {});
  const calls = [];
  const fn = (report) => new Promise((res) => {
    report('p-1'); report('p-2');
    setTimeout(() => { report('p-3'); res('late-result'); }, 40);
  });
  const r = await withWatchdog(fn, 10, (p) => { calls.push(p); return { recovered: p }; });
  ok(r.status === 'timeout', '超时返回 timeout');
  ok(r.result && r.result.recovered === 'p-2', 'result 为 onTimeout 回收的 partial（修前恒为 null）');
  ok(calls.length === 1 && calls[0] === 'p-2', 'onTimeout 仅在超时触发一次（修前每次 report 都调）');
  ok(r.late === false, '超时返回时 late 尚未置位');
  await new Promise((res) => setTimeout(res, 60));
  ok(r.late === true, 'fn 晚到完成后记录 late:true（结果仍丢弃）');
  let timeoutCalls = 0;
  const okr = await withWatchdog(async (report) => { report('x'); return 42; }, 50, () => { timeoutCalls++; return null; });
  ok(okr.status === 'ok' && okr.result === 42 && okr.late === false && timeoutCalls === 0, '未超时正常返回且不触发 onTimeout');
});

await T('AGT-1278（改动）diffOutputs 按行集合去重统计', async () => {
  const c = block('AGT-1278').code;
  ok(c.includes('[...sa].filter'), 'same/aOnly/bOnly 基于 Set 计算（修前按原数组 filter 重复行会重复计数）');
  const { diffOutputs } = load('AGT-1278', ['diffOutputs'], {});
  const r = diffOutputs('a\na\nb', 'a\nc');
  ok(r.stats.same === 1 && r.stats.aOnly === 1 && r.stats.bOnly === 1, '重复行 a 只计一次');
  ok(r.similarity === 0.5, '相似度 = 1 / max(2,2) = 0.5（修前 2/3）');
  ok(r.firstDiverge === 2, '首个分歧在第 2 行');
  const r2 = diffOutputs('x \n y', 'x\ny');
  ok(r2.similarity === 1 && r2.firstDiverge === null, 'trim 后完全相同');
});

H.done(5);
})();
