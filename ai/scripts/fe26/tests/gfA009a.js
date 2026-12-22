// fA009 行为断言 —— 笔试题实现类真错修复（合帧器/总结器/同步/调度/熔断/事实库/SDK/资源守卫/Canary/灰度/分享/表单）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-423（改动）pause 后不再排帧，resume 再续', async () => {
  const c = block('AGT-423').code;
  ok(c.includes('paused = false') && c.includes('if (paused || rafId != null) return'), 'pause 状态拦住 schedule（修前暂停后新 push 又立刻排帧）');
  let rafCb = null, rafCalls = 0, rafId = 0, cancelled = 0;
  const frames = [], errors = [];
  const { createStreamRenderer } = load('AGT-423', ['createStreamRenderer'], {
    requestAnimationFrame: (cb) => { rafCalls++; rafCb = cb; return ++rafId; },
    cancelAnimationFrame: () => { cancelled++; },
    setTimeout: () => 1, clearTimeout: () => {},
  });
  const r = createStreamRenderer({ onFrame: (t) => frames.push(t), onError: (e) => errors.push(e) });
  r.push({ seq: 0, type: 'delta', payload: 'a' });
  ok(rafCalls === 1, '首个连续事件排帧一次');
  r.pause();
  r.push({ seq: 1, type: 'delta', payload: 'b' });
  ok(rafCalls === 1 && cancelled === 1, '暂停期间新事件不排帧（修前会再 requestAnimationFrame）');
  r.resume();
  ok(rafCalls === 2, 'resume 后恢复排帧');
  const cb = rafCb; rafCb = null; cb();
  ok(frames.join('|') === 'ab', '恢复后一次性合帧输出 a+b');
});

await T('AGT-426（改动）splitByHeading 标题块起始偏移准确', async () => {
  const c = block('AGT-426').code;
  ok(c.includes('m.index + 1') && c.includes('starts[i + 1]'), '用正则匹配位置计算每块起始偏移（修前 split 丢换行导致偏移逐块缩短）');
  const { splitByHeading } = load('AGT-426', ['splitByHeading'], {
    tok: (s) => s.length, firstLine: (s) => s.split('\n')[0],
  });
  const text = '# A\nxxxx\n## B\nyy\n### C\nzz';
  const secs = splitByHeading(text, 1);
  ok(secs.length === 3, '按标题切成 3 段');
  ok(secs[0].start === 0 && secs[1].start === 9 && secs[2].start === 17, '各段起始偏移等于原文真实下标（修前为 0/8/15）');
  secs.forEach((s) => ok(text.slice(s.start, s.start + s.text.length) === s.text, `段 ${s.title} 偏移可回查原文`));
});

await T('AGT-446（改动）MultiTabSync 初始化 tabId 且能从其他页收消息', async () => {
  const c = block('AGT-446').code;
  ok(c.includes('this.tabId = tabId ?? uid()'), '构造时生成/接收 tabId（修前 undefined，from===tabId 把跨页消息全当自己丢掉了）');
  let uidN = 0;
  const applied = [];
  const posts = [];
  const stubs = {
    uid: () => 'id' + (++uidN),
    applyOptimistic: () => {}, revertOptimistic: () => {},
    applyRemote: (change, from) => applied.push([change, from]),
    confirmPending: () => {},
  };
  const { MultiTabSync } = load('AGT-446', ['MultiTabSync'], stubs);
  const bc = { postMessage: (m) => posts.push(m) };
  const server = { append: async () => ({ seq: 7 }), after: async () => ({ events: [], latest: 7 }) };
  const A = new MultiTabSync({ convId: 'c1', bc, server });
  const B = new MultiTabSync({ convId: 'c1', bc, server });
  ok(typeof A.tabId === 'string' && A.tabId !== B.tabId, '两个标签页获得不同 tabId');
  await B.localChange('hello');
  const msg = posts.find((m) => m.type === 'change');
  ok(msg && typeof msg.from === 'string', '广播消息携带 from');
  A.onMessage(msg);
  ok(applied.length === 1 && applied[0][0] === 'hello', 'A 收到 B 的变更并应用（修前 from undefined 被当成自己而忽略）');
  A.onMessage(msg); // from 等于 B 而非 A → 仍应用（无自收环）
  ok(applied.length === 2, 'A 不会自回收听自己没发过的消息（from 与自身不同）');
});

await T('AGT-449（改动）SchedulerAgent 保存 maxConcurrent 并生效', async () => {
  const c = block('AGT-449').code;
  ok(c.includes('this.maxConcurrent = maxConcurrent'), '构造器赋值 maxConcurrent（修前 undefined，并发上限恒不触发）');
  const { SchedulerAgent } = load('AGT-449', ['SchedulerAgent'], {
    lock: { try: async () => true }, periodKey: () => 'k', TASK_CAP: 100,
  });
  const s = new SchedulerAgent({ maxConcurrent: 1 });
  ok(s.maxConcurrent === 1, '实例可读到并发上限');
  const job = (id) => ({ id, check: async () => ({ changed: false }), deep: async () => null, notify: async () => {} });
  const p1 = s.fire(job('j1'), 0);
  const p2 = s.fire(job('j2'), 0);
  ok(s.queue.length === 1, '超出上限的任务进入排队（修前会直接并发执行）');
  await Promise.all([p1, p2]);
});

await T('AGT-455（改动）错误率阈值生效、半开探测失败重新熔断', async () => {
  const c = block('AGT-455').code;
  ok(c.includes('rate >= this.cfg.errThreshold'), '按错误率熔断（修前 errThreshold 配置了却只用绝对错误数 5）');
  ok(c.includes("s.state !== 'half_open'") && c.includes("s.state === 'half_open'"), '半开状态有专门探测门限与失败重熔断');
  let now = 1000; Date.now = () => now;
  const timers = []; const switches = [];
  const stub = {
    recordSwitch: (id, ev) => switches.push(id + ':' + ev),
    fallbackCache: () => 'cache',
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
  };
  const { ProviderRouter } = load('AGT-455', ['ProviderRouter'], stub);
  const failing = { id: 'p1', call: async () => { throw new Error('x'); } };
  const r1 = new ProviderRouter({ providers: [failing], errThreshold: 2, windowMs: 60000 });
  for (let i = 0; i < 6; i++) await r1.call({});
  ok(r1.stats.get('p1').state === 'closed', '错误率 1.0 未达阈值 2 不熔断（修前第 5 次错误即 open）');

  const r2 = new ProviderRouter({ providers: [failing], errThreshold: 0.5, halfOpenQps: 1 });
  for (let i = 0; i < 5; i++) await r2.call({});
  ok(r2.stats.get('p1').state === 'open' && timers.length === 1, '连续失败达 5 且错误率 >=0.5 → open 并安排半开探测');
  timers[0]();
  ok(r2.stats.get('p1').state === 'half_open', '窗口到期转 half_open');
  await r2.call({});
  ok(r2.stats.get('p1').state === 'open', '半开探测失败重新熔断（修前 half_open 无门限、失败后仍停在 half_open）');
});

await T('AGT-461（改动）retract 是类方法并按事实自身维度广播', async () => {
  const c = block('AGT-461').code;
  ok(/^\s{2}async retract\(id\)/m.test(c), 'retract 为类方法（修前写在 write 里，首次写入前不存在且闭包最后一次 write 的 dim）');
  const { SharedFacts } = load('AGT-461', ['SharedFacts'], {
    uid: (() => { let n = 0; return () => 'f' + (++n); })(),
    contradicts: () => false,
  });
  const db = new SharedFacts();
  ok(typeof db.retract === 'function', '实例化后就有 retract 方法');
  const evs = [];
  db.subscribe('price', (e) => evs.push(e));
  const verify = async () => ({ score: 0.9 });
  const a = await db.write({ text: '价格 10', dim: 'price', by: 'a1', evidence: [{ src: 's' }] }, { verify });
  await db.write({ text: '库存 5', dim: 'stock', by: 'a2', evidence: [{ factId: a.fact.id }] }, { verify });
  const res = await db.retract(a.fact.id);
  ok(res.retracted && JSON.stringify(res.review) === JSON.stringify(['f2']), '撤回返回依赖它的下游事实清单');
  ok(evs.some((e) => e.type === 'retracted' && e.id === a.fact.id), 'price 维度订阅者收到撤回通知（修前按最后一次 write 的 stock 维度发）');
  ok(db.get('x', { dim: 'price' }).length === 0, '事实已删除');
  ok((await db.retract('none')).retracted === false, '撤回不存在的事实安全返回');
});

await T('AGT-497（改动）AgentSDK 补上 off 退订方法', async () => {
  const c = block('AGT-497').code;
  ok(c.includes('off(type, fn)'), '实现 off（修前 on 返回的退订函数调 this.off 会抛 TypeError）');
  const { AgentSDK } = load('AGT-497', ['AgentSDK'], {});
  const sdk = new AgentSDK({ convId: 'c', transport: {} });
  let n = 0; const fn = () => n++;
  const off = sdk.on('delta', fn);
  sdk.emit('delta', 1);
  const err = await H.throws(async () => off());
  sdk.emit('delta', 2);
  ok(err === '', '退订调用不抛异常（修前 this.off is not a function）');
  ok(n === 1 && sdk.handlers.get('delta').length === 0, '退订后不再收到事件');
  sdk.on('delta', fn); sdk.on('delta', fn);
  sdk.emit('delta', 3);
  ok(n === 3, '相同 handler 可多次订阅并按次触发');
});

await T('AGT-499（改动）ResourceGuard 初始化 running、释放幂等', async () => {
  const c = block('AGT-499').code;
  ok(c.includes('this.running = new Set()') && c.includes('let released = false'), '初始化活跃任务集合 + 释放幂等标记（修前 alive() 访问未定义的 this.running，disposer 可重复 release）');
  const { ResourceGuard } = load('AGT-499', ['ResourceGuard'], {
    setInterval: () => 1, clearInterval: () => {}, alert: () => {},
  });
  const g = new ResourceGuard({ leakMs: 1000 });
  ok(g.running instanceof Set, 'running 已初始化');
  let rel = 0;
  const d = g.register('t1', 'timer', {}, () => rel++);
  d(); d();
  ok(rel === 1, '手动释放重复调用只释放一次');
  g.startTask('t1');
  ok(g.alive('t1') === true, '活跃任务判定可用（修前 TypeError）');
  g.register('t1', 'listener', {}, () => rel++);
  const res = await g.endTask('t1');
  ok(res.released === 1 && g.alive('t1') === false && rel === 2, 'endTask 统一回收并移出活跃集合');
  ok(g.resources.has('t1') === false, '任务资源表已清理');
});

await T('AGT-500（改动）Canary 的 good/bad 按连续窗口计数', async () => {
  const c = block('AGT-500').code;
  ok(c.includes('this.bad = 0') && c.includes('this.good = 0'), '单窗口失败/达标会打断对方连续计数（修前只累加不重置）');
  const trafficSets = []; let alerts = 0;
  const { Canary } = load('AGT-500', ['Canary'], {
    traffic: { set: async (k, v) => trafficSets.push([k, v]) },
    alert: async () => { alerts++; },
    archive: () => {},
  });
  const P = { qualityDelta: 0, costDelta: 0.02, latencyDelta: 0.02 };
  const F = { qualityDelta: 0, costDelta: 0.2, latencyDelta: 0.02 };
  const c1 = new Canary({ candidate: {}, prod: {}, stableWindows: 3 });
  for (const m of [P, F, P, P]) await c1.onWindow(m);
  ok(c1.state === 'running', '达标-失败-达标-达标 非连续 3 窗口，不 promote（修前 good=3 直接 promote）');
  const c2 = new Canary({ candidate: {}, prod: {}, stableWindows: 3 });
  for (const m of [F, P, F]) await c2.onWindow(m);
  ok(c2.state === 'running' && alerts === 0, '失败被达标打断后不触发连续 2 次失败回滚（修前 bad=2 回滚）');
  const c3 = new Canary({ candidate: {}, prod: {}, stableWindows: 3 });
  for (const m of [P, P, P]) await c3.onWindow(m);
  ok(c3.state === 'promote' && trafficSets.some(([k, v]) => k === 'candidate' && v === 1), '连续 3 窗口达标才放量');
});

await T('AGT-514（改动）assignGroup 优先级与百分比换算、trackTurn 透传 exp', async () => {
  const c = block('AGT-514').code;
  ok(c.includes('const pinned = stickyBucket'), '粘性分桶结果先取出再判空（修前 ?? 与 ?: 结合优先级错误，pinned="ctrl" 也被当真返回 treat）');
  ok(c.includes('exp.ratio * 100'), '比例换算成百分比（修前 ratio=0.5 与 0..99 的 hash 比永远不命中）');
  let sticky = null, hval = 25;
  const tracked = [];
  const { assignGroup, trackTurn } = load('AGT-514', ['assignGroup', 'trackTurn'], {
    stickyBucket: () => sticky, hash: () => hval, track: (...a) => tracked.push(a),
  });
  ok(assignGroup('s1', { key: 'k', ratio: 0.5 }) === 'treat', 'hash 25、ratio 0.5 → treat（修前 25<0.5 为 false 得 ctrl）');
  hval = 75;
  ok(assignGroup('s1', { key: 'k', ratio: 0.5 }) === 'ctrl', 'hash 75、ratio 0.5 → ctrl');
  sticky = 'ctrl';
  ok(assignGroup('s1', { key: 'k', ratio: 0.5 }) === 'ctrl', '粘性分组为 ctrl 时返回 ctrl（修前按真值判成 treat）');
  sticky = 'treat';
  ok(assignGroup('s1', { key: 'k', ratio: 0.5 }) === 'treat', '粘性分组为 treat 时返回 treat');
  trackTurn({ meta: { a: 1 }, modelVersion: 'm1', promptVersion: 'p1' }, 'treat', { key: 'exp-1' });
  ok(tracked.length === 1 && tracked[0][1].exp === 'exp-1' && tracked[0][1].group === 'treat', 'trackTurn 携带实验 key 与分组（修前 exp 未定义）');
});

await T('AGT-528（改动）敏感内容确认后仍继续分享', async () => {
  const c = block('AGT-528').code;
  ok(c.includes('if (!ok) return') && c.includes('await api.share'), '确认框结果只决定是否中止，确认后继续分享（修前直接 return confirm 结果）');
  let answer = true; const shared = [];
  const { shareToTeam } = load('AGT-528', ['shareToTeam'], {
    scanSensitive: async () => ({ hits: true, summary: '手机号' }),
    confirm: async () => answer,
    api: { share: async (x) => shared.push(x) },
  });
  await shareToTeam(['m1']);
  ok(shared.length === 1 && shared[0].copyAssets === true, '用户确认后执行分享与资产转存（修前直接 return 不分享）');
  answer = false;
  await shareToTeam(['m2']);
  ok(shared.length === 1, '用户取消则不分享');
});

await T('AGT-531（改动）TaskFormCard 的 Input 受控绑定取值', async () => {
  const c = block('AGT-531').code;
  ok(c.includes('value={vals[f.name]}') && c.includes('onChange={v => setVals'), '普通 Input 也绑定 value/onChange（修前只 {...f}，用户输入不进入表单值）');
  const hh = H.h();
  let captured = null;
  const InputStub = () => null;
  const { TaskFormCard } = load('AGT-531', ['TaskFormCard'], {
    ...H.hookStubs(hh),
    normalize: (v) => v,
    Input: InputStub, Select: () => null,
  });
  const findInput = (t) => H.findAll(t, (n) => n && n.type === InputStub)[0];
  const props = { schema: { defaults: { city: '' }, fields: [{ name: 'city', label: '城市' }] }, onSubmit: (v) => { captured = v; } };
  const tree = hh.mount(TaskFormCard, props);
  const inp = findInput(tree);
  ok(inp && inp.props.value === '' && typeof inp.props.onChange === 'function', 'Input 初始值来自 schema.defaults 且提供 onChange');
  if (inp && inp.props.onChange) {
    inp.props.onChange('上海');
    const tree2 = hh.rerender(props);
    const inp2 = findInput(tree2);
    ok(inp2.props.value === '上海', '输入后受控值更新');
    tree2.props.onSubmit();
    ok(captured && captured.city === '上海', '提交拿到用户输入值（修前 Input 永远是空的）');
  }
});

H.done(12);
})();
