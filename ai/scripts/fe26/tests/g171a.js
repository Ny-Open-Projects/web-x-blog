// g171 行为断言 A 段：V3-096 ~ V3-227（15 张：V3-119/125/132/204/210/220/223/227 改动 + 7 张未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const realSetTimeout = setTimeout;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => realSetTimeout(r, ms)); };

(async () => {
await T('V3-096 路由 hover 预取（未改）', async () => {
  const m = load('V3-096', ['createPrefetch'], {});
  let n = 0; let fail = true;
  const prefetch = m.createPrefetch('k2', async () => { n++; if (fail) throw new Error('net'); });
  prefetch(); prefetch(); prefetch();
  await flush(5);
  ok(n === 1, 'Set 去重：同一 key 只加载一次');
  fail = false;
  prefetch();
  await flush(5);
  ok(n === 2, '加载失败从 Set 移除，下次可重试');
});

await T('V3-100 分步向导状态机（未改）', async () => {
  const m = load('V3-100', ['useWizard'], {
    require: (n) => (n === 'vue' ? {
      ref: (v) => ({ value: v }),
      computed: (fn) => ({ get value() { return fn(); } }),
    } : ext(n)),
  });
  const steps = [{ validate: async () => true }, { validate: async () => false }, { validate: async () => true }];
  const w = m.useWizard(steps);
  ok(w.isFirst.value === true && H.near(w.progress.value, 100 / 3), '初始第一步、进度按步数算');
  ok(await w.next() === true && w.current.value === 1, '校验通过才前进到下一步');
  ok(await w.next() === false && w.current.value === 1, '校验失败停在当前步');
  w.back();
  ok(w.direction.value === 'back' && w.current.value === 0, 'back 回退并标记方向');
});

await T('V3-110 十万行表格 shallowRef（未改）', async () => {
  const triggers = [];
  const m = load('V3-110', ['useBigTable'], {
    require: (n) => (n === 'vue' ? {
      shallowRef: (v) => ({ value: v, __isShallow: true }), triggerRef: (r) => triggers.push(r),
      triggerRef: (r) => triggers.push(r),
    } : ext(n)),
  });
  const t = m.useBigTable([{ id: 1, name: 'a', score: 3 }, { id: 2, name: 'b', score: 1 }]);
  ok(t.rows.__isShallow === true && triggers.length === 0, 'shallowRef 只追踪引用');
  t.updateRow(1, { score: 9 });
  ok(t.rows.value[0].score === 9 && triggers.length === 1, '不可变替换后手动 triggerRef 一次');
  t.addRow({ id: 3, name: 'c', score: 2 });
  ok(t.rows.value.length === 3 && triggers.length === 1, 'addRow 换引用天然触发，不再手动 trigger');
  t.sortBy('score');
  ok(t.rows.value[0].id === 2 && t.rows.value[2].id === 1, 'sortBy 按 key 排序');
});

await T('V3-118 SSR window 守卫（未改）', async () => {
  const m = load('V3-118', ['isServer', 'isClient', 'readLocalStorage', 'loadECharts'], {});
  ok(m.isServer === true && m.isClient === false, 'Node vm 无 window：isServer=true');
  ok(m.readLocalStorage('k') === null, '服务端读存储返回 null');
  ok(await m.loadECharts() === null, '服务端不加载重库');
});

await T('V3-119 Nuxt routeRules 渲染模式（修前 defineNuxtConfig 未定义）', async () => {
  const m = load('V3-119', [], {});
  const cfg = m.default;
  ok(cfg.routeRules['/'].prerender === true, '首页 prerender 构建期静态化');
  ok(cfg.routeRules['/products/**'].swr === 600, '商品页 SWR 缓存 600 秒');
  ok(cfg.routeRules['/admin/**'].ssr === false, '后台纯 CSR');
  ok(cfg.routeRules['/api/**'].cors === true, 'API 开启 CORS');
});

await T('V3-121 feature-first 目录（未改；export {} 按源码核对）', async () => {
  const code = block('V3-121').code;
  ok(code.includes('features/') && code.includes('index.ts') && code.includes('唯一允许被外部 import'), 'feature-first：index.ts 唯一出口');
  ok(code.includes('import { OrderTable } from "@/features/order"') && code.includes('禁止深挖内部'), '禁止深挖域内组件');
});

await T('V3-123 Vue3+TS 类型工具（未改；纯类型按源码核对）', async () => {
  const code = block('V3-123').code;
  ok(code.includes('ComponentProps<typeof MyTable>'), '复用组件 props 类型');
  ok(code.includes('ExtractEmits<T>') && code.includes('$emit: infer E'), '提取 emit 签名');
  ok(code.includes('RequiredProps<T>') && code.includes('[K in keyof T]-?'), '可选转必填');
  ok(code.includes('"onUpdate:modelValue"'), 'v-model 双绑约定类型');
});

await T('V3-124 unplugin 三件套（未改；EXT vite 按源码核对）', async () => {
  const code = block('V3-124').code;
  ok(code.includes('unplugin-auto-import') && code.includes('dts: "types/auto-imports.d.ts"'), 'AutoImport 生成类型声明');
  ok(code.includes('ElementPlusResolver()') && code.includes('dts: "types/components.d.ts"'), '组件按需 + 模板类型');
  ok(code.includes('@intlify/unplugin-vue-i18n') && code.includes('include: [/locales/]'), 'i18n 资源预编译');
});

await T('V3-125 Volar tsconfig（修前裸 JSON SYNTAX）', async () => {
  const m = load('V3-125', [], {});
  const cfg = m.default;
  ok(cfg.compilerOptions.strict === true && cfg.compilerOptions.moduleResolution === 'bundler', 'strict + bundler 解析');
  ok(cfg.vueCompilerOptions.target === 3.4 && cfg.vueCompilerOptions.strictTemplates === true, 'Volar 模板严格类型检查');
  ok(cfg.include.join() === 'src/**/*.ts,src/**/*.vue', 'include 覆盖 ts 与 vue');
});

await T('V3-126 DevTools Timeline（未改；EXT devtools-api 按源码核对）', async () => {
  const code = block('V3-126').code;
  ok(code.includes('setupDevtoolsPlugin') && code.includes('addTimelineLayer'), '注册 Timeline 层');
  ok(code.includes('trackOrderEvent') && code.includes('addTimelineEvent'), '业务事件打点接入时间线');
  ok(code.includes('color: 0x42b883'), '轨道配色');
});

await T('V3-127 VTU 组件测试（未改；EXT vitest 按源码核对）', async () => {
  const code = block('V3-127').code;
  ok(code.includes('mount(Counter') && code.includes('trigger("click")'), 'mount + trigger 点击');
  ok(code.includes('wrapper.emitted("change")?.[0]') && code.includes('toEqual([2])'), '断言事件 payload');
  ok(code.includes('slots: { default: "自定义标题" }'), '插槽测试');
  ok(code.includes('stubs: { ElDialog: true }'), '全局依赖 plugins / stubs 注入');
});

await T('V3-128 测试分层（未改；EXT playwright 按源码核对）', async () => {
  const code = block('V3-128').code;
  ok(code.includes('@playwright/test') && code.includes('toHaveURL'), 'Playwright E2E 覆盖关键路径');
  ok(code.includes('纯函数/校验规则 —— Vitest 单测') && code.includes('页面间联动、权限跳转 —— Playwright E2E'), '分层速查口径');
});

await T('V3-132 Vapor 编译产物（修前 $ref 未定义）', async () => {
  const m = load('V3-132', ['renderStandard', 'renderVapor'], {
    require: (n) => (n === 'vue' ? { createVNode: (t, p, c, f) => ({ t, c, f }), toDisplayString: String } : ext(n)),
  });
  const std = m.renderStandard();
  ok(std.t === 'span' && std.f === 1, '标准模式生成 VNode + TEXT patchFlag');
  const vapor = m.renderVapor();
  ok(vapor.firstChild.textContent === '0', 'Vapor 直接绑定文本节点，无 VNode');
});

await T('V3-141 手写 nextTick（未改）', async () => {
  const logs = [];
  const m = load('V3-141', ['queueJob', 'nextTick'], { console: { log: (...a) => logs.push(a[0]) } });
  await flush(5); // 卡片加载时已 queueJob(render)×3，先让首轮 flush 跑完
  const base = logs.length;
  ok(logs.slice(0, base).filter((x) => x && x.indexOf('渲染一次') === 0).length === 1, 'Set 去重：同帧三次入队只渲染一次');
  const job = () => logs.push('render1');
  m.queueJob(job); m.queueJob(job);
  await m.nextTick();
  ok(logs.slice(base).filter((x) => x === 'render1').length === 1, '再入队同一 job 两次仍只跑一次');
});

await T('V3-158 i18n 懒加载（未改；EXT vue-i18n 按源码核对）', async () => {
  const code = block('V3-158').code;
  ok(code.includes('fallbackLocale: ["zh-CN", "en"]'), '回退链');
  ok(code.includes('await import(`./${locale}.json`)') && code.includes('loaded.add(locale)'), '动态 import 分包 + 已加载集合');
  ok(code.includes('document.documentElement.lang = locale'), '同步 html lang');
});

await T('V3-204 computed 行为变化（修前 ref 未定义）', async () => {
  const m = load('V3-204', ['count', 'double', 'arr', 'sum'], {});
  ok(m.count.value === 0 && m.double.value === 0, 'ref/computed 基本读写');
  m.count.value = 5;
  ok(m.double.value === 10, 'computed 随依赖更新');
  ok(m.sum.value === 105, 'arr[0]=100 后 sum=100+2+3=105');
});

await T('V3-210 3.5 升级回归（修前 ref 未定义）', async () => {
  const m = load('V3-210', ['count', 'buggy', 'log'], {
    require: (n) => (n === 'vue' ? { nextTick: async () => {} } : ext(n)),
  });
  ok(m.log.length === 0, 'computed 懒执行：未读 value 时 getter 不跑');
  void m.buggy.value;
  ok(m.log.length === 1, '首次读取 value 触发 getter 一次');
  void m.buggy.value;
  ok(m.log.length === 2, '无缓存桩每次读都重算：getter 副作用重复执行（正是 3.5 要改的反模式）');
  m.count.value = 2;
  void m.buggy.value;
  ok(m.log.length === 3 && m.buggy.value === 4, '依赖变化后重算得 4');
});

await T('V3-220 Vapor 兼容边界（修前 createVNode 未定义）', async () => {
  const m = load('V3-220', ['Comp', 'vnode'], {});
  ok(typeof m.Comp === 'function' && m.Comp().tag === 'div', '渲染函数组件保持 VDOM');
  ok(m.vnode.Comp === 'Table', '第三方 patch vnode 写法在 Vapor 下无对应实例');
});

await T('V3-223 block tree 靶向更新（修前 instance 未定义）', async () => {
  const m = load('V3-223', ['render', 'instance'], {});
  const tree = m.render({ a: 1, c: 2 });
  ok(tree.children.length === 3 && tree.children[1].children === 'b', '三个子节点，静态 b 也生成 vnode');
  ok(Array.isArray(m.instance.dynamicChildren) && m.instance.dynamicChildren.length === 2, 'dynamicChildren 只收集动态节点');
});

await T('V3-227 指令编译产物（修前 createVNode/TDZ；同名卡按路径读源码）', async () => {
  const fs = require('fs');
  const p = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/02-框架与业务/V3-227-自定义指令的编译产物与生命周期钩子触发时机.md';
  const code = fs.readFileSync(p, 'utf8');
  const iPerm = code.indexOf('const Permission =');
  const iCall = code.indexOf('createVNode("button"');
  ok(iPerm > 0 && iCall > 0 && iPerm < iCall, 'Permission 声明移到 createVNode 调用之前（修前顺序颠倒会 TDZ）');
  ok(code.includes('hasRole(value)') && code.includes('toggle(el, hasRole(value))'), 'mounted 校验 / updated 切换');
});

H.done(20);
})();
