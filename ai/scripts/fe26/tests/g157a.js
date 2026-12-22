// g157 行为断言 A 段：CSS-188 ~ CSS-385（11 段）：8 张改动 + 3 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g157a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
// 带读写记录的假元素：读布局属性记 r，写 style.height 记 w，顺序记在共享的 ops 里（看得出是不是批量）
const mkItems = (prop) => {
  const ops = [];
  const items = [0, 1, 2].map((i) => {
    const el = {}; let v = 100 + i;
    Object.defineProperty(el, prop, { get() { ops.push('r' + i); return v; } });
    el.style = {};
    Object.defineProperty(el.style, 'height', { set(x) { ops.push('w' + i); el.h = x; } });
    return el;
  });
  return { items, ops };
};
(async () => {
await T('CSS-188 样式隔离（修前注释说外部可以用 my-widget::part(title) 定制内部，但模板里没有任何元素写 part 属性——::part 只能选中显式导出的部件）', async () => {
  const defined = [];
  class HE { attachShadow(o) { this.mode = o.mode; return (this.root = { innerHTML: '' }); } }
  const m = load('CSS-188', ['MyWidget'], { HTMLElement: HE, customElements: { define: (n, c) => defined.push([n, c]) } });
  const el = new m.MyWidget(); el.connectedCallback();
  ok(defined.length === 1 && defined[0][0] === 'my-widget' && defined[0][1] === m.MyWidget && el.mode === 'open', '自定义元素注册，shadow root 是 open 模式');
  const html = el.root.innerHTML;
  ok(/<p part="title">隔离内容<\/p>/.test(html) && /<slot><\/slot>/.test(html) && /::slotted\(span\)/.test(html) && /:host \{ display: block; \}/.test(html), '内部标题导出成部件 part="title"');
  ok(/my-widget::part\(title\)/.test(H.block('CSS-188').code), '外部用 ::part(title) 定制的钩子与模板对得上');
});

await T('CSS-190（未改，冒烟）stylelint 定制', async () => {
  const m = load('CSS-190');
  const rules = Object.keys(m.rules);
  ok(m.extends.join() === 'stylelint-config-standard' && rules.length === 8 && m.ignoreFiles.join() === 'dist/**,coverage/**,**/legacy/**', '配置结构：继承标准配置、8 条规则、忽略目录');
  ok(rules.join() === 'color-no-hex,alpha-value-notation,declaration-property-value-allowed-list,selector-class-pattern,max-nesting-depth,no-descending-specificity,declaration-no-important,comment-empty-line-before', '八条规则名');
  ok(m.rules['color-no-hex'][0] === true && /token/.test(m.rules['color-no-hex'][1].message) && m.rules['alpha-value-notation'] === 'percentage' && m.rules['max-nesting-depth'] === 3, '规则选项形态');
  const z = m.rules['declaration-property-value-allowed-list']['z-index'];
  ok(z.join() === '0,1,10,100,999', 'z-index 白名单');
  const re = new RegExp(m.rules['selector-class-pattern']);
  ok(['card', 'card__title', 'card__title--active', 'nav-menu-2', 'block--mod-1'].every((c) => re.test(c)), 'BEM 命名都能通过');
  ok(['Card', 'card__Title', 'card__title--Active', 'card-', '__title'].every((c) => !re.test(c)), '不符合 BEM 的类名被拦下');
});

await T('CSS-192 帧率监控（修前 report 是未定义标识符，加载即崩；审查脚本没排除 getKeyframes() 自带的 computedOffset——每个关键帧都会被误报成「非合成属性」；采样窗口内一帧都没有时上报 NaN）', async () => {
  let raf = 0, iv = null, cleared = null, canceled = null;
  const reports = []; const warns = []; const seen = []; let poCb = null, disconnected = false;
  class PO { constructor(cb) { poCb = cb; } observe(o) { seen.push(o); } disconnect() { disconnected = true; } }
  const stubs = {
    performance: { now: () => 0 },
    requestAnimationFrame: (fn) => { raf = fn; return 11; }, cancelAnimationFrame: (id) => { canceled = id; },
    setInterval: (fn, ms) => { iv = { fn, ms }; return 7; }, clearInterval: (id) => { cleared = id; },
    PerformanceObserver: PO, console: { warn: (s) => warns.push(s) },
    document: { getAnimations: () => [
      { animationName: 'spin', effect: { getKeyframes: () => [
        { transform: 'translateX(0)', offset: 0, computedOffset: 0, easing: 'linear', composite: 'replace' },
        { transform: 'translateX(10px)', left: '5px', offset: 1, computedOffset: 1, easing: 'linear', composite: 'replace' },
      ] } },
      { animationName: 'fade', effect: { getKeyframes: () => [
        { opacity: 0, offset: 0, computedOffset: 0, easing: 'ease', composite: 'replace' },
        { opacity: 1, offset: 1, computedOffset: 1, easing: 'ease', composite: 'replace' },
      ] } },
    ] },
  };
  const m = load('CSS-192', ['startFpsMonitor', 'observeLongTasks', 'auditAnimation'], stubs);
  const stop = m.startFpsMonitor((k, v) => reports.push([k, v]));
  ok(typeof stop === 'function' && iv.ms === 5000, '默认每 5 秒采样一次');
  raf(5); raf(30); raf(40);
  iv.fn();
  ok(reports.length === 1 && reports[0][0] === 'fps' && Object.keys(reports[0][1]).join() === 'rate' && Math.abs(reports[0][1].rate - 1 / 3) < 1e-12, '间隔超过 20ms 的帧记为掉帧（5ms、25ms、10ms 里掉 1 帧，掉帧率 1/3）');
  iv.fn();
  ok(reports[1][1].rate === 0, '窗口内一帧都没有：上报 0，不是 NaN');
  stop();
  ok(canceled === 11 && cleared === 7, '停止函数取消 rAF 与定时器');
  const reports2 = []; let iv2 = null; let raf2 = null;
  const m2 = load('CSS-192', ['startFpsMonitor'], { ...stubs, requestAnimationFrame: (fn) => { raf2 = fn; return 3; }, setInterval: (fn, ms) => { iv2 = { fn, ms }; return 9; } });
  m2.startFpsMonitor((k, v) => reports2.push(v), { budgetMs: 17, intervalMs: 1000 });
  raf2(0); raf2(18); iv2.fn();
  ok(iv2.ms === 1000 && Math.abs(reports2[0].rate - 0.5) < 1e-12, '预算与采样周期可配');
  const lt = []; const stopLt = m.observeLongTasks((k, d) => lt.push([k, d]));
  ok(seen.length === 1 && seen[0].entryTypes.join() === 'longtask', '观察 longtask 类型');
  poCb({ getEntries: () => [{ duration: 120 }, { duration: 60 }] });
  ok(lt.map((x) => x.join()).join() === 'longtask,120,longtask,60' && (stopLt(), disconnected === true), '每个长任务上报耗时，停止函数断开观察');
  ok(m.auditAnimation('spin').join() === 'left' && warns.join() === '动画 spin 使用了非合成属性 left', '只报真正的样式属性，不误报 computedOffset 等元属性');
  ok(m.auditAnimation('fade').length === 0 && m.auditAnimation('none').length === 0 && warns.length === 1, '只用 opacity 的动画、找不到的动画都不报');
});

await T('CSS-238 View Transitions（修前 CSS 写在 javascript 块里，整块是语法错；列表里每张卡片都叫 cover-1——同名元素同时存在会让整个过渡被跳过；答里说的 try/catch 降级没有代码）', async () => {
  const code = H.block('CSS-238').code;
  ok(code.includes('.card.is-active img { view-transition-name: cover-1; }') && code.includes('.detail img { view-transition-name: cover-1; }'), '共享元素的 CSS 以注释形式留在块里');
  let calls = 0; let cb = null;
  const m = load('CSS-238', ['navigateWithTransition'], { document: {} });
  ok(m.navigateWithTransition(() => { calls++; return 'done'; }) === 'done' && calls === 1, '不支持 View Transitions：直接切换');
  const m2 = load('CSS-238', ['navigateWithTransition'], { document: { startViewTransition: (fn) => { cb = fn; return { finished: Promise.resolve() }; } } });
  calls = 0;
  m2.navigateWithTransition(() => { calls++; });
  ok(calls === 0 && typeof cb === 'function', '支持时 DOM 更新交给浏览器调度');
  cb();
  ok(calls === 1, '浏览器回调时才更新 DOM');
  const m3 = load('CSS-238', ['navigateWithTransition'], { document: { startViewTransition: () => { throw new Error('busy'); } } });
  calls = 0;
  m3.navigateWithTransition(() => { calls++; });
  ok(calls === 1, '调用本身抛错：退回直接切换，DOM 照样更新');
});

await T('CSS-266 管线（修前 items 是未定义标识符，加载即崩）', async () => {
  const m = load('CSS-266', ['bad', 'good']);
  let t = mkItems('offsetWidth');
  m.bad(t.items);
  ok(t.ops.join() === 'r0,w0,r1,w1,r2,w2' && t.items[1].h === '102px', '反例：每个元素读一次、写一次，交替进行');
  t = mkItems('offsetWidth');
  m.good(t.items);
  ok(t.ops.join() === 'r0,r1,r2,w0,w1,w2' && t.items.map((el) => el.h).join() === '101px,102px,103px', '正例：先全部读、再全部写');
});

await T('CSS-283 强制同步布局（修前 items 是未定义标识符，加载即崩）', async () => {
  const m = load('CSS-283', ['bad', 'good']);
  let t = mkItems('scrollHeight');
  m.bad(t.items);
  ok(t.ops.join() === 'r0,w0,r1,w1,r2,w2' && t.items[2].h === '112px', '反例：读一个写一个');
  t = mkItems('scrollHeight');
  m.good(t.items);
  ok(t.ops.join() === 'r0,r1,r2,w0,w1,w2' && t.items.map((el) => el.h).join() === '110px,111px,112px', '正例：集中读、集中写');
});

await T('CSS-331 样式重算（修前 parent / el / items 都是未定义标识符，加载即崩；「正解」只有一行注释没有代码）', async () => {
  const m = load('CSS-331', ['invalidateSubtree', 'invalidateSiblings', 'thrash', 'batch']);
  const cls = () => { const c = []; return { add: (x) => c.push(x), c }; };
  const parent = { classList: cls() }; const el = { classList: cls() };
  m.invalidateSubtree(parent); m.invalidateSiblings(el);
  ok(parent.classList.c.join() === 'open' && el.classList.c.join() === 'active', '两种失效范围的触发方式');
  let t = mkItems('offsetHeight');
  m.thrash(t.items.map((x) => ({ el: x })));
  ok(t.ops.join() === 'r0,w0,r1,w1,r2,w2', '反例：读写交替');
  t = mkItems('offsetHeight');
  const wrapped = t.items.map((x) => ({ el: x }));
  m.batch(wrapped);
  ok(t.ops.join() === 'r0,r1,r2,w0,w1,w2' && wrapped[1].el.h === '102px', '正解：批量读 → 批量写');
});

await T('CSS-354（未改，冒烟）预渲染', async () => {
  let handler = null; let opt = null; const calls = [];
  const fns = { resetCarouselClock: () => calls.push('clock'), reReadAbGroup: () => calls.push('ab'), startVideoOnlyOnActive: () => calls.push('video') };
  load('CSS-354', [], { ...fns, document: { prerendering: true, addEventListener: (ev, fn, o) => { handler = fn; opt = [ev, o]; } } });
  ok(opt && opt[0] === 'prerenderingchange' && opt[1].once === true && calls.length === 0, '预渲染中：注册一次性激活事件，激活前不动作');
  handler();
  ok(calls.join() === 'clock,ab,video', '激活后重置时钟、重读分组、再启动视频');
  handler = null;
  load('CSS-354', [], { ...fns, document: { prerendering: false, addEventListener: () => { handler = 'set'; } } });
  ok(handler === null, '不是预渲染：不注册');
});

await T('CSS-356 动画接续（修前 el / newX 是未定义标识符，加载即崩；读到的当前值没用上；松手后直接 play 原 CSS 动画——会跳回它自己的时间轴，和「从当前值接着动」矛盾）', async () => {
  const mk = (transform) => {
    const el = { handlers: {}, style: {}, anims: [0, 1].map(() => ({ ops: [] , pause() { this.ops.push('pause'); }, play() { this.ops.push('play'); }, cancel() { this.ops.push('cancel'); } })) };
    el.addEventListener = (ev, fn) => { el.handlers[ev] = fn; };
    el.getAnimations = () => el.anims;
    el.animate = (kf, o) => { el.kf = kf; el.opts = o; let fin; el.back = { finished: new Promise((r) => { fin = r; }), cancel() { this.c = true; } }; el.finish = fin; return el.back; };
    el.transform = transform;
    return el;
  };
  class Matrix { constructor(s) { this.m41 = s === 'none' ? 0 : Number(s.split(',')[4]); } }
  const stubs = { getComputedStyle: (el) => ({ transform: el.transform }), DOMMatrixReadOnly: Matrix };
  const m = load('CSS-356', ['gestureTakeover'], stubs);
  const el = mk('matrix(1, 0, 0, 1, 120, 0)');
  m.gestureTakeover(el);
  el.handlers.touchstart({ touches: [{ clientX: 220 }] });
  ok(el.anims.every((a) => a.ops.join() === 'pause'), '手势开始：暂停 CSS 动画');
  el.handlers.touchmove({ touches: [{ clientX: 150 }] });
  ok(el.style.transform === 'translateX(50px)', '从当前位移 120 起步：手指移到 150，元素在 50');
  ok(el.kf === undefined, '手势期间不建新动画');
  el.handlers.touchend();
  ok(el.anims.every((a) => a.ops.join() === 'pause,cancel') && el.kf.length === 2 && el.kf[0].transform === 'translateX(50px)' && el.kf[1].transform === 'translateX(0)' && el.opts.fill === 'forwards' && el.opts.duration === 200, '松手：原动画取消，从当前值 50 续回 0');
  el.finish();
  await H.tick(); await H.tick();
  ok(el.style.transform === '' && el.back.c === true, '续完后交还 CSS：清掉内联 transform，释放 fill');
  const el2 = mk('none');
  m.gestureTakeover(el2);
  el2.handlers.touchstart({ touches: [{ clientX: 30 }] });
  el2.handlers.touchmove({ touches: [{ clientX: 10 }] });
  ok(el2.style.transform === 'translateX(-20px)', '没有位移（transform 为 none）时从 0 起步');
});

await T('CSS-382（未改，冒烟）CSS HMR 兜底', async () => {
  let threw = '';
  try { load('CSS-382'); } catch (e) { threw = String(e); }
  ok(threw === '' && H.block('CSS-382').code.includes('import.meta.hot.accept'), 'import.meta 写法在 Vite 模块里成立，加载不抛错');
});

await T('CSS-385 构建配置（修前 lightningcss 选项里写了 browserslist: "defaults"——lightningcss 的选项只有 targets，没有 browserslist 这个键，写了不生效；browserslist 要先转成 targets）', async () => {
  const asked = [];
  const m = load('CSS-385', [], { require: (n) => {
    if (n === 'browserslist') return { __esModule: true, default: (q) => { asked.push(q); return ['chrome 100', 'safari 16.4']; } };
    if (n === 'lightningcss') return { __esModule: true, browserslistToTargets: (list) => Object.fromEntries(list.map((s) => s.split(' '))) };
    throw new Error('EXT_DEP: ' + n);
  } });
  const cfg = m.default;
  ok(asked.join() === 'defaults' && cfg.css.transformer === 'lightningcss', 'browserslist 查询被真正执行');
  ok(JSON.stringify(cfg.css.lightningcss.targets) === JSON.stringify({ chrome: '100', safari: '16.4' }), 'targets 由 browserslist 转换而来');
  ok(!('browserslist' in cfg.css.lightningcss) && cfg.build.cssCodeSplit === true && typeof cfg.build.rollupOptions.output === 'object', '没有无效的 browserslist 键，分包配置保留');
});

H.done(11);
})();
