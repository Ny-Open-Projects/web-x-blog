// g160 行为断言 C 段：JS-106 ~ JS-127（15 段）：3 张改动 + 12 张未改的冒烟
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g160c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };

(async () => {
await T('JS-106（未改，冒烟）柯里化与部分应用', async () => {
  const c = cap();
  const m = load('JS-106', ['curry', 'partial', 'add3', 'request', 'match'], { console: c });
  ok(flat(c.logs) === '6|6|GET /api/user token=tk-001|true false|[WARN][network] timeout 3s', '输出与注释一致');
  ok(m.curry(m.add3)(1)(2)(3) === 6 && m.partial(m.request, 'tk', 'POST')('/x') === 'POST /x token=tk' && m.match(/\d/)('a1') === true, '柯里化可以分多次传，部分应用一次固定一串');
});

await T('JS-107（未改，冒烟）带 TTL 与容量的记忆化', async () => {
  const c = cap(); let clock = 1000; const timers = H.fakeTimers();
  const m = load('JS-107', ['memoize'], { console: c, Date: { now: () => clock }, setTimeout: timers.set });
  let calls = 0;
  const add = m.memoize((a, b) => { calls++; return a + b; }, { ttl: 100, max: 2 });
  ok(add(1, 2) === 3 && add(1, 2) === 3 && calls === 1, '命中缓存不重算');
  clock += 99;
  add(1, 2);
  ok(calls === 1, 'TTL 内仍命中');
  clock += 1;
  add(1, 2);
  ok(calls === 2, '过了 TTL 重新计算');
  add(3, 4); add(5, 6);
  add(1, 2);
  ok(calls === 5, '超过容量淘汰最旧的条目，再访问要重算');
  const byName = m.memoize((o) => { calls++; return o.a; });
  byName({ a: 1 }); byName({ a: 1 });
  ok(calls === 6, '参数按 JSON 序列化做键，字面量相同的对象命中同一条');
  let fails = 0;
  const bad = m.memoize(async () => { fails++; throw new Error('x'); });
  ok((await H.throws(() => bad())) === 'x' && (await H.throws(() => bad())) === 'x' && fails === 2, '失败的结果不缓存');
  const asyncOk = m.memoize(async () => calls++);
  const p = asyncOk(); const q = asyncOk();
  ok(p === q, '进行中的同一个 Promise 也直接复用');
});

await T('JS-108（未改，冒烟）generator 惰性求值', async () => {
  const c = cap();
  const m = load('JS-108', ['fib', 'lazyMap', 'lazyFilter', 'take', 'fibs', 'pipeline'], { console: c });
  ok(flat(c.logs) === '[0,30,210]', '输出与注释一致');
  ok([...m.take(m.fib(), 6)].join() === '0,1,1,2,3,5' && [...m.take(m.fib(), 0)].length === 0, '无穷序列取前几项');
  let mapped = 0;
  const doubled = m.lazyMap(m.fib(), (x) => { mapped++; return x * 2; });
  ok(mapped === 0, '建好链条不计算');
  const first = [...m.take(m.lazyFilter(doubled, (x) => x > 4), 1)];
  ok(first[0] === 6 && mapped === 6, '只拉动需要的部分：算到第 5 个斐波那契数就命中，多拉一个就收尾');
});

await T('JS-109（未改，冒烟）隐式转换输出题', async () => {
  const c = cap();
  load('JS-109', [], { console: c });
  ok(flat(c.logs) === '|[object Object]|[object Object][object Object]|[object Object]|2|52|3|true1,2|12|true|true|true|true|false false|false true', '输出与注释一致');
});

await T('JS-110（未改，冒烟）Symbol 实战', async () => {
  const c = cap();
  const m = load('JS-110', ['acc', 'Color', 'size'], { console: c });
  ok(flat(c.logs) === '[]|{}|[null]|true false|true app:theme|42 42px 42px', '输出与注释一致（symbol 键序列化成 null）');
  ok(m.acc.balance === 100 && m.Color.RED !== m.Color.BLUE && -m.size === -42, '伪私有属性、常量枚举、元编程');
});

await T('JS-111 BigInt 金额（修前注释写「JSON 序列化：先转字符串」，代码里 id 直接放的是 BigInt，一跑就抛 TypeError）', async () => {
  const c = cap();
  const m = load('JS-111', ['fenToYuan', 'big', 'order'], { console: c });
  ok(flat(c.logs) === '9007199254740991|true|true|true|9007199254740994n|1234567890123456.78|0n|{"id":"9007199254740993","amountFen":"123456789012345678"}', '输出：最后一条能序列化了');
  ok(m.order.id === '9007199254740993' && typeof m.order.id === 'string', 'BigInt 先转字符串再进 JSON');
  ok(m.fenToYuan(5n) === '0.05' && m.fenToYuan(100n) === '1.00' && m.fenToYuan(110n) === '1.10' && m.fenToYuan(0n) === '0.00', '分转元：补零');
  ok(m.fenToYuan(-12345n) === '-123.45' && m.fenToYuan(-5n) === '-0.05', '负数金额');
  ok((await H.throws(() => m.big + 1)).includes('mix'), 'BigInt 与 Number 不能混算');
});

await T('JS-112 数值精度（修前 roundTo 对负数失效：-1.005 舍成 -1、-1.255 舍成 -1.25）', async () => {
  const c = cap();
  const m = load('JS-112', ['roundTo', 'addDecimal'], { console: c });
  ok(flat(c.logs) === 'false|0.30000000000000004441|1.00|2.220446049250313e-16|false|true|1.01|0.3|0.3|20', '输出与注释一致');
  ok(m.roundTo(1.005, 2) === 1.01 && m.roundTo(1.255, 2) === 1.26 && m.roundTo(2.675, 2) === 2.68 && m.roundTo(123.456789, 3) === 123.457, '正数：EPSILON 修正后按十进制直觉舍入');
  ok(m.roundTo(-1.005, 2) === -1.01 && m.roundTo(-1.255, 2) === -1.26 && m.roundTo(-0.1 - 0.2, 2) === -0.3, '负数：同样正确');
  ok(m.addDecimal(0.1, 0.2) === 0.3 && m.addDecimal(19.9, 0.1) === 20 && m.addDecimal(1.005, 0) === 1.005, '转整数运算');
});

await T('JS-113（未改，冒烟）toString 与 valueOf', async () => {
  const c = cap();
  load('JS-113', [], { console: c });
  const got = flat(c.logs).split('|');
  ok(got.slice(0, 12).join('|') === '→ valueOf|11|→ toString|obj|→ toString|obj|→ valueOf|10|→ valueOf|true|→ valueOf|10', '默认 hint 先 valueOf，string hint 先 toString');
  ok(c.logs[12].join(' ') === 'str num1' && typeof c.logs[13][0] === 'string' && c.logs[14][0] === 0 && c.logs[15][0] === true, 'Symbol.toPrimitive 优先级最高；Date 的 Number 转换；都不返回原始值才抛错');
});

await T('JS-114（未改，冒烟）WeakRef 与 FinalizationRegistry', async () => {
  const c = cap(); const timers = H.fakeTimers(); const regs = [];
  class FR { constructor(cb) { this.cb = cb; frs.push(this); } register(target, held) { regs.push([target, held]); } }
  const frs = [];
  const m = load('JS-114', ['ref', 'registry', 'target'], { console: c, setTimeout: timers.set, FinalizationRegistry: FR });
  const live = m.ref.deref();   // 卡里把 target 置空了，从弱引用上把它取回来
  ok(live && live.data.length === 1000000 && m.target === null, '卡里解除了强引用；没被回收时 deref 拿到它');
  ok(regs.length === 1 && regs[0][0] === live && regs[0][1] === 'big-cache-entry', '注册表登记了这个对象与提示值');
  await timers.tick(100);
  ok(c.logs.length === 2 && String(c.logs[1][0]) === '回收后 deref：' && c.logs[1][1] === live, '100ms 后再 deref：没被回收就还是它（GC 时机不保证）');
});

await T('JS-116 cookie 封装（修前 remove 只能传 path：带 domain 写进去的 cookie 用它删不掉，和答里「domain/path 必须与写入时一致」不符）', async () => {
  const jar = new Map(); const writes = [];
  const document = {
    get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(s) {
      writes.push(s);
      const [pair, ...attrs] = s.split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq); const value = pair.slice(eq + 1);
      const expires = attrs.map((a) => a.trim()).find((a) => a.startsWith('expires='));
      if (expires && new Date(expires.slice(9)) < new Date()) jar.delete(name); else jar.set(name, value);   // 已经过去的时间 = 删除
    },
  };
  const m = load('JS-116', ['cookie'], { document, console: cap() });
  ok(jar.size === 0 && !jar.has('token'), '示例最后删掉了 token');
  m.cookie.set('token', 'a=b&c', { days: 1 });
  ok(m.cookie.get('token') === 'a=b&c' && m.cookie.get('nope') === null, '写入时编码，读出时解码；不存在返回 null');
  m.cookie.set('k=1', 'v w');
  ok(m.cookie.get('k=1') === 'v w', '名字里的 = 也编码，读取按第一个 = 切');
  const s = writes.at(-1);
  ok(/; expires=\w{3}, \d{2} \w{3} \d{4} .*GMT; path=\/; SameSite=Lax; Secure$/.test(s), '默认：7 天后过期、path=/、SameSite=Lax、Secure');
  m.cookie.set('x', '1', { domain: '.example.com', secure: false, sameSite: 'Strict', path: '/app' });
  ok(writes.at(-1).endsWith('; expires=' + writes.at(-1).split('; expires=')[1].split(';')[0] + '; path=/app; SameSite=Strict; domain=.example.com') && !writes.at(-1).endsWith('Secure'), 'domain、path、SameSite 可配，secure 关掉就不带 Secure');
  m.cookie.remove('x', { domain: '.example.com', path: '/app' });
  const last = writes.at(-1);
  ok(last.startsWith('x=;') && new Date(last.match(/expires=([^;]+)/)[1]) < new Date() && last.includes('path=/app') && last.includes('domain=.example.com') && jar.has('x') === false, '删除：已过期的 expires，domain / path 与写入时一致');
});

await T('JS-117（未改，冒烟；实跑器靠 indexedDB 垫片）Promise 化的 IndexedDB', async () => {
  const c = cap(); const opened = []; const created = []; const modes = []; const data = new Map();
  const req = (result) => ({ result, error: null, onsuccess: null, onerror: null, _fire: null });
  const fire = (r) => { Promise.resolve().then(() => { if (r.onsuccess) r.onsuccess(); }); return r; };
  const store = {
    put(v, k) { data.set(k, v); return fire(req(k)); },
    get(k) { return fire(req(data.get(k))); },
    delete(k) { data.delete(k); return fire(req(undefined)); },
    getAll() { return fire(req([...data.values()])); },
  };
  const db = { objectStoreNames: { contains: () => created.length > 0 }, createObjectStore(name) { created.push(name); }, transaction(name, mode) { modes.push(`${name}:${mode}`); return { objectStore(name2) { return name2 === name ? store : null; } }; } };
  const openReq = { result: db, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
  load('JS-117', [], { console: c, indexedDB: { open(name, version) { opened.push([name, version]); return openReq; } } });
  ok(opened.length === 1 && opened[0].join() === 'demo,1' && typeof openReq.onupgradeneeded === 'function', '打开库，版本号传进去');
  openReq.onupgradeneeded({}); openReq.onsuccess();
  await flush();
  ok(created.join() === 'kv' && data.size === 0, '升级回调建表；示例走完增查删');
  ok(flat(c.logs) === '{"name":"tom","vip":true}|[{"name":"tom","vip":true}]', '输出与注释一致');
  ok(modes.join() === 'kv:readwrite,kv:readonly,kv:readonly,kv:readwrite', '写操作用 readwrite，读操作用 readonly');
});

await T('JS-119（未改，冒烟）URLSearchParams', async () => {
  const c = cap();
  const m = load('JS-119', ['buildQuery', 'getQuery'], { console: c });
  ok(flat(c.logs) === '1|["1","2"]|true||张三|a=1&a=2&name=%E5%BC%A0%E4%B8%89&flag=&kw=a%3D1|page=1&kw=%E6%89%8B%E6%9C%BA+%E6%8B%8D%E7%85%A7|{"id":"1","type":"vip"}', '输出与注释一致');
  ok(m.buildQuery({ a: 0, b: false, c: null, d: undefined, e: '' }) === 'a=0&b=false', '过滤 null / undefined / 空串，0 与 false 保留');
  ok(JSON.stringify(m.getQuery('?a=1&a=2')) === '{"a":"2"}', '重复键转对象只留最后一个');
});

await T('JS-122 堆栈解析（修前的正则要求「函数名 + 空格 + 括号」，压缩产物里匿名函数的帧 at https://…:1:2 没有函数名，直接被丢掉）', async () => {
  const c = cap();
  const m = load('JS-122', ['parseStack'], { console: c });
  ok(flat(c.logs) === '[{"fn":"fetchUser","file":"https://cdn/app.min.js","line":1,"col":2345},{"fn":"render","file":"https://cdn/app.min.js","line":2,"col":100}]', '输出与注释一致');
  const got = m.parseStack('TypeError: x\n    at https://cdn/app.min.js:1:2\n    at new Foo (file:///a/b.js:3:4)\n    at Object.<anonymous> (/a/b/c.js:10:5)');
  ok(got.length === 3 && got[0].fn === '<anonymous>' && got[0].file === 'https://cdn/app.min.js' && got[0].col === 2, '匿名帧不丢：函数名记为 <anonymous>');
  ok(got[1].fn === 'new Foo' && got[1].file === 'file:///a/b.js' && got[2].fn === 'Object.<anonymous>' && got[2].line === 10, '构造调用与带命名空间的函数名');
});

await T('JS-125（未改，冒烟）try/catch 开销', async () => {
  const c = cap();
  const m = load('JS-125', ['findBad', 'findGood', 'parseSafe'], { console: c });
  ok(m.findBad([1, 2, 3], 2) === true && m.findBad([1, 2], 9) === false && m.findGood([1, 2], 2) === true && m.findGood([1], 9) === false, '两种写法结果一致');
  ok(JSON.stringify(m.parseSafe('{"a":1}')) === '{"ok":true,"value":{"a":1}}' && JSON.stringify(m.parseSafe('{bad}')) === '{"ok":false}', '返回错误值风格');
  ok(c.logs.length === 3 && c.logs[0][0].startsWith('正常返回') && c.logs[1][0].startsWith('抛错') && c.logs[2].length === 2, '两条计时加一条输出');
});

await T('JS-127（未改；静态 import 外部模块，实跑器离线跑不了）tree-shaking', async () => {
  const src = H.block('JS-127').code;
  ok(src.includes("import { used } from './utils.js';") && src.includes('// export const unused'), '示例：只引用了 used');
  ok(src.includes('sideEffects') && src.includes('/*#__PURE__*/') && src.includes('utils[name]'), '破坏 shaking 的写法与辅助声明都在');
});

H.done(15);
process.exit(0);
})();
