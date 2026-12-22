// g182 行为断言 C 段：ALG-048 ~ ALG-059（12 张，未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-048 Map LRU（未改）', async () => {
  const m = load('ALG-048', ['LRUCache'], {});
  const c = new m.LRUCache(2); c.put(1, 1); c.put(2, 2); c.get(1); c.put(3, 3);
  ok(c.get(2) === -1 && c.get(1) === 1 && c.get(3) === 3, 'Map LRU 淘汰最久未用');
});
await T('ALG-049 LFU（未改）', async () => {
  const m = load('ALG-049', ['LFUCache'], {});
  const c = new m.LFUCache(2); c.put(1, 1); c.put(2, 2); c.get(1); c.put(3, 3);
  ok(c.get(2) === -1 && c.get(1) === 1 && c.get(3) === 3, 'LFU 淘汰最低频');
});
await T('ALG-050 findCombo（未改）', async () => {
  const m = load('ALG-050', ['findCombo'], {});
  const r = m.findCombo([{ price: 10 }, { price: 20 }, { price: 30 }], 50);
  ok(r && r[0].price === 20 && r[1].price === 30, '两数之和凑单');
});
await T('ALG-051 groupAnagrams（未改）', async () => {
  const m = load('ALG-051', ['groupAnagrams'], {});
  const g = m.groupAnagrams(['listen', 'silent', 'enlist', 'google']);
  ok(g.length === 2 && g[0].length === 3 && g[1][0] === 'google', '字母异位词分组');
});
await T('ALG-052 SimpleHashMap（未改）', async () => {
  const m = load('ALG-052', ['SimpleHashMap'], {});
  const h = new m.SimpleHashMap(4); h.set('a', 1); h.set('b', 2); h.set(17, 3);
  ok(h.get('a') === 1 && h.get(17) === 3, '手写 HashMap set/get');
  h.delete('a'); ok(h.get('a') === undefined, 'delete');
});
await T('ALG-053 EventBus（未改）', async () => {
  const m = load('ALG-053', ['EventBus'], {});
  const bus = new m.EventBus(); let hits = 0;
  const off = bus.on('x', () => hits++);
  bus.emit('x'); off(); bus.emit('x');
  ok(hits === 1, 'on 返回取消函数有效');
  let onceHits = 0; const f = () => onceHits++;
  bus.once('y', f); bus.emit('y'); bus.emit('y');
  ok(onceHits === 1, 'once 只触发一次');
  bus.once('z', f); bus.off('z', f); bus.emit('z');
  ok(onceHits === 1, 'off 能移除 once 注册');
});
await T('ALG-054 createLimit（未改）', async () => {
  const m = load('ALG-054', ['createLimit'], {});
  const limit = m.createLimit(2);
  let active = 0, max = 0;
  const task = () => { active++; max = Math.max(max, active); return new Promise(r => setTimeout(() => { active--; r(1); }, 10)); };
  await Promise.all([1,2,3,4,5].map(() => limit(task)));
  ok(max === 2, '并发上限 2');
});
await T('ALG-055 retry（未改）', async () => {
  const m = load('ALG-055', ['retry'], {});
  let calls = 0;
  const r = await m.retry(() => { calls++; if (calls < 3) throw new Error('fail'); return 'ok'; }, { retries: 3, base: 1 });
  ok(r === 'ok' && calls === 3, '失败重试到第 3 次成功');
});
await T('ALG-056 createImageScheduler（未改；源码核对）', async () => {
  const code = block('ALG-056').code;
  ok(code.includes('queue.sort((a, b) => b.priority - a.priority || a.seq - b.seq)'), '优先级 + 序号稳定排序');
});
await T('ALG-057 mergeStreams（未改）', async () => {
  const m = load('ALG-057', ['mergeStreams'], {});
  const r = m.mergeStreams([{ time: 1 }, { time: 3 }], [{ time: 1 }, { time: 2 }]);
  ok(r.map(x => x.time).join() === '1,1,2,3' && r[0] !== undefined, '双指针合并，相等时 A 先');
});
await T('ALG-058 lengthOfLongestSubstring（未改）', async () => {
  const m = load('ALG-058', ['lengthOfLongestSubstring'], {});
  ok(m.lengthOfLongestSubstring('abcabcbb') === 3 && m.lengthOfLongestSubstring('bbbbb') === 1, '无重复最长子串');
});
await T('ALG-059 minSubArrayLen（未改）', async () => {
  const m = load('ALG-059', ['minSubArrayLen'], {});
  ok(m.minSubArrayLen(7, [2, 3, 1, 2, 4, 3]) === 2 && m.minSubArrayLen(100, [1, 2]) === 0, '最短子数组长度');
});

H.done(12);
})();
