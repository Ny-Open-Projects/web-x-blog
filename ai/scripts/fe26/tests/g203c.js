// g203 第三段行为断言：ZSM-325 ~ ZSM-395 + MFW-009 / 019 / 022（11 张，含 2 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g203c.js
const H = require('../lib/hooks.js');
const { J, load, ok, T, h, hookStubs, reqReact, fakeTimers, tick, throws } = H;
const ext = (table) => (n) => { if (n in table) return table[n]; throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const defer = () => { let res; const p = new Promise((r) => { res = r; }); return { p, res }; };

(async () => {
await T('ZSM-325 selector 记忆化（未改动）', async () => {
  const { createSelector } = load('ZSM-325', ['createSelector']);
  let combined = 0;
  const sel = createSelector([(s) => s.a, (s) => s.b], (a, b) => { combined++; return a + b; });
  const dep = (a, b) => ({ a, b });
  const s1 = dep(1, 2);
  ok(sel(s1) === 3 && sel(dep(1, 2)) === 3 && combined === 1, '输入引用相同直接返回缓存');
  ok(sel(dep(1, 3)) === 4 && combined === 2 && sel(s1) === 3 && combined === 3, '任一输入变化就重算');
  const obj = { x: 1 }; const sel2 = createSelector([(s) => s.o], (o) => o);
  ok(sel2({ o: obj }) === obj && sel2({ o: obj }) === obj, 'Object.is 比较');
  const sel3 = createSelector([], () => Math.random());
  const v = sel3({});
  ok(sel3({}) === v, '零依赖只算一次');
});

await T('ZSM-328 store 写入异常兜底', async () => {
  const reports = [];
  const { safeSetState, notifyAll } = load('ZSM-328', ['safeSetState', 'notifyAll'], { report: (name, e) => reports.push([name, e && e.message]) });
  const mkStore = (apply) => { let state = { n: 1, tag: 'a' }; return { getState: () => state, setState: (p) => { const next = typeof p === 'function' ? p() : p; state = next; if (apply) apply(next); } }; };
  const s1 = mkStore();
  safeSetState(s1, { n: 2 });
  ok(J(s1.getState()) === '{"n":2,"tag":"a"}', '对象式浅合并');
  safeSetState(s1, (st) => ({ tag: 'b' }));
  ok(J(s1.getState()) === '{"n":2,"tag":"b"}', '函数式 updater 返回的部分对象也做浅合并（修前整体替换，等于丢掉了其余字段）');
  safeSetState(s1, () => { throw new Error('updater boom'); });
  ok(J(s1.getState()) === '{"n":2,"tag":"b"}' && J(reports) === J([['store_update_error', 'updater boom']]), 'updater 抛错：状态原样不动（先算后换），只上报');
  reports.length = 0;
  const s2 = mkStore((next) => { if (next.n === 9) throw new Error('listener boom'); });
  safeSetState(s2, { n: 9 });
  ok(J(s2.getState()) === '{"n":1,"tag":"a"}' && reports.length === 1 && reports[0][0] === 'store_apply_error', '提交时抛错：回滚到写入前快照');
  reports.length = 0;
  const s3 = mkStore(() => { throw new Error('always'); });
  safeSetState(s3, { n: 9 });
  ok(J(s3.getState()) === '{"n":1,"tag":"a"}' && J(reports.map((r) => r[0])) === '["store_apply_error","store_rollback_error"]', '回滚本身也抛错：接住并上报，不向外抛');
  reports.length = 0;
  const seen = [];
  notifyAll(new Set([() => { throw new Error('l1'); }, (v) => { seen.push(v); }, () => { throw new Error('l3'); }]), 'STATE');
  ok(seen.length === 1 && seen[0] === 'STATE' && J(reports) === J([['listener_error', 'l1'], ['listener_error', 'l3']]), '订阅隔离：一个订阅者抛错不影响其他订阅者');
  const arr = new Set(); let called = 0;
  arr.add(() => arr.clear()); arr.add(() => {}); arr.add(() => { called++; });
  notifyAll(arr, 1);
  ok(called === 1, '拷贝遍历：回调里退订别人也不影响本轮');
});

await T('ZSM-330 状态审计日志', async () => {
  const log = []; let ts = 1000;
  const pick = (s, keys) => Object.fromEntries(keys.filter((k) => k in s).map((k) => [k, s[k]]));
  const diffFields = (a, b) => Object.fromEntries(Object.keys(a).filter((k) => J(a[k]) !== J(b[k])).map((k) => [k, { old: a[k], new: b[k] }]));
  const mask = (d) => JSON.parse(J(d).replace(/secret/g, '***'));
  const hashEntry = (e) => 'h(' + J(e) + ')';
  const { auditWrap } = load('ZSM-330', ['auditWrap'], { pick, diffFields, mask, hashEntry, auditLog: log, currentUser: { id: 'u1' }, Date: Object.assign(Object.create(Date), { now: () => ts }) });
  const store = { state: { amount: 100, role: 'viewer', name: 'x' }, getState() { return this.state; }, setState(p) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; } };
  const set = auditWrap(store, ['amount', 'role']);
  set({ name: 'y' });
  ok(log.length === 0 && store.state.name === 'y', '非敏感域不记');
  set({ amount: 200 }, { source: 'ui' });
  ok(log.length === 1 && log[0].who === 'u1' && J(log[0].diff) === '{"amount":{"old":100,"new":200}}' && log[0].ts === 1000 && log[0].src === 'ui' && log[0].prevHash === null && log[0].hash === 'h(' + J({ who: 'u1', diff: { amount: { old: 100, new: 200 } }, ts: 1000, src: 'ui', prevHash: null }) + ')', '四要素 + 前一条 hash');
  ts = 2000; set({ role: 'admin' });
  ok(log.length === 2 && log[1].prevHash === log[0].hash && log[1].hash !== log[0].hash && log[1].ts === 2000 && log[1].hash.includes('prevHash":"h('), '哈希链：每条含上一条的 hash，整条记录参与哈希（修前 lastHash 从不更新，链是断的）');
});

await T('ZSM-332 状态树迁移', async () => {
  const mk = () => {
    const m = new Map(); let failKey = null; let ts = 1000; const rep = [];
    const ls = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (k === failKey) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) };
    const transform = (o) => ({ version: 2, items: o.list.map((x) => ({ ...x, sku: x.id })) });
    const mod = load('ZSM-332', ['migrateStorage', 'pruneBackup'], { localStorage: ls, transform, report: (n, e) => rep.push([n, e.message]), Date: Object.assign(Object.create(Date), { now: () => ts }) });
    return { m, rep, mod, setFail: (k) => { failKey = k; }, tick: (v) => { ts = v; } };
  };
  const a = mk();
  a.m.set('cart_v1', J({ list: [{ id: 'p1', qty: 2 }] }));
  a.mod.migrateStorage();
  ok(a.m.get('cart_v2') === '{"version":2,"items":[{"id":"p1","qty":2,"sku":"p1"}]}' && a.m.get('cart_v1.bak') === '{"list":[{"id":"p1","qty":2}]}' && a.m.get('cart_v1.bak.at') === '1000' && !a.m.has('cart_v1'), '迁移：写新 key、留备份、删旧 key');
  const b = mk(); b.m.set('cart_v1', '{bad json');
  b.mod.migrateStorage();
  ok(b.m.has('cart_v1') && !b.m.has('cart_v2') && b.rep.length === 1 && b.rep[0][0] === 'migrate_fail', '解析失败：保留旧数据、上报');
  const c = mk(); c.m.set('cart_v1', J({ list: [] })); c.setFail('cart_v2');
  c.mod.migrateStorage();
  ok(c.m.has('cart_v1') && !c.m.has('cart_v1.bak') && c.rep.length === 1, '写新 key 失败（配额）：旧数据原样保留，下次重试');
  const d = mk(); d.m.set('cart_v1', J({ list: [{ id: 'old' }] })); d.m.set('cart_v2', J({ version: 2, items: [{ id: 'newer' }] }));
  d.mod.migrateStorage();
  ok(d.m.get('cart_v2') === '{"version":2,"items":[{"id":"newer"}]}' && !d.m.has('cart_v1') && d.m.has('cart_v1.bak'), '上次迁移中断：不拿旧数据覆盖已经在用的新 key');
  const e = mk(); e.m.set('cart_v1', J({ list: [] })); e.mod.migrateStorage();
  e.tick(1000 + 29 * 86400000); e.mod.pruneBackup();
  ok(e.m.has('cart_v1.bak'), '备份窗口内保留');
  e.tick(1000 + 31 * 86400000); e.mod.pruneBackup();
  ok(!e.m.has('cart_v1.bak') && !e.m.has('cart_v1.bak.at'), '过了 30 天清掉备份');
  const f = mk(); f.mod.migrateStorage();
  ok(f.m.size === 0, '没有旧数据：什么都不做');
});

await T('ZSM-357 存储配额治理', async () => {
  const mk = (plan) => {
    const log = []; const mem = new Map();
    const idbSet = async (k, v) => { log.push('set:' + J(v)); const r = plan.shift(); if (r === 'Q') throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); if (r === 'E') throw new Error('broken'); return true; };
    const mod = load('ZSM-357', ['safePersist'], { idbSet, slim: (v) => ({ key: v.key, need: true }), navigator: { storage: { estimate: async () => ({ usage: 1, quota: 2 }) } }, evictLRU: (u) => { log.push('evict:' + u); return plan.shift() === 'Y'; }, memoryFallback: mem, report: (n) => log.push('report:' + n) });
    return { mod, log, mem };
  };
  const a = mk([]);
  ok((await a.mod.safePersist('k', { key: 'k', big: 'x' })) === true && a.log.join() === 'set:{"key":"k","big":"x"}', '正常写入');
  const b = mk(['E']);
  ok((await throws(() => b.mod.safePersist('k', { key: 'k' }))) === 'broken' && b.log.length === 1, '非配额错误照常抛');
  const c = mk(['Q']);
  ok((await c.mod.safePersist('k', { key: 'k', big: 'x' })) === true && J(c.log) === '["set:{\\"key\\":\\"k\\",\\"big\\":\\"x\\"}","set:{\\"key\\":\\"k\\",\\"need\\":true}"]', '① 配额不足：先裁剪重试，不动旧条目');
  const d = mk(['Q', 'Q', 'Y']);
  ok((await d.mod.safePersist('k', { key: 'k' })) === true && d.log.join('>') === 'set:{"key":"k"}>set:{"key":"k","need":true}>evict:1>set:{"key":"k","need":true}', '② 裁剪仍不够：淘汰旧条目（LRU）后再试');
  const e = mk(['Q', 'Q', 'N']);
  ok((await e.mod.safePersist('k', { key: 'k', v: 1 })) === false && e.log.join('>') === 'set:{"key":"k","v":1}>set:{"key":"k","need":true}>evict:1>report:storage_full' && e.mem.get('k').key === 'k', '③ 没东西可淘汰：降级为内存 + 上报');
  const f = mk(['Q', 'Q', 'Y', 'Q']);
  ok((await f.mod.safePersist('k', { key: 'k' })) === false && f.log.join('>') === 'set:{"key":"k"}>set:{"key":"k","need":true}>evict:1>set:{"key":"k","need":true}>report:storage_full' && f.mem.size === 1, '③ 淘汰后仍写不进：降级 + 上报，不无限重试');
  const g = mk(['Q', 'Q', 'Y', 'E']);
  ok((await throws(() => g.mod.safePersist('k', { key: 'k' }))) === 'broken', '淘汰后遇到别的错误照常抛');
});

await T('ZSM-381 通知中心', async () => {
  const hh = h(); const store = { s: { lastReadAt: 100 }, setState(p) { this.s = { ...this.s, ...p }; } };
  const inv = []; const toasts = []; let notices; let fail = false; let serverNow = 500; let now = 700; let r;
  const { useNotificationCenter, isUnread } = load('ZSM-381', ['useNotificationCenter', 'isUnread'], { ...hookStubs(hh), useQuery: () => ({ data: notices }), fetchNotices: async () => notices, useStore: Object.assign((sel) => (sel ? sel(store.s) : store.s), { setState: (p) => store.setState(p) }), api: { markAllRead: async () => { if (fail) throw new Error('500'); return { serverNow }; } }, queryClient: { invalidateQueries: (o) => inv.push(J(o.queryKey)) }, toast: { error: (m) => toasts.push(m) }, Date: Object.assign(Object.create(Date), { now: () => now }) });
  ok(isUnread({ at: 101, muted: false }, 100) && !isUnread({ at: 100, muted: false }, 100) && !isUnread({ at: 101, muted: true }, 100), '未读规则：晚于游标且不免打扰');
  notices = [{ at: 50 }, { at: 150 }, { at: 160, muted: true }];
  hh.mount(() => { r = useNotificationCenter(); return null; }, {});
  ok(r.unreadCount === 1, '未读数从缓存 + 游标派生');
  const p = r.markAll(); hh.rerender({});   // store 变化 → 组件重渲染
  ok(store.s.lastReadAt === 700 && r.unreadCount === 0, '乐观标记（选中项立即灰）');
  await p; hh.rerender({});
  ok(store.s.lastReadAt === 500 && inv.join() === '["notices"]' && r.unreadCount === 0, '服务端确认后：校准到服务端时间 + 失效重拉');
  notices = [{ at: 600 }]; hh.rerender({});
  ok(r.unreadCount === 1, '推送来的新通知重新计数');
  fail = true; now = 800;
  const p2 = r.markAll(); await p2; hh.rerender({});
  ok(store.s.lastReadAt === 500 && J(toasts) === '["标记已读失败，请重试"]' && inv.length === 1, '失败回滚 + 提示');
});

await T('ZSM-387 上传队列', async () => {
  const MB = 1024 * 1024;
  const mk = (listed, retryImpl) => {
    const puts = []; const progress = []; const retries = [];
    const file = { id: 'f1', size: 8 * MB + 5, slice(s, e) { return { s, e: Math.min(e, this.size) }; } };   // 3 片：4MB + 4MB + 5B（slice 和 Blob 一样按 size 截断）
    const mod = load('ZSM-387', ['uploadFile'], { fingerprint: async (f) => 'fp-' + f.id, api: { listChunks: async () => listed, putChunk: async (fp, i, c) => { puts.push([fp, i, c]); }, complete: async (fp) => ({ url: '/u/' + fp }) }, withRetry: retryImpl || (async (fn, o) => { retries.push(J(o)); return fn(); }), markProgress: (id, i) => progress.push([id, i]) });
    return { puts, progress, retries, mod, file };
  };
  const a = mk([1]);
  const out = await a.mod.uploadFile(a.file);
  ok(J(out) === '{"url":"/u/fp-f1"}', '返回合体结果');
  ok(a.puts.length === 2 && J(a.puts.map((p) => p[1])) === '[0,2]' && a.puts[0][2].s === 0 && a.puts[0][2].e === 4 * MB && a.puts[1][2].s === 8 * MB && a.puts[1][2].e === 8 * MB + 5, '只补缺口：已传的第 2 片跳过，分片按 4MB 切（修前 chunks 未定义）');
  ok(a.retries.length === 2 && a.retries[0] === J({ retries: 3, backoff: true }) && J(a.progress) === '[["f1",0],["f1",2]]', '分片级重试 + 进度');
  const b = mk(['0', '1', '2']);
  const out2 = await b.mod.uploadFile(b.file);
  ok(b.puts.length === 0 && out2.url === '/u/fp-f1', '秒传：服务端已收全集，直接合体（序号是字符串也能对上）');
  const c = mk([], async () => { throw new Error('retries exhausted'); });
  ok((await throws(() => c.mod.uploadFile(c.file))) === 'retries exhausted' && c.puts.length === 0 && c.progress.length === 0, '某一片重试耗尽：向外抛，不标记进度、不合体');
});

await T('ZSM-395 目录树懒加载', async () => {
  const hh = h(); const store = { s: { expandedSet: new Set(['r']), byId: { a: { lazy: true, loaded: false }, b: { lazy: false, loaded: true }, c: { lazy: true, loaded: true } } }, setState(p) { this.s = { ...this.s, ...(typeof p === 'function' ? p(this.s) : p) }; } };
  store.s.addChildren = (id) => store.setState((s) => ({ byId: { ...s.byId, [id]: { ...s.byId[id], loaded: true } } }));
  const fetched = []; const moves = []; const toasts = []; let moveFail = false; let r;
  const { useDocTree } = load('ZSM-395', ['useDocTree'], { useStore: Object.assign((sel) => sel(store.s), { getState: () => store.s, setState: (p) => store.setState(p) }), queryClient: { fetchQuery: (o) => { fetched.push(J(o.queryKey)); return o.queryFn(); } }, api: { children: async (id) => [{ id: id + '1' }], move: async (o) => { moves.push(o); if (moveFail) throw new Error('500'); } }, optimisticMove: (a, b) => moves.push(['opt', a, b]), rollbackMove: (a) => moves.push(['rb', a]), isDescendant: (a, b) => a === 'a1' && b === 'a', toast: (m) => toasts.push(m) });
  hh.mount(() => { r = useDocTree(); return null; }, {});
  ok(J([...r.expanded]) === '["r"]', '展开态来自持久化偏好');
  r.toggle('b'); r.toggle('c'); r.toggle('a');
  ok(J([...store.s.expandedSet].sort()) === '["a","b","c","r"]' && fetched.join() === '["tree","children","a"]', '展开即按需取子级：只取「未加载的 lazy 节点」（key 含父 id）');
  await tick(5);
  ok(store.s.byId.a.loaded === true, '子级到了写回 store');
  hh.rerender({}); r.toggle('a');
  ok(J([...store.s.expandedSet].sort()) === '["b","c","r"]' && fetched.length === 1, '收起不取数');
  hh.rerender({}); r.toggle('x'); r.toggle('x');
  ok(!store.s.expandedSet.has('x'), '函数式更新：同一轮里连点两下互相抵消（修前吃闭包里的旧 expanded）');
  hh.rerender({}); const before = moves.length;
  r.move('a', 'a'); r.move('a', 'a1');
  ok(moves.length === before && J(toasts) === '["不能移动到子目录","不能移动到子目录"]', '移到自己 / 自己的子孙下：本地环预判');
  hh.rerender({}); r.move('a', 'b');
  await tick(5);
  ok(J(moves.slice(before)) === '[["opt","a","b"],{"nodeId":"a","targetId":"b"}]', '正常移动：先乐观后提交');
  moveFail = true; hh.rerender({}); const before2 = moves.length;
  r.move('c', 'b'); await tick(5);
  ok(moves.length === before2 + 3 && J(moves.slice(before2)) === '[["opt","c","b"],{"nodeId":"c","targetId":"b"},["rb","c"]]', '提交失败：回滚');
});

await T('MFW-009 useIsClient / NoSSR（未改动）', async () => {
  const mk = (server) => {
    const hh = h();
    const hooks = { ...hookStubs(hh), useSyncExternalStore: (subscribe, getSnapshot, getServerSnapshot) => (server && getServerSnapshot ? getServerSnapshot() : getSnapshot()) };
    return { hh, mod: load('MFW-009', ['useIsClient', 'useMounted', 'NoSSR', 'Timestamp'], { require: reqReact(hooks) }) };
  };
  const c = mk(false);
  ok(c.hh.mount(c.mod.useIsClient, {}) === true, '客户端：true');
  ok(c.hh.mount(c.mod.useMounted, {}) === false, 'mount 前 false');
  c.hh.flush();
  ok(c.hh.rerender({}) === true, '挂载后 true');
  ok(c.hh.mount(c.mod.NoSSR, { children: 'C', fallback: 'F' }) === 'C', '客户端渲染 children');
  const s = mk(true);
  ok(s.hh.mount(s.mod.NoSSR, { children: 'C', fallback: 'F' }) === 'F' && s.hh.mount(s.mod.NoSSR, { children: 'C' }) === null, '服务端 / hydration 首帧渲染 fallback（默认 null）');
  const ts = s.mod.Timestamp();
  ok(ts.type === s.mod.NoSSR && ts.props.fallback.type === 'span' && typeof ts.props.children === 'string', '用法：时间戳包在 NoSSR 里');
});

await T('MFW-019 tag 失效缓存', async () => {
  let now = 1000;
  const { createTagCache } = load('MFW-019', ['createTagCache'], { Date: Object.assign(Object.create(Date), { now: () => now }) });
  const c = createTagCache({ defaultTTL: 500 }); let n = 0; const fn = async () => ++n;
  ok((await c.get('a', fn, ['t1', 't2'])) === 1 && (await c.get('a', fn, ['t1'])) === 1 && n === 1, '命中缓存不重算');
  now = 1501;
  ok((await c.get('a', fn, ['t1'])) === 2, 'TTL 过期后重算');
  c.revalidateTag('t1');
  ok((await c.get('a', fn, ['t1', 't2'])) === 3, 'revalidateTag 后下一次 get 重算');
  c.revalidateTag('no-such');
  ok((await c.get('a', fn, ['t1', 't2'])) === 3, '无关 tag 不影响命中');
  const d = defer(); const p = c.get('b', () => d.p, ['t9']);
  c.revalidateTag('t9'); d.res('late');
  ok((await p) === 'late' && (await c.get('b', async () => 'fresh', ['t9'])) === 'fresh', '计算期间失效：值照常返回，但不回写');
  const d2 = defer(); const p2 = c.get('c', () => d2.p, ['t8']);
  c.revalidateTag('zzz'); d2.res('late2');
  ok((await p2) === 'late2' && (await c.get('c', async () => 'fresh2', ['t8'])) === 'fresh2', '任何一次 revalidateTag 都作废所有 in-flight');
  c.revalidateTag('t1'); now += 10000;
  ok((await c.get('a', fn, ['only'])) === 4, '重算并换标签');
  c.revalidateTag('t2');
  ok((await c.get('a', fn, ['only'])) === 4, 'a 已经不带 t2：revalidateTag(t2) 不该再把它删掉（修前旧索引残留会误删）');
  c.revalidateTag('only');
  ok((await c.get('a', fn, ['only'])) === 5, '带的 tag 被失效：正常重算');
  let m = 0;
  await c.get('z', async () => ++m, ['p', 'q']); await c.get('z2', async () => ++m, ['q']);
  c.revalidateTag('p'); c.revalidateTag('q');
  ok((await c.get('z', async () => ++m, ['p'])) > 0 && (await c.get('z2', async () => ++m, ['q'])) > 0, '跨 tag 条目被其中一个 tag 删除后，索引照常工作');
  ok((await throws(() => c.get('bad', () => { throw new Error('fn err'); }, []))) === 'fn err', 'fn 抛错照常抛');
});

await T('MFW-022 SWR 缓存层', async () => {
  let now = 1000; const errs = [];
  const { createSWRCache } = load('MFW-022', ['createSWRCache'], { Date: Object.assign(Object.create(Date), { now: () => now }), console: { error: (...a) => errs.push(a.join(' ')) } });
  const opts = { maxAge: 10000, swr: 60000 };
  const c = createSWRCache(); let n = 0;
  ok((await c.get('k', async () => ++n, opts)) === 1, 'miss：同步等重取');
  now += 5000;
  ok((await c.get('k', async () => ++n, opts)) === 1 && n === 1, 'maxAge 内直接回新鲜值');
  now += 6000;
  ok((await c.get('k', async () => { await new Promise((r) => setTimeout(r, 5)); return 42; }, opts)) === 1, '陈旧但可接受：立即返回旧值');
  await tick(15);
  ok((await c.get('k', async () => 43, opts)) === 42, '后台重取完成后的新值');
  now += 20000;
  ok((await c.get('k', async () => { throw new Error('bg fail'); }, opts)) === 42, '后台重取失败不影响这次返回');
  await tick(10);
  ok(H.noUnhandled.length === 0 && errs.length === 1, '后台失败不留未处理的 rejection（修前 fire-and-forget 的 promise 会 reject）');
  ok((await c.get('k', async () => 7, opts)) === 42, '这次仍回旧值，同时后台重试');
  await tick(10);
  ok((await c.get('k', async () => 7, opts)) === 7, '清掉 in-flight 标记后可以重试');
  now += 100000;
  ok((await c.get('k', async () => 9, opts)) === 9, '超过 swr：等新值');
  now += 100000;
  ok((await throws(() => c.get('k', async () => { throw new Error('sync fail'); }, opts))) === 'sync fail', '彻底过期且失败：向调用方抛');
  const c2 = createSWRCache(); let k = 0;
  await throws(() => c2.get('q', async () => { k++; throw new Error('first fail'); }));
  ok((await c2.get('q', async () => ++k)) === 2, '首次失败后的下一次 get 能重试（修前占位条目的 revalidating 永不清除，之后一直拿到同一个 rejection）');
  const c3 = createSWRCache(); let hits = 0; const gate = defer();
  const impl3 = () => { hits++; return gate.p; };
  const ps = [c3.get('w', impl3), c3.get('w', impl3), c3.get('w', impl3)];
  await tick(5);
  ok(hits === 1, '并发 get 同 key 只触发一次重取');
  gate.res('W');
  ok(J(await Promise.all(ps)) === '["W","W","W"]', '并发都拿到同一个结果（首次 miss 的占位条目直接等在途请求，不靠时间戳算年龄）');
  const c4 = createSWRCache(); let hits2 = 0; const gate2 = defer();
  await c4.get('v', async () => 'v0', opts);
  now += 20000;
  const i4 = () => { hits2++; return gate2.p; };
  const bg = [c4.get('v', i4, opts), c4.get('v', i4, opts)];
  ok(J(await Promise.all(bg)) === '["v0","v0"]' && hits2 === 1, '陈旧窗口内并发：各回旧值，后台只重取一次');
  gate2.res('v1'); await tick(5);
  ok((await c4.get('v', i4, opts)) === 'v1', '后台刷新后的值');
});

ok(H.noUnhandled.length === 0, '没有未处理的 rejection：' + H.noUnhandled.join(' | '));
H.done(11);
})();
