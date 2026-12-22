// g158 行为断言 A 段：H5-247 ~ H5-276（15 段）：10 张改动 + 5 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g158a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
// 事件目标替身：handlers 里按事件名存回调，fire 时调用
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };

(async () => {
await T('H5-247（未改，冒烟）WebSocket 大消息分片', async () => {
  const sent = [];
  const m = load('H5-247', ['sendBig'], { ws: { send: (s) => sent.push(JSON.parse(s)) } });
  const data = { text: 'x'.repeat(200 * 1024), n: 1 };
  const json = JSON.stringify(data);
  m.sendBig(data, 's1');
  const chunks = sent.filter((x) => x.type === 'CHUNK');
  ok(sent.length === chunks.length + 1 && sent.at(-1).type === 'CHUNK_END' && sent.at(-1).streamId === 's1', '分片发完补一条结束标记');
  ok(chunks.every((c) => c.streamId === 's1' && c.total === chunks.length && c.data.length <= 64 * 1024) && chunks.map((c) => c.idx).join() === chunks.map((_, i) => i).join(), '每片不超过 64KB，带序号与总数');
  ok(chunks.map((c) => c.data).join('') === json && Math.ceil(json.length / (64 * 1024)) === chunks.length, '按序拼回去就是原消息');
  sent.length = 0; m.sendBig({ a: 1 }, 's2');
  ok(sent.length === 2 && sent[0].data === '{"a":1}', '小消息只有一片');
});

await T('H5-250 PWA 安装（修前 installBtn 是未定义标识符，加载即崩；事件没来就点按钮会直接崩；答里的 appinstalled 没有代码）', async () => {
  const handlers = {}; let pd = 0, prompted = 0; const reports = []; let shown = 0; let outcome = 'accepted';
  const btn = {};
  const m = load('H5-250', ['setupInstallPrompt'], { addEventListener: (ev, fn) => { (handlers[ev] ||= []).push(fn); } });
  m.setupInstallPrompt(btn, { report: (x) => reports.push(x), showInstallBtn: () => { shown++; } });
  ok(handlers.beforeinstallprompt.length === 1 && handlers.appinstalled.length === 1, '监听 beforeinstallprompt 与 appinstalled');
  await btn.onclick();
  ok(prompted === 0 && reports.length === 0, '事件还没来：点了也不报错');
  const mkEvt = () => ({ preventDefault: () => { pd++; }, prompt: () => { prompted++; }, userChoice: Promise.resolve({ outcome }) });
  handlers.beforeinstallprompt[0](mkEvt());
  ok(pd === 1 && shown === 1, '拦下默认弹条，交给自己决定何时展示按钮');
  await btn.onclick();
  ok(prompted === 1 && reports[0].install === 'accepted', '业务时机调 prompt()，结果上报');
  await btn.onclick();
  ok(prompted === 1, '提示对象用一次就作废');
  outcome = 'dismissed'; handlers.beforeinstallprompt[0](mkEvt());
  await btn.onclick();
  ok(prompted === 2 && reports[1].install === 'dismissed', '用户拒绝也上报');
  handlers.appinstalled[0]();
  ok(reports[2].install === 'appinstalled', '安装成功有确认事件');
});

await T('H5-251 SW 生命周期（修前 install 里用的是不存在的全局 cache（应为 caches）、且没先 open 本版缓存；registration 是未定义标识符，加载即崩）', async () => {
  const self = mkTarget(); const added = []; const deleted = []; const waits = []; const posted = []; const swH = {}; let reloaded = 0;
  const caches = { open: async (v) => ({ addAll: async (a) => { added.push([v, a]); } }), keys: async () => ['v3', 'v2', 'v1'], delete: async (k) => { deleted.push(k); } };
  const m = load('H5-251', ['forceUpdate'], {
    self, caches, CACHE_VERSION: 'v3', ASSETS: ['/index.html', '/app.css'],
    navigator: { serviceWorker: { addEventListener: (ev, fn) => { swH[ev] = fn; } } }, location: { reload: () => { reloaded++; } },
  });
  self.handlers.install[0]({ waitUntil: (p) => waits.push(p) });
  self.handlers.activate[0]({ waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  ok(added.length === 1 && added[0][0] === 'v3' && added[0][1].join() === '/index.html,/app.css', 'install：打开本版缓存再预缓存资源');
  ok(deleted.sort().join() === 'v1,v2', 'activate：只删别的版本的缓存');
  m.forceUpdate({ waiting: { postMessage: (x) => posted.push(x) } });
  swH.controllerchange();
  ok(posted.join() === 'SKIP_WAITING' && reloaded === 1, '主线程通知等待中的新版本跳过等待，控制器变更后刷新');
  m.forceUpdate({ waiting: null });
  ok(posted.length === 1, '没有等待中的 SW：不发消息也不报错');
});

await T('H5-252（未改，冒烟）SW 更新检测', async () => {
  const self = mkTarget(); let updates = 0, toast = 0, skipped = 0; let iv = null;
  const registration = { waiting: null, update: async () => { updates++; } };
  load('H5-252', [], { self, registration, showUpdateToast: () => { toast++; }, setInterval: (fn, ms) => { iv = { fn, ms }; } });
  ok(iv.ms === 60000 && self.handlers.message.length === 1, '每 60 秒检查一次');
  await iv.fn();
  ok(updates === 1 && toast === 0, '没有等待中的版本：不提示');
  registration.waiting = {};
  await iv.fn();
  ok(updates === 2 && toast === 1, '有等待中的版本：弹更新提示');
  self.skipWaiting = () => { skipped++; };
  self.handlers.message[0]({ data: 'SKIP_WAITING' }); self.handlers.message[0]({ data: 'other' });
  ok(skipped === 1, '收到 SKIP_WAITING 才跳过等待');
});

await T('H5-254（未改，冒烟）离线兜底', async () => {
  const self = mkTarget(); let responds = null;
  const req = (url, mode) => ({ url, mode });
  const fetch = async (r) => { if (r.url === '/x') throw new Error('down'); return 'net:' + r.url; };
  const key = (k) => (typeof k === 'string' ? k : k.url);   // 导航分支传的是字符串，静态资源分支传的是 Request
  const caches = { match: async (k) => (key(k) === '/offline.html' ? 'OFFLINE' : key(k) === '/a.js' ? 'cached:/a.js' : null) };
  load('H5-254', [], { self, fetch, caches });
  const run = async (r) => { let promise; responds = (p) => { promise = p; }; self.handlers.fetch[0]({ request: r, respondWith: responds }); return promise; };
  ok((await run(req('/x', 'navigate'))) === 'OFFLINE', '导航请求网络失败：回离线页');
  ok((await run(req('/page', 'navigate'))) === 'net:/page', '导航请求正常：走网络');
  ok((await run(req('/a.js', 'no-cors'))) === 'cached:/a.js' && (await run(req('/b.js', 'no-cors'))) === 'net:/b.js', '静态资源：缓存优先，没有再走网络');
});

await T('H5-257 Background Sync（修前括号少一个，整块是语法错；顶层 await 在普通脚本里也是语法错；补发时服务端回 500 也照样把消息从队列里删掉）', async () => {
  const self = mkTarget(); const put = []; const regged = []; const posts = []; const dels = []; let waits = null;
  const fetch = async (url, o) => { posts.push([url, o.method, o.body]); return { ok: JSON.parse(o.body).id !== 2 }; };
  const m = load('H5-257', ['queueMessage'], { self, idbPut: async (...a) => { put.push(a); }, registration: { sync: { register: async (t) => { regged.push(t); } } }, idbAll: async () => [{ id: 1 }, { id: 2 }, { id: 3 }], idbDelete: async (...a) => { dels.push(a); }, fetch });
  await m.queueMessage({ id: 1, text: 'hi' });
  ok(put.length === 1 && put[0][0] === 'outbox' && put[0][1].id === 1 && regged.join() === 'send-msg', '弱网下先落 IndexedDB，再登记同步任务');
  self.handlers.sync[0]({ tag: 'other', waitUntil: (p) => { waits = p; } });
  ok(waits === null, '别的 tag 不处理');
  self.handlers.sync[0]({ tag: 'send-msg', waitUntil: (p) => { waits = p; } });
  await waits;
  ok(posts.length === 3 && posts.every((p) => p[0] === '/api/msg' && p[1] === 'POST') && dels.map((d) => d[1]).sort().join() === '1,3', '补发全部消息；发成功的才删，失败的留在队列里');
});

await T('H5-258 Badging（修前 ws 是未定义标识符，加载即崩）', async () => {
  const calls = []; const navigator = { setAppBadge: (n) => { calls.push(n); }, clearAppBadge: () => { calls.push('clear'); } };
  const m = load('H5-258', ['syncBadge', 'bindUnread'], { navigator });
  let ws = {};
  m.bindUnread(ws);
  ws.onmessage({ data: JSON.stringify({ type: 'UNREAD', count: 5 }) });
  ws.onmessage({ data: JSON.stringify({ type: 'OTHER', count: 9 }) });
  ws.onmessage({ data: JSON.stringify({ type: 'UNREAD', count: 0 }) });
  ok(calls.join() === '5,clear', '有未读设数字，清零时清除');
  const m2 = load('H5-258', ['syncBadge'], { navigator: {} });
  m2.syncBadge(3);
  ok(calls.length === 2, '不支持 Badging 的平台：静默跳过');
});

await T('H5-262 文件系统访问（修前顶层 await 加未定义的 showOpenFilePicker；读了 file 却用不上，写入的是未定义的 fileText）', async () => {
  const picked = []; const written = []; let closed = 0;
  const handle = { getFile: async () => ({ text: async () => 'hello md' }), createWritable: async () => ({ write: async (t) => { written.push(t); }, close: async () => { closed++; } }) };
  const m = load('H5-262', ['openAndSave'], { showOpenFilePicker: async (o) => { picked.push(o); return [handle]; } });
  await m.openAndSave();
  ok(picked[0].types[0].accept['text/plain'].join() === '.md' && written.join() === 'HELLO MD' && closed === 1, '选文件、读内容、改写后保存回原文件');
});

await T('H5-263 Web Share（修前 shareBtn 是未定义标识符，加载即崩）', async () => {
  let shared = null; let cancels = false; const reports = []; const toasts = []; const copied = [];
  const mk = (navigator) => load('H5-263', ['setupShare'], { navigator, location: { href: 'https://x.com/p/1' } });
  let m = mk({ share: async (d) => { shared = d; if (cancels) throw new Error('AbortError'); } });
  const btn = {};
  m.setupShare(btn, { report: (x) => reports.push(x), toast: (x) => toasts.push(x) });
  await btn.onclick();
  ok(shared.url === 'https://x.com/p/1' && shared.title === '好文推荐' && reports[0].share === 'ok', '支持时唤起系统分享并上报');
  cancels = true;
  await btn.onclick();
  ok(reports.length === 1, '用户取消不算错误');
  m = mk({ clipboard: { writeText: async (u) => { copied.push(u); } } });
  const btn2 = {};
  m.setupShare(btn2, { report: (x) => reports.push(x), toast: (x) => toasts.push(x) });
  await btn2.onclick();
  ok(copied.join() === 'https://x.com/p/1' && toasts.length === 1, '不支持时降级：复制链接并提示');
});

await T('H5-264（未改，冒烟）剪贴板富文本', async () => {
  const written = []; const fallback = [];
  const item = class { constructor(map) { this.map = map; } };
  const node = { outerHTML: '<b>hi</b>', textContent: 'hi' };
  let m = load('H5-264', ['copyRich'], { navigator: { clipboard: { write: async (x) => { written.push(x); } } }, window: { ClipboardItem: item }, ClipboardItem: item, fallbackExecCommand: (t) => { fallback.push(t); } });
  await m.copyRich(node);
  ok(written.length === 1 && written[0][0] instanceof item && (await written[0][0].map['text/html'].text()) === '<b>hi</b>' && (await written[0][0].map['text/plain'].text()) === 'hi' && written[0][0].map['text/html'].type === 'text/html', 'HTML 与纯文本两种格式一起写入');
  m = load('H5-264', ['copyRich'], { navigator: {}, window: {}, fallbackExecCommand: (t) => { fallback.push(t); } });
  await m.copyRich(node);
  ok(fallback.join() === 'hi', '老浏览器：退回 execCommand');
});

await T('H5-265 传感器权限（修前 shakeBtn 是未定义标识符，加载即崩；有的机型 devicemotion 事件的 acceleration 是 null，解构后取 x 会抛错）', async () => {
  const global = mkTarget(); let shakes = 0; let state = 'granted';
  const mk = (DeviceMotionEvent) => load('H5-265', ['setupShake'], { DeviceMotionEvent, addEventListener: global.addEventListener });
  let m = mk(class { static requestPermission = async () => state; });
  const btn = {};
  m.setupShake(btn, () => { shakes++; });
  await btn.onclick();
  const fire = global.handlers.devicemotion[0];
  ok(global.handlers.devicemotion.length === 1, 'iOS：先申请权限');
  fire({ acceleration: { x: 30, y: 0, z: 0 } }); fire({ acceleration: { x: 3, y: 4, z: 0 } });
  ok(shakes === 1, '加速度超过阈值才触发');
  fire({ acceleration: null });
  ok(shakes === 1, 'acceleration 为 null 时不报错');
  state = 'denied'; global.handlers.devicemotion.length = 0;
  await btn.onclick();
  ok(global.handlers.devicemotion.length === 0, '用户拒绝：不监听');
  m = mk(class {});
  const btn2 = {};
  m.setupShake(btn2, () => { shakes++; });
  await btn2.onclick();
  ok(global.handlers.devicemotion.length === 1, '不需要申请权限的平台：直接监听');
});

await T('H5-268（未改，冒烟）滚动穿透', async () => {
  const scrolled = []; const body = { style: { cssText: '' } };
  const m = load('H5-268', ['lockScroll'], { scrollY: 340, document: { body }, scrollTo: (...a) => { scrolled.push(a); } });
  const unlock = m.lockScroll();
  ok(body.style.cssText === 'position:fixed;top:-340px;width:100%', '锁定：fixed 并把当前滚动位置写进 top');
  unlock();
  ok(body.style.cssText === '' && scrolled[0].join() === '0,340', '解锁：还原样式与滚动位置');
});

await T('H5-272 JSBridge 调用（修前回调表用的 cbId 是未定义变量，一调就崩；iOS 的 messageHandlers 上没有 postMessage；回调登记在发送之后，原生同步回调时接不到）', async () => {
  const sent = []; const tos = []; const pendingCbs = {};
  const window = {};
  const cleared = [];
  const stubs = { window, pendingCbs, navigator: { userAgent: 'Mozilla/5.0 MyApp/3.2' }, setTimeout: (fn) => { tos.push(fn); return tos.length; }, clearTimeout: (id) => { cleared.push(id); } };
  const m = load('H5-272', ['isNative', 'callBridge'], stubs);
  ok(m.isNative() === true && load('H5-272', ['isNative'], { ...stubs, navigator: { userAgent: 'Mozilla/5.0 Chrome/120' } }).isNative() === false, 'UA 判断环境');
  ok((await H.throws(() => m.callBridge('pay', {}))) === 'no bridge' && tos.length === 1 && cleared.join() === '1', '没有桥：直接拒绝，并清掉定时器');
  let replySync = true;
  window.AndroidBridge = { postMessage: (s) => { const msg = JSON.parse(s); sent.push(msg); if (replySync) pendingCbs[msg.cb]({ ok: 1 }); } };
  const p = m.callBridge('pay', { amount: 9 });
  const r = await p;
  ok(r.ok === 1 && sent[0].name === 'pay' && sent[0].args.amount === 9 && typeof sent[0].cb === 'string' && Object.keys(pendingCbs).length === 0, 'Android 桥：带回调 id 发出去，原生同步回调也能接住，接完清掉登记');
  replySync = false; tos.length = 0;
  const p2 = m.callBridge('pay', {});
  tos[0]();
  ok((await H.throws(() => p2)) === 'bridge timeout' && Object.keys(pendingCbs).length === 0, '原生不回调：超时拒绝并清掉登记');
  delete window.AndroidBridge;
  const iosSent = [];
  window.webkit = { messageHandlers: { pay: { postMessage: (s) => { const msg = JSON.parse(s); iosSent.push(msg); pendingCbs[msg.cb]('ios-result'); } } } };
  ok((await m.callBridge('pay', { a: 1 })) === 'ios-result' && iosSent[0].name === 'pay', 'iOS 桥：按方法名取 handler 再 postMessage');
  ok((await H.throws(() => m.callBridge('other', {}))) === 'no bridge', 'iOS 上没有这个方法的 handler：按没有桥处理');
});

await T('H5-273 EXIF 方向修正（修前没关掉 createImageBitmap 的默认 EXIF 处理——新版浏览器默认已经按 EXIF 转正，这里再转一次就转两遍）', async () => {
  const opts = []; const ctxOps = []; let dims = [4000, 3000]; let orientation = 6;
  const ctx = new Proxy({}, { get: (_, k) => (k === 'rotate' ? (r) => { ctxOps.push([k, r]); } : (...a) => { ctxOps.push([k, ...a]); }), set: () => true });
  const canvas = () => { const c = { width: 0, height: 0, getContext: () => ctx, toDataURL: (t, q) => ({ type: t, q, width: c.width, height: c.height }) }; return c; };
  const m = load('H5-273', ['fixOrientation'], {
    exifr: { orientation: async () => orientation }, createImageBitmap: async (b, o) => { opts.push(o); return { width: dims[0], height: dims[1] }; },
    document: { createElement: () => canvas() },
  });
  let c = await m.fixOrientation('file');
  ok(opts[0] && opts[0].imageOrientation === 'none' && c.width === 3000 && c.height === 4000 && c.type === 'image/jpeg' && c.q === 0.85, '取原始像素（关掉 EXIF 自动处理），方向 6 时交换宽高，导出 JPEG');
  ok(JSON.stringify(ctxOps) === JSON.stringify([['translate', 1500, 2000], ['rotate', Math.PI / 2], ['drawImage', { width: 4000, height: 3000 }, -2000, -1500]]), '绕中心转 90 度后按原图尺寸画');
  orientation = 1; c = await m.fixOrientation('file');
  ok(c.width === 4000 && c.height === 3000 && ctxOps.at(-2)[1] === 0, '方向 1：不转');
  orientation = 3; c = await m.fixOrientation('file');
  ok(ctxOps.at(-2)[1] === Math.PI, '方向 3：转 180 度');
});

await T('H5-276（未改，冒烟）导出体积控制', async () => {
  const qs = [];
  const c = { toBlob: (cb, type, q) => { qs.push([type, q]); cb(new Blob(['x'.repeat(Math.round(q * 200))])); } };
  const m = load('H5-276', ['exportUnder']);
  const blob = await m.exportUnder(c, 120);
  ok(blob.size === 110 && qs.length === 4 && qs.every((x) => x[0] === 'image/jpeg') && qs[0][1] === 0.85 && Math.abs(qs[3][1] - 0.55) < 1e-9, '从 0.85 往下试，第一个达标的就返回');
  ok((await m.exportUnder(c, 10)) === undefined, '一路试到 0.4 仍超标：返回空，交给降分辨率');
});

H.done(15);
})();
