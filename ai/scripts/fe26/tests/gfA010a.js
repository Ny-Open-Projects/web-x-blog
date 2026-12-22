// fA010 行为断言 —— 流式 UI / 审批 / 可观测类真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-555（改动）预览模板按 result prop 取结果', async () => {
  const c = block('AGT-555').code;
  ok(c.includes('{ result: r }'), '模板解构 result prop（修前 (r) 收不到 result，r.rows 直接抛 TypeError）');
  const TablePreview = () => null, DiffPreview = () => null, KVPreview = () => null;
  const { PREVIEW_TEMPLATES, ToolResultCard } = load('AGT-555', ['PREVIEW_TEMPLATES', 'ToolResultCard'], {
    TablePreview, DiffPreview, KVPreview,
    DefaultPreview: () => null, Card: (p) => p, Footer: () => null,
    pick: (o, keys) => keys.reduce((a, k) => (k in o ? (a[k] = o[k], a) : a), {}),
    KEY_FIELDS: ['a'],
  });
  const sqlEl = PREVIEW_TEMPLATES.sql({ result: { rows: [1, 2], rowCount: 9, ms: 5 } });
  ok(sqlEl && sqlEl.type === TablePreview && sqlEl.props.total === 9 && sqlEl.props.rows.length === 2, 'SQL 模板收到 result 并拿到 rowCount（修前抛错）');
  const apiEl = PREVIEW_TEMPLATES.api({ result: { status: 200, json: { a: 1 } } });
  ok(apiEl && apiEl.type === KVPreview && apiEl.props.status === 200 && apiEl.props.fields.a === 1, 'API 模板同样拿到 result');
  const tree = ToolResultCard({ tc: { tool: 'sql', result: { rows: [1], rowCount: 1, ms: 5 }, citedLines: [1] } });
  ok(tree && tree.props && tree.props.children != null, 'ToolResultCard 正常产出卡片');
});

await T('AGT-556（改动）思考块展开后渲染内容', async () => {
  const c = block('AGT-556').code;
  ok(c.includes('setOpen(e.target.open)'), 'onToggle 回写 open 状态（修前 open 恒 false，展开永远空白）');
  const hh = H.h();
  const loaded = [];
  const { ThinkingBlock } = load('AGT-556', ['ThinkingBlock'], {
    ...H.hookStubs(hh), preload: (x) => loaded.push(x),
  });
  const stream = { thinkingDone: true, thinkingText: '先查天气', thinkMs: 2500, on: () => () => {} };
  const tree = hh.mount(ThinkingBlock, { stream });
  const details = H.findAll(tree, (n) => n && n.type === 'details')[0];
  ok(details && H.textOf(details).includes('思考了 2.5s'), '摘要显示思考耗时');
  details.props.onToggle({ target: { open: true } });
  const tree2 = hh.rerender();
  const pre = H.findAll(tree2, (n) => n && n.type === 'pre')[0];
  ok(pre && pre.props.children === '先查天气', '展开后渲染思考内容（修前 open 从不置 true）');
  ok(loaded.length === 1 && loaded[0] === '先查天气', '展开时触发 preload');
});

await T('AGT-557（改动）滚动锁定判定不再引用未声明 touched', async () => {
  const c = block('AGT-557').code;
  ok(c.includes('touched = false'), '声明 touched（修前 scroll 回调读 touched 抛 ReferenceError）');
  const handlers = {};
  const bubbles = [];
  const list = {
    scrollHeight: 1000, scrollTop: 900, clientHeight: 100,
    addEventListener: (t, fn) => { handlers[t] = fn; },
  };
  const { onDelta } = load('AGT-557', ['onDelta'], {
    list,
    hideBubble: () => bubbles.push('hide'), showBubble: (m) => bubbles.push(m),
    renderDelta: () => {}, requestAnimationFrame: (fn) => fn(),
  });
  ok(typeof handlers.scroll === 'function' && typeof handlers.touchmove === 'function', '滚动与触摸监听已挂载');
  handlers.scroll();                       // gap = 0
  ok(bubbles.includes('hide'), '贴底滚动判定为跟随并隐藏气泡（修前此处抛错）');
  list.scrollTop = 800;                    // gap = 100
  handlers.scroll();
  onDelta();
  ok(bubbles.includes('回到底部 · 有新内容'), '上翻离底后锁定，新 delta 出回底气泡');
  handlers.touchmove();
  list.scrollTop = 900;
  handlers.scroll();
  ok(handlers.touchend !== undefined, 'touchend 监听已挂载');
});

await T('AGT-560（改动）低端机降级 return 收进组件', async () => {
  const c = block('AGT-560').code;
  ok(c.includes('function DualCompare'), '降级分支包进组件（修前顶层 return → Illegal return statement）');
  const SerialCompare = () => null;
  const DualPane = (p) => p;
  const { DualCompare } = load('AGT-560', ['DualCompare'], {
    useStream: (x) => ({ final: x.model + '-out', model: x.model }),
    setMain: () => {}, bus: { set: () => {} },
    SerialCompare, DualPane,
  });
  const low = DualCompare({ prompt: { text: 'hi' }, models: ['m1', 'm2'], deviceTier: 'low' });
  ok(low && low.type === SerialCompare, '低端机走串行对比');
  const high = DualCompare({ prompt: { text: 'hi' }, models: ['m1', 'm2'], deviceTier: 'high' });
  ok(high && high.type === DualPane && high.props.a.final === 'm1-out' && high.props.b.final === 'm2-out', '非低端机双栏各有独立流');
});

await T('AGT-561（改动）图片三级渐进：thumb→mid→full 可达', async () => {
  const c = block('AGT-561').code;
  ok(c.includes('setStage(\'mid\')'), 'thumb onLoad 升中清（修前 stage 永远停在 thumb）');
  const hh = H.h();
  const preloaded = [];
  const { GenImage } = load('AGT-561', ['GenImage'], {
    ...H.hookStubs(hh), preloadFull: () => preloaded.push(1),
  });
  const ev = { thumbUrl: 't.jpg', midUrl: 'm.jpg', fullUrl: 'f.jpg', progress: 1 };
  let tree = hh.mount(GenImage, { ev });
  let img = H.findAll(tree, (n) => n && n.type === 'img')[0];
  ok(img.props.src === 't.jpg' && img.props.style.filter.includes('blur'), '初始缩略图模糊占位');
  img.props.onLoad();
  tree = hh.rerender();
  img = H.findAll(tree, (n) => n && n.type === 'img')[0];
  ok(img.props.src === 'm.jpg', '缩略图就位后切中清（修前不可达）');
  img.props.onLoad();
  ok(preloaded.length === 1, '中清 onLoad 预取高清');
  const btn = H.findAll(tree, (n) => n && n.type === 'button')[0];
  ok(btn && H.textOf(btn) === '查看高清', '中清阶段出现查看高清按钮');
  btn.props.onClick();
  tree = hh.rerender();
  ok(H.findAll(tree, (n) => n && n.type === 'img')[0].props.src === 'f.jpg', '点击后切高清');
});

await T('AGT-562（改动）锚点从 Text 节点回退到父元素', async () => {
  const c = block('AGT-562').code;
  ok(c.includes('parentElement') && c.includes('nodeType === 1'), '处理 anchorNode 为 Text 的情况（修前 Text.closest 直接抛错）');
  let captured = null;
  const blockEl = { dataset: { blockId: 'b7' } };
  const parent = { closest: (s) => (s === '[data-block-id]' ? blockEl : null) };
  const textNode = { nodeType: 3, parentElement: parent, closest: () => { throw new Error('Text 节点没有 closest'); } };
  const sel = { anchorNode: textNode, toString: () => '引用片段' };
  const { addAnnotation } = load('AGT-562', ['addAnnotation'], {
    api: { annotate: (x) => { captured = x; return x; } },
  });
  addAnnotation(sel, { id: 't1' });
  ok(captured && captured.blockId === 'b7' && captured.quote === '引用片段' && captured.target === 'nextTurn', '区块锚点正确记录（修前抛错）');
  const elNode = { nodeType: 1, closest: (s) => (s === '[data-block-id]' ? blockEl : null) };
  addAnnotation({ anchorNode: elNode, toString: () => '元素选区' }, { id: 't2' });
  ok(captured.blockId === 'b7' && captured.turnId === 't2', '元素锚点同样可用');
});

await T('AGT-569（改动）单选澄清卡不调用 includes', async () => {
  const c = block('AGT-569').code;
  ok(c.includes('schema.multi ? sel.includes(o.value) : sel === o.value'), '单选按 === 判定选中（修前 sel 为 null 调 includes 抛 TypeError）');
  const hh = H.h();
  const { ClarifyCard } = load('AGT-569', ['ClarifyCard'], {
    ...H.hookStubs(hh),
    Card: (p) => p, Question: () => null, Option: (p) => p,
    Actions: (p) => p, TextFallback: () => null,
    toggle: (sel, setSel, v, multi) => setSel(multi ? (sel || []).concat(v) : (sel === v ? null : v)),
    isValid: (sel) => sel != null,
  });
  const schema = { question: '要哪个环境？', multi: false, options: [{ value: 'prod', label: '生产' }, { value: 'staging', label: '预发' }], skippable: false };
  const answers = [];
  let tree = hh.mount(ClarifyCard, { schema, onAnswer: (a) => answers.push(a) });
  const opts = H.findAll(tree, (n) => n && n.props && n.props.label !== undefined);
  ok(opts.length === 2 && opts[0].props.selected === false, '单选初始无选中且不抛错');
  opts[0].props.onClick();
  tree = hh.rerender();
  const opts2 = H.findAll(tree, (n) => n && n.props && n.props.label !== undefined);
  ok(opts2[0].props.selected === true && opts2[1].props.selected === false, '点击后选中生产');
  const btn = H.findAll(tree, (n) => n && n.type === 'button')[0];
  ok(btn && btn.props.disabled === false, '选中后确认按钮可用');
  btn.props.onClick();
  ok(answers.length === 1 && answers[0].value === 'prod' && answers[0].type === 'choice', '确认回传结构化选项值');
});

await T('AGT-611（改动）dailyProfile 用本地 tags 判动作', async () => {
  const c = block('AGT-611').code;
  ok(c.includes('actions: tags.includes(\'cost-heavy\')'), '动作读本地聚合出的 tags（修前 agg.tags 未定义抛错）');
  const { dailyProfile } = load('AGT-611', ['dailyProfile'], {
    metrics: { user: () => ({ cost: 200, callsPerMin: 1, dislikeStreak: 0 }) },
    P99_COST: 100, THRESH: 10, ratePattern: () => 'human',
    suggestCompression: (id) => 'compress:' + id,
  });
  const p = dailyProfile('u1');
  ok(p.tags.length === 1 && p.tags[0] === 'cost-heavy' && p.actions === 'compress:u1', '成本大户标签 + 个性化动作（修前抛错）');
});

await T('AGT-619（改动）心跳与停滞告警带上 traceId', async () => {
  const c = block('AGT-619').code;
  ok(c.includes('traceId: task.traceId') && !c.includes("emit('heartbeat', { traceId }"), '心跳用 task.traceId（修前闭包引用未声明的 traceId）');
  ok(!c.includes('alertLoop(task)'), '停滞告警不再引用作用域外的 task');
  const timers = []; const emits = []; const alerts = []; let wdHandler = null;
  const { emitProgress, startHeartbeat, stopHeartbeat } = load('AGT-619', ['emitProgress', 'startHeartbeat', 'stopHeartbeat'], {
    bus: { emit: (t, e) => emits.push([t, e]) },
    setInterval: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearInterval: (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; },
    watchdog: { on: (ev, fn) => { wdHandler = fn; } },
    humanize: (d) => String(d),
    alertLoop: (x) => alerts.push(x),
  });
  const task = { traceId: 'tr-9', stepIdx: 3 };
  emitProgress(task, 'retrieve', { q: 1 });
  ok(emits.length === 1 && emits[0][0] === 'progress' && emits[0][1].traceId === 'tr-9' && emits[0][1].stage === 'retrieve', '进度事件带 traceId 与阶段');
  startHeartbeat(task);
  ok(timers.length === 1 && timers[0].ms === 5000, '心跳定时器 5s');
  timers[0].fn();
  ok(emits.some(([t, e]) => t === 'heartbeat' && e.traceId === 'tr-9'), '心跳带 traceId（修前 traceId 未声明，触发即 ReferenceError）');
  wdHandler({ traceId: 'tr-9', sinceLastProgress: 70000 });
  ok(alerts.length === 1 && alerts[0].traceId === 'tr-9', '停滞告警拿到 traceId（修前 alertLoop(task) 中 task 不在作用域）');
  wdHandler({ traceId: 'tr-9', sinceLastProgress: 1000 });
  ok(alerts.length === 1, '未超 60s 不告警');
  stopHeartbeat('tr-9');
  ok(timers[0].cleared === true, '停止心跳释放定时器');
});

H.done(9);
})();
