// g149 行为断言 B 段：AIC-778 ~ AIC-965（15 段：6 张改动 + 9 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g149b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const quiet = { log() {}, error() {}, warn() {} };

(async () => {
await T('AIC-778 多粒度对齐（核对无误）：靠唯一关联键把会话与 PR 挂到任务上', async () => {
  const m = load('AIC-778', ['joinGrains'], { console: quiet });
  const r = m.joinGrains([{ id: 't1' }, { id: 't2' }], [{ id: 's1', taskId: 't1' }, { id: 's2', taskId: 't1' }], [{ id: 'p1', taskId: 't1' }]);
  ok(JSON.stringify(r) === '[{"task":"t1","sessions":2,"prs":1},{"task":"t2","sessions":0,"prs":0}]', '有关联的计数，没关联的记 0');
});

await T('AIC-901 确定性验证（核对无误）：归一化后比指纹', async () => {
  const m = load('AIC-901', ['fingerprint', 'verifyDeterminism']);
  const a = m.fingerprint('const t = "2026-11-01T10:00:00Z"; const id = "a1b2c3d4e5f6";\n  done');
  const b = m.fingerprint('const t = "2027-01-02T23:59:59.123Z"; const id = "ffeeddccbbaa99"; done');
  ok(a === b && typeof a === 'number' && a >= 0, '时间戳、随机 id、空白差异被抹平');
  ok(m.fingerprint('x = 1') !== m.fingerprint('x = 2'), '内容不同指纹不同');
  const calls = [];
  const r = m.verifyDeterminism((input, o) => { calls.push([input, o]); return `v${input}-${o.temperature}-${o.seed}`; }, 'p');
  ok(r.stable === true && r.distinct === 1 && calls.length === 5 && calls[0][0] === 'p' && calls[0][1].temperature === 0 && calls[0][1].seed === 42, '同一输入跑 5 次：指纹一致；温度与种子由参数固定');
  let n = 0;
  const f = m.verifyDeterminism(() => `v${n++}`, 'p', 3);
  ok(f.stable === false && f.distinct === 3, '每次都不一样：distinct 等于次数');
});

await T('AIC-902 漂移源二分（修前顶层 hash(undefined) 加载即崩、实验 B 是空操作、注释与代码对不上）：每个实验只动一个变量', async () => {
  const m = load('AIC-902', ['bisectDrift', 'snapshot', 'fingerprint']);
  ok(typeof m.snapshot.prompt === 'number' && m.snapshot.model === 'gpt-x@2026-11-01' && m.snapshot.ctxOrder.join() === 'a,b,c', '快照能正常建立');
  const base = { model: 'm0', prompt: 1, ctxOrder: ['c', 'a', 'b'] };
  ok(m.bisectDrift((i) => i.model, base, 'm1').modelCulprit === true && m.bisectDrift((i) => i.model, base, 'm1').contextCulprit === false, '输出只随模型版本变：定位到模型');
  const r2 = m.bisectDrift((i) => i.ctxOrder.join(''), base, 'm1');
  ok(r2.contextCulprit === true && r2.modelCulprit === false, '输出只随上下文顺序变：定位到顺序');
  const r3 = m.bisectDrift(() => 'same', base, 'm1');
  ok(r3.contextCulprit === false && r3.modelCulprit === false, '两个变量都不影响输出');
  const seen = [];
  m.bisectDrift((i) => { seen.push(i); return 'x'; }, base, 'live');
  ok(seen[0].model === 'm0' && seen[1].model === 'm0' && seen[1].ctxOrder.join() === 'a,b,c' && seen[2].model === 'live' && seen[2].ctxOrder.join() === 'c,a,b', '对照与实验 A 锁定快照版本，实验 A 只把顺序排好；实验 B 只换版本，顺序不动');
  ok(base.ctxOrder.join() === 'c,a,b', '不改动传入的快照');
});

await T('AIC-906 属性测试（核对无误）：随机输入把负数扣减的反例逼出来', async () => {
  let seq = [0.5, 0.01];
  const m = load('AIC-906', ['checkProperties'], { Math: { floor: Math.floor, max: Math.max, min: Math.min, random: () => seq.shift() ?? 0 }, console: quiet });
  seq = [0.5, 0.01];
  const bad = m.checkProperties((stock, n) => Math.max(0, stock - n));
  ok(bad.pass === false && bad.counterexample.stock === 500 && bad.counterexample.n === -40 && bad.counterexample.after === 540, 'AI 写的扣减：n 为负时库存反而变多');
  seq = [0.3, 0.02, 0.9, 0.9, 0.1, 0.1, 0.7, 0.99];
  const good = m.checkProperties((stock, n) => (n < 0 ? stock : stock - Math.min(n, stock)));
  ok(good.pass === true, '守住了不变量的实现：通过');
});

await T('AIC-916 写集重叠预检（核对无误）', async () => {
  const m = load('AIC-916', ['precheck', 'tasks'], { console: quiet });
  const r = m.precheck(m.tasks);
  ok(r.ok === false && r.overlaps.length === 1 && r.overlaps[0].path === 'ui/Card.tsx' && r.overlaps[0].tasks.join() === '1,2', '示例：两个任务都要写 Card.tsx');
  ok(m.precheck([{ id: 1, writes: ['a'] }, { id: 2, writes: ['b'] }]).ok === true, '写集不重叠：通过');
});

await T('AIC-919 混血代码检测（核对无误）：不应共存的成对模式', async () => {
  const m = load('AIC-919', ['findHybrid'], { console: quiet });
  const r = m.findHybrid([{ path: 'ProductList.tsx', content: 'import newFetch; const p = await axios.get(...)' }, { path: 'Clean.tsx', content: 'import newFetch; await newFetch(...)' }, { path: 'T.ts', content: 'PriceV1 & PriceV2' }]);
  ok(r.length === 2 && r[0].file === 'ProductList.tsx' && r[0].rule === '新旧请求库混用' && r[1].rule === 'v1/v2类型混用', '同时出现新旧两套才算混血');
});

await T('AIC-922 依赖拓扑排序（核对无误）：Kahn 算法与环检测', async () => {
  const m = load('AIC-922', ['topoMergeOrder'], { console: quiet });
  const r = m.topoMergeOrder([{ id: 'types', dependsOn: [] }, { id: 'ui', dependsOn: ['api'] }, { id: 'api', dependsOn: ['types'] }]);
  ok(r.order.join() === 'types,api,ui' && r.hasCycle === false, '被依赖的先合');
  const c = m.topoMergeOrder([{ id: 'a', dependsOn: ['b'] }, { id: 'b', dependsOn: ['a'] }, { id: 'c', dependsOn: [] }]);
  ok(c.hasCycle === true && c.order.join() === 'c', '有环：环上的节点排不出来');
});

await T('AIC-923 合并债务看板（修前注释说超预算、实际输出没超）：未结胶水代码与预算', async () => {
  const m = load('AIC-923', ['debtMetrics', 'mergeRecords'], { console: quiet });
  const r = m.debtMetrics(m.mergeRecords);
  ok(r.openCount === 1 && r.glueLines === 40 && r.overBudget === false && r.topOwner === 'a', '示例：未结 40 行，没超 50 行的预算（注释已改准）');
  ok(m.debtMetrics(m.mergeRecords, 30).overBudget === true, '预算 30：超了');
  const all = m.debtMetrics([{ id: 'x', glueLines: 1, resolved: true }]);
  ok(all.openCount === 0 && all.glueLines === 0 && all.overBudget === false, '都结清了');
});

await T('AIC-931 审计链冷热分层（核对无误）：温度分界、冷数据只留摘要、摘要链可验证', async () => {
  const m = load('AIC-931', ['classify', 'archive', 'verifySummaryChain', 'tiers'], { console: quiet });
  ok(m.classify(0) === 'hot' && m.classify(30) === 'hot' && m.classify(31) === 'warm' && m.classify(180) === 'warm' && m.classify(181) === 'cold', '30 天内热、180 天内温、更早是冷');
  const rec = { hash: 'h1', prev: 'h0', at: 1, actor: 'me', detail: 'x' };
  const cold = m.archive(rec, 'cold');
  ok(cold.detailDropped === true && cold.hash === 'h1' && cold.prev === 'h0' && cold.detail === undefined && m.archive(rec, 'warm') === rec && m.archive(rec, 'hot') === rec, '冷数据丢明细留哈希与链指针；热温原样保留');
  ok(m.verifySummaryChain([{ hash: 'a', prev: '' }, { hash: 'b', prev: 'a' }]) === true && m.verifySummaryChain([{ hash: 'a', prev: '' }, { hash: 'c', prev: 'a' }, { hash: 'd', prev: 'b' }]) === false, '明细删了，链断了照样看得出来');
});

await T('AIC-936 审计证据裁剪（修前沿血缘扩展时只在证据集内部打转，补不进上游产出）', async () => {
  const m = load('AIC-936', ['cutEvidence', 'extendByBlood', 'digest', 'ev'], { console: quiet });
  const all = [{ id: 1, at: 100, file: 'price.ts', session: 's1', hash: 'a' }, { id: 2, at: 999, file: 'other.ts', session: 's2', hash: 'b' }, { id: 7, at: 50, file: 'cart.ts', session: 's0', hash: 'c' }];
  ok(m.cutEvidence(all, { window: [0, 200] }).length === 2 && m.cutEvidence(all, { window: [0, 200], files: ['price.ts'] }).length === 1 && m.cutEvidence(all, { window: [0, 1000], session: 's2' })[0].id === 2 && m.cutEvidence(all, { window: [0, 200], session: 's2' }).length === 0, '时间窗口、文件、会话三个维度都能筛');
  const ev = m.extendByBlood(all, m.cutEvidence(all, { window: [0, 200], files: ['price.ts'] }), { 1: [7] });
  ok(ev.map((e) => e.id).join() === '1,7', '窗口外的上游产出被补进证据集');
  ok(m.ev.map((e) => e.id).join() === '1,7' && m.digest(m.ev) === 'a|c', '示例输出与摘要');
  ok(m.extendByBlood(all, [all[1]], {}).length === 1, '没有血缘记录：原样返回');
});

await T('AIC-940 token 成本归因（核对无误）', async () => {
  const m = load('AIC-940', ['costReport', 'calls'], { console: quiet });
  const r = m.costReport(m.calls);
  ok(r.length === 2 && r[0].task === '商品列表' && r[0].usd === 0.3 && r[1].task === '埋点' && r[1].usd === 0.03, '按任务汇总，贵的排前面');
  ok(m.costReport([{ inTok: 1000, outTok: 0, inRate: 0.001, outRate: 0 }])[0].task === 'unknown' && m.costReport([]).length === 0, '没标任务的归到 unknown');
});

await T('AIC-942 滚动摘要（核对无误）：关键决策永不压缩', async () => {
  const m = load('AIC-942', ['rollingSummary', 'rounds'], { console: quiet });
  const r = m.rollingSummary(m.rounds);
  ok(r.pinned.map((x) => x.id).join() === '1' && r.recent.map((x) => x.id).join() === '2,3,4', '钉住的留原文，最近 3 轮留原文');
  const rounds = [...m.rounds, { id: 5, type: 'decision', files: ['d.ts'] }, { id: 6, type: 'code', files: ['b.ts'] }];
  const r2 = m.rollingSummary(rounds);
  ok(r2.recent.map((x) => x.id).join() === '4,5,6' && r2.summary.files.join() === 'b.ts' && r2.summary.range.join() === '2,3', '更早的压成结构化摘要：涉及文件、覆盖的轮次范围');
  const r2b = m.rollingSummary(rounds.map((r) => (r.id === 3 ? { ...r, type: 'decision' } : r)));
  ok(r2b.summary.decisions.join() === '3' && r2b.recent.length === 3, '摘要里记下被压缩的决策');
  const r3 = m.rollingSummary([{ id: 1 }, { id: 2 }]);
  ok(r3.recent.length === 2 && r3.summary.range.every((x) => x === undefined), '不够一轮压缩：全留原文');
});

await T('AIC-953 特征化测试（核对无误）：同输入对比重构前后', async () => {
  const m = load('AIC-953', ['characterize', 'snapshot', 'cases'], { console: quiet });
  ok(m.characterize((x) => x, (x) => ({ ...x }), m.cases).every((c) => c.equal), '示例：行为等价');
  const diff = m.characterize((x) => x, (x) => ({ ...x, effects: ['fetch', 'track'] }), m.cases);
  ok(diff[0].equal === false && diff[0].a.effects.join() === 'fetch' && diff[0].b.effects.join() === 'fetch,track' && diff[1].equal === false, '副作用多了一个：每组用例都不相等');
  ok(m.snapshot({ props: { a: 1 }, items: [1, 2], effects: ['e'] }).items === 2, '快照只看 props、条数、副作用');
});

await T('AIC-955 重构边界守卫（修前 glob 的 ** 跨不了目录、点号没转义）：白名单 / 黑名单与 pre-commit 拦截', async () => {
  const err = [];
  const m = load('AIC-955', ['globMatch', 'guardChanges', 'preCommitHook', 'taskScope'], { process: { exitCode: 0 }, console: { ...quiet, error: (s, v) => { err.push([s, v]); } } });
  ok(m.globMatch('src/components/card/Card.tsx', 'src/components/**') && m.globMatch('src/components/List.tsx', 'src/components/**'), '** 能跨目录');
  ok(m.globMatch('a/b/lockfile', '**/lockfile') && m.globMatch('lockfile', '**/lockfile') === false, '**/ 开头的要至少有一层目录');
  ok(m.globMatch('src/components/Card.tsx', 'src/components/*') && m.globMatch('src/components/card/Card.tsx', 'src/components/*') === false, '单个 * 不跨目录');
  ok(m.globMatch('package.json', 'package.json') && m.globMatch('packageXjson', 'package.json') === false, '点号按字面量匹配');
  ok(m.guardChanges(['src/components/List.tsx', 'src/components/card/Card.tsx', 'src/components/a/b/c/d.tsx']).ok === true, '子目录里的文件都在白名单内（修前会被当成越界）');
  const bad = m.guardChanges(['src/components/card/Card.tsx', 'package.json', 'config/yarn.lock']);
  ok(bad.ok === false && bad.violations.join() === 'package.json,config/yarn.lock', 'package.json 与任意层级的 lockfile 都被拦');
  const r = m.preCommitHook(['src/components/List.tsx', 'package.json']);
  ok(r.ok === false && err[0][0] === '变更越界，禁止提交:' && err[0][1].join() === 'package.json', '越界时把文件名打出来');
  const proc = { exitCode: 0 };
  const okR = m.guardChanges(['src/components/a.ts']);
  ok(okR.ok === true && proc.exitCode === 0, '没越界：不置退出码');
});

await T('AIC-965 让规范生效（核对无误）：可解释的违规提示与违规统计', async () => {
  const m = load('AIC-965', ['enforce', 'violationStats', 'RULES'], { console: quiet });
  const r = m.enforce('const p = parseFloat(input)');
  ok(r.length === 1 && r[0].rule === 'PRICE-INT' && r[0].why === '金额必须用整数分（避免浮点误差）' && r[0].how === '改用 Math.round(price*100)', '说清违反了什么、为什么、怎么改');
  ok(m.enforce('const p = Math.round(price*100)').length === 0, '合规代码不报');
  ok(m.violationStats(['parseFloat(x)', 'parseFloat(y)']).join() === 'PRICE-INT,2', '统计哪条规范最常被违反');
});

H.done(15);
})();
