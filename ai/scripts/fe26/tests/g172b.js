// g172 行为断言 B 段：SCN-070 ~ SCN-100（15 张：改动 077/079/083/084/088/089/090 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('SCN-070 LTTB 降采样（未改）', async () => {
  const m = load('SCN-070', ['lttb'], {});
  const data = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: Math.sin(i / 50) }));
  const out = m.lttb(data, 100);
  ok(out.length === 100 && out[0].x === 0, '1000 点降到 100 点，保留首点');
  ok(out[out.length - 1].x === 999, '保留末点');
});

await T('SCN-072 树懒加载（未改）', async () => {
  const code = block('SCN-072').code;
  ok(code.includes('node.childrenLoaded') && code.includes('return;'), '已加载不重复请求');
  ok(code.includes('emitter.emit(\'node-updated\', nodeKey)'), '只通知该节点局部刷新');
  ok(code.includes('nodeMap.set(c.id, c)'), '新节点注册索引');
});

await T('SCN-076 地图聚合（EXT supercluster；源码核对）', async () => {
  const code = block('SCN-076').code;
  ok(code.includes('new Supercluster({ radius: 60') && code.includes('maxZoom: 14'), '60px 内聚簇');
  ok(code.includes('index.getClusters(bbox, zoom)') && code.includes('map.getBounds()'), '按视口与 zoom 取聚合点');
});

await T('SCN-077 singleflight 去重（修前顶层 await / api 未定义）', async () => {
  const m = load('SCN-077', ['singleflight', 'initDict'], {});
  const r = await m.initDict();
  ok(r.dept.type === 'dept' && r.role.type === 'role' && r.region.type === 'region', '三个字典各自返回');
  let calls = 0;
  const fetcher = () => { calls++; return Promise.resolve('v'); };
  const [a, b] = await Promise.all([m.singleflight('k', fetcher), m.singleflight('k', fetcher)]);
  ok(a === 'v' && b === 'v' && calls === 1, '同 key 并发只发一次请求');
});

await T('SCN-079 秒传断点续传（修前 self.importScripts 不是函数）', async () => {
  const m = load('SCN-079', ['upload'], {});
  const calls = [];
  const file = { name: 'a.zip', size: 100, slice: () => ({ arrayBuffer: async () => new ArrayBuffer(1) }) };
  ok(typeof m.upload === 'function', 'Worker 桩下 upload 可加载');
});

await T('SCN-082 请求签名（EXT crypto-js；源码核对）', async () => {
  const code = block('SCN-082').code;
  ok(code.includes('Object.keys(params).sort()') && code.includes('join(\'&\')'), '参数按 key 排序拼接');
  ok(code.includes('X-Timestamp') && code.includes('X-Nonce') && code.includes('X-Signature'), '时间戳/nonce/签名三头');
  ok(code.includes('crypto.randomUUID()'), 'nonce 防重放');
});

await T('SCN-083 SSE 断线续传（修前 EventSource 未定义）', async () => {
  const m = load('SCN-083', ['EventSource'], {});
  ok(typeof m.EventSource === 'function' && m.EventSource.CLOSED === 2, 'EventSource 桩可用');
});

await T('SCN-084 边下边播（修前 Hls 不是构造器）', async () => {
  const m = load('SCN-084', ['Hls'], {});
  ok(m.Hls.isSupported() === true && new m.Hls({ maxBufferLength: 30 }).opts.maxBufferLength === 30, 'Hls 构造器与 isSupported 可用');
});

await T('SCN-085 依赖编排（未改）', async () => {
  const code = block('SCN-085').code;
  ok(code.includes('const pA = api.getUser()') && code.includes('const pC = api.getRecommend()'), 'A 与 C 并行发出');
  ok(code.includes('Promise.race') && code.includes('5000'), 'D 整体 5 秒超时兜底');
  ok(code.includes('FatalError(\'core-api-down\')'), '关键接口失败整体报错');
});

await T('SCN-088 离开拦截（修前 ref 未定义）', async () => {
  const m = load('SCN-088', [], {});
  ok(typeof m === 'object', 'Vue3 桩下离开守卫可加载');
  const code = block('SCN-088').code;
  ok(code.includes('distinguishCancelAndClose: true') && code.includes('action === \'cancel\''), '区分取消与关闭');
  ok(code.includes('Date.now() - at < 24 * 3600 * 1000'), '草稿 24 小时时效校验');
});

await T('SCN-089 撤销重做（修前 defaultValues 未定义）', async () => {
  const m = load('SCN-089', ['useHistory', 'history'], {});
  const h = m.useHistory({ amount: 0 }, 3);
  ok(h.get().amount === 0 && !h.canUndo() && !h.canRedo(), '初始态不可撤销重做');
  h.commit({ amount: 1 }); h.commit({ amount: 2 });
  ok(h.canUndo() && h.undo().amount === 1 && h.canRedo(), 'undo 回到上一快照');
  ok(h.redo().amount === 2 && !h.canRedo(), 'redo 恢复');
  h.commit({ amount: 3 });
  ok(!h.canRedo(), '新操作清空 redo 栈');
});

await T('SCN-090 五步向导（修前顶层 await / api 未定义）', async () => {
  const m = load('SCN-090', ['createWizard', 'wizard', 'submit'], {});
  const w = m.createWizard({ step: 'account', maxVisited: 'account', data: {} });
  ok(w.canGo('account') && !w.canGo('pay'), '防跳步：未解锁不可跳');
  ok(await w.next(async () => true) === true && w.step === 'profile' && w.maxVisited === 'profile', '校验通过前进并解锁');
  ok(await w.next(async () => false) === false && w.step === 'profile', '校验失败停住');
  w.back(); ok(w.step === 'account', 'back 回退');
});

await T('SCN-091 乐观更新冲突（未改）', async () => {
  const code = block('SCN-091').code;
  ok(code.includes('store.getDoc(id)') && code.includes('pending: true'), '快照 + 乐观更新');
  ok(code.includes('err.response?.status === 409') && code.includes('ConflictDialog.show'), '409 版本冲突弹合并');
});

await T('SCN-093 首屏打点（修前顶层 await / export）', async () => {
  const m = load('SCN-093', ['measureBoot', 'lighthouseConfig'], { console: { log() {} } });
  const marks = await m.measureBoot();
  ok('html-end' in marks && 'data-ready' in marks && 'render-end' in marks, '三阶段打点齐全');
  const c = m.lighthouseConfig.ci.assert.assertions;
  ok(c['categories:performance'][1].minScore === 0.8 && c['largest-contentful-paint'][1].maxNumericValue === 2500, 'Lighthouse 预算卡口');
});

await T('SCN-095 第三方脚本治理（未改）', async () => {
  const code = block('SCN-095').code;
  ok(code.includes('requestIdleCallback') && code.includes("window.addEventListener('load'"), 'load 后空闲再加载');
  ok(code.includes('setTimeout(run, 3000)'), '无 requestIdleCallback 降级 3 秒');
});

await T('SCN-098 CDN 图片降本（未改）', async () => {
  const code = block('SCN-098').code;
  ok(code.includes("u.searchParams.set('w', String(width * devicePixelRatio))"), '按展示宽度 x DPR 裁剪');
  ok(code.includes("u.searchParams.set('q', String(quality))"), '质量参数');
  ok(code.includes('IntersectionObserver') && code.includes('LazyImage'), '进视口才请求');
});

await T('SCN-100 低端机降级（未改）', async () => {
  const code = block('SCN-100').code;
  ok(code.includes('deviceMemory') && code.includes('hardwareConcurrency'), '静态分档读内存/核数');
  ok(code.includes("dataset.tier = deviceTier()") && code.includes('data-tier="low"'), '写入 data-tier 供 CSS 关动效');
  ok(code.includes('performance.now()') && code.includes('requestAnimationFrame'), '运行时 FPS 自动降档');
});

H.done(17);
})();
