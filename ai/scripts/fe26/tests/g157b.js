// g157 行为断言 B 段：H5-018 ~ H5-217（20 段）：13 张改动 + 7 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g157b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
// 记录调用的假 2D 上下文：方法名按顺序进 ops，带参数的进 args
const mkCtx = () => {
  const c = { ops: [], args: {}, fillStyle: '', lineWidth: 0 };
  for (const name of ['save', 'restore', 'beginPath', 'moveTo', 'quadraticCurveTo', 'arc', 'clip', 'fillRect', 'stroke', 'rotate', 'translate', 'setTransform']) {
    c[name] = (...a) => { c.ops.push(name); (c.args[name] ||= []).push(a); };
  }
  return c;
};

(async () => {
await T('H5-018 自定义播放器（修前答里写「必须捕获 play() 的 Promise reject」，代码里 play() 的 reject 没人接——自动播放被拒时是未处理的拒绝）', async () => {
  const cover = []; const spinner = []; let plays = 0, pauses = 0, fs = 0, exited = 0;
  let playResult = Promise.resolve();
  const target = () => { const t = { handlers: {} }; t.addEventListener = (ev, fn) => { t.handlers[ev] = fn; }; return t; };
  const video = Object.assign(target(), { paused: true, duration: 130, currentTime: 65, play() { plays++; return playResult; }, pause() { pauses++; }, requestFullscreen() { fs++; } });
  const btn = target(); const bar = Object.assign(target(), { value: 0 }); const timeEl = { textContent: '' };
  const nodes = { video, '.play-btn': btn, '.seek-bar': bar, '.time': timeEl, '.spinner': { show: () => spinner.push('show'), close: () => spinner.push('close') }, '.cover': { classList: { add: (c) => cover.push(c) } }, '.fullscreen-btn': target() };
  const document = { querySelector: (sel) => nodes[sel], fullscreenElement: null, exitFullscreen: async () => { exited++; } };
  load('H5-018', [], { document });
  const un0 = H.noUnhandled.length;
  playResult = Promise.reject(Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }));
  btn.handlers.click();
  await H.tick();
  ok(plays === 1 && cover.join() === 'show' && H.noUnhandled.length === un0, 'play() 被拒绝：捕获 reject、展示封面，不留未处理的拒绝');
  video.paused = false; btn.handlers.click();
  ok(pauses === 1, '播放中点按钮：暂停');
  video.paused = true; cover.length = 0; playResult = Promise.resolve(); btn.handlers.click();
  await H.tick();
  ok(plays === 2 && cover.length === 0, '播放成功不弹封面');
  video.handlers.timeupdate();
  ok(bar.value === 50 && timeEl.textContent === '01:05 / 02:10', 'timeupdate 驱动进度条与时间显示');
  video.duration = NaN; video.currentTime = NaN; video.handlers.timeupdate();
  ok(timeEl.textContent === '00:00 / 00:00' && bar.value === 50, '时长未知（直播 / 未就绪）时显示 00:00，进度条不动');
  video.duration = 200; bar.value = '25'; bar.handlers.input();
  ok(video.currentTime === 50, '拖动进度条按比例 seek');
  video.handlers.waiting(); video.handlers.playing();
  ok(spinner.join() === 'show,close', '缓冲时转圈、恢复播放时收起');
  nodes['.fullscreen-btn'].handlers.click();
  ok(fs === 1 && exited === 0, '没在全屏：请求全屏');
  document.fullscreenElement = video; nodes['.fullscreen-btn'].handlers.click();
  await H.tick();
  ok(exited === 1 && fs === 1, '已全屏：退出全屏');
});

await T('H5-023 Canvas 性能（修前主循环引用的 drawParticles 未定义——加载即崩；循环没有入口）', async () => {
  const rects = []; const draws = []; const parts = []; let raf = null;
  const bgCtx = { fillStyle: '', fillRect: (x, y, w, h) => rects.push([x, y, w, h]) };
  const bg = { width: 0, height: 0, getContext: () => bgCtx };
  const mainCtx = { drawImage: (...a) => draws.push(a) };
  const m = load('H5-023', ['startLoop'], { document: { createElement: () => bg, querySelector: () => ({ getContext: () => mainCtx }) }, requestAnimationFrame: (fn) => { raf = fn; } });
  ok(bg.width === 800 && bg.height === 600 && rects.length === 2000 && rects.every(([x, y, w, h]) => w === 4 && h === 4 && x >= 0 && x < 800 && y >= 0 && y < 600), '复杂背景只在离屏画布上画一次（2000 个小方块）');
  ok(raf === null, '循环不会自己起');
  m.startLoop((ctx, now) => parts.push([ctx, now]));
  raf(16);
  ok(draws.length === 1 && draws[0][0] === bg && draws[0].slice(1).join() === '0,0' && parts[0][0] === mainCtx && parts[0][1] === 16 && typeof raf === 'function', '主循环每帧只贴背景、画动态元素、排下一帧');
});

await T('H5-031（未改，冒烟）Blob 导出与分片', async () => {
  const blobs = []; const clicked = []; const revoked = [];
  const anchor = { href: '', download: '', click() { clicked.push([this.href, this.download]); } };
  const m = load('H5-031', ['downloadCSV', 'splitChunks'], {
    document: { createElement: () => anchor },
    URL: { createObjectURL: (b) => { blobs.push(b); return 'blob:export'; }, revokeObjectURL: (u) => revoked.push(u) },
  });
  ok(clicked.length === 1 && clicked[0][0] === 'blob:export' && clicked[0][1] === 'export.csv' && revoked.join() === 'blob:export', '生成下载链接、点击后释放');
  const bytes = new Uint8Array(await blobs[0].arrayBuffer());
  ok(blobs[0].type === 'text/csv;charset=utf-8' && bytes.slice(0, 3).join() === '239,187,191' && new TextDecoder().decode(bytes.slice(3)) === 'name,age\nWang,30', 'CSV 开头是 UTF-8 BOM（EF BB BF），正文按逗号、换行拼接');
  const MB = 1024 * 1024; const slices = [];
  const file = { size: 12 * MB, slice: (s, e) => { slices.push([s, e]); return `chunk@${s}`; } };
  const chunks = m.splitChunks(file);
  ok(chunks.length === 3 && slices.map((x) => x.map((n) => n / MB).join('-')).join() === '0-5,5-10,10-15', '12MB 文件按 5MB 切 3 片（最后一片的结束位置超出文件大小，Blob.slice 会自动截断）');
  ok(m.splitChunks({ size: 0, slice: () => 'x' }).length === 0, '空文件不产生分片');
});

await T('H5-032（未改，冒烟）ArrayBuffer 视图', async () => {
  const logs = [];
  const m = load('H5-032', ['checkPngHeader'], { console: { log: (...a) => logs.push(a) } });
  ok(logs.length === 3 && logs[0].join() === '16,4' && logs[1][0] === '78' && logs[2][0] === '12', '输出与注释一致（小端机器）');
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const fake = (bytes) => ({ slice: () => ({ arrayBuffer: async () => new Uint8Array(bytes).buffer }) });
  ok((await m.checkPngHeader(fake(sig))) === true && (await m.checkPngHeader(fake([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))) === false, 'PNG 签名校验');
});

await T('H5-036（未改，冒烟）Fullscreen', async () => {
  let exited = 0, webkit = 0, okCount = 0; const handlers = {}; const toggles = [];
  const document = { querySelector: () => ({}), fullscreenElement: null, exitFullscreen: async () => { exited++; }, addEventListener: (ev, fn) => { handlers[ev] = fn; }, body: { classList: { toggle: (c, f) => toggles.push([c, f]) } } };
  const m = load('H5-036', ['toggleFullscreen'], { document });
  const bad = { requestFullscreen: async () => { throw new Error('unsupported'); }, webkitRequestFullscreen: () => { webkit++; } };
  await m.toggleFullscreen(bad);
  const good = { requestFullscreen: async () => { okCount++; } };
  await m.toggleFullscreen(good);
  ok(webkit === 1 && okCount === 1 && exited === 0, 'requestFullscreen 被拒时走旧 Safari 前缀兜底');
  document.fullscreenElement = good;
  await m.toggleFullscreen(good);
  ok(exited === 1 && okCount === 1, '已全屏：退出');
  handlers.fullscreenchange();
  document.fullscreenElement = null; handlers.fullscreenchange();
  ok(toggles.map((x) => x.join()).join() === 'is-fullscreen,true,is-fullscreen,false', 'fullscreenchange 里按状态切类');
});

await T('H5-047（未改，冒烟）SPA 的 SEO 基本盘', async () => {
  let existing = { content: 'old' }; const appended = []; const created = [];
  const document = { title: 'x', querySelector: (sel) => (sel === 'meta[name="description"]' ? existing : null), createElement: () => { const el = { name: '', content: '' }; created.push(el); return el; }, head: { appendChild: (n) => appended.push(n) } };
  const m = load('H5-047', ['updateSEO'], { document });
  m.updateSEO('/');
  ok(document.title === '首页 - 示例商城' && existing.content === '精选好物每日上新' && created.length === 0, '已有 description：原地更新');
  existing = null;
  m.updateSEO('/products');
  ok(created.length === 1 && created[0].name === 'description' && created[0].content === '浏览全部商品分类' && appended[0] === created[0] && document.title === '全部商品 - 示例商城', '没有 description：创建并插到 head');
  m.updateSEO('/nope');
  ok(document.title === '全部商品 - 示例商城' && created.length === 1, '没配置的路由不动');
});

await T('H5-093 Vibration（修前 form / submit / player 是未定义标识符，加载即崩）', async () => {
  const vib = [];
  const navigator = { vibrate: (p) => { vib.push(p); return true; } };
  const m = load('H5-093', ['buzz', 'onSubmit', 'onHit'], { navigator });
  ok(JSON.stringify(vib) === JSON.stringify([30, [40, 60, 40], [100, 50, 100, 50, 300], 0]), '四种常用模式，最后用 0 停止');
  let handler = null; let pd = 0; let answer = true;
  m.onSubmit({ addEventListener: (ev, fn) => { if (ev === 'submit') handler = fn; } }, async () => answer);
  vib.length = 0;
  await handler({ preventDefault: () => { pd++; } });
  ok(pd === 1 && vib.join() === '30', '提交成功：轻震');
  answer = false; vib.length = 0;
  await handler({ preventDefault: () => { pd++; } });
  ok(JSON.stringify(vib[0]) === JSON.stringify([80, 60, 80, 60, 200]), '提交失败：错误模式');
  vib.length = 0; m.onHit();
  ok(JSON.stringify(vib[0]) === JSON.stringify([60, 40, 60]), '受击短震');
  let threw = false;
  const m2 = load('H5-093', ['buzz'], { navigator: {} });
  const m3 = load('H5-093', ['buzz'], { navigator: { vibrate: () => { threw = true; throw new Error('blocked'); } } });
  ok(m2.buzz(30) === false && m3.buzz(30) === false && threw === true, '不支持或调用抛错：都返回 false');
});

await T('H5-127 save / restore（修前 canvas 是未定义标识符，加载即崩）', async () => {
  const ctx = mkCtx();
  const m = load('H5-127', ['drawBad', 'drawSafe', 'resetToBase'], { document: { querySelector: () => ({ getContext: () => ctx }) } });
  const loadOps = ctx.ops.slice();
  ok(loadOps.join() === 'save,beginPath,arc,clip,fillRect,restore' && ctx.fillStyle === '#f59e0b', '裁剪示例：save 里 clip、restore 释放');
  ok(loadOps.filter((x) => x === 'save').length === loadOps.filter((x) => x === 'restore').length, '加载时 save / restore 成对');
  ctx.ops.length = 0; ctx.fillStyle = '#000';
  m.drawBad(0.3);
  ok(ctx.ops.join() === 'rotate,fillRect', '反模式：没有 save，rotate 留在状态里');
  ctx.ops.length = 0;
  m.drawSafe(0.2);
  ok(ctx.ops.join() === 'save,translate,rotate,fillRect,restore' && ctx.args.translate[0].join() === '100,100' && ctx.args.rotate.at(-1)[0] === 0.2 && ctx.fillStyle === '#2563eb', '正解 1：进分支 save、退出前 restore');
  ctx.ops.length = 0; ctx.fillStyle = '#000';
  m.drawBad(0.3); m.drawSafe(0.2);
  ok(ctx.ops.join() === 'rotate,fillRect,save,translate,rotate,fillRect,restore', 'drawSafe 不受前面泄漏的 rotate 影响（它自己 save 后重画）');
  const orig = ctx.fillRect; ctx.ops.length = 0;
  ctx.fillRect = () => { throw new Error('boom'); };
  const err = await H.throws(() => m.drawSafe(0.2));
  ctx.fillRect = orig;
  ok(err === 'boom' && ctx.ops.join() === 'save,translate,rotate,restore', '绘制抛错：finally 里照样 restore');
  ctx.ops.length = 0;
  m.resetToBase(2);
  ok(ctx.args.setTransform[0].join() === '2,0,0,2,0,0', 'setTransform 直接重置回基准');
});

await T('H5-133（未改，冒烟）数据与渲染分离', async () => {
  let raf = null; let renders = 0;
  const ctx = { clearRect: () => { renders++; }, fillRect() {} };
  const m = load('H5-133', ['addRect', 'moveShape', 'render', 'pick', 'serialize', 'tick', 'invalidate'], { requestAnimationFrame: (fn) => { raf = fn; } });
  ok(m.addRect(10, 10, 10, 10) === 2 && m.pick(15, 15).id === 2 && m.pick(50, 40).id === 1 && m.pick(101, 21) === undefined, '命中检测查数据：叠在上面的先命中');
  m.moveShape(1, 5, 5);
  ok(m.pick(101, 40).id === 1 && JSON.parse(m.serialize()).length === 2, '移动只改数据，序列化可得');
  m.tick(ctx);
  ok(renders === 1 && typeof raf === 'function', '脏了才画，rAF 里合帧');
  m.tick(ctx);
  ok(renders === 1, '没标脏不重画');
  m.invalidate(); m.tick(ctx);
  ok(renders === 2, '标脏后下一帧重画');
});

await T('H5-145（未改，冒烟）音视频同步模型', async () => {
  const m = load('H5-145', ['AVSync'], { audioCtx: {} });
  const sync = new m.AVSync(() => 100);
  ok([sync.tick(100.01), sync.tick(100.03), sync.tick(100.05)].join() === 'render,render,wait', '视频领先超过 40ms：等待');
  ok([sync.tick(99.9), sync.tick(99.89), sync.tick(99.88)].join() === 'render,render,drop', '视频落后超过 120ms：丢帧直追');
  ok(sync.adjustRate(0.5) === 1.02 && sync.adjustRate(-0.5) === 0.98 && Math.abs(sync.adjustRate(0.1) - 1.01) < 1e-12, '速率微调钳制在 0.98 ~ 1.02');
});

await T('H5-201 OffscreenCanvas（修前 main.js 片段里的 img / canvas 未定义，加载即崩）', async () => {
  const made = []; const posted = []; const workers = [];
  const bitmap = { width: 8, height: 6 };
  const octx = { filter: 'none', drawImage: (...a) => { octx.drawn = a; } };
  class OC { constructor(w, h) { this.width = w; this.height = h; made.push(this); } getContext() { return octx; } transferToImageBitmap() { return 'BITMAP'; } }
  class Worker { constructor(url) { this.url = url; workers.push(this); } postMessage(...a) { this.posted = a; } }
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'onmessage');
  delete globalThis.onmessage;
  const m = load('H5-201', ['filterInWorker'], { OffscreenCanvas: OC, postMessage: (...a) => posted.push(a), Worker });
  const onmessage = globalThis.onmessage;
  if (!had) delete globalThis.onmessage;
  ok(typeof onmessage === 'function', 'worker.js 的 onmessage 挂在全局（Worker 全局作用域里就是这么收消息的）');
  onmessage({ data: { bitmap } });
  ok(made.length === 1 && made[0].width === 8 && made[0].height === 6 && octx.filter === 'grayscale(1)' && octx.drawn[0] === bitmap && octx.drawn.slice(1).join() === '0,0', 'worker 里按位图尺寸建离屏画布、加滤镜、画上去');
  ok(posted.length === 1 && posted[0][0] === 'BITMAP' && posted[0][1].length === 0, '结果用 ImageBitmap 传回主线程');
  const drawn = [];
  const canvas = { getContext: () => ({ drawImage: (...a) => drawn.push(a) }) };
  const img = { tag: 'bitmap' };
  m.filterInWorker(canvas, img);
  ok(workers.length === 1 && workers[0].url === 'worker.js' && workers[0].posted[0].bitmap === img && workers[0].posted[1].length === 0, '主线程把位图交给 worker');
  workers[0].onmessage({ data: 'BITMAP' });
  ok(drawn.length === 1 && drawn[0][0] === 'BITMAP' && drawn[0].slice(1).join() === '0,0', '主线程只收结果贴图');
});

await T('H5-202（未改，冒烟）静态文本层', async () => {
  let raf = null; let dyn = 0; const texts = [];
  const layer = { width: 0, height: 0, getContext: () => ({ font: '', fillText: (...a) => texts.push(a) }) };
  const ctx = { clearRect() {}, drawImage() {} };
  const m = load('H5-202', ['renderTextLayer', 'frame'], {
    document: { createElement: () => layer }, canvas: { width: 300, height: 150 }, ctx, w: 300, h: 150, drawDynamic: () => { dyn++; }, requestAnimationFrame: (fn) => { raf = fn; },
  });
  m.renderTextLayer([{ text: 'a', x: 1, y: 2 }, { text: 'b', x: 3, y: 4 }]);
  ok(layer.width === 300 && layer.height === 150 && texts.length === 2 && texts[0].join() === 'a,1,2', '静态文本只画进离屏层一次');
  m.frame();
  ok(dyn === 1 && typeof raf === 'function', '每帧贴一整张位图再画动态元素');
});

await T('H5-205 手写签名平滑（修前 prevMid 没声明——严格模式 / 模块里第二次移动就 ReferenceError，非严格模式下泄漏成全局变量）', async () => {
  const ctx = mkCtx();
  const m = load('H5-205', ['onMove'], { ctx, getPos: (e) => e.point });
  m.onMove({ point: { x: 0, y: 0 } });
  ok(ctx.ops.length === 0 && !('prevMid' in globalThis), '第一个点只记录，不画');
  m.onMove({ point: { x: 10, y: 0 } });
  ok(ctx.ops.join() === 'beginPath,moveTo,quadraticCurveTo,stroke' && ctx.args.moveTo[0].join() === '0,0' && ctx.args.quadraticCurveTo[0].join() === '0,0,5,0' && Math.abs(ctx.lineWidth - 2.8) < 1e-12 && !('prevMid' in globalThis), '第二个点：从上一个点到新中点画二次贝塞尔，间距 10 时线宽 2.8');
  m.onMove({ point: { x: 10, y: 20 } });
  ok(ctx.args.moveTo[1].join() === '5,0' && ctx.args.quadraticCurveTo[1].join() === '10,0,10,10' && Math.abs(ctx.lineWidth - 2.4) < 1e-12, '之后每段从上一个中点接着画；移动 20（更快）线更细');
});

await T('H5-206（未改，冒烟）缩放拖拽', async () => {
  const ctx = mkCtx(); let world = 0;
  const m = load('H5-206', ['zoomAt', 'render', 'view'], { ctx, drawWorld: () => { world++; } }, "\nconst view = () => ({ scale, offset });");
  m.zoomAt(100, 50, 2);
  let v = m.view();
  ok(v.scale === 2 && v.offset.x === 50 && v.offset.y === 25, '以鼠标位置为中心放大 2 倍');
  ok((100 - v.offset.x) * v.scale === 100 && (50 - v.offset.y) * v.scale === 50, '鼠标下的世界点还在鼠标位置');
  m.render();
  ok(ctx.args.setTransform[0].join() === '2,0,0,2,-100,-50' && world === 1, '渲染时按世界坐标绘制');
  m.zoomAt(100, 50, 0.5);
  v = m.view();
  ok(v.scale === 1 && v.offset.x === 0 && v.offset.y === 0, '缩回去 offset 归零');
});

await T('H5-207 WebGL 最小闭环（修前 canvas 是未定义标识符，加载即崩）', async () => {
  const calls = []; let seq = 0;
  const gl = { VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, ARRAY_BUFFER: 34962, STATIC_DRAW: 35044, FLOAT: 5126, TRIANGLES: 4 };
  for (const name of ['createShader', 'shaderSource', 'compileShader', 'createProgram', 'attachShader', 'linkProgram', 'useProgram', 'createBuffer', 'bindBuffer', 'bufferData', 'getAttribLocation', 'enableVertexAttribArray', 'vertexAttribPointer', 'drawArrays']) {
    gl[name] = (...a) => { calls.push([name, ...a]); return name.startsWith('create') ? { kind: name, id: ++seq } : 7; };
  }
  const m = load('H5-207', ['drawTriangle']);
  ok(m.drawTriangle({ getContext: (t) => { calls.push(['getContext', t]); return gl; } }) === gl && calls[0][1] === 'webgl', '取 webgl 上下文');
  const names = calls.map((c) => c[0]).join();
  ok(names === 'getContext,createProgram,createShader,shaderSource,compileShader,attachShader,createShader,shaderSource,compileShader,attachShader,linkProgram,useProgram,createBuffer,bindBuffer,bufferData,getAttribLocation,enableVertexAttribArray,vertexAttribPointer,drawArrays', '五步闭环的调用顺序');
  ok(/attribute vec2 p;/.test(calls[3][2]) && /gl_Position = vec4\(p, 0\., 1\.\)/.test(calls[3][2]) && /gl_FragColor/.test(calls[7][2]) && calls[3][1].id !== calls[7][1].id, '顶点着色器算位置、片元着色器定颜色');
  ok(calls[14][1] === 34962 && calls[14][2].byteLength === 24 && calls[14][3] === 35044 && calls[17].join() === 'vertexAttribPointer,7,2,5126,false,0,0' && calls[18].join() === 'drawArrays,4,0,3', '灌 3 个顶点、关联 attribute、画三角形');
});

await T('H5-209 NDC 与视口（修前 clientWidth / clientHeight 是裸标识符——页面里不存在，一调就 ReferenceError）', async () => {
  const vp = [];
  const canvas = { clientWidth: 300, clientHeight: 150 };
  const m = load('H5-209', ['resize'], { devicePixelRatio: 2 });
  m.resize(canvas, { viewport: (...a) => vp.push(a) });
  ok(canvas.width === 600 && canvas.height === 300 && vp[0].join() === '0,0,600,300', '画布像素 = CSS 像素 × dpr，viewport 同步');
});

await T('H5-211 WebGL 状态机（修前 vertexAttribPointer(locA, ...) 的省略号是语法错——整块代码解析失败）', async () => {
  const calls = [];
  const gl = { ARRAY_BUFFER: 34962, FLOAT: 5126 };
  for (const name of ['bindBuffer', 'vertexAttribPointer']) gl[name] = (...a) => calls.push([name, ...a]);
  const m = load('H5-211', ['bindAttributes']);
  m.bindAttributes(gl, 'bufA', 7, 'bufB', 9);
  ok(calls.map((c) => c.join()).join(' | ') === 'bindBuffer,34962,bufA | vertexAttribPointer,7,3,5126,false,0,0 | bindBuffer,34962,bufB | vertexAttribPointer,9,3,5126,false,0,0', '绑定即切换：vertexAttribPointer 指向当前绑定的 buffer');
});

await T('H5-212 three.js 三要素（修前直接用全局 THREE——three.js r161 起不再提供全局构建，只有 ESM，这段代码在现行版本上跑不起来）', async () => {
  let appended = null; let raf = null; let resize = null;
  const made = { camera: [], renderer: [], mesh: [], box: [], mat: [] };
  class PerspectiveCamera { constructor(...a) { this.args = a; this.position = {}; made.camera.push(this); } updateProjectionMatrix() { this.updated = true; } }
  class Renderer { constructor(...a) { this.args = a; this.sizes = []; this.domElement = { tag: 'canvas' }; made.renderer.push(this); } setSize(...a) { this.sizes.push(a); } render() { this.rendered = (this.rendered || 0) + 1; } }
  const track = (k) => class { constructor(...a) { this.args = a; made[k].push(this); } };
  const scene = { added: [], add(x) { this.added.push(x); } };
  const THREE = { __esModule: true, Scene: class { constructor() { return scene; } }, PerspectiveCamera, Mesh: track('mesh'), BoxGeometry: track('box'), MeshNormalMaterial: track('mat'), WebGLRenderer: Renderer };
  const document = { body: { appendChild: (n) => { appended = n; } } };
  load('H5-212', [], { require: (n) => { if (n === 'three') return THREE; throw new Error('EXT_DEP: ' + n); }, innerWidth: 800, innerHeight: 600, document, requestAnimationFrame: (fn) => { raf = fn; }, addEventListener: (ev, fn) => { if (ev === 'resize') resize = fn; } });
  ok(made.camera.length === 1 && made.camera[0].args.join() === '75,1.3333333333333333,0.1,1000' && made.camera[0].position.z === 5, '相机按视口宽高比建、往后退 5');
  ok(made.renderer.length === 1 && made.renderer[0].args[0].antialias === true && made.renderer[0].sizes.length === 1 && made.renderer[0].sizes[0].join() === '800,600' && appended === made.renderer[0].domElement, '渲染器按窗口尺寸设置、画布挂到 body');
  ok(scene.added.length === 1 && made.mesh[0] === scene.added[0] && made.mesh[0].args[0] === made.box[0] && made.mesh[0].args[1] === made.mat[0], '网格挂到 scene');
  ok(typeof raf === 'function' && typeof resize === 'function' && made.renderer[0].rendered === 1, '加载即画第一帧、排下一帧，resize 监听也挂上');
  raf();
  ok(made.renderer[0].rendered === 2 && typeof raf === 'function', '每帧用相机的视角画 scene');
  resize();
  ok(made.camera[0].aspect === 800 / 600 && made.camera[0].updated === true && made.renderer[0].sizes.length === 2, 'resize 时同步相机的宽高比与渲染尺寸');
});

await T('H5-215 WebGL2（修前 canvas 是未定义标识符，加载即崩）', async () => {
  const types = []; let bound = null;
  const gl2 = { createVertexArray: () => 'vao', bindVertexArray: (v) => { bound = v; } };
  const gl1 = { tag: 'webgl1' };
  let supported = true;
  const canvas = { getContext: (t) => { types.push(t); return t === 'webgl2' ? (supported ? gl2 : null) : gl1; } };
  const m = load('H5-215', ['createGL']);
  ok(m.createGL(canvas) === gl2 && bound === 'vao' && types.join() === 'webgl2', '支持 WebGL2：建 VAO 并绑定');
  supported = false; types.length = 0;
  ok(m.createGL(canvas) === gl1 && types.join() === 'webgl2,webgl', '不支持 WebGL2：降级到 webgl');
});

await T('H5-217（未改，冒烟）WebGPU 特性检测', async () => {
  const code = H.block('H5-217').code;
  ok(/if \(navigator\.gpu\)/.test(code) && /requestAdapter\(\)/.test(code) && /requestDevice\(\)/.test(code) && /createRenderPipeline/.test(code), 'navigator.gpu 特性检测 + 适配器 / 设备 / 管线（顶层 await 只能在模块里跑，断言只做文本级冒烟）');
});

H.done(20);
})();
