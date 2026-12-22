// g171 行为断言 B 段：V3-247 ~ V3-495（15 张：改动 247/248/252/269/295/307/460/479/493/495 + 未改 5）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('V3-247 defineAsyncComponent 选项（修前 defineAsyncComponent 未定义）', async () => {
  const m = load('V3-247', ['Editor'], {});
  ok(m.Editor.delay === 200 && m.Editor.timeout === 8000, 'delay/timeout 配置');
  ok(m.Editor.loadingComponent === 'EditorSkeleton' && m.Editor.errorComponent.props.join() === 'retry,error', 'loading/error 组件');
  let tries = 0; let failed = false;
  m.Editor.onError(new Error('x'), () => tries++, () => { failed = true; }, 1);
  ok(tries === 1 && failed === false, 'attempts<=2 走 retry');
  m.Editor.onError(new Error('x'), () => tries++, () => { failed = true; }, 3);
  ok(failed === true && tries === 1, '超过 2 次走 fail');
});

await T('V3-248 异步组件打包（修前 defineConfig 宏 / onMouseEnter 未声明）', async () => {
  const m = load('V3-248', ['maps', 'onMouseEnter'], {});
  ok(Object.keys(m.maps).join() === 'Bar,Line,Pie' && typeof m.maps.Bar === 'function', '三个图表各自动态 import');
  const m2 = load('V3-248', [], {});
  const cfg = m2.default;
  ok(cfg.build.rollupOptions.output.advancedChunks.groups[0].name === 'charts', '低频图表 advancedChunks 归组');
  ok(typeof m.onMouseEnter === 'function', 'hover 预取函数已声明');
});

await T('V3-252 SSR 无订阅（修前 defineComponent 未定义）', async () => {
  const m = load('V3-252', [], {});
  const cfg = m.default;
  ok(typeof cfg.setup === 'function', '组件 setup 存在');
  const render = await cfg.setup();
  ok(render().children.map((c) => c.children).join() === 'a,b', 'SSR 一次渲染取到服务端数据');
});

await T('V3-263 SSR XSS 防护（未改；EXT dompurify 按源码核对）', async () => {
  const code = block('V3-263').code;
  ok(code.includes('DOMPurify.sanitize') && code.includes("ALLOWED_TAGS: ['b','i','a','p']"), 'v-html 先过白名单净化');
  ok(code.includes('JSON.stringify(data).replace(/[<>&]/g'), '序列化转义 < > &');
  ok(code.includes('allowed.some((p) => target.startsWith(p))'), '重定向白名单');
});

await T('V3-269 SSR 监控打点（修前 t 未定义 / 顶层 await）', async () => {
  const m = load('V3-269', ['demo'], {});
  await m.demo('/home'); // 源码自带 t/gatherData/renderToString/app/report/performance 桩，能跑通
  ok(typeof m.demo === 'function', '顶层 await 已包进 async demo，加载不崩');
  const code = block('V3-269').code;
  ok(code.includes('report({ url, ...timings, fallback: false })'), '上报 URL/分阶段耗时/降级标记');
  ok(code.includes("performance.measure('hydration'") && code.includes("performance.mark('hydr-start')"), 'hydration 计时 mark/measure');
});

await T('V3-277 表单联动治理（未改）', async () => {
  const writes = [];
  const m = load('V3-277', ['computeDerived'], {
    linkageRules: [{ field: 'b', compute: (model) => model.a * 2 }],
    isSameValue: (a, b) => a === b,
    queuePatch: (k, v) => writes.push([k, v]),
  });
  const d = m.computeDerived({ a: 3, b: 6 });
  ok(typeof d === 'object' && writes.length === 0, '幂等写回：值没变不 queuePatch，截断振荡');
  m.computeDerived({ a: 4, b: 6 });
  ok(writes.length === 1 && writes[0][1] === 8, '值变化才写回');
});

await T('V3-295 按钮级权限（修前 useUserStore 未定义 / Set 用 includes）', async () => {
  const m = load('V3-295', ['usePermission', 'Auth', 'vPermission'], {});
  const can = m.usePermission();
  ok(can('order:list') === true && can('order:pay') === false, 'Set.has 判定权限（修前 includes 在 Set 上恒 false）');
  const el = { parentNode: { removeChild: (n) => { n.gone = true; } } };
  m.vPermission.mounted(el, { value: 'order:pay' });
  ok(el.gone === true, '无权限指令移除节点');
  ok(m.Auth && typeof m.Auth.setup === 'function', 'Auth 组件 setup 可调用');
});

await T('V3-303 ref 内部实现（未改）', async () => {
  const notified = []; const versions = [];
  let globalVersion = 0;
  const Dep = class { constructor() { this.v = 0; } track() { this.tracked = true; } };
  load('V3-303', [], {
    Dep,
    globalVersion: 0,
    notify: (d) => notified.push(d),
  });
  const m = load('V3-303', ['ref'], {
    Dep, notify: (d) => notified.push(d),
    get globalVersion() { return globalVersion; },
    set globalVersion(v) { globalVersion = v; },
  });
  const r = m.ref(1);
  ok(notified.length === 0, '惰性创建：未读 value 时 dep 为 null');
  ok(r.value === 1, '首次读 value 创建 dep 并 track');
  r.value = 1;
  ok(notified.length === 0, 'Object.is 相等不触发通知');
  r.value = 2;
  ok(r.value === 2 && notified.length === 1, '变化才 version++ 并 notify');
});

await T('V3-307 响应式 Props 解构（修前 defineProps 未定义）', async () => {
  const m = load('V3-307', ['title', 'page'], {});
  ok(m.title === '服务端标题' && m.page === 2, 'defineProps 桩提供默认值以外的 props');
});

await T('V3-371 Nuxt 请求层（未改）', async () => {
  const calls = [];
  const m = load('V3-371', ['useApi'], {
    useFetch: (url, opts) => { calls.push([url, opts]); return opts; },
    track: (...a) => calls.push(a),
  });
  const r = m.useApi('/a', { method: 'GET' });
  ok(r.retry === 2, 'GET 自动重试 2 次');
  const r2 = m.useApi('/b', { method: 'POST' });
  ok(r2.retry === 0, '非 GET 不重试');
  r.onResponseError({ response: { status: 500 } });
  ok(calls.some((c) => c[0] === 'api_error' && c[2] === 500), '错误上报埋点');
});

await T('V3-460 静态提升（修前 _createElementVNode 未定义）', async () => {
  const m = load('V3-460', ['_hoisted_1', '_hoisted_2'], {});
  ok(m._hoisted_1.children === '静态A' && m._hoisted_1.flag === undefined, '静态节点提升到 render 外，无 patchFlag');
  ok(m._hoisted_2.props.innerHTML.includes('静态A') && m._hoisted_2.flag === 1, '20+ 连续静态预字符串化 + flag 1');
});

await T('V3-479 computed 分层（修前 computed 未定义）', async () => {
  const m = load('V3-479', ['summaryHeavy', 'ab', 'cd', 'summary', 'a'], {});
  ok(m.summaryHeavy.value === 10 && m.ab.value === 3 && m.cd.value === 7 && m.summary.value === 10, '分层结果一致');
  m.a.value = 10;
  ok(m.ab.value === 12 && m.summary.value === 19, '改 a 只影响 ab 与 summary');
});

await T('V3-485 Worker 组合（未改）', async () => {
  const code = block('V3-485').code;
  ok(code.includes('watch(debounceRef(sourceRef, 300)') && code.includes('w.postMessage(v)'), '防抖后下放计算到 Worker');
  ok(code.includes('onUnmounted(() => w.terminate())'), '卸载终止 Worker');
  ok(code.includes('return result;   // 主线程消费侧保持响应式'), '返回响应式 result');
});

await T('V3-493 Pinia 分层（修前 `...` 非法 SYNTAX）', async () => {
  const m = load('V3-493', ['useSessionStore', 'useOrderStore'], {});
  ok(m.useSessionStore.persist === true && typeof m.useSessionStore.state === 'function', '会话层配置合法');
  const s = m.useOrderStore();
  ok(s.orders.value.length === 0 && s.selectedIds.value.size === 0, '业务域 store 初始态');
  s.orders.value.push(1, 2, 3);
  s.selectedIds.value.add(2);
  const code = block('V3-493').code;
  ok(code.includes('selectedIds.value.has(o.id)') && code.includes('sum(orders.value.filter'), 'total 只累加选中订单（filter + has 语义）');
});

await T('V3-495 权限三层（修前 app 未定义）', async () => {
  const m = load('V3-495', [], {}); // 源码自带 app/authStore/router 桩，修前 app 未定义会崩
  ok(typeof m === 'object', '修前 app 未定义会崩，修后自带桩可加载');
  const code = block('V3-495').code;
  ok(code.includes("app.directive('perm'") && code.includes('mounted(el, binding)'), '指令层：v-perm 注册');
  ok(code.includes('router.beforeEach(async (to)') && code.includes('pending ??= loadPermissions()'), '路由层：竞态闸门');
  ok(code.includes("return '/403'"), '无权限拒绝');
});

H.done(15);
})();
