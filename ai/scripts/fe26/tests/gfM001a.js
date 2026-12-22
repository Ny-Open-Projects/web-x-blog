// fM001 行为断言（源码核对）—— 监控可观测组真错修复
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('SCN-686（改动）fps 换算', async () => {
  const c = block('SCN-686').code;
  ok(c.includes('const fps = frames / 5'), '5s 窗口帧数换算成每秒帧数（修前 frames*2 错）');
  ok(!c.includes('frames * 2'), '旧的错误换算已消除');
  ok(c.includes('fpsHist[Math.min(9, Math.floor(fps / 6))]++'), '直方图分桶保持');
});
await T('SCN-716（改动）变量名一致', async () => {
  const c = block('SCN-716').code;
  ok(c.includes('async function incidentNarrative(breach)'), '参数名统一为 breach（修前 sloBreach 与函数体 breach 不一致）');
  ok(!c.includes('sloBreach'), '不一致的旧参数名已消除');
  ok((c.match(/\bbreach\./g) || []).length >= 5, '函数体 5 处引用都用一致的变量名');
});
await T('NODE-291（改动）顶层 await', async () => {
  const c = block('NODE-291').code;
  ok(c.includes('app.use(async (ctx, next) =>'), '中间件加 async（修前非 async 里 await 报 SYNTAX）');
  ok(c.includes('await next();'), 'await next 保留');
});

H.done(3);
})();
