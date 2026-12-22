// g156 行为断言 C 段：CSS-179 / 180 / 181 / 182 / 184（5 张改动）+ 10 张判定不改的冒烟（15 段）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g156c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });

(async () => {
await T('CSS-179 getComputedStyle（修前批量读写的示例里 cards 未声明——加载即崩）', async () => {
  const ops = []; const sets = [];
  const cards = [0, 1, 2].map((i) => {
    const c = { i, style: { _w: '', setProperty: (k, v, p) => sets.push([k, v, p]) } };
    Object.defineProperty(c.style, 'width', { get() { return this._w; }, set(v) { ops.push('w' + c.i); this._w = v; } });
    return c;
  });
  const computed = (node) => ({ get width() { ops.push('r' + node.i); return (300 + node.i) + 'px'; }, marginTop: '0px', color: 'rgb(0, 153, 102)', getPropertyValue: (p) => ({ '--theme': ' dark ', '--gap': '16px' })[p] });
  const m = load('CSS-179', ['el', 'cs', 'theme', 'gap', 'cards', 'widths'], { document: { querySelector: () => cards[0], querySelectorAll: () => cards }, getComputedStyle: computed });
  const seq = ops.slice();
  ok(m.el === cards[0] && m.cs.width === '300px' && m.cs.marginTop === '0px' && m.cs.color === 'rgb(0, 153, 102)', '普通属性：解析后的值');
  ok(m.theme === 'dark' && m.gap === 16 && m.cs.getPropertyValue('--theme') === ' dark ', '自定义属性：返回声明原样字符串，自己 trim / parseFloat');
  const ri = seq.map((o, i) => [o, i]).filter(([o]) => o[0] === 'r').map(([, i]) => i);
  const wi = seq.map((o, i) => [o, i]).filter(([o]) => o[0] === 'w').map(([, i]) => i);
  ok(ri.length === 4 && wi.length === 3 && Math.max(...ri) < Math.min(...wi) && m.widths.join() === '300px,301px,302px', '批量读在前、批量写在后：' + seq.join());
  ok(cards.map((c) => c.style.width).join() === '300px,301px,302px', '写阶段把读到的宽度写回');
  ok(JSON.stringify(sets) === JSON.stringify([['--theme', 'light', undefined], ['--gap', '24px', 'important']]), '写自定义属性，可带优先级');
});

await T('CSS-180 动态样式（修前是顶层片段，el / cond / box / e / ratio / hash / cfg 都是未定义标识符——加载即崩）', async () => {
  const appended = []; const inserted = [];
  const mkEl = () => { const e = { ops: [], sets: [] }; e.classList = { add: (c) => e.ops.push('add:' + c), toggle: (c, f) => e.ops.push('toggle:' + c + '=' + f) }; e.style = { setProperty: (k, v) => e.sets.push([k, v]) }; return e; };
  const styleEl = { textContent: '', sheet: { cssRules: new Array(2), insertRule: (rule, idx) => { inserted.push([rule, idx]); } } };
  const m = load('CSS-180', ['setState', 'onDrag', 'setProgress', 'injectWidgetStyle', 'addRule'], { document: { createElement: () => styleEl, head: { appendChild: (n) => appended.push(n) } } });
  const el = mkEl(); m.setState(el, true); m.setState(el, false);
  ok(el.ops.join() === 'add:is-open,toggle:is-active=true,add:is-open,toggle:is-active=false', '离散状态：改类');
  const box = mkEl(); m.onDrag(box, { clientX: 120 }); m.setProgress(box, 0.4);
  ok(box.sets.length === 2 && box.sets[0].join() === '--x,120px' && box.sets[1].join() === '--progress,0.4', '连续量：写 CSS 变量，不动其他内联样式');
  const st = m.injectWidgetStyle('a1f', { width: 320 });
  ok(st === styleEl && styleEl.textContent === '.widget-a1f { width: 320px; }' && appended.length === 1 && appended[0] === styleEl, '运行时未知的选择器：注入 style');
  m.addRule(styleEl, 'a1f', { color: 'red' });
  ok(inserted.length === 1 && inserted[0][0] === '.widget-a1f .item { color: red; }' && inserted[0][1] === 2, 'CSSOM：往同一张表追加规则');
});

await T('CSS-181 CSS 变量通信（修前 card / drawer / list 是未定义标识符——加载即崩；data 属性挂在 style 对象上——真实 DOM 里 style.dataset 是 undefined，一调就报 TypeError；ResizeObserver 无法停止）', async () => {
  const rootSets = []; const observers = []; const css = new Map();
  const root = { style: { setProperty: (k, v) => rootSets.push([k, v]) }, dataset: {} };
  const body = {};
  const m = load('CSS-181', ['applyConfig', 'setElevation', 'syncDrawerOffset', 'watchCompact'], {
    document: { documentElement: root, body }, getComputedStyle: (node) => ({ getPropertyValue: (p) => (css.get(node) || {})[p] ?? '' }),
    ResizeObserver: class { constructor(cb) { this.cb = cb; observers.push(this); } observe(n) { this.target = n; } disconnect() { this.off = true; } },
  });
  m.applyConfig({ primary: '#009966', radius: 8, density: 'compact' });
  ok(rootSets.length === 2 && rootSets[0].join() === '--brand,#009966' && rootSets[1].join() === '--radius,8px' && root.dataset.density === 'compact', 'JS → CSS：配置下发');
  const card = { sets: [], style: { setProperty: (k, v) => card.sets.push([k, v]) } };
  m.setElevation(card, 3);
  ok(card.sets.length === 1 && card.sets[0].join() === '--elevation,3', '组件实例级：设在元素上，靠继承只影响子树');
  css.set(body, { '--gap': '16px' });
  const drawer = { style: {} };
  m.syncDrawerOffset(drawer);
  ok(drawer.style.transform === 'translateX(-32px)', 'CSS → JS：回读同一个 token');
  const mkList = () => { const l = { ops: [], style: {} }; l.classList = { toggle: (c, f) => l.ops.push(c + '=' + f) }; return l; };
  const list = mkList(); css.set(list, { '--compact-at': '600px' });
  const stop = m.watchCompact(list);
  ok(typeof stop === 'function' && observers.length === 1 && observers[0].target === list, 'ResizeObserver 盯着列表');
  observers[0].cb([{ contentRect: { width: 500 } }]); observers[0].cb([{ contentRect: { width: 700 } }]);
  ok(list.ops.join() === 'is-compact=true,is-compact=false', '宽度低于断点：切紧凑态');
  const list2 = mkList(); m.watchCompact(list2);
  observers[1].cb([{ contentRect: { width: 300 } }]);
  ok(list2.ops.join() === 'is-compact=true', '没声明断点：按 320 兜底');
  stop();
  ok(observers[0].off === true, '返回的函数用来停止观察');
});

await T('CSS-182 WAAPI（修前顶层 await——按脚本解析直接是语法错；el / targetX 未定义；演示代码没有可调用的入口）', async () => {
  let docAnims = [];
  const mkAnim = (finished) => ({ finished, ops: [], commitStyles() { this.ops.push('commit'); }, cancel() { this.ops.push('cancel'); }, pause() { this.ops.push('pause'); }, play() { this.ops.push('play'); }, reverse() { this.ops.push('reverse'); }, updatePlaybackRate(r) { this.ops.push('rate:' + r); } });
  const mkEl = () => { const e = { calls: [], anim: null, next: null }; e.animate = (kf, opt) => { e.calls.push([kf, opt]); e.anim = e.next || mkAnim(Promise.resolve()); return e.anim; }; return e; };
  const m = load('CSS-182', ['slideIn', 'control', 'pauseAllAnimations'], { document: { getAnimations: () => docAnims } });
  const el = mkEl(); let done = false;
  const p = m.slideIn(el, 120).then(() => { done = true; });
  ok(done === false, 'slideIn 返回 promise');
  await p;
  ok(done === true && el.anim.ops.join() === 'commit,cancel', '动画结束后固化样式再释放');
  let release; el.next = mkAnim(new Promise((r) => { release = r; }));
  done = false; m.slideIn(el, 60).then(() => { done = true; });
  await H.tick();
  ok(done === false && el.anim.ops.length === 0, 'finished 没兑现之前不提交样式');
  release(); await H.tick(); await H.tick();
  ok(done === true && el.anim.ops.join() === 'commit,cancel', 'finished 兑现后提交并取消');
  const [kf, opt] = el.calls[1];
  ok(kf.length === 2 && kf[0].transform === 'translateX(0)' && kf[0].opacity === 1 && kf[1].transform === 'translateX(60px)' && kf[1].opacity === 0.6 && opt.duration === 300 && opt.easing === 'ease-out' && opt.fill === 'forwards', '关键帧由 JS 算，fill: forwards');
  const a = mkAnim(Promise.resolve()); m.control(a);
  ok(a.ops.join() === 'pause,play,reverse,rate:2', '暂停 / 播放 / 反向 / 变速');
  const d1 = mkAnim(Promise.resolve()); const d2 = mkAnim(Promise.resolve()); docAnims = [d1, d2];
  m.pauseAllAnimations();
  ok(d1.ops.join() === 'pause' && d2.ops.join() === 'pause', '接管页面上所有动画');
});

await T('CSS-184 断点统一（修前 isMobile 未声明、renderNav() 调用不带参数；方案二没有初始同步——首屏状态错；css 变量读不到时 matchMedia 拿到空查询）', async () => {
  const mqs = new Map(); const req = []; const css = {};
  const mkMq = (q, init) => { const mq = { q, matches: init, handlers: [], addEventListener: (ev, fn) => { mq.handlers.push([ev, fn]); }, fire(v) { this.matches = v; this.handlers.forEach(([, fn]) => fn(this)); } }; mqs.set(q, mq); return mq; };
  const mm = (q) => { req.push(q); return mqs.get(q) || mkMq(q, false); };
  const m = load('CSS-184', ['BP', 'watchMobile', 'watchGrid', 'skipIntroIfReduced'], { window: { matchMedia: mm }, matchMedia: mm, document: { documentElement: {} }, getComputedStyle: () => ({ getPropertyValue: (p) => css[p] ?? '' }) });
  ok(m.BP.md === 768 && m.BP.lg === 1208, '断点常量');
  const nav = []; const isMobile = m.watchMobile((v) => nav.push(v));
  const mq1 = mqs.get('(max-width: 768px)');
  ok(nav.join() === 'false' && typeof isMobile === 'function' && isMobile() === false && mq1.handlers.length === 1 && mq1.handlers[0][0] === 'change', '初始状态同步一次，回调带状态');
  mq1.fire(true);
  ok(nav.join() === 'false,true' && isMobile() === true, '断点变化：回调拿到最新状态');
  mqs.get('(max-width: 768px)').matches = true;
  const nav2 = []; const isMobile2 = m.watchMobile((v) => nav2.push(v));
  ok(nav2.join() === 'true' && isMobile2() === true, '一开始就在移动端：首屏就是移动态');
  mqs.get('(max-width: 768px)').matches = false;
  css['--bp-md'] = '900px';
  const grid = { cols: [], setColumns(n) { this.cols.push(n); } };
  m.watchGrid(grid);
  ok(req[req.length - 1] === '(max-width: 900px)' && grid.cols.join() === '3', '断点数值来自 CSS 变量，初始同步一次');
  mqs.get('(max-width: 900px)').fire(true);
  ok(grid.cols.join() === '3,1', '变化后切列数');
  css['--bp-md'] = '';
  const grid2 = { cols: [], setColumns(n) { this.cols.push(n); } };
  m.watchGrid(grid2);
  ok(req[req.length - 1] === '(max-width: 768px)' && grid2.cols.join() === '3', 'CSS 变量没声明：用常量兜底');
  let skipped = 0; m.skipIntroIfReduced(() => skipped++);
  ok(skipped === 0 && req[req.length - 1] === '(prefers-reduced-motion: reduce)', '没有减少动效偏好：不跳过');
  mkMq('(prefers-reduced-motion: reduce)', true);
  m.skipIntroIfReduced(() => skipped++);
  ok(skipped === 1, '有减少动效偏好：跳过片头');
});

await T('BAS-022（未改，冒烟）NaN', async () => {
  const m = load('BAS-022', ['__v'], {}, "\nconst __v = [Number('abc'), NaN === NaN, isNaN('abc'), Number.isNaN('abc'), Number.isNaN(Number('abc'))];");
  ok(Number.isNaN(m.__v[0]) && m.__v[1] === false && m.__v[2] === true && m.__v[3] === false && m.__v[4] === true, '五条表达式的值与注释一致');
});

await T('BAS-025（未改，冒烟）箭头函数的 this', async () => {
  const timers = [];
  const m = load('BAS-025', ['timer', 'glob'], { setInterval: (fn, ms) => { timers.push([fn, ms]); return 1; } }, "\nconst glob = this;");
  ok(m.glob !== m.timer, '模块顶层的 this 不是 timer');
  ok(timers.length === 1 && timers[0][1] === 1000 && m.timer.seconds === 0, 'start 里注册了定时器');
  timers[0][0]();
  ok(m.timer.seconds === 1, '箭头函数继承 start 的 this');
  m.timer.reset();
  ok(m.timer.seconds === 1 && m.glob.seconds === 0, '反例：对象方法用箭头函数，this 是外层的，timer 没被重置');
});

await T('BAS-046（未改，冒烟）Vite 代理', async () => {
  const m = load('BAS-046');
  const p = m.default.server.proxy['/api'];
  ok(p.target === 'https://dev-server.example.com' && p.changeOrigin === true && !('rewrite' in p), '默认导出代理配置');
});

await T('BAS-085（未改，冒烟）structuredClone', async () => {
  const logs = [];
  const m = load('BAS-085', ['a'], { console: { log: (...a) => logs.push(a) } });
  ok(m.a !== undefined && m.a.date instanceof Date && m.a.list instanceof Set && m.a.list.size === 2 && m.a.self === m.a, '循环引用、Date、Set 都拷贝出来');
  ok(logs.length === 2 && logs[0][0] === true && logs[1][0] === 'JSON 深拷贝失败，且类型信息本就会丢失', 'JSON 版遇到循环引用抛错');
});

await T('BAS-093（未改，冒烟）浮点与取整', async () => {
  const logs = []; load('BAS-093', [], { console: { log: (...a) => logs.push(a) } });
  ok(logs[0][0] === 0.30000000000000004 && logs[1][0] === false && logs[2][0] === true && logs[3].join() === '-1,-2,-1' && logs[4][0] === 0, '五条输出与注释一致');
});

await T('BAS-132（未改，冒烟）展开运算符', async () => {
  const logs = []; load('BAS-132', [], { console: { log: (...a) => logs.push(a) } });
  ok(logs[0][0] === 99 && logs[1][0] === 1, '浅拷贝：第一层独立、嵌套共享');
});

await T('BAS-139（未改，冒烟）属性描述符', async () => {
  const logs = []; load('BAS-139', [], { console: { log: (...a) => logs.push(a) } });
  ok(logs[0][0].length === 0 && logs[0][1] === 1 && logs[1][0] === '{}', '默认不可枚举、不可写');
});

await T('BAS-146（未改，冒烟）finally', async () => {
  const logs = []; load('BAS-146', [], { console: { log: (...a) => logs.push(a) } });
  await H.tick(); await H.tick();
  ok(logs.map((l) => l.join()).sort().join() === 'ok,x,清理资源', '成功失败都执行，结果原样传递');
});

await T('BAS-147（未改，冒烟）值穿透', async () => {
  const logs = []; load('BAS-147', [], { console: { log: (...a) => logs.push(a) } });
  await H.tick(); await H.tick();
  ok(logs.length === 2 && logs.map((l) => l.join()).sort().join() === 'v,失败也穿透,skip', '非函数参数原样透传');
});

await T('CSS-087（未改，冒烟）FLIP', async () => {
  const anims = [];
  const mk = (id) => { const e = { id, top: 0 }; e.getBoundingClientRect = () => ({ top: e.top }); e.animate = (kf, opt) => { anims.push([id, kf, opt]); return {}; }; return e; };
  const [a, b, c] = [mk('a'), mk('b'), mk('c')];
  a.top = 0; b.top = 10; c.top = 20;
  const container = { children: [a, b, c] };
  const m = load('CSS-087', ['flip']);
  m.flip(container, () => { container.children = [c, b, a]; c.top = 0; b.top = 10; a.top = 20; });
  ok(anims.map((x) => x[0]).join() === 'c,a', '位置没变的元素不做动画（按新 DOM 顺序）');
  ok(anims[0][1][0].transform === 'translateY(20px)' && anims[0][1][1].transform === 'translateY(0)' && anims[1][1][0].transform === 'translateY(-20px)' && anims[0][2].duration === 300, 'Invert 反向回置 → Play 过渡归零');
});

H.done(15);
})();
