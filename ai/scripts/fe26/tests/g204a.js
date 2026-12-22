// g204 行为断言 A 段：MFW-030 ~ MFW-169（元框架较早批次 11 张，含 2 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g204a.js
const H = require('../lib/hooks.js');
const { ok, T, load, h, hookStubs, findAll, textOf, fakeTimers, tick } = H;
const ext = (t) => (n) => { if (n in t) return t[n]; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };

(async () => {
await T('MFW-030 negotiate：q 值排序 / 主子标签归一 / q=0 剔除', async () => {
  const neg = load('MFW-030', ['negotiate'], { require: ext({ 'next/server': { NextResponse: { next() {}, redirect() {} } } }) }).negotiate;
  ok(neg(null) === 'zh' && neg('') === 'zh', '无头 → 默认 zh');
  ok(neg('en-US,en;q=0.9') === 'en', 'en-US → en');
  ok(neg('zh-CN,zh;q=0.9,en;q=0.8') === 'zh', 'zh-CN → zh');
  ok(neg('fr-FR,fr;q=0.9,ja;q=0.5') === 'ja', '跳过不支持的 fr → ja');
  ok(neg('fr,en;q=0') === 'zh', 'q=0 表示不接受：不能选 en');
  ok(neg('EN ; q=0.5') === 'en', '带空格与大写标签');
  ok(neg('fr;q=abc,en') === 'en', 'q 值非法按 1 处理');
  ok(neg('fr;q=0.9,en;q=0.5,ja') === 'ja', '无 q 的优先级最高');
  ok(neg('*;q=1,de') === 'zh', '通配符不当成语言');
});

await T('MFW-030 middleware：放行 / cookie 优先 / 协商 / 重定向保 query', async () => {
  const setCookies = [];
  const NextResponse = {
    next: () => ({ kind: 'next', cookies: { set: (k, v, o) => setCookies.push([k, v, o]) } }),
    redirect: (url, status) => ({ kind: 'redirect', url: String(url), status }),
  };
  const { middleware } = load('MFW-030', ['middleware'], { require: ext({ 'next/server': { NextResponse } }) });
  const mkReq = (path, { cookie, al } = {}) => ({
    nextUrl: Object.assign(new URL('https://x.test' + path), { clone() { return Object.assign(new URL(this.href), { clone: this.clone }); } }),
    cookies: { get: () => (cookie ? { name: 'NEXT_LOCALE', value: cookie } : undefined) },
    headers: { get: () => al ?? null },
  });
  ok(middleware(mkReq('/_next/static/chunk.js')).kind === 'next' && middleware(mkReq('/api/items')).kind === 'next' && middleware(mkReq('/favicon.ico')).kind === 'next', '/_next、/api、带点路径直接放行');
  const r1 = middleware(mkReq('/en/about?x=1'));
  ok(r1.kind === 'next' && setCookies[0][0] === 'NEXT_LOCALE' && setCookies[0][1] === 'en', '已带前缀：写回 cookie');
  const r2 = middleware(mkReq('/about?x=1', { cookie: 'ja', al: 'en' }));
  ok(r2.kind === 'redirect' && r2.url === 'https://x.test/ja/about?x=1' && r2.status === 307, 'cookie 优先于 Accept-Language，query 保留，307');
  const r3 = middleware(mkReq('/about', { cookie: 'fr', al: 'en-US' }));
  ok(r3.url === 'https://x.test/en/about', 'cookie 值不在支持列表 → 回退协商（修前会重定向到不存在的 /fr）');
  ok(middleware(mkReq('/', { al: 'fr' })).url === 'https://x.test/zh', '都不命中 → 默认 zh，根路径不带尾斜杠');
});

await T('MFW-035 ErrorBoundary（核对无误）：fallback 抛错走内置兜底 / reset 换 key / onError', async () => {
  class Component { constructor(p) { this.props = p; } setState(u) { this.state = { ...this.state, ...(typeof u === 'function' ? u(this.state) : u) }; } }
  const EB = load('MFW-035', [], { require: ext({ react: { Component } }) }).default;
  const err = new Error('boom');
  ok(EB.getDerivedStateFromError(err).error === err, 'getDerivedStateFromError 把错误转成 state');
  const seen = [];
  const b = new EB({ children: 'c', onError: (e, i) => seen.push([e, i]), fallbackRender: () => { throw new Error('fallback 也挂了'); } });
  ok(b.state.error === null && b.state.retryKey === 0, '初始无错');
  b.state = { error: err, retryKey: 0 };
  ok(textOf(b.render()) === '渲染降级 UI 时再次出错', 'fallbackRender 抛错 → 内置兜底');
  const b2 = new EB({ children: 'c', fallbackRender: ({ error, reset }) => ({ type: 'fb', props: { error, reset } }) });
  b2.state = { error: err, retryKey: 0 };
  const fb2 = b2.render();
  ok(fb2.props.error === err && typeof fb2.props.reset === 'function', '正常 fallbackRender 收到 error 与 reset');
  fb2.props.reset();
  const back = b2.render();
  ok(back.key === 1 && textOf(back) === 'c', 'reset：清 error 且 key +1');
  b.componentDidCatch(err, { componentStack: 'stack' });
  ok(seen[0][0] === err && seen[0][1].componentStack === 'stack', 'componentDidCatch 上报 onError');
  const b3 = new EB({ children: 'c' });
  b3.state = { error: err, retryKey: 0 };
  ok(textOf(b3.render()) === '出错了', '没传 fallbackRender 时用默认兜底');
});

await T('MFW-040 createIsomorphicStore：脱水转义 / Date / 共享引用不误报 / 循环报错', async () => {
  const { createIsomorphicStore } = load('MFW-040', ['createIsomorphicStore'], {});
  const st = createIsomorphicStore('cart', (s, a) => (a.type === 'init' ? a.state : s));
  ok(st.getState() === undefined, '初始未初始化');
  ok(st.dehydrate() === '<script>window.__STORE__=Object.assign(window.__STORE__||{},{"cart":null})</script>', '未 dispatch 也能脱水（修前 JSON.stringify(undefined).replace 直接抛错），store 名走 JSON 编码');
  const d = new Date('2020-01-01T00:00:00.000Z');
  const shared = { n: 1 };
  st.dispatch({ type: 'init', state: { when: d, html: '</script><script>alert(1)</script>', a: shared, b: shared } });
  const out = st.dehydrate();
  ok((out.match(/</g) || []).length === 2, '载荷里没有裸露的 <（只剩首尾两个 script 标签）');
  ok(out.includes('"when":{"__type":"Date","value":"2020-01-01T00:00:00.000Z"}'), 'Date 用自定义 replacer 保留');
  ok(out.includes('\\u003c/script>\\u003cscript>alert(1)\\u003c/script>'), '</script> 转义成 \\u003c');
  ok(out.includes('"a":{"n":1},"b":{"n":1}'), '共享引用（DAG）合法：修前会被误报成循环引用');
  const cyc = {}; cyc.self = cyc;
  st.dispatch({ type: 'init', state: cyc });
  ok((await H.throws(() => st.dehydrate())).includes('循环引用'), '循环引用显式报错');
  ok(createIsomorphicStore('a"b', () => null).dehydrate().includes('{"a\\"b":null}'), '带引号的 store 名不破坏脚本');
});

await T('MFW-040 rehydrate：Date 复原 / 幂等 / 消费后删除 / 订阅通知', async () => {
  const win = { __STORE__: { s1: { d: { __type: 'Date', value: '2021-01-01T00:00:00.000Z' }, n: 1 }, other: 1 } };
  const st = load('MFW-040', ['createIsomorphicStore'], { window: win }).createIsomorphicStore('s1', (s, a) => ({ ...s, ...a }));
  const seen = [];
  const off = st.subscribe((s) => seen.push(s.n));
  st.rehydrate();
  ok(st.getState().d instanceof Date && st.getState().d.toISOString() === '2021-01-01T00:00:00.000Z', 'Date 复原');
  ok(!('s1' in win.__STORE__) && win.__STORE__.other === 1, '消费后删除自己的那一份');
  st.rehydrate();
  ok(seen.length === 1, '重复复水被幂等拦截，不二次通知');
  st.dispatch({ n: 2 });
  ok(st.getState().n === 2 && seen.length === 2, '复水后走普通 store');
  off(); st.dispatch({ n: 3 });
  ok(seen.length === 2, '退订后不再通知');
  const ss = load('MFW-040', ['createIsomorphicStore'], { window: undefined }).createIsomorphicStore('x', () => null);
  ss.rehydrate();
  ok(ss.getState() === undefined, '没有 window（服务端）时不复水');
});

await T('MFW-045 createPrefetcher：并发上限 / 去重 / get / 失败重试', async () => {
  let now = 1_000_000;
  const calls = []; const pend = new Map();
  const fetchPayload = (url) => { calls.push(url); return new Promise((res, rej) => pend.set(url, [...(pend.get(url) || []), { res, rej }])); };
  const pf = load('MFW-045', ['createPrefetcher'], { Date: { now: () => now } }).createPrefetcher(fetchPayload, { concurrency: 3, ttl: 1000 });
  'a b c d e f'.split(' ').forEach((u) => pf.observe(u));
  await tick();
  ok(calls.length === 3 && calls.join() === 'a,b,c', '同时在飞不超过 concurrency');
  ok(pf.get('a') instanceof Promise && pf.get('d') === undefined, '进行中给 Promise；排队中还没有');
  pf.observe('a');
  ok(calls.length === 3, '进行中的 url 不重复请求');
  pend.get('a')[0].res('A');
  await tick();
  ok(calls.length === 4 && calls[3] === 'd', '完成一个补一个');
  pend.get('b')[0].res('B'); pend.get('c')[0].res('C'); pend.get('d')[0].res('D');
  await tick();
  ok(calls.length === 6, 'e、f 起飞');
  pend.get('e')[0].res('E'); pend.get('f')[0].res('F');
  await tick();
  ok(await pf.get('a') === 'A', '已完成：get 给出结果（修前是 undefined）');
  pf.observe('a');
  ok(calls.length === 6, 'TTL 内已完成的不重复请求（修前 ttl 参数没参与判断）');
  now += 5000;
  pf.observe('a');
  await tick();
  ok(calls.length === 7, '过 TTL 后允许重取');
  pend.get('a')[1].res('A2');
  await tick();
  ok(await pf.get('a') === 'A2', '重取后是新值');
  pf.observe('bad');
  const gp = pf.get('bad');
  gp.catch(() => {});
  await tick();
  pend.get('bad')[0].rej(new Error('net'));
  await tick();
  ok((await gp.then(() => '', (e) => e.message)) === 'net', '失败时导航方拿到拒绝，而不是把 undefined 当 payload');
  pf.observe('bad');
  await tick();
  ok(calls.length === 9, '失败清占位：允许重试');
  const calls2 = [];
  const pf2 = load('MFW-045', ['createPrefetcher'], { Date: { now: () => now } }).createPrefetcher((u) => { calls2.push(u); throw new Error('sync ' + u); }, { concurrency: 2 });
  pf2.observe('x'); pf2.observe('y');
  await tick();
  ok(calls2.join() === 'x,y', 'fetchPayload 同步抛错不漏记 running（修后若不包一层，调度会永久少一个槽）');
});

await T('MFW-045 hover 插队 / invalidate 作废在途 / pause / 浏览器侧安装', async () => {
  let now = 5_000_000;
  const calls = []; const pend = new Map(); let n = 0;
  const fetchPayload = (url) => { calls.push(url); return new Promise((res, rej) => { const id = ++n; pend.set(id, { url, res, rej }); }); };
  const mk = () => load('MFW-045', ['createPrefetcher'], { Date: { now: () => now } }).createPrefetcher(fetchPayload, { concurrency: 2 });
  const pf = mk();
  pf.pause(true);
  pf.observe('a'); pf.observe('b'); pf.observe('c'); pf.observe('d');
  pf.hover('d');
  pf.pause(false);
  await tick();
  ok(calls.join() === 'd,a', 'hover 把已排队、未开始的 url 提到队首（修前占位后 hover 是空操作）');
  pf.hover('e');
  pf.hover('a');
  await tick();
  ok(calls.length === 2, 'hover 对进行中的 url 不重复请求');
  [...pend].find(([, p]) => p.url === 'd')[1].res('D');
  await tick();
  ok(calls.join() === 'd,a,e', '没见过的 url hover 后插到队首');
  calls.length = 0;
  const pf3 = mk();
  pf3.observe('x');
  const p1 = pf3.get('x');
  pf3.invalidate('x');
  pf3.observe('x');
  await tick();
  ok(calls.length === 2, '失效后重新发起');
  const xs = [...pend].filter(([, p]) => p.url === 'x').map(([, p]) => p);
  xs[0].res('STALE');
  await tick();
  let settled = false; pf3.get('x').then(() => { settled = true; });
  await tick();
  ok(await p1 === 'STALE' && !settled, '失效前在途的旧请求晚到：不写回缓存（修前会把旧值重新灌回去）');
  xs[1].res('FRESH');
  await tick();
  ok(await pf3.get('x') === 'FRESH', '新一轮预取的结果生效');
  calls.length = 0;
  const pf4 = mk();
  pf4.pause(true); pf4.observe('q'); pf4.invalidate('q'); pf4.pause(false);
  await tick();
  ok(calls.length === 0, '排队期间失效的任务直接跳过');
  const seen = []; let ioCb; const observed = []; const listeners = {};
  class IntersectionObserver { constructor(cb) { ioCb = cb; } observe(t) { observed.push(t); } disconnect() { seen.push('disconnect'); } }
  const anchors = [{ href: '/one' }, { href: '/two' }].map((a) => ({ ...a, addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); } }));
  const doc = { querySelectorAll: (sel) => { seen.push(sel); return anchors; }, addEventListener: (t, fn) => { listeners[t] = fn; }, hidden: false };
  const prefetcher = { observe: (u) => seen.push('observe:' + u), hover: (u) => seen.push('hover:' + u), pause: (v) => seen.push('pause:' + v) };
  const dispose = load('MFW-045', ['installLinkPrefetch'], { IntersectionObserver, document: doc }).installLinkPrefetch(prefetcher);
  ok(seen[0] === 'a[href]' && observed.length === 2, '安装：观察所有链接');
  ioCb([{ isIntersecting: true, target: anchors[0] }, { isIntersecting: false, target: anchors[1] }]);
  ok(seen.includes('observe:/one') && !seen.includes('observe:/two'), '进视口才 observe');
  listeners.pointerenter.forEach((fn) => fn());
  ok(seen.includes('hover:/one') && seen.includes('hover:/two'), 'hover 触发插队');
  listeners.visibilitychange();
  doc.hidden = true; listeners.visibilitychange();
  ok(seen.includes('pause:false') && seen.includes('pause:true'), 'visibilitychange → pause(document.hidden)');
  dispose();
  ok(seen.includes('disconnect'), 'dispose 断开观察');
});

await T('MFW-046 useSafeNavigate：导航成功取消兜底 / 超时整页跳转 / 卸载清理', async () => {
  const cur = { path: '/', search: '' }; const pushes = []; const ft = fakeTimers(); const win = { location: { origin: 'https://x.test', href: '' } };
  const hh = h();
  const { NavButton } = load('MFW-046', ['NavButton'], {
    require: ext({ 'next/navigation': { useRouter: () => ({ push: (x) => pushes.push(x) }), usePathname: () => cur.path, useSearchParams: () => new URLSearchParams(cur.search) }, react: hookStubs(hh) }),
    window: win, setTimeout: ft.set, clearTimeout: ft.clear,
  });
  const btn = () => findAll(hh.out(), (n) => n.type === 'button')[0];
  hh.mount(NavButton, { href: '/orders', children: 'go' });
  btn().props.onClick();
  ok(pushes.join() === '/orders' && ft.size() === 1, 'push 后挂 8 秒兜底');
  cur.path = '/orders';
  hh.rerender();
  ok(ft.size() === 0, '路由切到目标地址后取消兜底（修前：客户端导航不卸载页面，8 秒后仍会无故整页刷新）');
  await ft.tick(8000);
  ok(win.location.href === '', '导航成功后不会整页跳转');
  btn().props.onClick();
  await ft.tick(8000);
  ok(win.location.href === '/orders' && pushes.length === 2, '超时仍未切换：回退整页跳转');
  win.location.href = '';
  cur.path = '/'; cur.search = '';
  hh.rerender();
  hh.rerender({ href: '/list?page=2', children: 'go' });
  btn().props.onClick();
  cur.path = '/list'; cur.search = 'page=1';
  hh.rerender();
  ok(ft.size() === 1, 'query 不同：不算到达目标');
  cur.search = 'page=2';
  hh.rerender();
  ok(ft.size() === 0, 'pathname + query 对上：取消兜底');
  cur.path = '/'; cur.search = '';
  hh.rerender();
  btn().props.onClick();
  ok(ft.size() === 1, '再次挂兜底');
  hh.unmount();
  ok(ft.size() === 0, '卸载时清掉定时器');
});

await T('MFW-048 createPrefetchCache：新鲜直回 / in-flight 合并 / SWR 留旧值', async () => {
  let now = 10_000; let n = 0;
  const { createPrefetchCache } = load('MFW-048', ['createPrefetchCache'], { Date: { now: () => now } });
  const c = createPrefetchCache({ ttl: 1000 });
  const fn = async () => 'v' + ++n;
  const p1 = c.prefetch('k', fn), p2 = c.prefetch('k', fn);
  await p1;
  ok(p1 === p2 && n === 1, 'in-flight 合并：同一个 Promise、只取一次');
  ok((await p1) === 'v1' && (await c.prefetch('k', fn)) === 'v1' && n === 1, '新鲜：prefetch 直接给缓存值（修前返回 undefined）');
  ok((await c.read('k')) === 'v1', 'TTL 内 read 直回');
  let zcalls = 0;
  const z = createPrefetchCache({ ttl: 1000 });
  await z.prefetch('zero', async () => { zcalls++; return 0; });
  await z.prefetch('zero', async () => { zcalls++; return 0; });
  ok(zcalls === 1 && (await z.read('zero')) === 0, '值为 0 也算命中（修前按真值判断会重复取）');
  const c2 = createPrefetchCache({ ttl: 1000 });
  let m = 0; let release;
  const f2 = () => { m++; return new Promise((r) => { release = () => r('v2'); }); };
  await c2.prefetch('p', async () => 'v1');
  now += 5000;
  const got1 = c2.read('p', f2);
  await tick();
  ok(got1 === 'v1' && m === 1, '过期：回旧值并后台刷新');
  const got2 = c2.read('p', f2);
  await tick();
  ok(got2 === 'v1' && m === 1, '刷新进行中：仍然回旧值（修前会把旧值清掉变成等待），且不重复刷新');
  release();
  await tick();
  ok(c2.read('p', f2) === 'v2', '刷新完成后给新值');
  now += 5000;
  let fails = 0;
  const f3 = async () => { fails++; throw new Error('down'); };
  const got3 = c2.read('p', f3);
  await tick();
  ok(got3 === 'v2' && fails === 1, '刷新失败：旧值还在');
  const got4 = c2.read('p', f3);
  await tick();
  ok(got4 === 'v2' && fails === 2, '失败后旧值仍可读，下一次读到再触发刷新');
  await tick();
  const c3 = createPrefetchCache({ ttl: 1000 }); let k = 0;
  const f4 = async () => { k++; throw new Error('boom'); };
  const rp = c3.read('m', f4); rp.catch(() => {});
  ok((await rp.then(() => '', (e) => e.message)) === 'boom', '未命中时失败向上抛');
  const rp2 = c3.read('m', f4); rp2.catch(() => {});
  const msg2 = await rp2.then(() => '', (e) => e.message);
  ok(k === 2 && msg2 === 'boom', '未命中失败清占位：下次重新发起');
  ok((await H.throws(() => c3.read('none'))).includes('cache miss'), '未命中又没传取数函数：明确报错');
  const c4 = createPrefetchCache({ ttl: 1000 });
  await c4.prefetch('orders:1', async () => 1); await c4.prefetch('orders:2', async () => 2); await c4.prefetch('user', async () => 3);
  c4.clear('orders:');
  ok((await c4.read('user')) === 3 && (await H.throws(() => c4.read('orders:1'))).includes('cache miss'), 'clear(prefix) 只清前缀命中的');
  c4.dispose();
  ok((await H.throws(() => c4.prefetch('a', async () => 1))).includes('cache disposed'), 'dispose 后再 prefetch 报错');
});

await T('MFW-073 RSC 瀑布治理：评论为空不再崩 / 依赖链保持串行', async () => {
  const log = [];
  let reviews = [];
  const m1 = load('MFW-073', ['GoodPage', 'TopAuthor'], {
    getProduct: async () => { log.push('product'); return { name: 'P' }; },
    getReviews: async () => { log.push('reviews'); return reviews; },
    getUser: async (uid) => { log.push('user:' + uid); return { name: 'U' }; },
    Suspense: 'Suspense', Skeleton: () => null, UserCard: ({ user }) => ({ type: 'card', props: { name: user.name } }),
  });
  const top = findAll(await m1.GoodPage({ id: 'p1' }), (n) => n.type === m1.TopAuthor)[0];
  ok(await top.props.promise === null && !log.some((l) => l.startsWith('user:')), '评论为空：不发第三次请求，promise 解析为 null（修前读 undefined.userId 抛错）');
  reviews = [{ userId: 'u9' }, { userId: 'u8' }];
  const top2 = findAll(await m1.GoodPage({ id: 'p1' }), (n) => n.type === m1.TopAuthor)[0];
  ok((await top2.props.promise).name === 'U' && log.includes('user:u9'), '有评论：取第一条的作者');
  const m2 = load('MFW-073', ['TopAuthor'], { use: (p) => p, UserCard: ({ user }) => ({ type: 'card', props: { name: user.name } }) });
  ok(m2.TopAuthor({ promise: null }) === null && m2.TopAuthor({ promise: { name: 'U' } }).props.user.name === 'U', 'TopAuthor：无作者不渲染 UserCard');
});

await T('MFW-132 RRv7 乐观更新：进行中 likes+1 / 结束自动回落 / submit 参数', async () => {
  const adds = []; const submits = [];
  const hh = h();
  let fetcher; let nav;
  const { LikeButton, TopBar } = load('MFW-132', ['LikeButton', 'TopBar'], {
    require: ext({ react: { startTransition: (fn) => fn(), useOptimistic: (base) => [base, (d) => adds.push(d)] }, 'react-router': { useFetcher: () => fetcher, useNavigation: () => nav } }),
  });
  const mk = (state, postId) => ({ state, formData: postId ? new URLSearchParams({ postId }) : undefined, submit: (...a) => submits.push(a) });
  const btn = () => findAll(hh.out(), (n) => n.type === 'button')[0];
  fetcher = mk('idle');
  hh.mount(LikeButton, { post: { id: 'p1', likes: 10 } });
  ok(textOf(btn()) === '10 赞' && btn().props.disabled === false, '空闲：显示真实值');
  fetcher = mk('submitting', 'p1');
  hh.rerender();
  ok(textOf(btn()) === '11 赞' && btn().props.disabled === true, '提交期间显示 likes + 1（修前 transition 立刻结束，乐观值瞬间回落）');
  btn().props.onClick();
  ok(JSON.stringify(submits[0]) === JSON.stringify([{ postId: 'p1' }, { method: 'post', action: '/posts/p1/like' }]) && adds.join() === '1', '点击：transition 里加乐观值并 submit（submit 返回 void，不 await）');
  fetcher = mk('submitting', 'other');
  hh.rerender();
  ok(textOf(btn()) === '10 赞', '别的 fetcher 在提交：不算自己的乐观更新');
  fetcher = mk('idle');
  hh.rerender({ post: { id: 'p1', likes: 11 } });
  ok(textOf(btn()) === '11 赞', 'action 结束：回到真实值');
  nav = { state: 'idle' };
  hh.mount(TopBar, {});
  ok(hh.out().props.className === 'bar', 'TopBar：空闲');
  nav = { state: 'loading' }; hh.rerender();
  ok(hh.out().props.className === 'bar active', 'TopBar：导航进行中');
});

await T('MFW-165 过载降级：连续 3 个慢窗口才降级 / 防抖 / 个性化请求不降级', async () => {
  const W = 10_000; let now = 0;
  const NextResponse = {
    next: () => ({ kind: 'next' }),
    rewrite: (u) => { const m = new Map(); return { kind: 'rewrite', url: String(u), headers: { set: (k, v) => m.set(k, v), get: (k) => m.get(k) } }; },
  };
  const { middleware, trackRender } = load('MFW-165', ['middleware', 'trackRender'], { require: ext({ 'next/server': { NextResponse, NextRequest: {} } }), Date: { now: () => now } });
  const req = ({ cookie, auth, path = '/list' } = {}) => ({ nextUrl: new URL('https://x.test' + path), url: 'https://x.test' + path, cookies: { get: () => (cookie ? { value: cookie } : undefined) }, headers: { get: () => auth ?? null } });
  const fill = (k, n, slow) => { now = k * W + 100; for (let i = 0; i < n; i++) trackRender(i < slow ? 900 : 100); };
  const judge = (k, r = req()) => { now = k * W + 1; return middleware(r); };
  fill(0, 30, 30);
  ok(judge(1).kind === 'next', '第 1 个慢窗口：不降级');
  fill(1, 30, 30);
  ok(judge(2).kind === 'next' && judge(2).kind === 'next', '第 2 个慢窗口仍不降级；同一窗口内重复请求不重复计数');
  fill(2, 30, 30);
  const r3 = judge(3);
  ok(r3.kind === 'rewrite' && r3.url === 'https://x.test/static-shell/list', '连续第 3 个慢窗口：降级到静态壳（修前永不触发，且真触发时 isPersonalized 未定义直接抛错）');
  ok(r3.headers.get('x-degraded') === '1' && r3.headers.get('Cache-Control') === 'public, max-age=30', '降级响应头');
  ok(judge(3, req({ cookie: 'sid' })).kind === 'next' && judge(3, req({ auth: 'Bearer x' })).kind === 'next', '登录态 / 带 Authorization 的请求不走静态壳');
  ok(judge(3).kind === 'rewrite', '降级在本窗口内持续');
  fill(3, 30, 0);
  ok(judge(4).kind === 'next', '出现一个健康窗口：恢复');
  fill(4, 30, 30);
  judge(5);
  fill(5, 30, 30);
  ok(judge(6).kind === 'next', '两个慢窗口还不够');
  fill(6, 30, 30);
  ok(judge(7).kind === 'rewrite', '第 3 个连续慢窗口才降级');
  fill(7, 30, 0);
  judge(8);
  fill(8, 10, 10);
  ok(judge(9).kind === 'next', '样本太少（< 20）不判定');
  fill(9, 40, 20);
  ok(judge(10).kind === 'next', '慢渲染占比刚好 50%：不超过阈值');
});

await T('MFW-062 / MFW-169 核对无误：冒烟', async () => {
  const hh = h();
  const { ClockClient } = load('MFW-062', ['ClockClient'], { ...hookStubs(hh), setInterval: () => 1, clearInterval: () => {} });
  hh.mount(ClockClient, {});
  ok(textOf(hh.out()) === '--:--:--', 'MFW-062：首帧占位一致');
  hh.flush();
  ok(/\d\d:\d\d:\d\d/.test(textOf(hh.out())), 'MFW-062：水合后再更新时间');
  const fetched = [];
  const fetch = async (u) => { fetched.push(u); return { json: async () => (u.includes('promo') ? {} : u.includes('stock') ? { count: 3 } : { name: 'N', price: 9, secret: 'x' }) }; };
  const { GET } = load('MFW-169', ['GET'], { fetch, process: { env: { PRODUCT_SVC: 'https://p', INV_SVC: 'https://i', PROMO_SVC: 'https://pr' } } });
  const body = await (await GET(new Request('https://x/api/product-detail/7'), { params: Promise.resolve({ id: '7' }) })).json();
  ok(JSON.stringify(body) === JSON.stringify({ name: 'N', price: 9, inStock: true, promoText: null }), 'MFW-169：只吐页面需要的字段');
  ok(fetched.join() === 'https://p/products/7,https://i/stock/7,https://pr/active?productId=7', 'MFW-169：三个下游并行聚合');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(13);
})();
