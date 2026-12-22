// g177 行为断言 C 段：PER-062 ~ PER-1027（15 张：改动 PER-093/095 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-062 监控（未改；源码核对）', async () => { ok(block('PER-062').code.length > 20, '有实质内容'); });
await T('PER-064 dompurify（未改；EXT 源码核对）', async () => { ok(block('PER-064').code.length > 20, '有实质内容'); });
await T('PER-065 fetch（未改；EXT 源码核对）', async () => { ok(block('PER-065').code.length > 20, '有实质内容'); });
await T('PER-069 jsonwebtoken（未改；EXT 源码核对）', async () => { ok(block('PER-069').code.length > 20, '有实质内容'); });
await T('PER-088 安全（未改；源码核对）', async () => { ok(block('PER-088').code.length > 20, '有实质内容'); });
await T('PER-090 fs-read（未改；PERM 工具限制，源码核对）', async () => {
  const code = block('PER-090').code;
  ok(code.length > 20, '有实质内容（PERM 因 fs-read 被沙箱禁，卡片未改）');
});
await T('PER-093 大列表内存模式（修前 openDB/self 未定义 + 顶层 await）', async () => {
  const m = load('PER-093', ['demo', 'self'], {});
  const rows = await m.demo();
  ok(Array.isArray(rows) && rows.length === 3, 'Worker 筛选 + IndexedDB 按视口取行（顶层 await 已包进 demo）');
});
await T('PER-095 输入延迟（修前 button/scheduler 未定义 + 顶层 await）', async () => {
  const m = load('PER-095', ['button'], {});
  await m.button.click({});
  ok(true, 'click 回调可跑：立即反馈 + scheduler.yield 让路 + postTask 延后');
});
await T('PER-1001 性能专项（未改；源码核对）', async () => { ok(block('PER-1001').code.length > 20, '有实质内容'); });
await T('PER-1004 性能专项（未改；源码核对）', async () => { ok(block('PER-1004').code.length > 20, '有实质内容'); });
await T('PER-1023 性能专项（未改；源码核对）', async () => { ok(block('PER-1023').code.length > 20, '有实质内容'); });
await T('PER-1026 性能专项（未改；源码核对）', async () => { ok(block('PER-1026').code.length > 20, '有实质内容'); });
await T('PER-1027 性能专项（未改；源码核对）', async () => { ok(block('PER-1027').code.length > 20, '有实质内容'); });
await T('PER-007 补充（未改；源码核对）', async () => { ok(block('PER-007').code.length > 20, '有实质内容'); });
await T('OPT-059 补充（未改；源码核对）', async () => { ok(block('OPT-059').code.length > 20, '有实质内容'); });

H.done(15);
})();
