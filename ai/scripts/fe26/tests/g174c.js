// g174 行为断言 C 段：SCN-295 ~ BLD-027（15 张：改动 393/BLD-027 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('SCN-295 跨时区日历（未改；源码核对）', async () => {
  const code = block('SCN-295').code;
  ok(code.includes('toUTCAxis(p.events, p.tz)') && code.includes('intersectFree(busy)'), '统一 UTC 轴求交集');
  ok(code.includes('isDSTTransition(week)'), '夏令时切换告警');
});

await T('SCN-315 防截图水印（未改；源码核对）', async () => {
  const code = block('SCN-315').code;
  ok(code.includes('rotation: rand(-15, 15)') && code.includes('opacity: 0.06'), '随机角度防裁剪');
  ok(code.includes('MutationObserver') && code.includes('observer.disconnect()'), '防删除重建 + 销毁');
});

await T('SCN-323 创作者发布（未改；源码核对）', async () => {
  const code = block('SCN-323').code;
  ok(code.includes('saveDraft(draft)') && code.includes('resumable: true'), '先落草稿 + 断点续传');
  ok(code.includes('scheduleAt: draft.scheduledAt') && code.includes('idempotencyKey: draft.id'), '定时发布 + 幂等');
});

await T('SCN-328 关注关系（未改；源码核对）', async () => {
  const code = block('SCN-328').code;
  ok(code.includes('idempotencyKey: `f:${me}:${userId}`') && code.includes('r.mutual'), '幂等键 + 互关判定');
  ok(code.includes("ws.on('follower'") && code.includes("push tier: 'high'"), '对方推送 + 特别关注强推');
});

await T('SCN-354 Excel 导入（未改；源码核对）', async () => {
  const code = block('SCN-354').code;
  ok(code.includes('parseXLSX(file)') && code.includes('mapFormulas'), '解析 + 公式映射');
  ok(code.includes('round-trip 测试') && code.includes('asyncImportTask'), '保真回归 + 大文件异步');
});

await T('SCN-363 弱网降级（未改；OK* 源码核对）', async () => {
  const code = block('SCN-363').code;
  ok(code.includes('q.degrading && stable(q)') && code.includes('downgradeChain.next()'), '防抖确认后降级');
  ok(code.includes('1080p→720p→360p→audioOnly') && code.includes('iceRestart()'), '降级链 + ICE 重启');
});

await T('SCN-909 叫号轮询（未改）', async () => {
  const code = block('SCN-909').code;
  ok(code.includes('s.ahead <= 3') && code.includes('vibrate()'), '临近提醒');
  ok(code.includes('showStaleNotice()') && code.includes('setTimeout(tick, 10_000)'), '降级提示 + 10s 轮询');
});

await T('SCN-944 电子签名（未改）', async () => {
  const code = block('SCN-944').code;
  ok(code.includes('pointermove') && code.includes('this.points++'), '手写轨迹采点');
  ok(code.includes('isValid() { return this.points > 20; }'), '防空白签名');
});

await T('SCN-393 统一收银（修前 `detail: [...]` 空展开 SYNTAX）', async () => {
  const m = load('SCN-393', ['cashier'], {});
  m.cashier.open({ biz: 'mall', amount: 100, detail: [{ sku: 's1', qty: 1 }] });
  ok(m.cashier.cfg.biz === 'mall' && m.cashier.cfg.detail.length === 1, '收银协议配置合法');
  ok(block('SCN-393').code.includes('allow: { combined: true'), '组合支付能力保留');
});

await T('BLD-001 compiler/compilation（未改；源码核对）', async () => {
  const code = block('BLD-001').code;
  ok(code.includes('compiler.hooks.run.tap') && code.includes('单次构建开始'), 'compiler 钩子单次');
  ok(code.includes('compiler.hooks.compilation.tap') && code.includes('每次 rebuild'), 'compilation 钩子每次编译');
});

await T('BLD-004 loader/plugin（未改）', async () => {
  const m = load('BLD-004', [], {});
  const loaderSrc = block('BLD-004').code;
  ok(loaderSrc.includes('module.exports = function (source)') && loaderSrc.includes('source.replace'), 'loader 是转换函数');
  ok(loaderSrc.includes('class HookBasedPlugin') && loaderSrc.includes('apply(compiler)'), 'plugin 是钩子订阅者');
});

await T('BLD-013 loader/plugin 通信（未改；源码核对）', async () => {
  const code = block('BLD-013').code;
  ok(code.includes('loaderContext.__buildId = compilation.hash'), 'plugin 注入 buildId');
  ok(code.includes('normalModuleLoader.tap') && code.includes('loader 侧读取'), 'normalModuleLoader 桥接');
});

await T('BLD-014 插件错误抛出（未改；源码核对）', async () => {
  const code = block('BLD-014').code;
  ok(code.includes('beforeCompile.tapAsync') && code.includes('return cb(new Error'), '编译前 fail-fast');
  ok(code.includes('compilation.warnings.push') && code.includes('可容忍问题'), '可容忍问题推 warnings 不阻断');
});

await T('BLD-025 tree-shaking（未改；EXT ./utils 源码核对）', async () => {
  const code = block('BLD-025').code;
  ok(code.includes('usedExports: true') && code.includes('sideEffects: true'), 'webpack 配置');
  ok(code.includes('export function deepClone') && code.includes('具名'), 'ESM 具名导出');
});

await T('BLD-027 CommonJS tree-shaking（修前 formatDate 未定义）', async () => {
  const m = load('BLD-027', [], { require: () => ({}) });
  const code = block('BLD-027').code;
  ok(code.includes('const formatDate = () => {}, deepClone = () => {};'), '补上具名函数定义（修前直接引用未定义标识符）');
  ok(code.includes("module.exports = require('./' + name)") && code.includes("module.exports['dyn' + suffix]"), '动态 require / 动态键无法静态分析');
});

H.done(15);
})();
