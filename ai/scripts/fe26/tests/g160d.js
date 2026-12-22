// g160 行为断言 D 段：JS-093（1 段，改动卡）。单独成文件：修前版本的自引用 thenable 会把微任务吃光，和别的段放在一起会让基线对比整段卡死
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g160d.js
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g160b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realSetTimeout = setTimeout;
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const fmt = (x) => (typeof x === 'string' ? x : typeof x === 'bigint' ? `${x}n` : x instanceof Error ? `${x.name}: ${x.message}` : x && x.name === 'AggregateError' ? 'AggregateError' : x && typeof x === 'object' ? JSON.stringify(x) : String(x));
const flat = (logs) => logs.map((a) => a.map(fmt).join(' ')).join('|');
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realSetTimeout(r, 0)); };
// 定时器替身：按注册顺序排队；runWhere 按条件挑出来跑，runAll 跑完当前队列
const timerKit = () => {
  const q = [];
  const add = (fn, ms = 0, ...extra) => { q.push({ fn, ms, extra }); return q.length; };
  const run = (list) => { for (const t of list) { q.splice(q.indexOf(t), 1); t.fn(...t.extra); } return list.length; };
  return { q, setTimeout: add, runWhere: (pred) => run(q.filter(pred)), runAll: () => run(q.slice()), at: (ms) => q.filter((t) => t.ms === ms).length };
};
const guard = (p, ms = 300) => Promise.race([p, new Promise((r) => realSetTimeout(() => r('__HANG__'), ms))]);

(async () => {
await T('JS-093 thenable（修前第 4 例用「resolve 自己的 thenable」演示循环保护：这种写法原生没有任何保护，微任务被吃光，整段脚本卡死）', async () => {
  const c = cap(); const timers = H.fakeTimers();
  load('JS-093', [], { console: c, setTimeout: timers.set });
  const names = () => c.logs.map((l) => l.join(' ')).sort().join('|');
  await flush();
  ok(names() === ['保护触发 true', '只拿一次 1', '捕获 then 内报错'].sort().join('|'), 'Promise 把自己 resolve 给自己：原生拒绝一个 TypeError；状态锁定只认第一次 resolve；then 内抛错整体 rejected');
  await timers.tick(50);
  ok(names() === ['展开得到 42', '保护触发 true', '只拿一次 1', '捕获 then 内报错'].sort().join('|'), 'thenable 的 then 里 50ms 后才 resolve：被异步展开');
  const src = H.block('JS-093').code;
  ok(src.split('\n').filter((l) => l.includes('selfRef.then')).every((l) => l.trim().startsWith('//')), '自引用 thenable 只留在注释里，不再执行');
});

H.done(1);
process.exit(0);
})();
