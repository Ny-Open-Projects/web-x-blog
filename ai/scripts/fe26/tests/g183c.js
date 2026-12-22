// g183 行为断言 C 段：ALG-090 ~ ALG-104（15 张，未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-090 Trie（未改）', async () => {
  const m = load('ALG-090', ['Trie'], {});
  const t = new m.Trie(); t.insert('apple'); t.insert('app');
  ok(t.search('app') === true && t.search('ap') === false && t.startsWith('ap') === true, '前缀树查找');
});
await T('ALG-091 并查集（未改）', async () => {
  const m = load('ALG-091', ['UnionFind'], {});
  const u = new m.UnionFind(); u.union('A','B'); u.union('B','C');
  ok(u.groups() === 1 && u.find('A') === u.find('C'), '传递归组');
});
await T('ALG-092 Dijkstra（未改）', async () => {
  const m = load('ALG-092', ['dijkstra'], {});
  const g = new Map([['A',[{to:'B',weight:1}]], ['B',[{to:'C',weight:2}]], ['C',[]]]);
  const d = m.dijkstra(g, 'A');
  ok(d.get('C') === 3, '最短路径');
});
await T('ALG-093 二分图（未改）', async () => {
  const m = load('ALG-093', ['isBipartite'], {});
  ok(m.isBipartite([[1,0,1],[0,1,1],[1,1,0]]) === false, '奇环非二分');
  ok(m.isBipartite([[1],[0]]) === true, '二分图');
});
await T('ALG-094 区间合并（未改）', async () => {
  const m = load('ALG-094', ['mergeIntervals'], {});
  const r = m.mergeIntervals([[1,3],[2,6],[8,10],[15,18]]);
  ok(JSON.stringify(r) === '[[1,6],[8,10],[15,18]]', '重叠区间合并');
});
await T('ALG-095 拓扑并行（未改）', async () => {
  const m = load('ALG-095', ['runTasks'], {});
  const tasks = new Map([['a',{deps:[],run:async()=>1}], ['b',{deps:['a'],run:async ctx=>ctx.a+1}]]);
  const r = await m.runTasks(tasks);
  ok(r.get('b') === 2, '依赖执行');
});
await T('ALG-096 深拷贝（未改）', async () => {
  const m = load('ALG-096', ['deepClone'], {});
  const src = { d: new Date(0), r: /a/g, m: new Map([['k',1]]), s: new Set([1,2]) }; src.self = src;
  const r = m.deepClone(src);
  ok(r.d instanceof Date && r.r instanceof RegExp && r.m.get('k') === 1 && r.self === r, '特殊类型 + 循环引用');
});
await T('ALG-097 深比较（未改）', async () => {
  const m = load('ALG-097', ['deepEqual'], {});
  const a = { x: 1 }; a.self = a; const b = { x: 1 }; b.self = b;
  ok(m.deepEqual(a, b) === true && m.deepEqual({x:1}, {x:2}) === false, '循环引用深比较');
});
await T('ALG-098 通配符事件（未改）', async () => {
  const m = load('ALG-098', ['WildcardEmitter'], {});
  const e = new m.WildcardEmitter(); let hits = 0;
  e.on('user.*', () => hits++); e.emit('user.login'); e.emit('order.pay');
  ok(hits === 1, '通配符订阅');
});
await T('ALG-099 超时（未改）', async () => {
  const m = load('ALG-099', ['withTimeout'], {});
  const r = await m.withTimeout(Promise.resolve('ok'), 100);
  ok(r === 'ok', '竞速成功');
  let err = null;
  try { await m.withTimeout(new Promise(() => {}), 5); } catch (e) { err = e; }
  ok(err && err.message === 'timeout', '超时抛错');
});
await T('ALG-100 大文件上传（未改；源码核对）', async () => {
  const code = block('ALG-100').code;
  ok(code.includes('crypto.subtle.digest') && code.includes('checkExists(hash)') && code.includes('active--; next()'), '抽样 hash + 秒传 + 并发 + 重试');
});
await T('ALG-101 2 的幂（未改；注释示例实测正确）', async () => {
  const m = load('ALG-101', ['isPowerOfTwo', 'nextPowerOfTwo'], {});
  ok(m.isPowerOfTwo(64) === true && m.isPowerOfTwo(6) === false && m.nextPowerOfTwo(100) === 128, '2 的幂判断与向上取整');
});
await T('ALG-102 位图（未改；源码核对）', async () => {
  const code = block('ALG-102').code;
  ok(code.includes('new Uint32Array((maxId >> 5) + 1)') && code.includes('Brian Kernighan'), '位图去重 + 计数');
});
await T('ALG-103 异或找落单（未改；注释示例实测正确）', async () => {
  const m = load('ALG-103', ['findUnpaired', 'findTwoUnpaired'], {});
  ok(m.findUnpaired([101,102,101,102,103]) === 103, '落单 id');
  ok(m.findTwoUnpaired([1,2,1,2,3,4]).sort().join() === '3,4', '两个落单');
});
await T('ALG-104 位计数（未改；注释示例实测正确）', async () => {
  const m = load('ALG-104', ['countBits'], {});
  ok(m.countBits(1|8) === 2 && m.countBits(0) === 0 && m.countBits(15) === 4, '权限位计数');
});

H.done(15);
})();
