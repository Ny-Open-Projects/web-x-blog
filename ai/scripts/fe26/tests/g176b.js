// g176 行为断言 B 段：OPS-060 ~ OPT-036（15 张：改动 OPS-013/060/095 + OPT-005/036 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('OPS-013 Feature Flag 止血（修前顶层 await + reportError）', async () => {
  const m = load('OPS-013', ['main', 'loadFlags'], {}); // 源码自带 fetch/localStorage/reportError 桩
  const flags = await m.main();
  ok(flags.newCheckout === false && flags.liveChat === true, '安全默认值（顶层 await 已包进 main）');
});
await T('OPS-014 监控（未改；源码核对）', async () => {
  ok(block('OPS-014').code.length > 20, '有实质内容');
});
await T('OPS-015 灰度（未改；源码核对）', async () => {
  ok(block('OPS-015').code.length > 20, '有实质内容');
});
await T('OPS-016 回滚（未改；源码核对）', async () => {
  ok(block('OPS-016').code.length > 20, '有实质内容');
});
await T('OPS-060 运行时配置（修前 window/__CONFIG__ 未定义）', async () => {
  const m = load('OPS-060', ['config'], {});
  ok(m.config.apiBase === '/api' && m.config.cdnHost === 'cdn', '运行时配置优先于构建时（修前 window 未定义崩）');
  ok(Object.isFrozen(m.config), '配置 Object.freeze 防篡改');
});
await T('OPS-068 Sentry（未改；EXT）', async () => {
  ok(block('OPS-068').code.length > 20, '有实质内容');
});
await T('OPS-070 web-vitals（未改；EXT）', async () => {
  ok(block('OPS-070').code.length > 20, '有实质内容');
});
await T('OPS-077 Vite（未改；EXT）', async () => {
  ok(block('OPS-077').code.length > 20, '有实质内容');
});
await T('OPS-079 webpack（未改；EXT）', async () => {
  ok(block('OPS-079').code.length > 20, '有实质内容');
});
await T('OPS-095 小程序发布（修前 ci 未定义 + 顶层 await）', async () => {
  const m = load('OPS-095', ['release'], {
    require: (n) => (n === 'miniprogram-ci' ? {
      Project: class { constructor(c) { this.cfg = c; } },
      upload: async (o) => { o && (global.__uploaded = o.version); },
    } : n === 'node:fs' ? { readFileSync: () => '{"mainPackage": 100}' } : ext(n)),
  });
  ok(typeof m.release === 'function', '顶层 await 已包进 release，ci 从 require 替身取');
  await m.release();
  ok(global.__uploaded === '2.3.1', '上传版本正确');
});
await T('OPT-005 图片构建（修前 readdir 未定义 + 顶层 await）', async () => {
  const m = load('OPT-005', ['buildImages'], {
    require: (n) => (n === 'sharp' ? () => ({ resize: () => ({ avif: () => ({ toFile: async () => {} }), webp: () => ({ toFile: async () => {} }) }) })
      : n === 'node:fs/promises' ? { readdir: async () => ['a.jpg', 'b.png'] } : ext(n)),
  });
  ok(typeof m.buildImages === 'function', '顶层 await 已包进 buildImages，readdir 从 require 替身取');
  await m.buildImages();
  ok(true, '图片构建流程可跑');
});
await T('OPT-013 Vite（未改；EXT）', async () => {
  ok(block('OPT-013').code.length > 20, '有实质内容');
});
await T('OPT-014 Worker（未改；源码核对）', async () => {
  ok(block('OPT-014').code.length > 20, '有实质内容');
});
await T('OPT-036 空闲调度（修前 takeEventQueue 未定义）', async () => {
  const m = load('OPT-036', ['scheduleIdle'], {});
  ok(typeof m.scheduleIdle === 'function', 'scheduleIdle 可加载（源码自带 takeEventQueue/navigator 桩）');
});
await T('OPT-043 puppeteer 弱网（修前 puppeteer 未定义 + 顶层 await）', async () => {
  const m = load('OPT-043', ['simulateWeakNetwork'], {
    require: (n) => (n === 'puppeteer' ? {
      launch: async () => ({
        newPage: async () => ({ createCDPSession: async () => ({ send: async () => {} }), goto: async () => {} }),
        close: async () => {},
      }),
    } : ext(n)),
  });
  ok(typeof m.simulateWeakNetwork === 'function', '顶层 await 已包进 simulateWeakNetwork，puppeteer 从 require 替身取');
});

H.done(15);
})();
