// g158 行为断言 C 段：H5-349 ~ H5-400（15 段）：12 张改动 + 3 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g158c.js
const H = require('../lib/hooks.js');
const { ok, near, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };

(async () => {
await T('H5-349（未改，冒烟）PWA 安装提示', async () => {
  const handlers = {}; const beacons = []; let prompted = 0, pd = 0; let outcome = 'accepted';
  const m = load('H5-349', ['maybePromptInstall', 'standalone'], { addEventListener: (ev, fn) => { (handlers[ev] ||= []).push(fn); }, beacon: (x) => beacons.push(x), matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }) });
  m.maybePromptInstall();
  ok(prompted === 0 && beacons.length === 0, '事件没来：不报错');
  handlers.beforeinstallprompt[0]({ preventDefault: () => { pd++; }, prompt: () => { prompted++; }, userChoice: Promise.resolve({ outcome }) });
  m.maybePromptInstall();
  await new Promise((r) => setTimeout(r, 0));
  ok(pd === 1 && prompted === 1 && beacons[0].install === 'accepted', '拦下默认弹条，业务时机再调 prompt，结果上报');
  m.maybePromptInstall();
  ok(prompted === 1, '提示对象用一次就作废');
  handlers.appinstalled[0]();
  ok(beacons[1].installed === true, '装上之后上报');
  ok(m.standalone === true, 'standalone 模式检测');
});

await T('H5-350 Hybrid 性能上报（修前 bridge / nativeTimeline / fcp 等都是未定义标识符，加载即崩）', async () => {
  const build = (ua) => { const calls = []; const beacons = []; const m = load('H5-350', ['reportPerf'], { location: { pathname: '/pay' }, navigator: { userAgent: ua }, window: { __OFFLINE_HIT__: true } }); m.reportPerf({ call: (...a) => calls.push(a) }, { nativeTimeline: { launch: 120 }, fcp: 800, lcp: 1200, inp: 90, cls: 0.05 }, (x) => beacons.push(x)); return { calls, beacons }; };
  const a = build('Mozilla/5.0 (Linux; Android 13) Chrome/120.0.0.0 Mobile');
  ok(a.calls.length === 1 && a.calls[0][0] === 'perf' && a.calls[0][1].event === 'container-timeline' && a.calls[0][1].data.launch === 120, 'Native 侧时序走桥');
  const b = a.beacons[0];
  ok(b.page === '/pay' && b.fcp === 800 && b.lcp === 1200 && b.inp === 90 && b.cls === 0.05, 'Web 指标原样上报，带页面路径');
  ok(b.wv === '120' && b.offline === true, '带 WebView 版本号与离线包命中标记');
  ok(Object.keys(b).sort().join() === 'cls,fcp,inp,lcp,offline,page,wv', '没有多余字段');
  const c = build('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari');
  ok(c.beacons[0].wv === undefined, '不是 Chromium 内核：版本号为空，不崩');
});

await T('H5-351 重排重绘（修前 els 未声明，加载即崩）', async () => {
  const ops = [];
  const mk = (h) => { const e = {}; Object.defineProperty(e, 'offsetHeight', { get: () => { ops.push('read'); return h; } }); e.style = { set height(v) { ops.push('write'); e._set = v; } }; return e; };
  const els = [mk(100), mk(101)];
  const m = load('H5-351', ['bad', 'good'], {});
  m.bad(els);
  ok(ops.join() === 'read,write,read,write', '反例：每个元素读写交替，逼出多次同步布局');
  ops.length = 0; els.forEach((e) => { e._set = ''; });
  m.good(els);
  ok(ops.join() === 'read,read,write,write' && els[0]._set === '110px' && els[1]._set === '111px', '正解：先全部读，再全部写，只逼出一次布局');
});

await T('H5-352 WAAPI（修前 el 未声明，且顶层 await 在普通脚本里是语法错）', async () => {
  const build = (anims) => {
    const rec = []; const anim = { paused: 0, playbackRate: 1, pause() { this.paused++; } };
    let settle;
    anim.finished = new Promise((res, rej) => { settle = { res, rej }; });
    const el = { animate: (kf, opts) => { rec.push({ kf, opts }); return anim; }, getAnimations: () => anims };
    const m = load('H5-352', ['slideOut'], {});
    return { rec, anim, settle, run: () => m.slideOut(el) };
  };
  const a = build([{ currentTime: 123.4 }]);
  let r = 'unset'; a.run().then((v) => { r = v; }, () => { r = 'rejected'; });
  await new Promise((r2) => setTimeout(r2, 0));
  ok(r === 'unset', '动画没播完之前不返回');
  ok(a.rec[0].kf[0].transform === 'translateX(0)' && a.rec[0].kf[1].transform === 'translateX(100vw)', '关键帧：从 0 滑出一屏');
  ok(a.rec[0].opts.duration === 300 && a.rec[0].opts.fill === 'forwards' && a.rec[0].opts.easing === 'cubic-bezier(.2,.8,.2,1)', '时长、缓动、停在末帧');
  a.settle.res();
  ok((await a.run()) === 123.4 && a.anim.paused === 2 && a.anim.playbackRate === 0.5, '播完：暂停、改速率（编排能力），返回当前时间供中断接续');
  const b = build([]);
  let r2 = 'unset'; b.run().then((v) => { r2 = v; }, () => { r2 = 'rejected'; });
  b.settle.rej(new DOMException('Aborted', 'AbortError'));
  await new Promise((r3) => setTimeout(r3, 0));
  ok(r2 === 0, '动画被取消：不往上抛，没有动画时按 0');
});

await T('H5-353 离屏与脏区（修前 cv / w / h / drawGrid / drawDirtyRect 未声明，加载即崩）', async () => {
  const build = (dpr) => {
    const q = []; const offs = []; const calls = []; let grid = 0, dirty = 0;
    const offCtx = { tag: 'off' }; const ctx = { scale: (...a) => calls.push(['scale', ...a]), clearRect: (...a) => calls.push(['clear', ...a]), drawImage: (...a) => calls.push(['draw', ...a]) };
    class OffscreenCanvas { constructor(w, h) { this.w = w; this.h = h; offs.push(this); } getContext() { return offCtx; } }
    const cv = { width: 0, height: 0, getContext: () => ctx };
    const m = load('H5-353', ['setupLayers'], { devicePixelRatio: dpr, OffscreenCanvas, requestAnimationFrame: (fn) => { q.push(fn); } });
    const frame = m.setupLayers(cv, 100, 50, (c) => { if (c === offCtx) grid++; }, () => { dirty++; });
    return { q, offs, calls, cv, ctx, frame, counts: () => [grid, dirty] };
  };
  const a = build(3);
  ok(a.cv.width === 200 && a.cv.height === 100 && a.calls[0].join() === 'scale,2,2', 'dpr 取 min(设备 dpr, 2)，画布按物理像素放大');
  ok(a.offs.length === 1 && a.offs[0].w === 200 && a.offs[0].h === 100 && a.counts().join() === '1,0', '静态层画到离屏画布上（物理像素尺寸）');
  ok(a.q.length === 0, '定义时不自动起循环');
  a.frame();
  ok(a.calls.slice(1).map((c) => c.map((x) => (typeof x === 'object' ? 'OFF' : x)).join()).join(';') === 'clear,0,0,100,50;draw,OFF,0,0,100,50' && a.calls[2][1] === a.offs[0], '每帧：清屏、把离屏背景拷回来、只画脏区');
  ok(a.counts().join() === '1,1' && a.q.length === 1, '背景不重画，脏区画一次，排下一帧');
  a.q.splice(0)[0]();
  ok(a.counts().join() === '1,2' && a.calls[1][0] === 'clear', '下一帧照旧');
  const b = build(1);
  ok(b.cv.width === 100 && b.offs[0].w === 100 && b.calls[0].join() === 'scale,1,1', 'dpr 为 1：不放大');
  const c = build(undefined);
  ok(c.cv.width === 100, '拿不到 dpr：按 1');
});

await T('H5-354 游戏循环（修前 update / render / fpsMonitor 未声明，加载即崩）', async () => {
  const q = []; let now = 1000; const updates = []; const rendered = []; const mons = [];
  const step = (t) => { const fns = q.splice(0); fns.forEach((f) => f(t)); };
  const m = load('H5-354', ['startGameLoop'], { performance: { now: () => now }, requestAnimationFrame: (fn) => { q.push(fn); } });
  m.startGameLoop((dt) => updates.push(dt), (a) => rendered.push(a), (t) => mons.push(t));
  ok(q.length === 1, '起循环');
  step(1000);
  ok(updates.length === 0 && rendered[0] === 0 && mons[0] === 1000 && q.length === 1, '第一帧：不欠时间，不推进，渲染并回报帧时间');
  step(1010);
  ok(updates.length === 0 && near(rendered[1], 0.6), '不够一步：逻辑不推进，渲染按比例插值');
  step(1040);
  ok(updates.length === 2 && updates.every((d) => near(d, 1000 / 60)) && near(rendered[2], 0.4), '积了 40ms：固定步长推进 2 次，余量留给插值');
  step(1100);
  ok(updates.length === 5 && near(rendered[3], 0.4), '帧间隔钳到 50ms：最多补 3 步，不 spiral');
  step(5000);
  ok(updates.length === 8 && mons.length === 5 && mons.at(-1) === 5000 && q.length === 1, '卡了很久同样只补 3 步；每帧都回报帧时间');
  const updates2 = []; const rendered2 = [];
  m.startGameLoop((dt) => updates2.push(dt), (a) => rendered2.push(a));
  ok(q.length === 2, '不传帧率监控也能起（默认空函数）');
  step(1040);
  ok(updates2.length === 2 && rendered2.length === 1 && q.length === 2, '默认监控：不崩');
});

await T('H5-360 深链白名单（修前 params 未声明；白名单是字符串数组，字符串没有 test 方法，一调就崩）', async () => {
  const location = { href: '' };
  const m = load('H5-360', ['safeRedirect', 'applyRedirect'], { location });
  ok(m.safeRedirect('https://m.example.com/a?b=1') === 'https://m.example.com/a?b=1', '白名单内的地址放行');
  ok(m.safeRedirect('https://m.example.com.evil.com/x') === '/home' && m.safeRedirect('http://m.example.com/a') === '/home' && m.safeRedirect('https://m.example.com') === '/home', '仿冒域名、非 https、裸域名：一律回首页');
  ok(m.safeRedirect('javascript:alert(1)') === '/home', 'javascript: 协议拒绝');
  ok(m.safeRedirect(null) === '/home' && m.safeRedirect(undefined) === '/home' && m.safeRedirect({}) === '/home', '不是字符串：回首页，不崩');
  m.applyRedirect(new URLSearchParams('redirect=https://m.example.com/x'));
  ok(location.href === 'https://m.example.com/x', '带白名单地址：跳过去');
  m.applyRedirect(new URLSearchParams(''));
  ok(location.href === '/home', '没带：回首页');
  m.applyRedirect(new URLSearchParams('redirect=https://evil.example.com/'));
  ok(location.href === '/home', '不在白名单：回首页');
});

await T('H5-362 存储配额（修前 new QuotaExceeded() 不存在；清理后拿新配额减旧用量）', async () => {
  const build = (list) => { const est = list.slice(); const evicted = []; let persisted = 0; const m = load('H5-362', ['ensureSpace'], { navigator: { storage: { estimate: async () => est.shift(), persist: async () => { persisted++; } } }, evictLRU: async (n) => { evicted.push(n); } }); return { m, evicted, counts: () => [persisted, list.length - est.length] }; };
  const a = build([{ usage: 10, quota: 100 }]);
  await a.m.ensureSpace(20);
  ok(a.evicted.length === 0 && a.counts().join() === '0,1', '空间够：什么都不做');
  const b = build([{ usage: 90, quota: 100 }, { usage: 85, quota: 100 }]);
  let err = null;
  await b.m.ensureSpace(12).catch((e) => { err = e; });
  ok(err === null && b.evicted.join() === '12' && b.counts().join() === '1,2', '不够：清缓存、申请持久化，再量一次；腾出 15 够 12 就过');
  const c = build([{ usage: 90, quota: 100 }, { usage: 85, quota: 100 }]);
  err = null;
  await c.m.ensureSpace(20).catch((e) => { err = e; });
  ok(err && err.name === 'QuotaExceededError' && err.message === 'storage quota exceeded' && c.counts().join() === '1,2', '清完还不够：抛 QuotaExceededError，交业务降级');
});

await T('H5-363 离线包更新（修前 plan.patchCompatible 缺省时直接崩；注释里的 plan 字段没写 patchCompatible）', async () => {
  const build = (plan, latestList) => {
    const plans = []; const latests = []; const dls = []; const patches = []; const installs = []; let retries = 0;
    const api = { get: async (u) => { if (u.startsWith('/offline/plan?')) { plans.push(u); return plan; } latests.push(u); return { target: latestList.length > 1 ? latestList.shift() : latestList[0] }; } };
    const m = load('H5-363', ['applyUpdate'], { api, download: async (u) => { dls.push(u); return 'full:' + u; }, applyPatch: async (u) => { patches.push(u); return 'patched:' + u; }, md5: (d) => (d === 'patched:/p' ? 'h1' : d === 'full:/f' ? 'h2' : 'nope'), retry: () => { retries++; }, atomicInstall: async (d, t) => { installs.push(d + '@' + t); } });
    return { run: (v) => m.applyUpdate(v), plans, latests, dls, patches, installs, retries: () => retries };
  };
  const base = { target: '1.2', patchCompatible: ['1.0', '1.1'], patchUrl: '/p', fullUrl: '/f', md5: 'h1' };
  const a = build(base, ['1.2']);
  await a.run('1.0');
  ok(a.plans.join() === '/offline/plan?cur=1.0' && a.patches.join() === '/p' && a.dls.length === 0 && a.installs.join() === 'patched:/p@1.2', '当前版本可差分：下补丁，校验通过，确认仍是最新后原子安装');
  const b = build({ ...base, patchCompatible: ['1.1'], md5: 'h2' }, ['1.2']);
  await b.run('1.0');
  ok(b.dls.join() === '/f' && b.patches.length === 0 && b.installs.join() === 'full:/f@1.2', '跨了版本：走全量');
  const c = build({ target: '1.2', patchUrl: '/p', fullUrl: '/f', md5: 'h2' }, ['1.2']);
  await c.run('1.0');
  ok(c.dls.join() === '/f' && c.installs.join() === 'full:/f@1.2', '服务端没给可差分列表：走全量，不崩');
  const d = build({ ...base, md5: 'bad' }, ['1.2']);
  await d.run('1.0');
  ok(d.retries() === 1 && d.installs.length === 0 && d.latests.length === 0, '校验不符：重下，不安装也不去确认版本');
  const e = build(base, ['1.3', '1.2']);
  await e.run('1.0');
  ok(e.plans.length === 2 && e.installs.join() === 'patched:/p@1.2', '下完之后最新版变了：拿同一个当前版本重新协商');
});

await T('H5-364 跨实例通信（修前 on 不监听 BroadcastChannel：浏览器里发的消息没人收；每次 emit 新建频道不关闭）', async () => {
  const chans = []; const bcalls = []; const bons = []; const store = {}; const storageH = [];
  class BC { constructor(name) { this.name = name; this.handlers = []; this.posts = []; chans.push(this); } addEventListener(ev, fn) { this.handlers.push(fn); } postMessage(p) { this.posts.push(p); } }
  const self = { BroadcastChannel: BC }; const window = {};
  const m = load('H5-364', ['emit', 'on'], { BroadcastChannel: BC, self, window, bridge: { call: (...a) => bcalls.push(a), on: (...a) => bons.push(a) }, localStorage: { setItem: (k, v) => { store[k] = v; } }, addEventListener: (ev, fn) => storageH.push(fn), Date: { now: () => 1700000000000 } });
  m.emit('c1', { a: 1 }); m.emit('c1', { a: 2 }); m.emit('c2', { b: 1 });
  ok(chans.length === 2 && chans[0].name === 'c1' && chans[0].posts.length === 2, '浏览器里：同频道复用一个 BroadcastChannel');
  ok(Object.keys(store).length === 0, '有 BroadcastChannel：不写 localStorage');
  const got = [];
  m.on('c1', (x) => got.push(x));
  ok(chans.length === 2 && chans[0].handlers.length === 1, '监听也复用同一个频道实例');
  chans[0].handlers[0]({ data: { a: 9 } });
  ok(got.length === 1 && got[0].a === 9, '频道消息能收到');
  m.on('c3', (x) => got.push(x));
  chans[2].handlers[0]({ data: { c: 1 } });
  ok(got.length === 2 && got[1].c === 1 && chans[2].name === 'c3', '没发过的频道：on 时新建');
  window.__HYBRID__ = true;
  m.emit('c1', { a: 3 }); m.on('c1', (x) => got.push(x));
  ok(chans.length === 3 && bcalls.length === 1 && bcalls[0][0] === 'broadcast' && bcalls[0][1].channel === 'c1' && bcalls[0][1].payload.a === 3, 'App 内：发消息走桥');
  ok(bons.length === 1 && bons[0][0] === 'broadcast:c1', 'App 内：收消息也走桥');
  window.__HYBRID__ = false; delete self.BroadcastChannel;
  m.emit('c1', { a: 4 });
  ok(store['bc:c1'] === JSON.stringify({ a: 4, _t: 1700000000000 }) && chans.length === 3, '没有 BroadcastChannel：写 localStorage，带时间戳');
  let seen = 0;
  m.on('c1', () => { seen++; });
  ok(storageH.length === 1, '没有 BroadcastChannel：监听 storage 事件');
  storageH[0]({ key: 'other', newValue: '{}' }); storageH[0]({ key: 'bc:c1', newValue: '{"a":5,"_t":1}' });
  ok(seen === 1, '只处理本频道的事件');
});

await T('H5-365（未改，冒烟）scheme 唤起与降级', async () => {
  const timers = H.fakeTimers(); let clock = 0;
  const location = { href: '' }; const document = { visibilityState: 'visible' };
  const m = load('H5-365', ['openApp'], { location, document, Date: { now: () => clock }, setTimeout: timers.set });
  m.openApp('order/1', { a: 1, b: 'x y' }, 'https://h5.example.com/x');
  ok(location.href === 'myapp://order/1?a=1&b=x+y' && timers.size() === 1 && timers.at(1) === 800, '先唤起 App，参数编码');
  await timers.tick(799);
  ok(location.href.startsWith('myapp://'), '800ms 之内不动');
  await timers.tick(1);
  ok(location.href === 'https://h5.example.com/x', '页面还可见：降级到指定的 H5 地址');
  location.href = ''; m.openApp('p', {});
  await timers.tick(800);
  ok(location.href === 'https://m.example.com/p', '没给降级地址：用默认域名');
  location.href = ''; m.openApp('p', {}, 'https://h5.example.com/y');
  document.visibilityState = 'hidden';
  await timers.tick(800);
  ok(location.href.startsWith('myapp://'), 'App 接管后页面不可见：不降级');
  document.visibilityState = 'visible'; clock = 10; location.href = '';
  m.openApp('p', {}, 'https://h5.example.com/z');
  clock = 3000;
  await timers.tick(800);
  ok(location.href.startsWith('myapp://'), '定时器被拖到 2s 之后才触发（App 启动慢）：不再降级');
});

await T('H5-369 远程配置（修前顶层 await 在普通脚本里是语法错，整块加载即崩）', async () => {
  const build = (remote) => { const reports = []; const applied = []; const m = load('H5-369', ['loadConfig'], { window: { __BUILD_CONFIG__: { a: 1 }, __AB_FLAGS__: { ab: 'B' } }, fetchRemoteConfig: async () => remote, mergeDefaults: (o) => Object.assign({}, ...Object.values(o)), report: (...x) => reports.push(x), applyConfig: (c) => applied.push(c) }); return { m, reports, applied }; };
  const a = build({ payChannel: 'wx', maxRetries: 3 });
  const cfg = await a.m.loadConfig();
  ok(cfg.payChannel === 'wx' && cfg.a === 1 && cfg.ab === 'B' && a.applied.length === 1 && a.applied[0] === cfg, '编译期、远程、分组配置合并，校验通过才生效');
  const b = build({ payChannel: 123, maxRetries: 3 });
  const cfg2 = await b.m.loadConfig();
  ok(b.applied.length === 0 && b.reports.length === 1 && b.reports[0].join() === 'bad-config,[object Object]' && b.reports[0][1].k === 'payChannel' && b.reports[0][1].got === 'number', '类型不对：上报，不生效');
  ok(cfg2.payChannel === 123, '配置原样返回，交给调用方兜底');
  const c = build({ payChannel: 'wx' });
  await c.m.loadConfig();
  ok(c.reports[0][1].k === 'maxRetries' && c.reports[0][1].got === 'undefined', '缺字段：同样拦下');
});

await T('H5-394 复制与触感（修前 toast / el 是未定义标识符：复制完必崩，答里要求的 iOS 视觉降级也走不到）', async () => {
  const build = (withVibrate) => {
    const written = []; const vib = []; const execs = []; const appended = []; const toasts = []; let sel = 0, removed = 0, fail = false;
    const ta = { select: () => { sel++; }, remove: () => { removed++; } };
    const navigator = { clipboard: { writeText: async (c) => { if (fail) throw new Error('denied'); written.push(c); } } };
    if (withVibrate) navigator.vibrate = (ms) => vib.push(ms);
    const m = load('H5-394', ['copyCode'], { navigator, document: { createElement: () => ta, body: { appendChild: (x) => appended.push(x) }, execCommand: (c) => execs.push(c) } });
    return { m, ta, state: () => ({ written, vib, execs, appended, toasts, sel, removed }), deny: () => { fail = true; } };
  };
  const a = build(true); const flash = []; const el = { classList: { add: (c) => flash.push(c) } };
  await a.m.copyCode('code', el, (t) => a.state().toasts.push(t));
  ok(a.state().written.join() === 'code' && a.state().vib.join() === '15' && a.state().toasts.join() === '已复制' && flash.length === 0, '剪贴板可用：写入、提示、Android 震动 15ms');
  a.deny();
  await a.m.copyCode('code2', el, (t) => a.state().toasts.push(t));
  ok(a.ta.value === 'code2' && a.state().appended[0] === a.ta && a.state().sel === 1 && a.state().execs.join() === 'copy' && a.state().removed === 1, '剪贴板被拒：退回 textarea + execCommand，用完移除');
  ok(a.state().toasts.join() === '已复制,已复制' && a.state().vib.join() === '15,15', '降级路径同样提示与震动');
  const b = build(false);
  await b.m.copyCode('c', el, (t) => b.state().toasts.push(t));
  ok(flash.join() === 'flash' && b.state().vib.length === 0, '没有 vibrate（iOS）：给元素加视觉反馈，不静默失效');
});

await T('H5-395（未改，冒烟）本地通知调度', async () => {
  const timers = H.fakeTimers(); const now = 1000; let reg = {};
  const posts = []; const bcalls = []; const notes = [];
  class N { constructor(t, o) { notes.push({ t, o }); } }
  N.permission = 'granted';
  const window = {};
  const m = load('H5-395', ['remindAt'], { navigator: { serviceWorker: { getRegistration: async () => reg } }, Notification: N, api: { post: async (u, b) => { posts.push([u, b]); } }, window, bridge: { call: (...a) => bcalls.push(a) }, Date: { now: () => now }, setTimeout: timers.set });
  await m.remindAt(5000, { title: 't', body: 'b' });
  ok(posts.length === 1 && posts[0][0] === '/push/schedule' && posts[0][1].at === 5000 && posts[0][1].payload.title === 't' && notes.length === 0 && timers.size() === 0, '有 SW 且已授权：交给服务端定时 Push');
  reg = null; window.__HYBRID__ = true;
  await m.remindAt(5000, { title: 't', body: 'b' });
  ok(bcalls.length === 1 && bcalls[0][0] === 'notify' && bcalls[0][1].at === 5000 && bcalls[0][1].title === 't' && timers.size() === 0, 'App 内：走桥');
  window.__HYBRID__ = false;
  await m.remindAt(now + 30000, { title: 'soon' });
  ok(timers.size() === 1 && timers.at(1) === 30000, '页面存活期：30s 后本地提醒');
  await timers.tick(29999);
  ok(notes.length === 0, '时间没到不弹');
  await timers.tick(1);
  ok(notes.length === 1 && notes[0].t === 'soon', '时间到：弹本地通知');
  await m.remindAt(now + 60000, { title: 'far' });
  await m.remindAt(now - 1000, { title: 'past' });
  ok(timers.size() === 0 && notes.length === 1, '太远的、已经过期的：不排本地定时器');
});

await T('H5-400（未改，冒烟）设备分档', async () => {
  const build = (deviceMemory, hardwareConcurrency) => { const de = { dataset: {} }; const m = load('H5-400', ['tier'], { navigator: { deviceMemory, hardwareConcurrency }, document: { documentElement: de } }); return m.tier() + '/' + de.dataset.tier; };
  ok(build(8, 8) === 'S/S' && build(6, 8) === 'S/S', '内存 ≥ 6 且核数 ≥ 8：S 档，写到 data-tier');
  ok(build(8, 4) === 'A/A' && build(4, 4) === 'A/A' && build(6, 7) === 'A/A', '内存 ≥ 4 且核数 ≥ 4：A 档');
  ok(build(2, 8) === 'B/B' && build(undefined, 2) === 'B/B' && build(4, 2) === 'B/B', '其余：B 档；拿不到设备内存按 0');
});

H.done(15);
process.exit(0);
})();
