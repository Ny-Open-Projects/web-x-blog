// g208 行为断言 A 段：AGT-317 ~ AGT-630（19 张：10 张改动 + 9 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g208a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const el = (type, props) => ({ type, props });
const kids = (node) => (node.props.children || []).filter((k) => k && k.type);

(async () => {
await T('AGT-317 SRE Agent（核对无误）：假设 + 证据链，白名单内才自动处置', async () => {
  const topology = { edges: 1 }; const recentChanges = { n: 2 }; const cases = ['c1'];
  const m = load('AGT-317', ['sreDiagnose'], {
    aggregateAlerts: () => ['e1', 'e2'], rag: () => cases, topology, recentChanges,
    rootCause: async (events, ctx) => { seen = ctx; return [{ id: 'h1', action: 'restart' }, { id: 'h2', action: 'check-metrics' }]; },
    runbookMatch: (h) => h.action, RUNBOOK_WHITELIST: ['check-metrics'],
  });
  let seen = null;
  const r = await m.sreDiagnose({});
  ok(r.map((h) => h.id + ':' + h.action + ':' + h.auto).join() === 'h1:restart:false,h2:check-metrics:true', '白名单内的处置建议自动执行，变更类默认人审');
  ok(seen.topology === topology && seen.recentChanges === recentChanges && seen.similarCases === cases, '根因分析带上拓扑、近期变更、相似故障');
});

await T('AGT-329 用户画像（核对无误）：只注入置信度够且与任务相关的维度', async () => {
  const task = { topic: 'ts' };
  const m = load('AGT-329', ['personalizedSession'], {
    memory: { getProfile: async () => [{ dim: 'level', tag: 'senior', conf: 0.9 }, { dim: 'lang', tag: 'en', conf: 0.9 }, { dim: 'x', tag: 'low', conf: 0.5 }] },
    relatedTo: (t, dim) => { ok(t === task, '相关性判断拿到本次任务'); return dim === 'level'; },
    SYSTEM: 'S', profileBlock: (list) => 'P:' + list.map((p) => p.tag).join(),
  });
  const r = await m.personalizedSession('u', task);
  ok(r.system === 'SP:senior' && r.note.includes('设置页'), '低置信度、不相关的标签不注入；提示用户可查看可编辑');
});

await T('AGT-333 视频流 Agent（核对无误）：廉价哨兵触发后才唤起 VLM', async () => {
  const handlers = {}; const out = []; const vlmCalls = [];
  const detectCheap = { on: (ev, fn) => { handlers[ev] = fn; } };
  const EVENT_SCHEMA = { s: 1 };
  const m = load('AGT-333', ['videoPipeline', 'EVENT_SCHEMA'], {
    detectCheap, vlm: async (frames, o) => { vlmCalls.push([frames, o]); return { desc: 'd' }; },
    pickKeyFrames: (ev, n) => Array.from({ length: n }, (_, i) => 'f' + i), EVENT_SCHEMA, emit: (e) => out.push(e),
  });
  let piped = null;
  m.videoPipeline({ pipe: (d) => { piped = d; } });
  ok(piped === detectCheap && typeof handlers.event === 'function', '流接到廉价检测器上');
  await handlers.event({ t: 1 });
  ok(vlmCalls.length === 1 && vlmCalls[0][0].length === 5 && vlmCalls[0][1].schema === EVENT_SCHEMA, '触发后取 5 个关键帧做结构化深析');
  ok(out.length === 1 && out[0].desc === 'd' && out[0].evidence.length === 5, '事件带截图证据');
});

await T('AGT-335 浏览器 Agent（核对无误）：计划确认后逐步执行，卡住转人', async () => {
  const mk = (stuckAfter) => {
    const log = [];
    const m = load('AGT-335', ['browserTask'], {
      exploreAndPlan: async () => ({ steps: [{ n: 1 }, { n: 2 }] }), confirm: async (p) => { log.push('confirm'); },
      locate: (step, o) => { log.push('locate' + step.n + (o.dom && o.visual ? '+' : '-')); return 'el' + step.n; },
      act: async (e) => { log.push('act' + e); }, verify: async (step) => { log.push('verify' + step.n); },
      stuck: () => log.filter((l) => l.startsWith('verify')).length === stuckAfter, handoff: (step) => 'HANDOFF:' + step.n,
    });
    return { m, log };
  };
  const a = mk(99);
  const r1 = await a.m.browserTask('比价');
  ok(r1 === undefined && a.log.join() === 'confirm,locate1+,actel1,verify1,locate2+,actel2,verify2', '每步：DOM + 视觉定位 → 执行 → 步后验证');
  const b = mk(1);
  ok((await b.m.browserTask('比价')) === 'HANDOFF:1' && !b.log.some((l) => l.includes('2')), '卡住：带上当前步骤转人，不再往后执行');
});

await T('AGT-337 主动式 Agent：便宜检查、无新信息不推 / 事件触发幂等', async () => {
  const reg = []; const keys = new Set(); const notified = []; let fresh = { changed: false }; let seen = null; let fail = false;
  const scheduler = { register: (o) => { reg.push(o); }, notified: async (k) => keys.has(k), markNotified: async (k) => { keys.add(k); } };
  const m = load('AGT-337', ['registerDailyReport', 'onPriceDrop'], {
    cheapCheck: async (snap) => { seen = snap; return fresh; }, deepAnalysis: async () => 'REPORT', importance: () => 'normal',
    notify: async (level, body) => { if (fail) throw new Error('push down'); notified.push(level + ':' + JSON.stringify(body)); },
  });
  const snapshot = { v: 1 };
  m.registerDailyReport(scheduler, () => snapshot);
  ok(reg.length === 1 && reg[0].cron === '0 9 * * *', '注册每日 9 点的定时任务（修前模块顶层直接执行，加载即 ReferenceError）');
  await reg[0].task();
  ok(seen === snapshot && notified.length === 0, '便宜检查发现没有新信息：不推');
  fresh = { changed: true };
  await reg[0].task();
  ok(notified.join() === 'normal:"REPORT"', '有新信息才深度执行，按重要性分级推送');
  const ev = { sku: 'a', date: 'd1', price: 90, threshold: 100 };
  await m.onPriceDrop(scheduler, ev); await m.onPriceDrop(scheduler, ev);
  ok(notified.length === 2 && notified[1] === 'urgent:' + JSON.stringify(ev), '价格低于阈值推一次，幂等键防重');
  await m.onPriceDrop(scheduler, { ...ev, price: 120 });
  await m.onPriceDrop(scheduler, { ...ev, date: 'd2', price: 120 });
  ok(notified.length === 2, '价格没低于阈值不推');
  fail = true;
  ok((await H.throws(() => m.onPriceDrop(scheduler, { ...ev, date: 'd3' }))) === 'push down' && !keys.has('price-drop:a:d3'), '推送失败不记幂等键：下次触发会重试');
});

await T('AGT-366 反思与纠偏：按信号反思，纠偏动作记进 trace', async () => {
  let review = {}; let reflect = false; let rolled = null;
  let seenQ = null;
  const agent = { reflect: async (q) => { seenQ = q; return review; }, step: async () => 'STEP' };
  const m = load('AGT-366', ['stepWithReflection'], {
    shouldReflect: () => reflect, checkpoint: 'CP3', revise: (plan, r) => 'REVISED',
    handoffToHuman: (ctx) => 'HUMAN', agent,
  });
  const ctx = () => ({ goal: 'g', log: [], plan: 'P0', trace: [], rollback(cp) { rolled = cp; } });
  const c0 = ctx();
  ok((await m.stepWithReflection(agent, c0)) === 'STEP' && c0.trace.length === 0, '没有反思信号：直接走下一步');
  reflect = true; review = { drift: true };
  const c1 = ctx();
  ok((await m.stepWithReflection(agent, c1)) === 'STEP' && c1.plan === 'REVISED' && c1.trace[0].type === 'reflection' && c1.trace[0].plan === 'REVISED', '目标漂移：修订计划，并记进 trace');
  ok(seenQ.checks.join() === '目标对齐,方法有效,资源剩余' && seenQ.goal === 'g', '反思看三件事');
  review = { deadEnd: true }; rolled = null;
  await m.stepWithReflection(agent, ctx());
  ok(rolled === 'CP3', '走进死胡同：回滚到检查点');
  review = { stuck: true };
  ok((await m.stepWithReflection(agent, ctx())) === 'HUMAN', '自身解决不了：转人');
});

await T('AGT-367 上下文共享：写入校验、带来源与时间戳、按 scope 读', async () => {
  const puts = []; const casts = []; let searchArgs = null;
  const m = load('AGT-367', ['sharedFacts'], {
    verify: (f) => !f.bad, store: { put: (e) => { puts.push(e); }, search: (q, o) => { searchArgs = [q, o]; return 'FOUND:' + q; } },
    now: () => 42, broadcast: (e) => { casts.push(e); }, reject: () => 'REJ',
  });
  const r1 = m.sharedFacts.write({ id: 'f1' }, 'A');
  ok(r1 === undefined && puts.length === 1 && puts[0].source === 'A' && puts[0].ts === 42 && casts[0].type === 'FACT_UPDATED' && casts[0].fact.id === 'f1', '校验通过才落库（修前把 store 当函数调用，又当对象取 search），并广播');
  ok(m.sharedFacts.write({ id: 'f2', bad: 1 }, 'B') === 'REJ' && puts.length === 1 && casts.length === 1, '校验不过：不落库，不广播');
  ok(m.sharedFacts.get('q', { scope: 's1' }) === 'FOUND:q' && searchArgs[0] === 'q' && searchArgs[1].acl === 's1', '按 Agent 的 scope 查');
});

await T('AGT-381 跨语言检索（核对无误）：原文 + 翻译双路，专名不翻译', async () => {
  const searches = []; let prompt = ''; let ctx = null;
  const m = load('AGT-381', ['multiLingualQA'], {
    detect: () => 'zh', vectorSearch: async (q) => { searches.push(q); return [q]; },
    translate: async (q, lang, o) => 'T:' + q + ':' + lang + ':' + o.keepNames, rrf: (lists) => lists.flat(),
    llm: async (p, c) => { prompt = p; ctx = c; return 'OUT'; }, GLOSSARY: { 'zh-CN': '术语表' }, langQualityCheck: (out, lang) => 'QC:' + lang,
  });
  const r = await m.multiLingualQA('问题', 'zh-CN');
  ok(searches.join() === '问题,T:问题:en:true', '原文检索 + 翻译后检索，专名保留原文');
  ok(prompt.includes('以 zh-CN 回答') && prompt.includes('术语表') && ctx.join() === '问题,T:问题:en:true', '回答跟随用户语言、用官方词表');
  ok(r === 'QC:zh', '低资源语言质量检查');
});

await T('AGT-384 自动协商：共识草案是被接受的提案 / 全程留痕 / 超轮次转人', async () => {
  const mk = (verdicts) => {
    const state = { proposals: [] };
    state.a = { propose: async (issue, log) => { const p = { round: log.length + 1, issue }; state.proposals.push(p); return p; } };
    state.b = { evaluate: async (p) => verdicts[Math.min(p.round - 1, verdicts.length - 1)] };
    const m = load('AGT-384', ['negotiate'], { a: state.a, b: state.b, MAX_ROUNDS: 3, escalate: (issue, log) => ({ escalated: issue, rounds: log.length }) });
    return { m, state };
  };
  const s1 = mk([{ accept: false, counter: 'c1' }, { accept: true }]);
  const r1 = await s1.m.negotiate(s1.state.a, s1.state.b, 'i0');
  ok(r1.draft.round === 2 && r1.draft.issue === 'c1' && r1.pendingHumanApproval === true, '共识草案是对方接受的那份提案（修前返回的是上一轮的 issue）');
  ok(r1.log.length === 2 && r1.log[0].proposal.issue === 'i0' && r1.log[0].verdict.accept === false, '每一轮的提案与评估都留痕');
  const s2 = mk([{ accept: false, counter: 'x' }]);
  const r2 = await s2.m.negotiate(s2.state.a, s2.state.b, 'i0');
  ok(r2.escalated === 'x' && r2.rounds === 3 && s2.state.proposals.length === 3, '轮次用尽仍没共识：带完整记录转人');
});

await T('AGT-395 长尾任务（核对无误）：实验性标注、护栏收紧、缺口声明', async () => {
  const log = []; let r = { partial: true, withGapStatement: () => 'GAP' };
  const m = load('AGT-395', ['handleLongtail'], {
    mark: (o) => { log.push(o); }, lowerDefaults: (o) => o, REDUCED: 5,
    agent: { try: async (task, caps) => { seen = caps; return r; } }, logIntentCluster: (t) => { log.push(t); },
  });
  let seen = null;
  ok((await m.handleLongtail('t')) === 'GAP' && log[0].experimental === true && seen.writeApproval === true && seen.stepBudget === 5 && log.length === 1, '部分可达：带缺口声明返回，新意图默认写操作要人审');
  r = { partial: false };
  ok((await m.handleLongtail('t')) === r && log.at(-1) === 't', '完整可达：记录意图进需求池');
});

await T('AGT-520 崩溃恢复（核对无误）：先渲染快照，再查最终状态', async () => {
  const puts = []; let rendered = null; let final = { done: true }; const acts = [];
  const m = load('AGT-520', ['snapshotTurn', 'recover'], {
    idb: { put: async (k, v) => { puts.push([k, v]); }, get: async () => ({ id: 7, deltas: ['a', 'b'] }) },
    renderPartial: (s) => { rendered = s; }, api: { turnStatus: async () => final },
    replaceWithFinal: (f) => { acts.push('replace'); }, offerContinue: (s) => { acts.push('continue:' + s.deltas.join()); },
  });
  m.snapshotTurn({ id: 7, req: { q: 1 }, deltas: ['a'], at: 1 });
  ok(puts[0][0] === 'turnSnap' && puts[0][1].req.q === 1 && typeof puts[0][1].at === 'number', '请求参数 + 已收 delta 周期快照');
  await m.recover(7);
  ok(rendered.id === 7 && acts.join() === 'replace', '服务端已完成：用最终结果替换半成品');
  final = { done: false }; acts.length = 0;
  await m.recover(7);
  ok(acts.join() === 'continue:a,b', '没完成：提供带前缀的续写');
});

await T('AGT-551 工具时间线：失败节点才给重试 / 运行中的节点实时计时', async () => {
  let now = 6000; const intervals = []; const cleared = [];
  const hh = H.h();
  const stubs = { ...H.hookStubs(hh), Date: { now: () => now }, setInterval: (fn, ms) => { const id = intervals.length + 1; intervals.push([fn, ms]); return id; }, clearInterval: (id) => { cleared.push(id); },
    Turn: (p) => p, TurnSummary: (p) => p, Expandable: (p) => p, Icon: (p) => p, retryToolCall: (id) => 'retry:' + id };
  const m = load('AGT-551', ['ToolTimeline', 'ToolNode'], stubs);
  const turns = [{ id: 't1', toolCalls: [
    { id: 'a', status: 'ok', tool: 'x', summary: 'sa', startedAt: 1000 },
    { id: 'b', status: 'error', tool: 'y', summary: 'sb', startedAt: 2000 },
    { id: 'c', status: 'running', tool: 'z', summary: 'sc', startedAt: 5000 },
  ] }];
  const tree = hh.mount(m.ToolTimeline, { turns });
  const nodes = kids(tree[0])[1].props.children;   // 过滤掉 JSX 留下的空白文本
  ok(tree[0].key === 't1' && nodes.map((n) => n.key).join() === 'a,b,c' && nodes.map((n) => (n.props.onRetry ? 'retry' : '-')).join() === '-,retry,-', '每个工具一张节点卡，只有失败的节点给重试入口');
  ok(nodes[1].props.onRetry() === 'retry:b', '重试回调带上节点 id');
  const out = hh.mount(m.ToolNode, { tc: turns[0].toolCalls[2], onRetry: null });
  const parts = kids(out);
  ok(out.props.className === 'node running' && intervals.length === 1 && intervals[0][1] === 500, '运行中：每 500ms 刷新已耗时');
  ok(parts[1].type === 'span' && parts[1].props.children.join('') === '1.0s', '一挂载就显示真实已耗时（修前初值是 0，要等第一个 tick）');
  now = 7000; intervals[0][0]();
  ok(hh.flush() === 1 && kids(hh.out())[1].props.children.join('') === '2.0s', 'tick 后更新');
  hh.unmount();
  ok(cleared.join() === '1', '卸载时清掉计时器');
  const hh2 = H.h();
  const m2 = load('AGT-551', ['ToolNode'], stubs);
  const out2 = hh2.mount(m2.ToolNode, { tc: turns[0].toolCalls[0], onRetry: () => {} });
  ok(intervals.length === 1 && kids(out2).length === 2 && kids(out2)[1].type === 'button' && out2.props.children.every((c) => !c || c.type !== 'span'), '已结束的节点不起计时器、不显示耗时，重试按钮照常');
});

await T('AGT-564 流式公式：合并缓冲上识别、未闭合显示原文、闭合才渲染并缓存', async () => {
  const texts = []; const raws = []; const katexCalls = [];
  const m = load('AGT-564', ['FormulaAwareRenderer'], {
    hash: (s) => s, flushText: (t) => { texts.push(t); }, showRaw: (t) => { raws.push(t); },
    katex: { renderToString: (tex, o) => { katexCalls.push([tex, o]); return '<k>' + tex + '</k>'; } },
  });
  const r = new m.FormulaAwareRenderer();
  r.push('前文 $$x^2');
  ok(texts.join() === '前文 ' && raws.at(-1) === '$$x^2' && r.buffer === '$$x^2', '公式没闭合：前面的文字先输出，公式留在缓冲里按原文显示（修前函数头少了括号，语法都过不了）');
  r.push('+1$$ 后文');
  ok(texts.at(-1) === '<k>x^2+1</k> 后文' && r.buffer === '', '闭合后整体交给 KaTeX：定界符与内容跨 chunk 也能对上，输出过的部分不再留在缓冲里');
  r.push('a $');
  ok(texts.at(-1) === 'a ' && r.buffer === '$', '结尾的单个 $ 可能是下个定界符的前半：先留在缓冲');
  r.push('$y$$');
  ok(texts.at(-1) === '<k>y</k>' && r.buffer === '' && raws.at(-1) === '', '补上后正常渲染');
  r.push('$$x^2+1$$');
  ok(katexCalls.length === 2 && katexCalls.every(([, o]) => o.throwOnError === false), '同一公式只渲染一次（结果缓存），语法错误降级为原文');
  r.push('$$a$$ 和 $$b$$ 末尾');
  ok(texts.at(-1) === '<k>a</k> 和 <k>b</k> 末尾', '一段里的多个公式');
});

await T('AGT-565 流式代码块：未闭合纯文本，闭合后才有按钮，不能运行的不出假按钮', async () => {
  let avail = true; const ran = [];
  const RunResult = (p) => p;
  const m = load('AGT-565', ['CodeBlock'], {
    sandboxAvailable: () => avail, Toolbar: (p) => p, Highlight: (p) => p, RunResult,
    runInSandbox: (code, o) => { ran.push([code, o]); return 'ok'; },
  });
  const raw = m.CodeBlock({ lang: 'js', code: 'x', complete: false });
  ok(raw.type === 'pre' && raw.props.className === 'raw' && raw.props.children === 'x', '流式中只展示纯文本');
  const actions = (lang) => kids(m.CodeBlock({ lang, code: 'x', complete: true })).map((k) => (k.type === RunResult ? 'run' : k.props.actions ? k.props.actions.join() : 'hl')).join();
  ok(actions('js') === 'copy,run,hl,run' && actions('python') === 'copy,run,hl,run', '可运行语言：复制 + 高亮 + 运行');
  ok(actions('markdown') === 'copy,hl', '不在白名单的语言：只有复制按钮，不出假按钮（修前 actions 里留了一个 false）');
  avail = false;
  ok(actions('js') === 'copy,hl', '沙箱不可用：同样不出运行按钮');
  avail = true;
  const full = kids(m.CodeBlock({ lang: 'js', code: 'console.log(1)', complete: true }));
  ok(full[1].props.fallback.props.children === 'console.log(1)', '高亮失败时降级为纯文本');
  full[2].props.onRun();
  ok(ran.join() === 'console.log(1),[object Object]' && ran[0][1].timeout === 3000, '运行在沙箱里执行并限超时');
});

await T('AGT-572 长工具等待（核对无误）：进度事件、超时 2 倍提供取消、清理', async () => {
  const hh = H.h(); const ft = H.fakeTimers(); const handlers = {}; const offers = []; const cancelled = []; let unsub = false;
  const tc = { id: 't1', expectedMs: 30000, on: (ev, fn) => { handlers[ev] = fn; return () => { unsub = true; }; }, cancel: (o) => { cancelled.push(o); } };
  const m = load('AGT-572', ['LongToolWait'], { ...H.hookStubs(hh), setTimeout: ft.set, clearTimeout: ft.clear, ui: { offer: (...a) => { offers.push(a); } }, StageHint: (p) => p });
  const out = hh.mount(m.LongToolWait, { tc });
  ok(typeof handlers.progress === 'function' && out.props.stage === 'started' && out.props.leaveSafe === true && out.props.expected.includes('1 分钟'), '初始就绪，标明可离开与预期时长');
  handlers.progress({ stage: 'searching' });
  ok(hh.flush() === 1 && hh.out().props.stage === 'searching', '进度事件驱动阶段文案');
  await ft.tick(59999);
  ok(offers.length === 0, '没到预期时长的 2 倍不打扰');
  await ft.tick(1);
  ok(offers.length === 1 && offers[0][0].includes('耗时超过预期'), '超过预期 2 倍：提供取消并保留已有产出');
  offers[0][1]();
  ok(cancelled.join() === '[object Object]' && cancelled[0].keepPartial === true, '取消时带上保留部分产出');
  hh.unmount();
  ok(unsub === true && ft.size() === 0, '卸载：退订进度、清掉定时器');
});

await T('AGT-616 trace 回流：三条通道汇入、去重、未清洗标注不进', async () => {
  const added = [];
  const m = load('AGT-616', ['refluxTraces'], {
    stratifiedSample: (traces) => [traces[0], traces[2]], clean: (c) => ({ ...c, cleaned: true }), addToEvalPool: (c) => { added.push(c); },
  });
  const t = (id, extra) => ({ id, ...extra });
  const traces = [t('t1', { dislike: true, annotated: true }), t('t2', { regen: true }), t('t3', { edgeFlags: ['long'], annotated: true }), t('t4', {})];
  const r = m.refluxTraces(traces);
  ok(Array.isArray(r) && r.length === 2 && added.map((c) => c.id).join() === 't1,t3' && added.every((c) => c.cleaned), '负反馈、抽样、边界三条通道汇入；脱敏后只留已标注的');
  ok(added.length === 2, '同时进了两条通道的 trace 只入库一次（修前没有去重）');
});

await T('AGT-622 会话回放合规（核对无误）：授权、影子环境、留痕与近似声明', async () => {
  const logs = []; let redacted = null; let allow = true; let shadow = null;
  const m = load('AGT-622', ['compliantReplay'], {
    getTurn: async () => ({ owner: 'u1', input: 'secret' }), redact: (turn, o) => { redacted = o; return { input: '***' }; },
    shadowLLM: async (input) => { shadow = input; return 'OUT'; }, audit: { log: (e) => { logs.push(e); } }, assert: (c) => { if (!c) throw new Error('forbidden'); },
  });
  const actor = { id: 'cs1', canView: () => allow };
  const r = await m.compliantReplay(1, actor);
  ok(redacted.preserve === 'semantics' && shadow === '***' && r.out === 'OUT', '内部调试用脱敏副本跑在影子环境里');
  ok(r.approx === true && r.note.includes('近似重放') && logs[0].action === 'replay' && logs[0].ttl === 7 * 864e5 && logs[0].actor === 'cs1', '明示近似重放；访问审计带留存期');
  allow = false;
  ok((await H.throws(() => m.compliantReplay(1, actor))) === 'forbidden' && shadow === '***', '授权关过不了：不执行');
});

await T('AGT-623 告警路由：按故障域分组、按级别送达、工作时间约束、自愈优先', async () => {
  const out = []; let work = true; let heal = false;
  const m = load('AGT-623', ['route'], {
    inWorkhours: () => work, autoHeal: () => heal, RUNBOOKS: { down: 'rb-down', costSpike: 'rb-cost', degrade: 'rb-degrade', trend: 'rb-trend', quota: 'rb-quota' },
    dailyReport: (a) => { out.push('daily'); return 'DAILY'; }, notify: (a) => { out.push('notify:' + (a.team ?? '') + (a.autohealed ? ':healed' : '')); return 'NOTIFY'; },
    deliver: (level, team, a) => level + '>' + team + '>' + a.runbook,
  });
  ok(m.route({ domain: 'link', type: 'down' }) === 'P0>platform>rb-down' && m.route({ domain: 'model', type: 'costSpike' }) === 'P0>ai-platform>rb-cost', 'P0：按故障域找到值班组，带 runbook');
  ok(m.route({ domain: 'model', type: 'degrade' }) === 'P1>ai-platform>rb-degrade' && m.route({ domain: 'model', type: 'unknown' }) === 'P1>ai-platform>undefined', 'P1：没登记级别的按 P1 兜底（修前级别表根本没参与路由）');
  ok(m.route({ domain: 'quality', type: 'trend' }) === 'P2>eval>rb-trend', '质量域在工作时间：P2 送达评测组');
  work = false;
  ok(m.route({ domain: 'quality', type: 'trend' }) === 'DAILY' && out.at(-1) === 'daily', '工作时间之外：质量告警进日报，不半夜叫人');
  work = true;
  ok(m.route({ domain: 'tool:crm', type: 'quota' }) === 'P1>crm-oncall>rb-quota', '工具依赖域 → 对应业务组');
  ok(m.route({ domain: 'unknown-thing', type: 'x' }) === 'NOTIFY' && out.at(-1) === 'notify:oncall-lead', '没登记的故障域：先给值班长（修前 r 是 undefined，取 r.team 直接崩溃）');
  heal = true;
  ok(m.route({ domain: 'link', type: 'down' }) === 'NOTIFY' && out.at(-1) === 'notify::healed', '能自愈的先自愈，并标注已自动处置');
});

await T('AGT-630 修复回归工作流：先复现失败再修复', async () => {
  let repro = { failed: ['C1'] }; let regScore = 95; const ship = []; const notes = [];
  const m = load('AGT-630', ['fixWorkflow'], {
    replay: async (id) => ({ id }), attribute: async () => ({ fix: 'patch' }), evalPool: { add: (c) => 'C1' },
    runEval: async (set) => { seen.push(set); return set.length === 1 ? repro : { score: regScore }; }, ship: async (...a) => { ship.push(a); },
    baseline: { score: 90 }, assert: (c) => { if (!c) throw new Error('assert failed'); }, fullset: () => ['C1', 'C2'], notify: async (u, msg) => { notes.push([u, msg]) },
  });
  const seen = [];
  const ticket = { traceId: 'tr1', user: 'u1' };
  await m.fixWorkflow(ticket);
  ok(seen.length === 2 && seen[0].join() === 'C1' && ship.length === 1 && ship[0][1].canary === true && notes[0][0] === 'u1', '定位 → 归因 → 复现 → 灰度修复 → 回归 → 回访');
  repro = { failed: [] }; ship.length = 0;
  ok((await H.throws(() => m.fixWorkflow(ticket))) === 'assert failed' && ship.length === 0, '复现不了失败就不往下修：这条用例挡不住同类问题（修前跑完复现不检查）');
  repro = { failed: ['C1'] }; regScore = 88;
  ok((await H.throws(() => m.fixWorkflow(ticket))) === 'assert failed', '回归分数低于基线：不上线');
});

H.done(19);
})();
