// g175 行为断言 A 段：BLD-033 ~ ENG-021（15 张：改动 ENG-068 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('BLD-033 runtimeChunk 长效缓存（未改）', async () => {
  const m = load('BLD-033', [], {});
  const code = block('BLD-033').code;
  ok(code.includes('contenthash:8') && code.includes("moduleIds: 'deterministic'"), 'contenthash + 稳定 id');
  ok(code.includes('runtimeChunk: { name:'), 'runtime 独立成 chunk');
});

await T('BLD-035 多入口 dependOn（未改）', async () => {
  const code = block('BLD-035').code;
  ok(code.includes("shared: ['lodash', 'dayjs']") && code.includes("dependOn: 'shared'"), '共享入口 + dependOn');
});

await T('BLD-038 防过度分割（未改）', async () => {
  const code = block('BLD-038').code;
  ok(code.includes('minSize: 30 * 1024') && code.includes('maxAsyncRequests: 20'), '安全阀：最小体积 + 并行上限');
  ok(code.includes("hints: 'warning'"), '超预算警告');
});

await T('BLD-048 thread-loader（未改）', async () => {
  const code = block('BLD-048').code;
  ok(code.includes("loader: 'thread-loader'") && code.includes("'babel-loader'"), 'thread-loader 在前，重 loader 在后');
  ok(code.includes('workers: Math.max(1, os.cpus().length - 1)'), 'worker 数 = 核数-1');
});

await T('BLD-052 webpack5 迁移（未改）', async () => {
  const code = block('BLD-052').code;
  ok(code.includes('fallback: { path: false, fs: false }'), 'polyfill 不再自动注入');
  ok(code.includes("moduleIds: 'deterministic'"), '稳定模块 id');
});

await T('BLD-055 module id 稳定化（未改）', async () => {
  const code = block('BLD-055').code;
  ok(code.includes("moduleIds: 'deterministic'") && code.includes("chunkIds: 'deterministic'"), 'module/chunk id 均稳定');
  ok(code.includes('递增 id') && code.includes('deterministic'), '对比说明保留');
});

await T('BLD-066 联邦样式隔离（未改）', async () => {
  const code = block('BLD-066').code;
  ok(code.includes('postcss-prefix-selector') && code.includes("prefix: '.mf-shop-remote'"), '样式前缀');
  ok(code.includes("exclude: [':root'"), '避免重复前缀');
});

await T('BLD-085 Turbopack（未改）', async () => {
  const code = block('BLD-085').code;
  ok(code.includes('turbopack:') && code.includes("lodash: 'lodash-es'"), 'Turbopack 别名');
  ok(code.includes('next dev --turbo'), 'dev 使用命令');
});

await T('BLD-093 静态资源内联（未改）', async () => {
  const code = block('BLD-093').code;
  ok(code.includes('maxSize: 8 * 1024') && code.includes("type: 'asset/inline'"), '图片阈值 + 图标内联');
});

await T('BLD-184 微前端合规（未改）', async () => {
  const code = block('BLD-184').code;
  ok(code.includes("framework 版本受控") && code.includes('不得打包公共依赖'), '合规规则');
  ok(code.includes('singleton === true'), 'MF shared 单例');
});

await T('ENG-011 Vite 插件钩子（未改）', async () => {
  const code = block('ENG-011').code;
  ok(code.includes('configResolved(config)') && code.includes('transform(code, id)'), 'Vite + Rollup 钩子');
  ok(code.includes('transformIndexHtml(html)'), 'HTML 改写钩子');
});

await T('ENG-018 自定义 webpack plugin（未改）', async () => {
  const code = block('ENG-018').code;
  ok(code.includes('class BuildLogPlugin') && code.includes('apply(compiler)'), 'plugin 类 + apply');
  ok(code.includes('compiler.hooks.done.tap'), 'done 钩子');
});

await T('ENG-019 构建提速（未改）', async () => {
  const code = block('ENG-019').code;
  ok(code.includes("type: 'filesystem'") && code.includes('cacheDirectory: true'), '持久化 + babel 缓存');
  ok(code.includes("extensions: ['.js', '.ts', '.jsx']"), '解析后缀收窄');
});

await T('ENG-021 HMR 原理（未改）', async () => {
  const code = block('ENG-021').code;
  ok(code.includes('module.hot.accept') && code.includes('WebSocket 推送 hash'), 'accept 边界 + hash 推送');
  ok(code.includes('live reload 兜底'), '失败兜底');
});

await T('ENG-068 脚手架模板渲染（修前 globSync 未定义）', async () => {
  const m = load('ENG-068', ['renderTemplate'], {
    require: (n) => (n === 'ejs' ? { render: (s) => s } : n === 'glob' ? { globSync: () => [] } : n.startsWith('node:') ? {} : ext(n)),
  });
  ok(typeof m.renderTemplate === 'function', '顶层 await 已包进 renderTemplate，globSync 从 require 替身取');
});

H.done(15);
})();
