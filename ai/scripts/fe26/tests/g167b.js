// g167 行为断言 B 段：MP-122 ~ MP-155（15 张：3 张改动 MP-122、126、150 + 12 张未改的冒烟）
// 小程序卡用 Page / Component / App 替身；服务端卡用 require / 自由标识符替身
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g167b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const nodeCrypto = require('crypto');
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };
function mkInst(cfg, data, extra = {}) {
  const sets = [];
  const inst = { data: JSON.parse(JSON.stringify(data || cfg.data || {})), sets, setData(p) { sets.push(p); for (const k in p) if (!/[.[]/.test(k)) this.data[k] = p[k]; } };
  for (const k of Object.keys(cfg)) if (k !== 'data') inst[k] = cfg[k];
  return Object.assign(inst, extra);
}

(async () => {
await T('MP-122 灰度实验分组缓存与 TTL（修前兜底旧缓存不判 TTL，过期分组照样生效）', async () => {
  const apps = []; const storage = {}; let fail = true; let appInst = { experiments: {} };
  const wx = { getStorageSync: (k) => storage[k], setStorageSync: (k, v) => { storage[k] = v; }, getLaunchOptionsSync: () => ({ scene: 1089 }) };
  const api = { getExperiments: async () => { if (fail) throw new Error('net'); return { experiments: { new_cart: { bucket: 'B', params: { color: 'red' } } }, ttl: 5000 }; } };
  const m = load('MP-122', ['getExp'], { App: (o) => apps.push(o), wx, api, getApp: () => appInst });
  const cfg = apps[0];
  storage.exp_cache = { experiments: { old: { bucket: 'A', params: {} } }, t: Date.now() - 10000, ttl: 1000 };
  await cfg.onLaunch.call(appInst);
  ok(Object.keys(appInst.experiments).length === 0, '配置拉取失败 + 缓存过期：回落空分组（修前把过期 old 也拿来用）');
  storage.exp_cache = { experiments: { fresh: { bucket: 'C', params: { v: 2 } } }, t: Date.now() - 100, ttl: 5000 };
  await cfg.onLaunch.call(appInst);
  ok(appInst.experiments.fresh && appInst.experiments.fresh.bucket === 'C', 'TTL 内旧缓存可兜底');
  fail = false;
  await cfg.onLaunch.call(appInst);
  ok(appInst.experiments.new_cart.bucket === 'B' && appInst.experiments.new_cart.params.color === 'red', '拉取成功：按实验分组写入实例');
  ok(storage.exp_cache.experiments.new_cart && storage.exp_cache.ttl === 5000 && Date.now() - storage.exp_cache.t < 1000, '成功的分组带 t 与 ttl 落缓存');
  appInst.experiments = { new_cart: { bucket: 'B', params: { color: 'red' } } };
  const hit = m.getExp('new_cart', { color: 'blue' });
  ok(hit.bucket === 'B' && hit.color === 'red', '命中实验：返回 bucket + 实验参数');
  const miss = m.getExp('nope', { color: 'blue' });
  ok(miss.bucket === 'default' && miss.color === 'blue', '未命中：走默认值与 default 桶');
});

await T('MP-124 前端签名与重放校验（未改）', async () => {
  let now = 1700000000000;
  const hmac = (raw, key) => 'H|' + raw + '|' + key;
  const encodeSorted = (p) => Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&');
  const redisCalls = [];
  const redis = { set: (k, v, ...args) => { redisCalls.push([k, v, args]); return redisCalls.length === 1; } };
  const m = load('MP-124', ['sign', 'verify'], { Date: { now: () => now }, hmac, encodeSorted, redis });
  const signed = m.sign({ b: 2, a: 1 }, 'K');
  ok(signed.a === 1 && signed.b === 2 && signed.ts === now && typeof signed.nonce === 'string' && signed.nonce.length === 8, 'sign 返回原参数 + ts/nonce/sign');
  ok(signed.sign === `H|a=1&b=2&ts=${now}&nonce=${signed.nonce}|K`, '按 key 排序拼接后带 ts/nonce 做 HMAC');
  ok(m.verify(signed, 'K') === true, '首次校验通过');
  ok(redisCalls.length === 1 && redisCalls[0][0] === `nonce:${signed.nonce}` && JSON.stringify(redisCalls[0][2]) === '["NX","EX",300]', 'nonce SETNX 5 分钟窗口');
  ok(m.verify(signed, 'K') === false, '同一 nonce 第二次（重放）被拒');
  now += 6 * 60 * 1000;
  ok(m.verify(signed, 'K') === false && redisCalls.length === 2, '超 ±5 分钟窗口直接拒，不再碰 nonce');
});

await T('MP-126 敏感数据解密（修前顶层 const phone = await fetchJSON：TLA + fetchJSON 未定义）', async () => {
  const key = nodeCrypto.randomBytes(16); const iv = nodeCrypto.randomBytes(16);
  const sessionKey = key.toString('base64'); const ivB64 = iv.toString('base64');
  const encrypt = (obj) => { const c = nodeCrypto.createCipheriv('aes-128-cbc', key, iv); return Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]).toString('base64'); };
  const fetchCalls = [];
  const fetchJSON = async (url, opt) => { fetchCalls.push([url, opt]); return { phone_info: { phoneNumber: '13800001111' } }; };
  const m = load('MP-126', ['decryptData', 'getPhoneNumber'], { require: (n) => (n === 'crypto' ? nodeCrypto : ext(n)), fetchJSON });
  const enc = encrypt({ phoneNumber: '13800001111', watermark: { appid: 'wx1' } });
  const data = m.decryptData(enc, ivB64, sessionKey, 'wx1');
  ok(data.phoneNumber === '13800001111' && data.watermark.appid === 'wx1', 'AES-128-CBC 解出明文');
  let msg = ''; try { m.decryptData(enc, ivB64, sessionKey, 'wx2'); } catch (e) { msg = e.message; }
  ok(msg.includes('watermark appid mismatch'), 'watermark.appid 不一致拒绝');
  const r = await m.getPhoneNumber('TOKEN', 'CODE9');
  ok(r.phone_info.phoneNumber === '13800001111' && fetchCalls.length === 1, '新版：code 换手机号不依赖 session_key');
  ok(fetchCalls[0][0].includes('getuserphonenumber?access_token=TOKEN') && fetchCalls[0][1].method === 'POST' && JSON.parse(fetchCalls[0][1].body).code === 'CODE9', 'POST body 只带 code、token 走 query');
});

await T('MP-127 UGC 内容安全中间件（未改；外部依赖 ./token-center 用替身）', async () => {
  const routes = []; const created = []; const fetchCalls = []; let suggest = 'pass'; let errcode = 0;
  const tokenCenter = { get: async () => 'TOKEN' };
  const fetchJSON = async (url, opt) => { fetchCalls.push([url, opt]); return { errcode, result: { suggest } }; };
  class BizError extends Error {}
  const db = { comment: { create: async (doc) => created.push(doc) } };
  const app = { post: (path, mw, handler) => routes.push({ path, mw, handler }) };
  const m = load('MP-127', ['secCheckText'], { require: (n) => (n === './token-center' ? tokenCenter : ext(n)), fetchJSON, app, BizError, auth: 'AUTH', db });
  ok(routes.length === 1 && routes[0].path === '/api/comment' && routes[0].mw === 'AUTH', '注册评论路由并挂鉴权');
  suggest = 'pass'; ok(await m.secCheckText('hi', 'o1') === 'PASS', 'suggest=pass → PASS');
  ok(fetchCalls[fetchCalls.length - 1][0].includes('access_token=TOKEN') && JSON.parse(fetchCalls[fetchCalls.length - 1][1].body).version === 2, '调 2.0 接口，token 来自中控');
  suggest = 'review'; ok(await m.secCheckText('hi', 'o1') === 'MANUAL', 'suggest=review → MANUAL 进人工队列');
  suggest = 'risky'; let msg = ''; try { await m.secCheckText('bad', 'o1'); } catch (e) { msg = e.message; }
  ok(msg.includes('违规'), 'suggest=risky → 抛 BizError 阻断');
  errcode = 40001; suggest = 'pass'; let msg2 = ''; try { await m.secCheckText('hi', 'o1'); } catch (e) { msg2 = e.message; }
  ok(msg2 === 'sec-check-fail', 'errcode 非 0 抛 sec-check-fail');
  errcode = 0; suggest = 'review';
  let resp = null;
  await routes[0].handler({ body: { content: 'hello' }, auth: { openid: 'o1' } }, { json: (o) => { resp = o; } });
  ok(resp.code === 0 && resp.verdict === 'MANUAL' && created.length === 1 && created[0].verdict === 'MANUAL' && created[0].content === 'hello', '路由落库带 verdict 并回传');
});

await T('MP-128 活动风控切面（未改）', async () => {
  const calls = []; let stockOk = true; const failOn = new Set();
  const freqLimit = (key, limit, win) => { calls.push(['freq', key, limit, win]); return { pass: async () => !failOn.has(key) }; };
  const riskBlacklist = (fp) => { calls.push(['bl', fp]); return { pass: async () => true }; };
  const qualify = (uid) => { calls.push(['q', uid]); return { pass: async () => true }; };
  const stock = { decr: async (k, n) => { calls.push(['decr', k, n]); return stockOk; } };
  const queue = { send: async (t, d) => { calls.push(['send', t, d]); } };
  class BizError extends Error {}
  const m = load('MP-128', ['claimPrize'], { freqLimit, riskBlacklist, qualify, stock, queue, BizError });
  await m.claimPrize({ userId: 'u1', ip: '1.1.1.1', deviceId: 'd1', fingerprint: 'fp1' });
  const freq = calls.filter((c) => c[0] === 'freq').map((c) => [c[1], c[2], c[3]]);
  ok(JSON.stringify(freq) === JSON.stringify([['u:u1', 5, 60], ['ip:1.1.1.1', 30, 60], ['d:d1', 10, 60]]), '三维频控口径：用户 5 / IP 30 / 设备 10 每分钟');
  ok(calls.some((c) => c[0] === 'bl' && c[1] === 'fp1') && calls.some((c) => c[0] === 'q' && c[1] === 'u1'), '指纹黑名单 + 业务资格检查都执行');
  ok(calls.some((c) => c[0] === 'decr' && c[1] === 'prize_pool' && c[2] === 1) && calls.some((c) => c[0] === 'send' && c[1] === 'grant-prize' && c[2].userId === 'u1'), '原子扣库存后异步发奖');
  calls.length = 0; failOn.add('ip:1.1.1.1');
  let msg = ''; try { await m.claimPrize({ userId: 'u2', ip: '1.1.1.1', deviceId: 'd2', fingerprint: 'fp2' }); } catch (e) { msg = e.message; }
  ok(msg.includes('频繁') && !calls.some((c) => c[0] === 'decr'), '频控命中：直接拦，不扣库存');
  calls.length = 0; failOn.clear(); stockOk = false;
  let msg2 = ''; try { await m.claimPrize({ userId: 'u3', ip: '2.2.2.2', deviceId: 'd3', fingerprint: 'fp3' }); } catch (e) { msg2 = e.message; }
  ok(msg2.includes('抢完') && !calls.some((c) => c[0] === 'send'), '库存扣减失败：不进入发奖队列');
});

await T('MP-130 setData 批量合并与打点（未改；Page 宿主全局）', async () => {
  const pages = []; const reports = [];
  const m = load('MP-130', ['batchSetData'], { Page: (o) => pages.push(o), report: (t, p) => reports.push([t, p]) });
  const sets = [];
  const page = { route: 'pages/index', setData: (p) => sets.push(JSON.parse(JSON.stringify(p))) };
  const setD = m.batchSetData(page);
  setD({ a: 1 }); setD({ 'list[3].active': true });
  await flush(5);
  ok(sets.length === 1 && JSON.stringify(sets[0]) === JSON.stringify({ a: 1, 'list[3].active': true }), '同微任务内多次 setData 合并成一次（含路径更新）');
  ok(reports.length === 0, '小包不打点');
  setD({ big: 'x'.repeat(110 * 1024) });
  await flush(5);
  ok(sets.length === 2 && sets[1].big.length === 110 * 1024, '下一轮微任务正常发出');
  ok(reports.length === 1 && reports[0][0] === 'setdata-huge' && reports[0][1].page === 'pages/index' && reports[0][1].size > 100 * 1024, '超 100KB 报 setdata-huge 并带页路由');
  const inst = {};
  pages[0].onLoad.call(inst);
  ok(typeof inst.setD === 'function', '页面 onLoad 挂载 setD');
});

await T('MP-131 长列表可视窗口渲染（未改）', async () => {
  const pages = []; load('MP-131', [], { Page: (o) => pages.push(o) });
  const dataList = Array.from({ length: 100 }, (_, i) => ({ id: i }));
  const inst = mkInst(pages[0], { visible: [], offsetTop: 0, totalHeight: 0 }, { dataList });
  inst.onLoad();
  ok(inst.data.totalHeight === 12000, '总高度 = 100 * ITEM_H');
  inst.onScroll({ detail: { scrollTop: 120 * 20 } });
  ok(inst.data.offsetTop === 1200, '上方占位 = start * ITEM_H');
  ok(inst.data.visible.length === 50 && inst.data.visible[0].id === 10 && inst.data.visible[49].id === 59, '只 setData 可视窗口：start=10，窗口 50 条（30 屏 + 上下 buffer）');
});

await T('MP-136 miniprogram-automator 下单链路（未改；外部依赖用替身）', async () => {
  const launchOpts = []; const mocks = []; const rel = []; const sels = []; const taps = []; const waits = []; const exps = []; let closed = false;
  const miniProgram = {
    mockWxMethod: async (...a) => mocks.push(a),
    reLaunch: async (url) => { rel.push(url); return { $: async (sel) => { sels.push(sel); return { tap: async () => taps.push(sel) }; }, waitFor: async (ms) => waits.push(ms), data: async () => ({ cartCount: 1 }) }; },
    close: async () => { closed = true; },
  };
  const automator = { launch: async (o) => { launchOpts.push(o); return miniProgram; } };
  const befores = []; const its = []; const afters = []; let desc = '';
  const describe = (n, fn) => { desc = n; fn(); };
  const beforeAll = (fn) => befores.push(fn);
  const it = (n, fn) => its.push(fn);
  const afterAll = (fn) => afters.push(fn);
  const expect = (v) => ({ toBe: (x) => exps.push([v, x]) });
  load('MP-136', [], { require: (n) => (n === 'miniprogram-automator' ? automator : ext(n)), describe, beforeAll, it, afterAll, expect });
  ok(desc === '下单链路' && befores.length === 1 && its.length === 1 && afters.length === 1, '用例结构：beforeAll / it / afterAll 各一段');
  await befores[0]();
  ok(launchOpts[0].projectPath === '/path/to/project' && launchOpts[0].cliPath.includes('wechatwebdevtools') && mocks[0][0] === 'requestPayment' && mocks[0][1].errMsg === 'requestPayment:ok', '启动工具并 mock 支付');
  await its[0]();
  ok(rel[0] === '/pages/goods/detail?id=1001' && sels[0] === '.buy-btn' && taps[0] === '.buy-btn' && waits[0] === 500, 'reLaunch 商品页 → 点 .buy-btn → 等 500ms');
  ok(exps.length === 1 && exps[0][0] === 1 && exps[0][1] === 1, '断言 cartCount 为 1');
  await afters[0]();
  ok(closed === true, 'afterAll 关闭小程序');
});

await T('MP-137 miniprogram-simulate 组件测试（未改；外部依赖用替身）', async () => {
  const loads = []; const renders = []; const attached = []; const listeners = []; const dispatched = []; const sleeps = []; const exps = []; const qsels = [];
  const stars = [{}, {}, { dispatchEvent: (ev) => dispatched.push([2, ev]) }];
  const comp = { attach: (el) => attached.push(el), addEventListener: (n, fn) => listeners.push([n, fn]), querySelectorAll: (sel) => { qsels.push(sel); return stars; }, data: { value: 2 } };
  const simulate = { load: (p) => { loads.push(p); return 'comp-id'; }, render: (id, props) => { renders.push([id, props]); return comp; }, sleep: (ms) => { sleeps.push(ms); return Promise.resolve(); } };
  const jest = { fn: () => { const f = (...a) => f.calls.push(a); f.calls = []; return f; } };
  const document = { createElement: (t) => ({ tag: t }) };
  const tests = []; let title = '';
  const test = (n, fn) => { title = n; tests.push(fn); };
  const expect = (v) => ({ toHaveBeenCalled: () => exps.push(['called', typeof v]), toBe: (x) => exps.push([v, x]) });
  load('MP-137', [], { require: (n) => (n === 'miniprogram-simulate' ? simulate : n === 'path' ? require('path') : ext(n)), test, expect, jest, document, __dirname: '/test/components/rate' });
  ok(title.includes('rate') && tests.length === 1, '注册一个组件用例');
  tests[0](); await flush(5);
  ok(loads[0] && loads[0].endsWith('rate/rate') && renders[0][0] === 'comp-id' && renders[0][1].value === 2, 'simulate.load 组件后 render 传初始 props');
  ok(qsels[0] === '.star' && dispatched[0][0] === 2 && dispatched[0][1] === 'tap', '点第 3 颗星：stars[2].dispatchEvent(tap)');
  ok(listeners[0][0] === 'ratechange' && sleeps[0] === 10, '监听 ratechange 并等待 10ms');
  ok(exps.some((e) => e[0] === 'called') && exps.some((e) => e[0] === 2 && e[1] === 3), '断言事件被触发且 value 更新为 3');
});

await T('MP-141 实时日志封装与上报（未改；wx 属宿主全局）', async () => {
  const rtCalls = []; const pages = [];
  const rt = { info: (...a) => rtCalls.push(['info', ...a]), error: (...a) => rtCalls.push(['error', ...a]), warn: (...a) => rtCalls.push(['warn', ...a]) };
  const wx = { getRealtimeLogManager: () => rt };
  const api = { createOrder: async () => { throw new Error('boom'); } };
  load('MP-141', [], { wx, Page: (o) => pages.push(o), api });
  const inst = mkInst(pages[0], {}, { skuId: 's1', price: 99 });
  let msg = ''; try { await inst.onSubmit(); } catch (e) { msg = e.message; }
  const info = rtCalls.find((c) => c[0] === 'info'); const errC = rtCalls.find((c) => c[0] === 'error');
  ok(info && info[1] === 'order-submit' && info[2].includes('"skuId":"s1"') && info[2].includes('"price":99'), '提交前打 info，JSON 带业务字段');
  ok(errC && errC[1] === 'order-submit-fail' && errC[2].includes('boom') && msg === 'boom', '异常打 error 带堆栈并继续上抛');
  const pages2 = [];
  load('MP-141', [], { wx: {}, Page: (o) => pages2.push(o), api: { createOrder: async () => ({ ok: 1 }) } });
  let threw = false;
  try { await mkInst(pages2[0], {}, { skuId: 's2', price: 1 }).onSubmit(); } catch (e) { threw = true; }
  ok(threw === false, '宿主无实时日志能力时自动降级为不起作用，不抛错');
});

await T('MP-148 云函数设计（未改；wx-server-sdk 用替身）', async () => {
  const added = []; const inits = []; let dbCalls = 0;
  const cloud = {
    DYNAMIC_CURRENT_ENV: 'DYN', init: (o) => inits.push(o),
    database: () => { dbCalls++; return { collection: (n) => ({ add: async (d) => { added.push([n, d]); return { _id: 'id1' }; } }) }; },
    getWXContext: () => ({ OPENID: 'o1' }),
  };
  const m = load('MP-148', [], { require: (n) => (n === 'wx-server-sdk' ? cloud : ext(n)) });
  ok(inits.length === 1 && inits[0].env === 'DYN' && dbCalls === 1, '模块顶层 init + database 一次，实例复用');
  const r = await m.main({ action: 'create', payload: { amount: 10 } }, {});
  ok(r.code === 0 && r.id === 'id1', 'create 返回订单 id');
  ok(added.length === 1 && added[0][0] === 'order' && added[0][1].data._openid === 'o1' && added[0][1].data.amount === 10 && added[0][1].data.status === 'CREATED', 'OPENID 从上下文取并写入订单');
  const r2 = await m.main({ action: 'nope' }, {});
  ok(r2.code === 4000 && r2.msg === 'unknown action', '未知 action 返回 4000');
});

await T('MP-150 云数据库聚合与游标分页（修前顶层 cloud.database()，cloud 未 require 即崩）', async () => {
  const log = []; let dbCalls = 0;
  const agg = {
    group(g) { log.push(['group', g]); return this; },
    sort(s) { log.push(['sort', s]); return this; },
    limit(n) { log.push(['aggLimit', n]); return this; },
    end: async () => ({ list: [{ _id: 'o1', total: 30, cnt: 2 }] }),
  };
  const cloud = {
    DYNAMIC_CURRENT_ENV: 'DYN',
    init: (o) => log.push(['init', o]),
    database: () => {
      dbCalls++;
      return {
        command: { gt: (v) => ({ __gt: v }), aggregate: { sum: (f) => ({ __sum: f }) } },
        collection: (n) => { log.push(['coll', n]); return { aggregate: () => agg, where: (w) => { log.push(['where', w]); return { orderBy: (f, dir) => { log.push(['orderBy', f, dir]); return { limit: (k) => { log.push(['pageLimit', k]); return { get: async () => ({ list: [{ _id: 'a1' }, { _id: 'a2' }] }) }; } }; } }; } }; },
      };
    },
  };
  const m = load('MP-150', [], { require: (n) => (n === 'wx-server-sdk' ? cloud : ext(n)) });
  ok(dbCalls === 1 && log.some((x) => x[0] === 'init'), '顶层初始化一次');
  const r = await m.main({ cursor: 'c1' });
  const group = log.find((x) => x[0] === 'group')[1];
  ok(group._id === '$_openid' && group.total.__sum === '$amount' && group.cnt.__sum === 1, '库端 group 求和，不拉全量到内存');
  ok(log.some((x) => x[0] === 'sort' && x[1].total === -1) && log.some((x) => x[0] === 'aggLimit' && x[1] === 10), '统计按总额倒序取前 10');
  const where = log.find((x) => x[0] === 'where')[1];
  ok(where._id.__gt === 'c1' && where.status === 'PAID', '游标分页：_id > lastId 且只查已支付');
  ok(log.some((x) => x[0] === 'orderBy' && x[1] === '_id' && x[2] === 'asc') && log.some((x) => x[0] === 'pageLimit' && x[1] === 20), '同序 _id 升序 + limit 20');
  ok(r.stat.length === 1 && r.page.length === 2 && r.cursor === 'a2', '返回聚合结果、当前页与下一页游标');
});

await T('MP-151 云存储直传与临时链接（未改；Page/wx/cloud 替身）', async () => {
  const pages = []; const upOpts = []; const tfu = [];
  const wx = { cloud: { uploadFile: async (o) => { upOpts.push(o); return { fileID: 'cloud://env/a.jpg' }; } } };
  const cloud = { getTempFileURL: async (o) => { tfu.push(o); return { fileList: [{ tempFileURL: 'https://cdn/x?sig=1', expireTime: 3600 }] }; } };
  const m = load('MP-151', [], { Page: (o) => pages.push(o), wx, cloud });
  const inst = mkInst(pages[0], {});
  const fid = await inst.upload('/tmp/a.jpg');
  ok(fid === 'cloud://env/a.jpg' && upOpts[0].filePath === '/tmp/a.jpg' && upOpts[0].cloudPath.startsWith('ugc/') && upOpts[0].cloudPath.endsWith('.jpg'), '直传云存储：ugc/ 路径 + 返回 fileID');
  ok(inst.thumb(fid) === 'cloud://env/a.jpg?imageView2/1/w/300/h/300', 'CDN 图片处理参数按尺寸取缩略图');
  const url = await m.getPrivate({ fileID: 'cloud://env/a.jpg' });
  ok(tfu[0].fileList[0] === 'cloud://env/a.jpg' && url === 'https://cdn/x?sig=1', '私有文件由云函数签发临时链接');
});

await T('MP-154 营销活动渲染器与组件注册表（未改）', async () => {
  const pages = []; const store = {};
  const cached = { floors: [{ id: 'f0', componentType: 'banner', props: { title: 'old' }, jumpUrl: 'https://weam.shop/old' }] };
  const wx = { getStorageSync: (k) => (k === 'act_schema_v3' ? cached : undefined), setStorageSync: (k, v) => { store[k] = v; } };
  const checkWhitelist = (u) => u.startsWith('https://weam.shop');
  const api = { getActivitySchema: async () => ({ floors: [
    { id: 'f1', componentType: 'banner', props: { title: 'new' }, jumpUrl: 'https://weam.shop/x' },
    { id: 'f2', componentType: 'unknown', jumpUrl: 'https://weam.shop/y' },
    { id: 'f3', componentType: 'seckill', jumpUrl: 'https://evil.com/z' },
  ] }) };
  load('MP-154', [], { Page: (o) => pages.push(o), wx, checkWhitelist, api });
  const inst = mkInst(pages[0], { floors: [] }, { activityId: 'act1' });
  inst.onLoad();
  ok(inst.data.floors.length === 1 && inst.data.floors[0].tag === 'm-banner' && inst.data.floors[0].props.title === 'old', '先用本地缓存 schema 渲染首屏');
  await flush(10);
  const floors = inst.data.floors;
  ok(floors.length === 2 && floors[0].id === 'f1' && floors[0].tag === 'm-banner' && floors[1].id === 'f2' && floors[1].tag === undefined, '接口 schema 到达：白名单过滤非白名单楼层，注册表映射 tag');
  ok(store.act_schema_v3 && store.act_schema_v3.floors.length === 3, '新 schema 写缓存（未过滤前）');
});

await T('MP-155 积分兑换乐观更新（未改）', async () => {
  const pages = []; const toasts = []; const tracks = []; let guide = 0; let refreshed = 0; let pending = null;
  const api = { exchange: (id) => new Promise((res, rej) => { pending = { res, rej, id }; }) };
  const wx = { showToast: (o) => toasts.push(o.title) };
  load('MP-155', [], { Page: (o) => pages.push(o), wx, api, track: (...a) => tracks.push(a) });
  const inst = mkInst(pages[0], { user: { balance: 100 } }, { skus: { s1: { cost: 30 } }, guideToEarn: () => guide++, refreshPendingOrders: () => refreshed++ });
  const p1 = inst.onExchange('s1');
  ok(inst.sets[0]['user.balance'] === 70 && inst.sets[0].exchanging === true && pending.id === 's1', '先乐观扣减余额并锁按钮');
  pending.res();
  await p1;
  ok(refreshed === 1 && toasts[0] === '兑换成功' && tracks.some((t) => t[0] === 'points_exchange' && t[1].skuId === 's1' && t[1].cost === 30), '成功：埋点 + 提示 + 刷新待发货');
  ok(inst.sets[inst.sets.length - 1].exchanging === false, '成功后释放 exchanging');
  toasts.length = 0; const base = inst.sets.length;
  const p2 = inst.onExchange('s1');
  pending.rej({ msg: '库存不足' });
  await p2;
  const rollback = inst.sets.slice(base).find((x) => x['user.balance'] === 100);
  ok(rollback && toasts[0] === '库存不足' && inst.sets[inst.sets.length - 1].exchanging === false, '失败：余额回滚原值并解除 exchanging');
  inst.data.user.balance = 10;
  await inst.onExchange('s1');
  ok(guide === 1, '余额不足：引导赚积分，不发兑换请求');
});

H.done(15);
process.exit(0);
})();
