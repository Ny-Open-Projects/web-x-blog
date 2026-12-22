// g161 行为断言 B 段：JS-169 ~ JS-249（15 段）：4 张改动（JS-206、226、231、249）+ 11 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g161b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
const mkTarget = () => { const t = { handlers: {}, opts: {} }; t.addEventListener = (ev, fn, o) => { (t.handlers[ev] ||= []).push(fn); t.opts[ev] = o; }; return t; };
const fire = (t, ev) => { for (const fn of t.handlers[ev] || []) fn({ type: ev }); };
const guard = (p, ms = 300) => Promise.race([p, new Promise((r) => realSetTimeout(() => r('__HANG__'), ms))]);

(async () => {
await T('JS-169（未改；沙箱里没有 BroadcastChannel，实跑器报错）BroadcastChannel 封装', async () => {
  const c = cap(); const chans = [];
  class BC {
    constructor(name) { this.name = name; this.closed = false; this.posts = []; chans.push(this); }
    postMessage(msg) { if (this.closed) throw new Error('InvalidStateError'); this.posts.push(msg); }
    close() { this.closed = true; }
  }
  const loc = { href: '/' }; const doc = { documentElement: { dataset: {} } };
  const stubs = { console: c, BroadcastChannel: BC, crypto: { randomUUID: () => 'tab-1' }, location: loc, document: doc };
  const m = load('JS-169', ['TabBus'], stubs);
  const [bc] = chans;
  ok(chans.length === 1 && bc.name === 'app-sync' && bc.posts.length === 1, '加载时建一个频道，发一条主题消息');
  const msg = bc.posts[0];
  ok(msg.type === 'theme' && msg.payload.theme === 'dark' && msg.from === 'tab-1' && typeof msg.ts === 'number', '统一信封：类型 + 载荷 + 来源 + 时间戳');
  ok(c.logs.length === 0 && doc.documentElement.dataset.theme === undefined, '广播不回到本页');
  bc.onmessage({ data: { type: 'theme', payload: { theme: 'light' } } });
  ok(doc.documentElement.dataset.theme === 'light' && c.logs.length === 0, '收到主题消息：换肤');
  bc.onmessage({ data: { type: 'logout' } });
  ok(loc.href === '/login' && flat(c.logs) === '其他标签页已退出，本页同步登出', '收到登出消息：本页同步跳登录页');
  const bus2 = new m.TabBus('b2');
  const seen = [];
  const off = bus2.sub((x) => seen.push(x.type));
  const off2 = bus2.sub((x) => seen.push('second:' + x.type));
  bus2.post('ping', { n: 1 });
  ok(chans.length === 2 && chans[1].posts.length === 1 && chans[1].posts[0].type === 'ping' && seen.length === 0, 'post 只往频道里发，不分发给本页的订阅者');
  chans[1].onmessage({ data: { type: 'ping' } });
  ok(seen.join() === 'ping,second:ping', '同一条消息分发给所有订阅者');
  off(); off2();
  chans[1].onmessage({ data: { type: 'ping' } });
  ok(seen.length === 2, '取消订阅后不再收到');
  const late = bus2.sub((x) => seen.push('late'));
  bus2.destroy();
  ok(chans[1].closed === true && late() === false, 'destroy：关闭频道并清空订阅');
  bc.onmessageerror(new Error('bad'));
  ok(flat(c.logs) === '其他标签页已退出，本页同步登出|消息解析失败 Error: bad', '解析失败走 onmessageerror');
});

await T('JS-204（未改；顶层的 for await 在离线沙箱里跑不了）分页游标的异步生成器', async () => {
  const src = H.block('JS-204').code;
  const pageItems = new Function(`${src.slice(0, src.indexOf('// 消费'))}; return pageItems;`)();
  const calls = []; let pages = 0;
  const fetchPage = async (cursor) => {
    calls.push(cursor); pages++;
    return [{ items: [{ id: 1 }, { id: 2 }], next: 'c1' }, { items: [{ id: 3 }], next: 'c2' }, { items: [{ id: 101 }, { id: 102 }], next: null }][pages - 1];
  };
  const got = [];
  for await (const item of pageItems(fetchPage)) { got.push(item.id); if (item.id > 100) break; }
  ok(got.join() === '1,2,3,101' && calls.join() === ',c1,c2' && pages === 3, '逐条产出，够用即停：读到 101 就 break，只拉了 3 页');
  calls.length = 0; pages = 0;
  const all = [];
  for await (const item of pageItems(fetchPage)) all.push(item.id);
  ok(all.join() === '1,2,3,101,102' && pages === 3, '不中断：一直拉到 next 为空');
  const one = pageItems(async () => ({ items: [{ id: 9 }], next: null }));
  const it = one[Symbol.asyncIterator]();
  const first = await it.next();
  const ret = await it.return('early');
  ok(first.value.id === 9 && first.done === false && ret.done === true, '中途 return：生成器正常关闭');
  ok(src.includes('for await (const item of pageItems(') && src.includes('if (item.id > 100) break'), '消费端用 for await...of，够用即 break');
});

await T('JS-206 co 原理（修前 g.next(val) 抛错时异常从 then 回调里冒出去，外层 Promise 永远不落定；fetchUser / fetchOrders 没定义，示例一跑就崩）', async () => {
  const c = cap();
  const m = load('JS-206', ['co'], { console: c });
  await flush();
  ok(flat(c.logs) === '["order-7"]', '输出与注释一致：上一步的结果传回下一个 next');
  const later = await guard(m.co(function* () { yield 1; throw new Error('later'); }).catch((e) => 'rejected:' + e.message));
  ok(later === 'rejected:later', '后续步骤里 generator 抛错：整体 reject（不会挂死）');
  ok((await H.throws(() => m.co(function* () { try { return yield Promise.reject(new Error('boom')); } catch (e) { return 'caught ' + e.message; } }))) === 'boom', 'yield 的 Promise 失败：直接 reject 整体（不 throw 回生成器，记在存疑里）');
  ok((await H.throws(() => m.co(function* () { throw new Error('first'); }))) === 'first', '第一步就抛错：整体 reject');
  ok((await m.co(function* () { const x = yield 21; return x * 2; })) === 42, 'yield 普通值：结果照样传回去');
  ok((await m.co(function* () { return 'plain'; })) === 'plain', '没有 yield：直接 resolve 返回值');
  ok((await guard(m.co(function* () { yield { then(res) { res('thenable'); } }; return 'ok'; }))) === 'ok', 'thenable 也能被展开');
});

await T('JS-215（未改，冒烟）粘性匹配词法扫描器', async () => {
  const c = cap();
  const m = load('JS-215', ['tokenize'], { console: c });
  ok(flat(c.logs) === '[{"type":"num","value":"12"},{"type":"op","value":"+"},{"type":"num","value":"34"},{"type":"op","value":"*"},{"type":"num","value":"5"}]', '输出：数字、运算符交替，空白被跳过');
  ok(JSON.stringify(m.tokenize(' 7*8 ')) === '[{"type":"num","value":"7"},{"type":"op","value":"*"},{"type":"num","value":"8"}]', '粘连的运算符也能切开，首尾空白跳过');
  ok((await H.throws(() => m.tokenize('12a'))) === 'Unexpected token at 2' && (await H.throws(() => m.tokenize('a'))) === 'Unexpected token at 0', '非法字符：报错并带上位置');
  ok(JSON.stringify(m.tokenize('')) === '[]' && m.tokenize('1+2').length === 3, '空串没有 token；同一个正则对象连续用，每次都重置 lastIndex');
});

await T('JS-218（未改，冒烟）回溯灾难', async () => {
  const c = cap();
  const m = load('JS-218', ['evil', 'safe', 'check'], { console: c });
  ok(c.logs.length === 0 && m.evil.source === '^(a+)+$' && m.safe.source === '^a+$', '只有定义，没有输出');
  ok(m.evil.test('aaaa') === true && m.safe.test('aaaa') === true && m.evil.test('aaa!') === false && m.evil.test('') === false, '两种写法结果一致（不匹配的输入才爆炸，这里只用 3 个字符）');
  ok(m.check('a'.repeat(64)) === true && m.check('a'.repeat(65)) === false && m.check('a'.repeat(10) + '!') === false, '保险丝：先限长度 64，再用线性正则');
  ok(H.block('JS-218').code.includes('JS 没有原子组') && H.block('JS-218').code.includes('v flag 是 unicodeSets'), '注释：JS 没有原子组和占有量词');
  let atomic = false; let possess = false;
  try { new RegExp('(?>a)b'); atomic = true; } catch (e) { atomic = e.name; }
  try { new RegExp('a*+b'); possess = true; } catch (e) { possess = e.name; }
  ok(atomic === 'SyntaxError' && possess === 'SyntaxError', 'Node 实测：原子组与占有量词都是 SyntaxError');
});

await T('JS-220（未改，冒烟）业务正则', async () => {
  const c = cap();
  const m = load('JS-220', ['thousands', 'phone'], { console: c });
  ok(c.logs.length === 0, '只有定义与表达式，没有输出');
  ok(m.thousands(1234567) === '1,234,567' && m.thousands(1234) === '1,234' && m.thousands(123) === '123' && m.thousands(0) === '0', '千分位：开头不插逗号');
  ok(m.thousands(1234567.89) === '1,234,567.89' && m.thousands(-9876543) === '-9,876,543', '带小数、带负号');
  ok(m.phone.test('13812345678') === true && m.phone.test('12345678901') === false && m.phone.test('1381234567') === false && m.phone.test('23812345678') === false, '手机号：第二位不在 3-9 的不通过');
  ok('123456'.replace(/\B(?=(\d{2})$)/, '.') === '1234.56', '分转元的示意');
});

await T('JS-223（未改，冒烟）只进不出', async () => {
  const c = cap();
  const m = load('JS-223', ['cache', 'handle'], { console: c });
  m.handle({ id: 1 }); m.handle({ id: 2 });
  ok(Array.isArray(m.cache) && m.cache.length === 2 && m.cache[1].id === 2 && c.logs.length === 0, '每处理一条就往全局数组里塞一条，没有出口');
});

await T('JS-224（未改，冒烟）WeakMap 缓存尺寸', async () => {
  const c = cap(); let measured = 0;
  const m = load('JS-224', ['sizes', 'measure'], { console: c });
  const el = { getBoundingClientRect: () => { measured++; return { width: 375.5 }; } };
  ok(m.measure(el) === 375.5 && m.measure(el) === 375.5 && measured === 1, '第一次量，之后读缓存');
  ok(m.sizes instanceof WeakMap && m.sizes.has(el) && c.logs.length === 0, '缓存挂在 WeakMap 上');
  ok((await H.throws(() => m.measure(1))).includes('getBoundingClientRect'), '原始值：没有 getBoundingClientRect，TypeError');
  const el2 = { getBoundingClientRect: () => ({ width: 10 }) };
  ok(m.measure(el2) === 10 && m.measure(el) === 375.5, '每个元素各记各的');
});

await T('JS-226 定时器泄漏（修前 useEffect 在顶层直接执行，refresh 没定义；示例没有组件这个函数边界）', async () => {
  const c = cap(); const effects = []; const intervals = []; const cleared = [];
  const m = load('JS-226', ['LivePanel'], {
    console: c,
    useEffect: (fn, deps) => { effects.push([fn, deps]); },
    setInterval: (fn, ms) => { intervals.push([fn, ms]); return intervals.length; },
    clearInterval: (id) => { cleared.push(id); },
  });
  ok(effects.length === 0 && intervals.length === 0 && typeof m.LivePanel === 'function', '加载时只定义组件，不登记副作用');
  m.LivePanel();
  ok(effects.length === 1 && Array.isArray(effects[0][1]) && effects[0][1].length === 0 && intervals.length === 0, '渲染时登记一个 effect，依赖为空');
  const cleanup = effects[0][0]();
  ok(typeof cleanup === 'function' && intervals.length === 1 && intervals[0][1] === 5000 && cleared.length === 0, 'effect 里起 5 秒定时器');
  cleanup();
  ok(cleared.join() === '1' && c.logs.length === 0, '卸载时清掉定时器');
});

await T('JS-230（未改，冒烟）detached DOM', async () => {
  const c = cap();
  const m = load('JS-230', ['removed', 'remove'], { console: c });
  let removedFlag = false;
  const row = { outerHTML: '<tr data-id="7"><td>x</td></tr>', dataset: { id: '7' }, remove() { removedFlag = true; } };
  m.remove(row);
  ok(removedFlag === true && m.removed.length === 1 && m.removed[0].html === row.outerHTML && m.removed[0].data === row.dataset && c.logs.length === 0, '撤销栈只存 HTML 快照与数据');
  ok(m.removed[0] !== row && Object.keys(m.removed[0]).join() === 'html,data', '不持有节点本身');
});

await T('JS-231 console 保留引用（修前在顶层直接打印 res.json，res 没定义，一加载就崩）', async () => {
  const c = cap();
  const m = load('JS-231', ['logResponse'], { console: c });
  ok(c.logs.length === 0, '加载时不打印任何东西');
  m.logResponse({ json: { items: [1, 2, 3], page: 1 } });
  ok(flat(c.logs) === '{"items":[1,2,3],"page":1}|3', '两行示例：先整个打印对象，再只打印需要的');
  const src = H.block('JS-231').code;
  ok(src.includes("--define:process.env.NODE_ENV='\"production\"'") && src.includes('--drop:console'), '构建配置：生产环境去掉 console');
});

await T('JS-232（未改；顶层就起 setInterval，实跑器靠垫片）内存监控上报', async () => {
  const c = cap(); const intervals = []; const reports = [];
  const perf = { memory: { usedJSHeapSize: 111, jsHeapSizeLimit: 222 } };
  load('JS-232', [], {
    console: c, performance: perf, location: { pathname: '/list' }, report: (o) => { reports.push(o); }, Date: { now: () => 1700000000000 },
    setInterval: (fn, ms) => { intervals.push([fn, ms]); return 1; },
  });
  ok(intervals.length === 1 && intervals[0][1] === 30000, '每 30 秒采一次样');
  intervals[0][0]();
  ok(JSON.stringify(reports) === '[{"used":111,"limit":222,"route":"/list","t":1700000000000}]', '上报：已用堆、上限、路由、时间');
  perf.memory = undefined; intervals[0][0]();
  ok(reports.length === 1 && c.logs.length === 0, '浏览器不支持 performance.memory：直接跳过');
});

await T('JS-240（未改，冒烟）Promise.withResolvers', async () => {
  const c = cap();
  const m = load('JS-240', ['waitForOpen', 'waitForOpenOld'], { console: c });
  const ws = mkTarget();
  const p = m.waitForOpen(ws);
  ok(p instanceof Promise && (ws.handlers.open || []).length === 1 && (ws.handlers.error || []).length === 1 && ws.opts.open && ws.opts.open.once === true, '两个一次性监听器，返回 promise');
  let settled = false; p.then(() => { settled = true; }, () => { settled = true; });
  await flush();
  ok(settled === false, '连接没建立前不落定');
  fire(ws, 'open');
  ok((await p) === ws, 'open：resolve 出 ws 本身');
  const ws2 = mkTarget();
  const p2 = m.waitForOpen(ws2);
  let err = null; p2.catch((e) => { err = e; });
  fire(ws2, 'error');
  await flush();
  ok(err instanceof Error && err.message === '连接失败', 'error：reject');
  const ws3 = mkTarget();
  const old = m.waitForOpenOld(ws3);
  ok(typeof old === 'object' && Object.keys(old).join() === 'promise' && (ws3.handlers.error || []).length === 0, '旧写法：resolve / reject 没处带出去，只能把 promise 包在对象里返回');
  let oldSettled = false; old.promise.then(() => { oldSettled = true; }, () => { oldSettled = true; });
  await flush();
  ok(oldSettled === false, '连接没建立前不落定');
  fire(ws3, 'open');
  ok((await old.promise) === ws3 && c.logs.length === 0, 'open 之后照样 resolve');
});

await T('JS-244（未改，冒烟）Temporal', async () => {
  const c = cap();
  load('JS-244', [], { console: c });
  ok(c.logs.length === 0, '三行都是表达式，没有输出');
  const d = new Date(2026, 10, 19);
  ok(d.getMonth() === 10 && d.getDate() === 19, 'Date 的月份从 0 起：10 是 11 月');
  const next = Temporal.PlainDate.from('2026-11-19').add({ months: 1 });
  ok(next.toString() === '2026-12-19' && next instanceof Temporal.PlainDate, 'Temporal.PlainDate：加一个月');
  const ny = Temporal.ZonedDateTime.from('2026-11-19T10:00[Asia/Shanghai]').withTimeZone('America/New_York');
  ok(ny.timeZoneId === 'America/New_York' && ny.hour === 21 && ny.toPlainDate().toString() === '2026-11-18', '同一时刻换算到纽约：前一天 21 点');
  const instant = Temporal.ZonedDateTime.from('2026-11-19T10:00[Asia/Shanghai]').toInstant();
  ok(instant.epochMilliseconds === Date.UTC(2026, 10, 19, 2), '10:00 上海 = 02:00 UTC');
});

await T('JS-249 可选链与空值合并（修前最后一行用的是没声明的 b，一加载就 ReferenceError；o.fn() 那行抛错后后面的示例都执行不到）', async () => {
  const c = cap();
  load('JS-249', [], { console: c }, 'globalThis.__v = [user?.profile?.name, v?.toString(), o.fn?.(), (o.a ?? "fallback")?.c];');
  const v = globalThis.__v; delete globalThis.__v;
  ok(flat(c.logs) === 'TypeError', '可选调用只保护调用目标：方法本身不存在照样 TypeError');
  ok(Array.isArray(v) && v.length === 4 && v[0] === undefined && v[1] === '0' && v[2] === undefined && v[3] === undefined, 'null 短路得 undefined；0 不短路；括号先算 ??');
  ok(H.block('JS-249').code.includes("(o.a ?? 'fallback')?.c"), '括号里的 ?? 先求值，再对结果做 ?.');
});

H.done(15);
process.exit(0);
})();
