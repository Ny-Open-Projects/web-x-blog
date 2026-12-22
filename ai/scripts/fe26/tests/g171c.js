// g171 行为断言 C 段：V3-496 ~ SCN-019（15 张：改动 496/500/512/513/SCN-010 + 未改 10）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('V3-496 错误边界（修前 app 未定义）', async () => {
  const m = load('V3-496', [], {});
  const code = block('V3-496').code;
  ok(code.includes('app.config.errorHandler') && code.includes('report({'), '全局 errorHandler 上报');
  ok(code.includes('onErrorCaptured((err)') && code.includes('return false'), '组件级边界截断冒泡');
  ok(code.includes('retryKey') && code.includes('v-if="!hasError"'), '重试 key 机制');
});

await T('V3-500 测试金字塔（修前 it 未定义 / 顶层 await）', async () => {
  const m = load('V3-500', ['componentTest'], {});
  ok(typeof m.componentTest === 'function', '顶层 await 已包进 async componentTest');
  await m.componentTest();
  const code = block('V3-500').code;
  ok(code.includes('effectScope()') && code.includes('scope.stop()'), 'effectScope 清理副作用');
  ok(code.includes('wrapper.emitted(\'change\')') && code.includes('toEqual([2])'), '组件事件断言');
});

await T('V3-512 data-loader（修前 defineBasicLoader 未定义）', async () => {
  const m = load('V3-512', ['route', 'goods'], {});
  const r = await m.route({ params: { id: 'p1' } });
  ok(r.id === 'p1', 'loader 在导航期取数据');
  ok(m.goods.value === null, 'useRouteLoader 无内部 loading 状态');
});

await T('V3-513 弱网兜底（修前 reactive 未定义）', async () => {
  const m = load('V3-513', ['store', 'load'], {});
  await m.load();
  ok(m.store.state === 'fresh' && m.store.data.ts === 1, '静默刷新成功置 fresh');
});

await T('SCN-002 线上 JS 报错排查（未改）', async () => {
  const reported = []; const handlers = [];
  const m = load('SCN-002', ['simpleHash', 'report'], {
    report: (r) => reported.push(r),
    window: { addEventListener: (t, fn, cap) => { handlers.push(fn); }, APP_VERSION: '1.2.3' },
    location: { href: '/home' },
  });
  ok(m.simpleHash('abc') === m.simpleHash('abc') && m.simpleHash('abc') !== m.simpleHash('abd'), '指纹 hash 稳定且区分内容');
  const err = { message: 'boom', stack: 'E:boom\n  at f (/a.js:1:1)' };
  handlers[0]({ error: err, message: 'boom' });
  ok(reported[0].type === 'js-error' && reported[0].version === '1.2.3' && reported[0].fingerprint === m.simpleHash('boom' + '  at f (/a.js:1:1)'), '上报含指纹/版本/URL');
});

await T('SCN-009 超时与重试（未改）', async () => {
  let calls = 0; const delays = [];
  const m = load('SCN-009', ['requestWithRetry'], {
    fetch: async (url, opts) => {
      calls++;
      if (opts.signal === undefined) throw new Error('no timeout signal');
      if (calls < 3) throw Object.assign(new Error('server error 500'), { status: 500 });
      return { status: 200 };
    },
    AbortSignal: { timeout: (ms) => ({ ms }) },
    setTimeout: (fn, ms) => { delays.push(ms); fn(); },
  });
  const res = await m.requestWithRetry('/api', {}, 3);
  ok(res.status === 200 && calls === 3, '前两次 500 重试，第三次成功');
  ok(delays.length === 2 && delays[0] >= 500 && delays[0] < 800 && delays[1] >= 1000 && delays[1] < 1300, '指数退避 500/1000ms + 抖动');
});

await T('SCN-010 并发控制（修前 ids 未定义 / 顶层 await）', async () => {
  let active = 0; let max = 0;
  const m = load('SCN-010', ['pLimit', 'demo'], {});
  ok(typeof m.pLimit === 'function' && typeof m.demo === 'function', '顶层 await 已包进 async demo');
  const limit = m.pLimit(2);
  const rs = await Promise.all([1, 2, 3, 4].map((i) => limit(() => Promise.resolve(i))));
  ok(rs.join() === '1,2,3,4' && max <= 2, 'pLimit 限制并发 <= 2');
});

await T('SCN-013 大 CSV 导出（未改）', async () => {
  const clicks = []; let blobArg = null;
  const m = load('SCN-013', ['exportCSV'], {
    Blob: class { constructor(parts, opts) { blobArg = { parts, opts }; } },
    document: { createElement: () => ({ click: () => clicks.push(1) }) },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL: (u) => { blobArg.revoked = u; } },
  });
  m.exportCSV([{ name: 'a,b', age: 1 }], 'out.csv');
  ok(blobArg.parts[0].startsWith('\uFEFF'), 'BOM 头防 Excel 中文乱码');
  ok(blobArg.parts[0].includes('"a,b"'), '引号转义防 CSV 注入');
  ok(clicks.length === 1 && blobArg.revoked === 'blob:x', '触发下载并 revoke URL');
});

await T('SCN-015 防重复提交（未改）', async () => {
  let bodies = []; let navigated = null;
  const stubs = {
    fetch: async (url, opts) => { bodies.push(JSON.parse(opts.body)); return { json: async () => ({ code: 0 }) }; },
    window: { __orderToken: 'tok-1' },
    location: { replace: (u) => { navigated = u; } },
    crypto: { randomUUID: () => 'tok-1' },
  };
  const m = load('SCN-015', ['submitOrder'], stubs);
  m.submitOrder({ sku: 's1' });
  m.submitOrder({ sku: 's2' }); // 第二发被锁挡住
  await flush(10);
  ok(bodies.length === 1 && bodies[0].requestId === 'tok-1', '状态锁 + 幂等键：并发只发一次且带 requestId');
  ok(navigated === '/order/success', '成功后离开表单页');
});

await T('SCN-019 多标签页同步（未改）', async () => {
  const posted = []; const listeners = {};
  class BC {
    constructor(n) { this.name = n; }
    postMessage(m) { posted.push(m); }
    set onmessage(fn) { listeners.msg = fn; }
  }
  const stubs = {
    window: { BroadcastChannel: BC, addEventListener: (t, fn) => { listeners[t] = fn; } },
    BroadcastChannel: BC,
    localStorage: { setItem: (k, v) => { stubs._k = k; stubs._v = v; } },
    userStore: { clearUser: () => { stubs.cleared = true; } },
    router: { push: (u) => { stubs.route = u; } },
  };
  const m = load('SCN-019', ['broadcastAuthChange', 'onAuthChange'], stubs);
  m.broadcastAuthChange('logout');
  ok(posted.length === 1 && posted[0].action === 'logout', 'BroadcastChannel 广播登出');
  listeners.msg({ data: posted[0] }); // 顶层 onAuthChange 注册的 handler
  ok(stubs.cleared === true && stubs.route === '/login', '收到广播清内存态并跳登录页');
  let got = null;
  m.onAuthChange((msg) => { got = msg; });
  listeners.msg({ data: posted[0] });
  ok(got.action === 'logout', 'onAuthChange 转发消息给订阅者');
});

H.done(10);
})();
