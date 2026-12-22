// g157 行为断言 C 段：H5-218 ~ H5-246（14 段）：9 张改动 + 5 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g157c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const mkCtx = () => { const c = { ops: [], args: {} }; for (const name of ['clearRect', 'fillRect', 'drawImage']) c[name] = (...a) => { c.ops.push(name); (c.args[name] ||= []).push(a); }; return c; };

(async () => {
await T('H5-218 MediaRecorder 录屏（修前 mimeType 写死 vp9——答里自己说「Safari 不支持 vp9」，在不支持的浏览器上 MediaRecorder 构造直接抛错）', async () => {
  const supported = ['video/webm;codecs=vp8', 'video/mp4'];
  let made = null; let stopped = 0; const started = []; const downloaded = [];
  class MediaRecorder {
    constructor(stream, opts) { made = { stream, opts }; this.ondataavailable = null; this.onstop = null; }
    start(ms) { started.push(ms); } stop() { stopped++; }
    static isTypeSupported(t) { return supported.includes(t); }
  }
  const track = { onended: null }; const stream = { getVideoTracks: () => [track] };
  const m = load('H5-218', ['startRecording'], { MediaRecorder });
  let rec = m.startRecording(stream, (...a) => downloaded.push(a));
  ok(rec instanceof MediaRecorder && made.stream === stream && made.opts.mimeType === 'video/webm;codecs=vp8' && made.opts.videoBitsPerSecond === 5e6, 'vp9 不支持时按 vp8 → webm → mp4 的顺序降级');
  supported.push('video/webm;codecs=vp9');
  rec = m.startRecording(stream, (...a) => downloaded.push(a));
  ok(made.opts.mimeType === 'video/webm;codecs=vp9' && started.join() === '1000,1000', '支持 vp9 就用 vp9，每秒出一个分片');
  rec.ondataavailable({ data: new Blob(['abc']) }); rec.ondataavailable({ data: new Blob(['defg']) });
  ok(typeof track.onended === 'function' && stopped === 0, '盯着屏幕轨道的结束事件');
  track.onended();
  ok(stopped === 1 && downloaded.length === 0, '用户点「停止共享」：停止录制');
  rec.onstop();
  ok(downloaded.length === 1 && downloaded[0][1] === 'rec.webm' && downloaded[0][0] instanceof Blob && downloaded[0][0].size === 7, '分片拼成 Blob 下载');
});

await T('H5-219 getUserMedia 约束（修前 flip() 申请了新流却没交给 video——切换前后摄只停了旧轨道，画面不会切；另外顶层 await 在普通脚本里是语法错）', async () => {
  const calls = []; const stopped = [];
  const mkStream = (tag) => ({ tag, getTracks: () => [{ stop: () => stopped.push(tag) }] });
  const streams = [mkStream('front'), mkStream('back'), mkStream('front2')];
  const video = { srcObject: null };
  const navigator = { mediaDevices: { getUserMedia: async (c) => { calls.push(c); return streams.shift(); } } };
  const m = load('H5-219', ['openCamera'], { navigator, document: { querySelector: () => video } });
  const cam = await m.openCamera(video);
  ok(calls[0].video.width.ideal === 1280 && calls[0].video.height.ideal === 720 && calls[0].video.facingMode === 'user' && calls[0].audio.echoCancellation === true, '初始约束：分辨率用 ideal、前摄');
  ok(video.srcObject.tag === 'front' && cam.stream().tag === 'front', '首开：流交给 video');
  await cam.flip();
  ok(stopped.join() === 'front' && calls[1].video.facingMode === 'environment' && video.srcObject.tag === 'back' && cam.stream().tag === 'back', '切后摄：先停旧轨道，再把新流交给同一个 video');
  await cam.flip('user');
  ok(stopped.join() === 'front,back' && calls[2].video.facingMode === 'user' && video.srcObject.tag === 'front2', '再切回前摄，旧轨道照样停掉');
});

await T('H5-220（未改，冒烟）自动播放降级', async () => {
  let plays = 0; const listeners = []; const removed = [];
  const v = { muted: false, play: () => { plays++; return plays === 1 ? Promise.reject(new Error('blocked')) : Promise.resolve(); } };
  load('H5-220', [], { document: { querySelector: () => v }, addEventListener: (...a) => listeners.push(a), removeEventListener: (...a) => removed.push(a) });
  await H.tick(); await H.tick(); await H.tick();
  ok(plays === 2 && v.muted === true && listeners[0][0] === 'click' && listeners[0][2].once === true, '有声自动播放被拒：改静音再播，挂一次性点击监听');
  listeners[0][1]();
  ok(v.muted === false && removed[0][0] === 'click' && removed[0][1] === listeners[0][1], '首次点击后恢复声音并移除监听');
});

await T('H5-222 MSE 流式播放（修前 video 是未定义标识符，加载即崩；只喂了第一段就挂一个不存在的 loadNextSegment——分段顺序追加没有实现）', async () => {
  let open = null; let sb = null; let eos = 0; const fetched = [];
  class MediaSource {
    addEventListener(ev, fn) { open = fn; }
    addSourceBuffer(type) { sb = { type, appends: [], listeners: {}, appendBuffer(b) { this.appends.push(b); }, addEventListener(ev, fn, o) { (this.listeners[ev] ||= []).push([fn, o]); } }; return sb; }
    endOfStream() { eos++; }
  }
  const video = { src: '' };
  const m = load('H5-222', ['attachMse'], { MediaSource, URL: { createObjectURL: () => 'blob:ms' }, fetch: async (u) => { fetched.push(u); return { arrayBuffer: async () => new ArrayBuffer(u.length) }; } });
  const ms = m.attachMse(video, ['/a.m4s', '/bb.m4s', '/c.m4s']);
  ok(ms instanceof MediaSource && video.src === 'blob:ms' && fetched.length === 0, 'video.src 指向 MediaSource 的 objectURL，sourceopen 之前不取数据');
  open();
  await H.tick();
  ok(sb.type === 'video/mp4; codecs="avc1.64001f"' && fetched.join() === '/a.m4s' && sb.appends.length === 1 && sb.appends[0].byteLength === 6 && sb.listeners.updateend[0][1].once === true, '先建 SourceBuffer，喂第一段，等 updateend');
  ok(fetched.length === 1, '上一段没追加完不取下一段');
  sb.listeners.updateend[0][0](); await H.tick();
  sb.listeners.updateend[1][0](); await H.tick();
  ok(fetched.join() === '/a.m4s,/bb.m4s,/c.m4s' && sb.appends.map((b) => b.byteLength).join() === '6,7,6' && eos === 0, '每段等上一段 updateend 后再追加');
  sb.listeners.updateend[2][0](); await H.tick(); await H.tick();
  ok(eos === 1, '分片喂完：endOfStream');
});

await T('H5-225 WebRTC 建连（修前 pc / signal 是未定义标识符，加载即崩；candidate 比 answer 先到时直接 addIceCandidate 会因远端描述未设置而失败）', async () => {
  const log = [];
  const offer = { type: 'offer', sdp: 'v=0' };
  const pc = {
    remoteDescription: null,
    createOffer: async () => { log.push('createOffer'); return offer; },
    setLocalDescription: async (d) => { log.push('local:' + d.type); },
    setRemoteDescription: async (d) => { log.push('remote:' + d.type); pc.remoteDescription = d; },
    addIceCandidate: async (c) => { log.push('ice:' + c); },
  };
  const signal = { sent: [], onmessage: null, send: (x) => signal.sent.push(x) };
  const m = load('H5-225', ['negotiate']);
  await m.negotiate(pc, signal);
  ok(log.join() === 'createOffer,local:offer' && signal.sent[0].sdp === offer, '生成 offer、设为本地描述、经信令发出');
  pc.onicecandidate({ candidate: 'c1' }); pc.onicecandidate({ candidate: null });
  ok(signal.sent[1].candidate === 'c1' && signal.sent.length === 2, '本地 ICE 候选逐个发给对端（空候选不发）');
  await signal.onmessage({ data: { candidate: 'early' } });
  ok(!log.some((x) => x.startsWith('ice:')), 'candidate 比 answer 先到：先攒着');
  await signal.onmessage({ data: { sdp: { type: 'answer', sdp: 'v=0' } } });
  ok(log.includes('remote:answer') && log.includes('ice:early'), '收到 answer：设远端描述，再把攒下的候选加进去');
  await signal.onmessage({ data: { candidate: 'late' } });
  ok(log.at(-1) === 'ice:late', '之后到的候选直接加');
});

await T('H5-229 音频可视化（修前 audio / ctx / w / h 是未定义标识符，加载即崩）', async () => {
  const connected = []; let analyser = null; let srcEl = null; let raf = null;
  class AudioContext {
    createMediaElementSource(el) { srcEl = el; return { connect: (n) => connected.push(['src', n]) }; }
    createAnalyser() {
      analyser = { fftSize: 2048, connect: (d) => connected.push([analyser, d]), get frequencyBinCount() { return this.fftSize / 2; }, getByteFrequencyData: (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.min(255, i * 2); } };
      return analyser;
    }
    get destination() { return 'destination'; }
  }
  const ctx = mkCtx(); const canvas = { width: 300, height: 150, getContext: () => ctx };
  const m = load('H5-229', ['attachVisualizer'], { AudioContext, requestAnimationFrame: (fn) => { raf = fn; } });
  const audio = { tag: 'audio' };
  const out = m.attachVisualizer(audio, canvas);
  ok(out === analyser && srcEl === audio && analyser.fftSize === 256 && analyser.frequencyBinCount === 128, '媒体元素接进 Analyser，fftSize 256 → 128 个频点');
  ok(connected.length === 2 && connected[0][0] === 'src' && connected[0][1] === analyser && connected[1][0] === analyser && connected[1][1] === 'destination', '链路：source → analyser → destination');
  raf();
  ok(ctx.ops.filter((x) => x === 'clearRect').length === 2 && ctx.args.clearRect[1].join() === '0,0,300,150' && ctx.args.fillRect.length === 256, '加载时画一次、每帧重画：清屏后画 128 根柱');
  ok(ctx.args.fillRect[0].join() === '0,150,4,0' && ctx.args.fillRect[100][0] === 600 && Math.abs(ctx.args.fillRect[100][3] - (200 / 255) * 150) < 1e-9 && Math.abs(ctx.args.fillRect[100][1] + ctx.args.fillRect[100][3] - 150) < 1e-9, '柱子从底往上画，高度 = 频值 / 255 × 画布高');
});

await T('H5-230 Shared Worker（修前 shared.js 里把消息广播给所有端口——发消息的 tab 自己也会收到「其他 tab 说」；页面侧先 postMessage 后挂 onmessage）', async () => {
  const logs = [];
  class SharedWorker { constructor(url) { this.url = url; this.port = { ops: [], postMessage: (msg) => this.port.ops.push('post:' + msg) }; } }
  const watch = (port) => Object.defineProperty(port, 'onmessage', { set(fn) { port.ops.push('onmessage-set'); port._h = fn; }, get() { return port._h; } });
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'onconnect');
  delete globalThis.onconnect;
  const m = load('H5-230', ['sw'], { SharedWorker: class extends SharedWorker { constructor(url) { super(url); watch(this.port); } }, console: { log: (...a) => logs.push(a.join(' ')) } });
  const onconnect = globalThis.onconnect;
  if (!had) delete globalThis.onconnect;
  ok(m.sw.url === 'shared.js' && typeof onconnect === 'function' && m.sw.port.ops.join() === 'post:hello from tab1,onmessage-set', '页面连 shared.js，共享线程里挂 onconnect');
  m.sw.port._h({ data: 'yo' });
  ok(logs.join() === '其他 tab 说: yo', '页面侧收到其它 tab 的消息');
  const mkPort = () => { const p = { got: [] }; p.postMessage = (d) => p.got.push(d); return p; };
  const a = mkPort(); const b = mkPort();
  onconnect({ ports: [a] }); onconnect({ ports: [b] });
  a.onmessage({ data: 'hi' });
  ok(b.got.join() === 'hi' && a.got.length === 0, '广播只发给其余 tab，不回声');
  b.onmessage({ data: 'yo' }); b.onmessage({ data: 'again' });
  ok(a.got.join() === 'yo,again' && b.got.join() === 'hi', '多个 tab 之间互相转发，各自不收自己的');
});

await T('H5-232 Worker 消息传递（修前 worker 是未定义标识符，加载即崩；注释说 transfer 后「原线程变 null」——实际是被分离，byteLength 变 0）', async () => {
  const calls = [];
  const worker = { postMessage: (...a) => calls.push(a) };
  const m = load('H5-232', ['sendBig'], { worker });
  m.sendBig(worker);
  ok(calls.length === 1 && calls[0][0] instanceof ArrayBuffer && calls[0][0].byteLength === 25 * 1024 * 1024 * 4 && calls[0][1].length === 1 && calls[0][1][0] === calls[0][0], '100MB 的 buffer 放进 transfer 列表传过去');
  // 真 transfer 的效果用 structuredClone 的 transfer 对照：传出去之后原 buffer 被分离，不是 null
  const buf = new Float32Array(4).buffer; const copy = structuredClone({ buf }, { transfer: [buf] });
  ok(buf.byteLength === 0 && copy.buf.byteLength === 16, '转移所有权后原线程那份 byteLength 变 0');
});

await T('H5-237（未改，冒烟）Worker 内可取消的长任务', async () => {
  let n = 0; const timers = []; const self = {};
  const m = load('H5-237', ['loop'], { self, setTimeout: (fn, ms) => { timers.push([fn, ms]); }, processOne: () => { n++; } });
  m.loop();
  ok(n === 1000 && timers.length === 1 && timers[0][1] === 0, '一片处理 1000 个，然后让出线程');
  self.onmessage({ data: 'CANCEL' });
  n = 0; m.loop();
  ok(n === 0 && timers.length === 1, '收到取消：这一片不再处理，也不再排下一片');
  self.onmessage({ data: 'CANCEL' });
});

await T('H5-238（未改，冒烟）AudioWorklet 处理器', async () => {
  const code = H.block('H5-238').code;
  ok(/class Gain2 extends AudioWorkletProcessor/.test(code) && /static get parameterDescriptors\(\) \{ return \[\{ name: 'gain', defaultValue: 1 \}\]; \}/.test(code) && /registerProcessor\('gain2', Gain2\)/.test(code) && /audioWorklet\.addModule\('processor\.js'\)/.test(code) && /new AudioWorkletNode\(audioContext, 'gain2'\)/.test(code), '处理器定义、注册、主线程加载模块与建节点都在（AudioWorkletGlobalScope 只在音频线程里存在，断言做文本级冒烟）');
});

await T('H5-241 WebSocket 重连（修前 retry 没有初值：第一次连不上时 2 ** undefined 之后 retry 变成 NaN，退避延迟成了 NaN——setTimeout 按对待 0ms，变成无间隔硬重连；断线期间攒下的消息永远不发）', async () => {
  const all = []; const timers = [];
  class WS { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; all.push(this); } send(x) { this.sent.push(x); } close() { this.closed = true; } }
  const m = load('H5-241', ['ReconnectingWS'], { WebSocket: WS, setTimeout: (fn, ms) => { timers.push([fn, ms]); return timers.length; } });
  const c = new m.ReconnectingWS('wss://x');
  ok(all.length === 1 && all[0].url === 'wss://x' && c.ws.readyState === 0, '构造即连接');
  c.send('a'); c.send('b');
  ok(all[0].sent.length === 0 && c.queue.join() === 'a,b', '没连上：消息先排队');
  all[0].readyState = 1; all[0].onopen();
  ok(all[0].sent.join() === 'a,b' && c.queue.length === 0, '连上后排队消息补发');
  c.send('c');
  ok(all[0].sent.join() === 'a,b,c', '已连接：直接发');
  const delays = [];
  for (let i = 0; i < 6; i++) { const ws = all[all.length - 1]; ws.readyState = 3; ws.onclose(); delays.push(timers.at(-1)[1]); timers.at(-1)[0](); }
  ok(delays.join() === '1000,2000,4000,8000,16000,30000' && all.length === 7, '一直连不上：指数退避 1s → 2s → … → 封顶 30s');
  c.send('d'); c.send('e');
  const up = all[all.length - 1]; up.readyState = 1; up.onopen();
  ok(up.sent.join() === 'd,e' && c.retry === 0, '重连成功后排队消息补发，退避计数归零');
  up.readyState = 3; up.onclose();
  ok(timers.at(-1)[1] === 1000, '归零后下一次重连又从 1s 起');
  // 第一次就没连上（onopen 从未触发）：retry 没有被重置过，退避也要从 1s 起步
  const c2 = new m.ReconnectingWS('wss://never'); const d = [];
  for (let i = 0; i < 3; i++) { const ws = all[all.length - 1]; ws.readyState = 3; ws.onclose(); d.push(timers.at(-1)[1]); timers.at(-1)[0](); }
  ok(d.join() === '1000,2000,4000', '第一次就没连上：退避同样从 1s 起，不会出现 NaN 延迟');
  c2.stop();
  const before = timers.length;
  c.stop();
  ok(c.stopped === true && up.closed === true, 'stop：置停止标志并关闭连接');
  all[all.length - 1].onclose();
  ok(timers.length === before, '主动关闭：不再重连');
});

await T('H5-242 WebSocket 心跳（修前 ws / stopped / gotoLogin 是未定义标识符，加载即崩；答里说「连续 2 次心跳无响应」，代码是 1 次 10 秒超时就断；非 JSON 帧直接把 onmessage 带崩；会覆盖业务自己的 onmessage）', async () => {
  const listeners = {}; const sent = []; const tos = []; let closed = 0; let tick = null; let cleared = 0; let kicked = null;
  const ws = { addEventListener: (ev, fn) => { listeners[ev] = fn; }, send: (s) => sent.push(JSON.parse(s)), close: () => { closed++; } };
  const stubs = { setInterval: (fn, ms) => { tick = { fn, ms }; return 'iv'; }, clearInterval: () => { cleared++; }, setTimeout: (fn, ms) => { tos.push([fn, ms]); return tos.length; } };
  const m = load('H5-242', ['startHeartbeat'], stubs);
  let stop = m.startHeartbeat(ws, { onKicked: (r) => { kicked = r; } });
  ok(tick.ms === 30000 && typeof listeners.message === 'function' && typeof stop === 'function', '每 30s 一次心跳，用 addEventListener 不覆盖业务回调');
  tick.fn();
  ok(sent[0].type === 'PING' && typeof sent[0].t === 'number' && tos[0][1] === 10000, '发 PING，10 秒后检查');
  listeners.message({ data: JSON.stringify({ type: 'PONG' }) });
  tos[0][0]();
  ok(closed === 0, '按时回了 PONG：不断');
  tick.fn(); tos[1][0]();
  ok(closed === 0, '第 1 次没回：先不断');
  tick.fn(); tos[2][0]();
  ok(closed === 1, '连续第 2 次没回：主动 close 触发重连');
  listeners.message({ data: JSON.stringify({ type: 'KICK', reason: 'kicked:dup-login' }) });
  ok(kicked === 'kicked:dup-login', '收到 KICK：带原因跳登录');
  const n = sent.length; tick.fn();
  ok(sent.length === n && cleared === 1, '被踢之后不再发心跳，定时器清掉');
  stop();
  listeners.message({ data: '\u0001\u0002binary' });
  ok(true, '非 JSON 的帧不抛错');
  sent.length = 0; tos.length = 0; closed = 0;
  const ws2 = { addEventListener: (ev, fn) => { listeners.message = fn; }, send: (s) => sent.push(JSON.parse(s)), close: () => { closed++; } };
  stop = m.startHeartbeat(ws2, { intervalMs: 5000, timeoutMs: 2000 });
  tick.fn(); tos[0][0]();
  listeners.message({ data: JSON.stringify({ type: 'PONG' }) });
  tick.fn(); tos[0] && null; tos[1][0]();
  ok(tick.ms === 5000 && tos[0][1] === 2000 && closed === 0, '超时之后补回的 PONG 也算数，不累计到下一次');
});

await T('H5-245（未改，冒烟）IM 消息顺序', async () => {
  const inserted = []; const rendered = []; const patched = []; const acked = [];
  let answer = { msgId: 'm1', seq: 9 };
  const state = { maxSeq: { c1: 5 }, messages: [] };
  const m = load('H5-245', ['onNewMessage', 'sendMessage'], {
    state, insertSorted: (arr, msg) => { inserted.push(msg); }, render: (x) => rendered.push(x), patchMessage: (...a) => patched.push(a), sendAndAck: async (x) => { acked.push(x); return answer; },
  });
  m.onNewMessage({ conversationId: 'c1', seq: 5 }); m.onNewMessage({ conversationId: 'c1', seq: 3 });
  ok(inserted.length === 0 && state.maxSeq.c1 === 5, 'seq 不大于已收最大值：去重');
  m.onNewMessage({ conversationId: 'c1', seq: 6 });
  ok(inserted.length === 1 && state.maxSeq.c1 === 6, '新消息按 seq 有序插入并推进最大值');
  m.onNewMessage({ conversationId: 'c2', seq: 1 });
  ok(state.maxSeq.c2 === 1 && inserted.length === 2, '每个会话各记各的最大 seq');
  const p = m.sendMessage('hi');
  ok(rendered.length === 1 && rendered[0].status === 'sending' && rendered[0].text === 'hi' && /^[0-9a-f-]{36}$/.test(rendered[0].localId), '发送瞬间先渲染「发送中」占位（本地临时 ID）');
  await p;
  ok(acked[0].localId === rendered[0].localId && patched[0][0] === rendered[0].localId && patched[0][1].msgId === 'm1' && patched[0][1].seq === 9 && patched[0][1].status === 'sent', 'ACK 后用服务端的 seq 与 ID 替换');
});

await T('H5-246 IM 已读回执（修前 visibleIds / onScrollStop / reportedSeq / ws 是未定义标识符，加载即崩；timer ??= 只会设一次——第一次滚动静止之后再也不会上报）', async () => {
  const els = [{ dataset: { seq: '3' } }, { dataset: { seq: '7' } }];
  let ioCb = null; let ioOpts = null; const observed = [];
  class IntersectionObserver { constructor(cb, opts) { ioCb = cb; ioOpts = opts; } observe(t) { observed.push(t); } }
  const sent = []; const tos = []; let clearedTo = 0; let onStop = null;
  const stubs = { IntersectionObserver, ws: { send: (o) => sent.push(o) }, setTimeout: (fn, ms) => { tos.push([fn, ms]); return tos.length; }, clearTimeout: (id) => { if (id) clearedTo++; } };
  const m = load('H5-246', ['trackRead'], stubs);
  m.trackRead({ querySelectorAll: () => els }, stubs.ws, (fn) => { onStop = fn; });
  ok(observed.length === 2 && ioOpts.threshold === 0.5, '盯着每条带 data-seq 的消息');
  ioCb([{ isIntersecting: true, target: els[0] }, { isIntersecting: true, target: els[1] }, { isIntersecting: false, target: { dataset: { seq: '99' } } }]);
  onStop();
  ok(tos.length === 1 && tos[0][1] === 500, '滚动静止后等 500ms');
  onStop();
  ok(tos.length === 2 && clearedTo === 1, '又滚了一下：前一个计时器清掉，重新计时');
  tos[1][0]();
  ok(sent.length === 1 && sent[0].type === 'READ' && sent[0].seq === 7, '批量上报已读位置（最大 seq），离开视口的不算');
  onStop(); tos.at(-1)[0]();
  ok(sent.length === 1, '没有更大的 seq 不重复上报');
  ioCb([{ isIntersecting: true, target: { dataset: { seq: '9' } } }]);
  onStop(); tos.at(-1)[0]();
  ok(sent.length === 2 && sent[1].seq === 9, '新消息进入视口并停留后继续上报');
  let onStop2 = null;
  m.trackRead({ querySelectorAll: () => [] }, stubs.ws, (fn) => { onStop2 = fn; });
  onStop2(); tos.at(-1)[0]();
  ok(sent.length === 2, '视口里没有可上报的消息：不发');
});

H.done(14);
})();
