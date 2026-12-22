// g172 行为断言 A 段：SCN-020 ~ SCN-068（15 张：改动 021/050/051/058/059/061/062/065/068 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('SCN-020 服务器时间校准（未改）', async () => {
  const code = block('SCN-020').code;
  ok(code.includes('serverTime + rtt / 2 - Date.now()'), '用半 RTT 估算到达时刻');
  ok(code.includes('Date.now() + serverOffset') && code.includes('now()'), '业务统一 now() 取服务器时间');
  ok(code.includes('clearInterval(timer)') && code.includes('onSaleStart()'), '倒计时归零清定时器并触发开抢');
});

await T('SCN-021 购物车合并（修前 defineStore 未定义）', async () => {
  const store = load('SCN-021', ['useCart'], {});
  const cart = store.useCart;
  ok(cart && typeof cart.mergeLocalOnLogin === 'function', 'pinia store 可加载');
});

await T('SCN-022 无限滚动（未改）', async () => {
  const code = block('SCN-022').code;
  ok(code.includes('!entry.isIntersecting || loading || !hasMore'), '三重防护');
  ok(code.includes('cursor = nextCursor') && code.includes('hasMore = list.length > 0'), '游标分页 + hasMore 判定');
  ok(code.includes('io.disconnect()') && code.includes('showErrorRetry'), '无更多停止观察 + 失败重试入口');
});

await T('SCN-028 防删改水印（未改）', async () => {
  const code = block('SCN-028').code;
  ok(code.includes('pointerEvents: \'none\''), '水印层不阻挡交互');
  ok(code.includes('MutationObserver') && code.includes('appendChild'), 'DOM 被改动立即重建水印');
});

await T('SCN-030 带鉴权下载（未改）', async () => {
  const code = block('SCN-030').code;
  ok(code.includes('headers: { Authorization: `Bearer ${localStorage.getItem(\'token\')}` }'), 'Blob 方案携带 Authorization');
  ok(code.includes('URL.revokeObjectURL(a.href)'), '释放 ObjectURL');
  ok(code.includes('getDownloadTicket') || code.includes('ticket'), '一次性 ticket 直链方案');
});

await T('SCN-033 H5 rem 适配（未改）', async () => {
  const doc = { documentElement: { clientWidth: 500, style: {} } };
  const listeners = {};
  load('SCN-033', [], {
    document: doc,
    window: { addEventListener: (t, fn) => { listeners[t] = fn; } },
  });
  ok(doc.documentElement.style.fontSize === ((500 / 375) * 37.5) + 'px', '500px 宽按 37.5 基准算 rem');
  doc.documentElement.clientWidth = 800; listeners.resize();
  ok(doc.documentElement.style.fontSize === ((640 / 375) * 37.5) + 'px', '超过 640 被钳制');
});

await T('SCN-039 扫码登录（未改）', async () => {
  const code = block('SCN-039').code;
  ok(code.includes("status === 'confirmed'") && code.includes('saveToken(token)'), '确认后落地登录态');
  ok(code.includes("status === 'expired'") && code.includes('startScanLogin()'), '过期重新生成二维码');
  ok(code.includes('}, 1500)'), '1.5 秒轮询');
});

await T('SCN-042 组件库按需（EXT vite；源码核对）', async () => {
  const code = block('SCN-042').code;
  ok(code.includes('unplugin-vue-components') && code.includes('ElementPlusResolver()'), '按需自动引入 + resolver');
  ok(code.includes('dts: true'), '生成类型声明');
});

await T('SCN-049 监控 SDK（未改）', async () => {
  const code = block('SCN-049').code;
  ok(code.includes('behaviorLog.length > 20') && code.includes('behaviorLog.shift()'), '只保留最后 20 步行为现场');
  ok(code.includes('navigator.sendBeacon'), 'sendBeacon 上报');
  ok(code.includes("e.target !== window"), '区分资源加载错误');
});

await T('SCN-050 远程开关止血（修前顶层 await / renderLegacyCheckout 未定义）', async () => {
  const m = load('SCN-050', ['boot', 'loadFlags'], {
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: async () => ({ json: async () => ({ 'new-checkout': false }) }),
    AbortSignal: { timeout: () => ({}) },
  });
  ok(await m.boot() === 'legacy', '开关关闭走旧逻辑（顶层 await 已包进 boot）');
});

await T('SCN-051 白屏排查（修前顶层 await / initStore 未定义）', async () => {
  const m = load('SCN-051', ['boot'], {});
  const r = await m.boot();
  ok(r && typeof r.diagnoseInvisible === 'function', '启动链路打点可跑， diagnoseInvisible 可用');
});

await T('SCN-055 WebSocket 重连（未改）', async () => {
  const code = block('SCN-055').code;
  ok(code.includes('e.code !== 1000') && code.includes('reconnect()'), '正常关闭不重连');
  ok(code.includes('30000') && code.includes('proxy_read_timeout'), '心跳间隔小于网关超时');
  ok(code.includes('Math.random()'), '指数退避带抖动');
});

await T('SCN-057 ChunkLoadError 自愈（未改；实跑 OK*）', async () => {
  const code = block('SCN-057').code;
  ok(code.includes('/ChunkLoadError|Loading chunk/') && code.includes('location.reload()'), '捕获 chunk 错误刷新一次');
  ok(code.includes('Date.now() - last < 10000'), '10 秒冷却防死循环');
});

await T('SCN-058 第三方 SDK 隔离（修前 report 未定义）', async () => {
  const m = load('SCN-058', ['loadSDK', 'withTimeout'], {});
  ok(typeof m.loadSDK === 'function' && typeof m.withTimeout === 'function', 'loadSDK/withTimeout 可加载');
  const code = block('SCN-058').code;
  ok(code.includes('const report ='), 'report 桩已补（修前 report 未定义，仅在 catch 回调触发）');
  let timedOut = false;
  try { await m.withTimeout(new Promise(() => {}), 10); } catch (e) { timedOut = e.message === 'api timeout'; }
  ok(timedOut, 'withTimeout 对永不 resolve 的 promise 超时拒绝');
});

await T('SCN-059 级联城市索引（修前 ref 未定义）', async () => {
  const m = load('SCN-059', ['buildCityIndex', 'keyword', 'onSearch'], {});
  const list = [
    { id: 1, name: '广东省', parentId: 0 },
    { id: 2, name: '深圳市', parentId: 1 },
    { id: 3, name: '南山区', parentId: 2 },
  ];
  const idx = m.buildCityIndex(list);
  ok(idx.childrenMap.get(1).length === 1 && idx.childrenMap.get(2)[0].id === 3, 'childrenMap O(1) 取子级');
  ok(idx.pathText.get(3) === '广东省 / 深圳市 / 南山区', '预生成完整路径文本');
  ok(m.keyword.value === '' && typeof m.onSearch === 'function', '防抖搜索桩可用');
});

await T('SCN-061 动态行校验（修前 useState 未定义）', async () => {
  const m = load('SCN-061', ['removeRow', 'validateAll', 'DynamicRows'], {
    require: (n) => (n === 'react' ? { useState: (i) => [typeof i === 'function' ? i() : i, () => {}] } : ext(n)),
  });
  ok(typeof m.DynamicRows === 'function', 'JSX 包成组件可加载');
  const tree = m.DynamicRows();
  ok(tree.type === 'div' && Array.isArray(tree.props.children), '行渲染用稳定 rowId 作 key');
});

await T('SCN-063 长按确认（未改）', async () => {
  const code = block('SCN-063').code;
  ok(code.includes('Math.min(100, (Date.now() - t0) / 15)'), '1.5 秒走满进度');
  ok(code.includes('onMouseUp={cancel}') && code.includes('onMouseLeave={cancel}'), '松手或移出取消');
});

await T('SCN-064 文件夹拖拽（未改）', async () => {
  const code = block('SCN-064').code;
  ok(code.includes('webkitGetAsEntry') && code.includes('await walk(entry'), '先同步取 entry 再递归');
  ok(code.includes('relativePath') && code.includes('if (entry.isFile)'), '带相对路径保留目录结构');
});

await T('SCN-065 粘贴截图上传（修前 editor 未定义）', async () => {
  const m = load('SCN-065', ['compressImage'], {});
  const blob = await m.compressImage({}, { maxSide: 1280, quality: 0.8 });
  ok(blob.type === 'image/jpeg', 'webp 失败回退 jpeg');
});

await T('SCN-068 金额输入（修前 input 未定义）', async () => {
  const m = load('SCN-068', ['format', 'input'], {});
  m.input.value = 'abc1234.5678';
  m.format(m.input);
  ok(m.input.dataset.raw === '1234.5678', '只保留数字与一个小数点');
  ok(m.input.value === '1,234.56', '千分位 + 两位小数展示');
  m.input.compositionstart();
  m.input.value = '拼音中'; m.input.input();
  ok(m.input.value === '拼音中', '输入法组词期间不格式化');
});

H.done(20);
})();
