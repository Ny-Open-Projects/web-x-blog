// g158 行为断言 B 段：H5-277 ~ H5-348（15 段）：8 张改动 + 7 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g158b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };
const rafKit = () => { const k = H.fakeRaf(); const cancelled = []; return { ...k, caf: (id) => { cancelled.push(id); k.caf(id); }, cancelled }; };
const px = (el) => parseFloat(el.style.transform.match(/translate3d\(([-\d.]+)px/)[1]);

(async () => {
await T('H5-277 首帧（修前 video 是未定义标识符，加载即崩）', async () => {
  const removed = [];
  const video = mkTarget(); video.classList = { remove: (c) => removed.push(c) };
  const m = load('H5-277', ['revealOnFirstFrame'], {});
  m.revealOnFirstFrame(video);
  ok(video.handlers.loadeddata.length === 1 && video.opts.loadeddata && video.opts.loadeddata.once === true, '监听 loadeddata，只触发一次');
  ok(removed.length === 0, '首帧没解码出来之前不露出来');
  video.handlers.loadeddata[0]();
  ok(removed.join() === 'hidden', '首帧就绪后去掉占位');
});

await T('H5-281（未改，冒烟）Canvas 动画的暂停与恢复', async () => {
  const rendered = []; const q = []; let now = 1000;
  const document = mkTarget();
  const m = load('H5-281', ['frame'], { document, render: (t) => rendered.push(t), requestAnimationFrame: (fn) => { q.push(fn); return q.length; }, performance: { now: () => now } });
  const step = (t) => { const fns = q.splice(0); fns.forEach((f) => f(t)); };
  ok(q.length === 0, '片段只定义循环，不自动起（页面里要自己 requestAnimationFrame(frame) 起一次）');
  m.frame(0);
  ok(rendered.join() === '0' && q.length === 1, '第一帧渲染，排下一帧');
  step(0);
  ok(rendered.join() === '0,0' && q.length === 1, '时间戳没动，动画时间不前进');
  step(3000);
  ok(rendered.join() === '0,0,100' && q.length === 1, '长时间没帧：间隔钳到 100ms，不跳帧');
  step(3016);
  ok(rendered.join() === '0,0,100,116', '正常间隔按实际时间累加');
  document.hidden = true; document.handlers.visibilitychange[0]();
  step(9999);
  ok(rendered.length === 4 && q.length === 0, '切到后台：在排的那一帧直接返回，不再排');
  now = 9000; m.frame(9500);
  ok(rendered.length === 4, '后台期间手动调也不渲染');
  document.hidden = false; document.handlers.visibilitychange[0]();
  ok(q.length === 1, '回到前台：重新起循环');
  step(9100);
  ok(rendered.join() === '0,0,100,116,216', '恢复时 last 取当前时间，不把后台的空档算进去');
  document.handlers.visibilitychange[0]();
  ok(q.length === 1, '已经在跑时再触发可见性变化：不重复起循环');
});

await T('H5-284 播放失败兜底（修前 video 是未定义标识符；解码错误也去重拉同一个源，和答里的兜底链不符）', async () => {
  const reports = []; const calls = [];
  const video = mkTarget(); video.currentSrc = 'https://cdn.example.com/a.m3u8';
  const m = load('H5-284', ['handleVideoError'], {});
  m.handleVideoError(video, { report: (x) => reports.push(x), retryFromBackupCdn: () => calls.push('retry'), switchToH264Source: () => calls.push('h264'), showFallbackUI: (x) => calls.push('ui:' + x) });
  ok(video.handlers.error.length === 1, '监听 error');
  const fire = (code) => { video.error = code === null ? null : { code }; video.handlers.error[0](); };
  fire(2);
  ok(calls.join() === 'retry' && reports[0].code === 2 && reports[0].src === 'https://cdn.example.com/a.m3u8', '网络错误（2）：换备用 CDN 重试，并带上错误码与地址上报');
  fire(3);
  ok(calls.join() === 'retry,h264', '解码错误（3）：切到 H.264 的源');
  fire(4);
  ok(calls.join() === 'retry,h264,ui:格式不支持', '格式不支持（4）：展示兜底界面');
  fire(5);
  ok(calls.at(-1) === 'ui:播放失败', '不认识的错误码：通用提示');
  fire(null);
  ok(calls.at(-1) === 'ui:播放失败' && reports.at(-1).code === undefined, '拿不到错误对象：不崩，走通用提示');
});

await T('H5-285 自动播放引导（修前 video 未声明；手势到达时如果已经在静音播放，声音不会恢复）', async () => {
  const build = (sound) => {
    const store = { sound }; const document = mkTarget();
    const video = mkTarget(); video.muted = true; video.paused = true;
    load('H5-285', ['setupAutoplayGuide'], { localStorage: { getItem: (k) => store[k] ?? null }, document }).setupAutoplayGuide(video);
    return { document, video };
  };
  const a = build('off');
  ok(!a.document.handlers.pointerdown && !a.video.handlers.playing, '用户选过「始终静音」：不再监听，不恢复声音');
  const b = build(null);
  ok(b.document.handlers.pointerdown.length === 1 && b.document.opts.pointerdown.once === true && b.video.handlers.playing.length === 1, '监听一次手势与开播事件');
  b.video.handlers.playing[0]();
  ok(b.video.muted === true, '手势之前开播：保持静音');
  b.document.handlers.pointerdown[0]();
  ok(b.video.muted === true, '手势到了但还没开播：等开播再说');
  b.video.paused = false; b.video.handlers.playing[0]();
  ok(b.video.muted === false, '手势之后开播：恢复声音');
  const c = build(null);
  c.video.paused = false;
  c.document.handlers.pointerdown[0]();
  ok(c.video.muted === false, '手势到达时已经在静音播放：立即恢复声音');
});

await T('H5-286 Worker 异常回传（修前 worker / resolve / reject 都是未定义标识符，加载即崩；没有「一次调用对一次结果」的配对）', async () => {
  const posted = []; const reports = [];
  const worker = { postMessage: (p) => posted.push(p) };
  const self = { postMessage: (p) => posted.push(p) };
  const heavy = async (d) => { if (d === 'throw') throw Object.assign(new Error('bad input'), { code: 'E_BAD' }); return d * 2; };
  const m = load('H5-286', ['wrapWorker'], { self, heavy });
  const call = m.wrapWorker(worker, (x) => reports.push(x));
  const p1 = call({ a: 1 }); const p2 = call({ a: 2 });
  ok(posted.length === 2 && posted[0].a === 1 && posted[1].a === 2, '调用即发消息');
  worker.onmessage({ data: { ok: true, data: 'r1' } });
  ok((await p1) === 'r1', '成功消息：resolve 数据');
  let settled = false; p2.then(() => { settled = true; }, () => { settled = true; });
  await new Promise((r) => setTimeout(r, 0));
  ok(!settled, '只交给最早的那一次调用，后来的调用继续等');
  worker.onmessage({ data: { ok: false, error: { message: 'boom', code: 'E1', name: 'Fail' } } });
  const err = await p2.catch((e) => e);
  ok(err instanceof Error && err.message === 'boom' && err.code === 'E1' && err.name === 'Fail', '失败消息：reject 成 Error，带上错误码与名字');
  let pd = 0;
  worker.onerror({ message: 'Uncaught TypeError in worker', preventDefault: () => { pd++; } });
  ok(pd === 1 && reports.length === 1 && reports[0].type === 'worker-fatal' && reports[0].msg === 'Uncaught TypeError in worker', '脚本级崩溃：onerror 阻止默认弹错，单独上报');
  await self.onmessage({ data: 21 });
  ok(posted.at(-1).ok === true && posted.at(-1).data === 42, 'worker 侧：算完回 { ok: true, data }');
  await self.onmessage({ data: 'throw' });
  const bad = posted.at(-1);
  ok(bad.ok === false && bad.error.message === 'bad input' && bad.error.code === 'E_BAD' && bad.error.name === 'Error', 'worker 侧：抛错回 { ok: false, error }，不把线程带崩');
});

await T('H5-288（未改，冒烟）点通知复用已开窗口', async () => {
  const waits = []; const navs = []; const opened = []; let list = [];
  const self = mkTarget(); self.registration = { scope: 'https://m.example.com/app/' };
  const waitUntil = (p) => waits.push(p);
  load('H5-288', [], { self, clients: { matchAll: async () => list, openWindow: async (u) => { opened.push(u); return 'win'; } } });
  const click = (data) => { self.handlers.notificationclick[0]({ notification: { data }, waitUntil }); return waits.at(-1); };
  let focused = 0;
  list = [{ url: 'https://m.example.com/app/index.html', navigate: (u) => navs.push(u), focus: () => { focused++; return 'focused'; } }];
  ok((await click({ deepLink: '/order/1' })) === 'focused' && navs.join() === '/order/1' && opened.length === 0, '已有本站窗口：导航到深链并聚焦，不新开');
  list = [{ url: 'https://other.example.com/x' }];
  ok((await click({ deepLink: '/order/2' })) === 'win' && opened.join() === '/order/2', '没有本站窗口：openWindow');
  list = [];
  ok((await click(undefined)) === 'win' && opened.at(-1) === '/', '通知没带深链：回首页');
});

await T('H5-289（未改，文本级冒烟）WebTransport：顶层 await 只能在模块里跑', async () => {
  const src = H.block('H5-289').code;
  ok(src.includes("'WebTransport' in window") && src.includes('new WebTransport(') && src.includes('await wt.ready;'), '特性检测后才构造，等 ready 再发');
  ok(src.includes('wt.datagrams.writable.getWriter()') && src.includes('new TextEncoder().encode('), '不可靠通道走 datagrams');
  ok(src.includes('new WebSocket('), '不支持时回落 WebSocket');
});

await T('H5-290 输入中状态（修前 input / ws 未声明；注释写 500ms 节流但每次输入都发；接收方每来一条就再起一个过期计时器，最早那个到点会把还在输入的提示藏掉）', async () => {
  const timers = H.fakeTimers(); let clock = 1000; const sent = [];
  const input = mkTarget(); const ws = { send: (s) => sent.push(JSON.parse(s)) };
  const shown = []; const hidden = [];
  const m = load('H5-290', ['setupTyping', 'onTyping'], { Date: { now: () => clock }, setTimeout: timers.set, clearTimeout: timers.clear, showTypingIndicator: (c) => shown.push(c), hideTypingIndicator: (c) => hidden.push(c) });
  m.setupTyping(input, ws, 'c1');
  const type = () => input.handlers.input[0]();
  type();
  ok(sent.length === 1 && sent[0].type === 'TYPING' && sent[0].convId === 'c1' && timers.size() === 1 && timers.at(1) === 3000, '第一次输入：发 TYPING，起 3s 停手计时');
  clock = 1200; type();
  ok(sent.length === 1 && timers.size() === 1 && timers.at(1) === undefined && timers.at(2) === 3000, '500ms 内的连续输入：不再发，停手计时重新起');
  clock = 1600; type();
  ok(sent.length === 2 && sent[1].type === 'TYPING', '隔了 500ms 还在输入：再发一次');
  await timers.tick(2999);
  ok(sent.length === 2, '停手未满 3s：不发 STOP');
  await timers.tick(1);
  ok(sent.length === 3 && sent[2].type === 'TYPING_STOP' && sent[2].convId === 'c1', '停手 3s：发 STOP');
  clock = 2000; type();
  ok(sent.length === 3, 'STOP 之后马上又输入但没到 500ms：只重起停手计时');
  await timers.tick(2999);
  ok(sent.length === 3, '这次输入没发 TYPING，也就不发 STOP');
  clock = 2700; type();
  ok(sent.length === 4 && sent[3].type === 'TYPING', '隔够 500ms 再输入：重新发 TYPING');
  await timers.tick(3000);
  ok(sent.at(-1).type === 'TYPING_STOP' && timers.size() === 0, '计时清空');
  m.onTyping({ convId: 'a' }); m.onTyping({ convId: 'a' });
  ok(shown.join() === 'a,a' && timers.size() === 1, '接收：展示输入中，同一会话续期不叠计时器');
  m.onTyping({ convId: 'b' });
  await timers.tick(3000);
  ok(hidden.length === 0, '5s 内没过期');
  m.onTyping({ convId: 'a' });
  await timers.tick(2000);
  ok(hidden.join() === 'b' && timers.size() === 1, 'b 到期消失；a 中途续期，计时还没到');
  await timers.tick(2999);
  ok(hidden.join() === 'b', '续期后的 a 还没到 5s');
  await timers.tick(1);
  ok(hidden.join() === 'b,a' && timers.size() === 0, 'a 过期消失，没收到 STOP 也能自愈');
});

await T('H5-291（未改，冒烟）Canvas 文字自动换行与省略', async () => {
  const fills = []; const ctx = { measureText: (s) => ({ width: s.length * 10 }), fillText: (s, x, y) => fills.push([s, x, y]) };
  const m = load('H5-291', ['wrapText'], {});
  let rows = m.wrapText(ctx, 'abcdefgh', 5, 7, 30, 20);
  ok(rows.join('|') === 'abc|def|gh' && fills.map((f) => f.join()).join(';') === 'abc,5,7;def,5,27;gh,5,47', '按宽度逐字断行，行距递增');
  fills.length = 0;
  rows = m.wrapText(ctx, 'abcdefghij', 0, 0, 30, 20);
  ok(rows.join('|') === 'abc|def|gh…' && fills.length === 3, '超过行数上限：末行截断加省略号');
  fills.length = 0;
  rows = m.wrapText(ctx, 'abcdefghijklm', 0, 0, 30, 20, 2);
  ok(rows.join('|') === 'abc|de…', '行数上限可调');
  fills.length = 0;
  rows = m.wrapText(ctx, 'abc', 0, 0, 30, 20);
  ok(rows.join('|') === 'abc', '一行放得下：不省略');
});

await T('H5-326（未改，冒烟）弱网请求收敛', async () => {
  const build = (conn, document = {}) => {
    const urls = []; const stops = []; const lows = [];
    const m = load('H5-326', ['loadFirstScreen', 'isPoorNet'], { navigator: { connection: conn }, fetch: async (u) => { urls.push(u); return { json: async () => ({ u }) }; }, document: { querySelectorAll: () => ['i1', 'i2'], ...document }, stopPrefetch: () => stops.push(1), setLowQuality: (i) => lows.push(i) });
    return { m, urls, stops, lows };
  };
  const conn4g = mkTarget(); Object.assign(conn4g, { effectiveType: '4g', rtt: 50 });
  const a = build(conn4g);
  ok(!a.m.isPoorNet && (await a.m.loadFirstScreen(['a', 'b'])).u === '/api/aggregate?ids=a,b&lite=0', '正常网络：一个聚合接口，lite=0');
  ok(a.stops.length === 0, '网络没变差：不停预取');
  Object.assign(conn4g, { effectiveType: '2g' });
  conn4g.handlers.change[0]();
  ok(a.stops.length === 1 && a.lows.join() === 'i1,i2', '网络变 2g：停预取，图片降质');
  const b = build(Object.assign(mkTarget(), { effectiveType: '3g', rtt: 900 }));
  ok(b.m.isPoorNet === true && (await b.m.loadFirstScreen(['a'])).u === '/api/aggregate?ids=a&lite=1', 'rtt 超过 800ms：算弱网，lite=1');
  const c = build(Object.assign(mkTarget(), { effectiveType: '4g', rtt: 50, saveData: true }));
  ok(c.m.isPoorNet === true && (await c.m.loadFirstScreen([])).u === '/api/aggregate?ids=&lite=1', '省流模式：算弱网');
  const d = build(undefined, { querySelectorAll: () => [] });
  ok(!d.m.isPoorNet && (await d.m.loadFirstScreen(['x'])).u === '/api/aggregate?ids=x&lite=0', '没有 Network Information API：按正常网络');
});

await T('H5-328 内核兼容（修前降级分支里直接用了没定义的 ioLazy / scrollLazy）', async () => {
  const build = (hasIO) => {
    const insts = [];
    class Img { constructor() { insts.push(this); this.width = 0; this.height = 0; } set src(v) { this._src = v; } }
    const window = { fetch: () => {}, ...(hasIO ? { IntersectionObserver: class {} } : {}) };
    const m = load('H5-328', ['pickLazyLoader'], { WebAssembly: { validate: () => true }, window, Image: Img });
    return { m, window, insts };
  };
  const a = build(true);
  const caps = a.window.__CAPS__;
  ok(caps.wasm === true && caps.fetch === true && caps.IntersectionObserver === true, '同步能力：wasm / fetch / IO 探测结果');
  ok(caps.webp === false && a.insts.length === 1, 'WebP 样张加载完成之前先按不支持');
  a.insts[0].width = 1; a.insts[0].height = 1; a.insts[0].onload();
  ok(caps.webp === true, '样张能解出来：回填支持');
  ok(a.m.pickLazyLoader('io', 'scroll') === 'io', '支持 IntersectionObserver：用它');
  const b = build(false);
  ok(b.window.__CAPS__.IntersectionObserver === false && b.m.pickLazyLoader('io', 'scroll') === 'scroll', '不支持：退回 scroll 监听');
  b.insts[0].onerror();
  ok(b.window.__CAPS__.webp === false, '样张加载失败：不支持');
  const c = build(true);
  ok(c.insts[0]._src.startsWith('data:image/webp;base64,'), '探测用的是内联的 1x1 webp 样张');
});

await T('H5-334 键盘遮挡（修前兜底函数里 input 未声明）', async () => {
  const timers = H.fakeTimers(); const scrolls = [];
  const el = { scrollIntoView: (o) => scrolls.push(['el', o.block]) };
  const vv = mkTarget(); vv.height = 800;
  const window = { visualViewport: vv, innerHeight: 800, scrollTo: (x, y) => scrolls.push(['win', x, y]) };
  const document = { activeElement: el };
  const m = load('H5-334', ['keepVisibleOnFocus'], { window, document, setTimeout: timers.set });
  const input = mkTarget(); input.scrollIntoView = function (o) { scrolls.push(['input', o.block, this]); };
  ok(vv.handlers.resize.length === 1, '有 visualViewport：监听 resize');
  vv.height = 500; vv.handlers.resize[0]();
  ok(scrolls.length === 1 && scrolls[0][0] === 'el' && scrolls[0][1] === 'center', '键盘弹出（高度差超过 100）：当前输入框滚到中间');
  vv.height = 790; vv.handlers.resize[0]();
  ok(scrolls.length === 2 && scrolls[1][0] === 'win' && scrolls[1][1] === 0 && scrolls[1][2] === 0, '键盘收起：窗口复位');
  m.keepVisibleOnFocus(input);
  ok(timers.size() === 0 && scrolls.length === 2, '先注册，聚焦时才排');
  input.handlers.focus[0]();
  ok(timers.size() === 1 && timers.at(1) === 300 && scrolls.length === 2, '聚焦后延时 300ms（iOS）');
  await timers.tick(299);
  ok(scrolls.length === 2, '300ms 之内不滚');
  await timers.tick(1);
  ok(scrolls.length === 3 && scrolls[2][0] === 'input' && scrolls[2][1] === 'center' && scrolls[2][2] === input, '300ms 后把输入框滚进可视区');
});

await T('H5-338 跟手动画（修前 el / max 未声明；touchmove 每次都 requestAnimationFrame，一帧能排多次渲染；新手势不打断惯性）', async () => {
  const build = () => { const raf = rafKit(); const el = mkTarget(); el.style = {}; const m = load('H5-338', ['setupDrag'], { requestAnimationFrame: raf.raf, cancelAnimationFrame: raf.caf }); m.setupDrag(el, 50); return { raf, el }; };
  const { raf, el } = build();
  const touch = (type, cx) => { el.handlers[type][0]({ touches: [{ clientX: cx }] }); };
  touch('touchstart', 100);
  ok(el.handlers.touchmove && el.opts.touchmove && el.opts.touchmove.passive === true, 'touchmove 用 passive，不阻塞滚动');
  touch('touchmove', 110); touch('touchmove', 120); touch('touchmove', 130);
  ok(raf.size() === 1 && el.style.transform === undefined, '一帧内多次 touchmove：只排一次渲染，这一帧里不写样式');
  raf.frame();
  ok(px(el) === 10 && raf.size() === 0, '帧回调里按最后一次的位移写 transform');
  for (let i = 0; i < 5; i++) { touch('touchmove', 140 + i * 10); raf.frame(); }
  ok(px(el) === 60, '正常拖动跟手');
  touch('touchmove', 190); raf.frame();
  ok(px(el) === 63, '越界之后阻尼 0.3');
  touch('touchend');
  ok(px(el) === 72.5 && raf.size() === 1, '松手后惯性继续往前滑，并排下一帧');
  raf.frame();
  ok(px(el) > 72.5 && px(el) < 82, '惯性每帧速度乘 0.95');
  const b = build();
  const t0 = (type, cx) => b.el.handlers[type][0]({ touches: [{ clientX: cx }] });
  t0('touchstart', 0); t0('touchmove', 10); b.raf.frame(); t0('touchmove', 20); b.raf.frame(); t0('touchmove', 30); b.raf.frame();
  t0('touchend');
  ok(px(b.el) === 39.5 && b.raf.size() === 1, '松手：先走一步惯性并排后续');
  t0('touchstart', 30);
  ok(b.raf.cancelled.length === 2 && b.raf.size() === 0, '新的手势：取消在排的惯性');
  const e2 = build();
  const t3 = (type, cx) => e2.el.handlers[type][0]({ touches: [{ clientX: cx }] });
  t3('touchstart', 0); t3('touchmove', 10); t3('touchend'); e2.raf.frame();
  ok(px(e2.el) >= 10, '这一帧还没渲染就松手：最后这段位移不丢');
  t0('touchmove', 40); b.raf.frame();
  ok(px(b.el) === 49.5, '新手势从当前值接续，不被旧惯性带着走');
  const c = build();
  const t1 = (type, cx) => c.el.handlers[type][0]({ touches: [{ clientX: cx }] });
  t1('touchstart', 0); t1('touchmove', 20); c.raf.frame(); t1('touchend');
  let n = 0;
  for (; n < 200 && c.raf.size() > 0; n++) c.raf.frame();
  ok(n === 71 && c.raf.size() === 0, '惯性衰减到速度不超过 0.5 就停，不留循环');
  ok(px(c.el) > 390 && px(c.el) < 391, `松手时速度 20：滑行距离趋于速度 / 衰减率（实际 ${px(c.el).toFixed(2)}）`);
  const d = build();
  const t2 = (type, cx) => d.el.handlers[type][0]({ touches: [{ clientX: cx }] });
  t2('touchstart', 100); t2('touchmove', 90); d.raf.frame();
  ok(px(d.el) === -10, '向左拖：负方向');
  t2('touchend');
  for (let i = 0; i < 200 && d.raf.size() > 0; i++) d.raf.frame();
  ok(px(d.el) < -190 && px(d.el) > -191, '向左松手：同样惯性衰减');
});

await T('H5-341 页面内实时消息（修前 EventSource 片段里的 render / saveLastMsgId / idb / api 未声明）', async () => {
  const made = [];
  class ES { constructor(url) { this.url = url; made.push(this); } }
  const rendered = []; const saved = []; const urls = [];
  const m = load('H5-341', ['setupStream', 'syncMissed', 'notify'], { EventSource: ES, idb: { get: async (k) => { if (k === 'lastMsgId') return 42; } }, api: { get: async (u) => { urls.push(u); return [{ id: 43, text: 'a' }, { id: 44, text: 'b' }]; } } });
  const es = m.setupStream((msg) => rendered.push(msg), (id) => saved.push(id));
  ok(es === made[0] && es.url === '/api/msg/stream?token=...', '连上流，返回连接');
  es.onmessage({ data: JSON.stringify({ id: 7, text: 'hi' }) });
  ok(rendered.length === 1 && rendered[0].id === 7 && saved.join() === '7', '收到消息：渲染并记下位置');
  await m.syncMissed((msg) => rendered.push(msg));
  ok(urls.join() === '/api/msg/missed?after=42' && rendered.length === 3, '打开页面：从上次的位置补拉');
  const notes = [];
  class N { constructor(title, opts) { notes.push({ title, ...opts }); } }
  N.permission = 'granted';
  const m2 = load('H5-341', ['notify'], { EventSource: ES, Notification: N, isHybrid: () => false });
  m2.notify({ id: 9, text: 'yo' });
  ok(notes.length === 1 && notes[0].title === '新消息' && notes[0].body === 'yo' && notes[0].tag === 9, '已授权且在浏览器里：弹通知，tag 防重复');
  N.permission = 'denied'; m2.notify({ id: 10, text: 'yo' });
  ok(notes.length === 1, '没授权：不弹');
  N.permission = 'granted';
  const m3 = load('H5-341', ['notify'], { EventSource: ES, Notification: N, isHybrid: () => true });
  m3.notify({ id: 11, text: 'yo' });
  ok(notes.length === 1, 'App 内：不走浏览器通知');
});

await T('H5-348 图片内存（修前对象 URL 片段里的 img / blob 未声明）', async () => {
  const rec = [];
  const m = load('H5-348', ['loadThumb', 'setObjectUrl'], { fetch: async (s) => ({ blob: async () => 'BLOB:' + s }), createImageBitmap: async (b, o) => { rec.push([b, o]); return 'bmp'; } });
  ok((await m.loadThumb('a.png', 100, 50)) === 'bmp' && rec[0][0] === 'BLOB:a.png', '返回解码位图');
  ok(rec[0][1].resizeWidth === 100 && rec[0][1].resizeHeight === 50 && rec[0][1].resizeQuality === 'low', '解码时就缩到目标尺寸');
  const revoked = [];
  const m2 = load('H5-348', ['setObjectUrl'], { URL: { createObjectURL: () => 'blob:u1', revokeObjectURL: (u) => revoked.push(u) } });
  const img = {};
  m2.setObjectUrl(img, 'B2');
  ok(img.src === 'blob:u1' && revoked.length === 0, '赋给 img.src');
  img.onload();
  ok(revoked.join() === 'blob:u1', '加载完成就回收');
});

H.done(15);
process.exit(0);
})();
