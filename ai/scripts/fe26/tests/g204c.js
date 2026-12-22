// g204 行为断言 C 段：TST 3 张 + WCN 3 张 + VIZ 4 张（含 2 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g204c.js
const H = require('../lib/hooks.js');
const { ok, T, load, textOf, tick } = H;
const ext = (t) => (n) => { if (n in t) return t[n]; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };

(async () => {
await T('TST-020 test.each：数组表按位置传参、模板字符串表格按参数名', async () => {
  const ran = []; const money = []; const meta = {}; const pairs = [];
  const expect = (v) => ({ toBe: (e) => { pairs.push([v, e]); } });   // 只记录，不比对（formatMoney 是替身）
  const it = (name, fn) => { ran.push(name); return fn && fn(); };
  it.each = (table, ...vals) => (name, fn) => {
    if (Array.isArray(table[0])) { table.forEach((row) => { ran.push(name); return fn(...row); }); return; }
    // 模板字符串表格：字符串片段与插值交替出现，换行表示上一行结束
    const rows = []; let row = [];
    const flush = () => { if (row.length) { rows.push(row); row = []; } };
    table.forEach((s, i) => { s.split('\n').forEach((_, li) => { if (li > 0) flush(); }); if (i < vals.length) row.push(vals[i]); });
    flush();
    meta.header = table[0].split('\n').map((s) => s.trim()).filter(Boolean)[0].split('|').map((s) => s.trim());
    rows.forEach((r) => { ran.push(name); return fn(Object.fromEntries(meta.header.map((k, i) => [k, r[i]]))); });
  };
  load('TST-020', [], { require: ext({ vitest: { describe: (n, fn) => fn(), it, expect }, './money': { formatMoney: (n) => { money.push(n); return '¥' + n; } } }) });
  ok(ran.length === 7 && money.join() === '0,1234.5,-20,1234567.891,NaN,0,-20', '数组表 5 行 + 模板字符串表格 2 行都执行');
  ok(ran.slice(0, 5).every((n) => n === '%s: %f -> %s') && ran.slice(5).every((n) => n === '$name: $input -> $expected'), '数组表用 %s 占位命名，模板表格用 $name 取参数名');
  ok(meta.header.join() === 'name,input,expected', '模板表格首行是参数名（修前注释说首行是参数名，用的却是数组表）');
});

await T('TST-079 jest-dom：非受控 checkbox / 断言链', async () => {
  const matchers = []; const renders = []; const roleLog = []; const ids = [];
  const target = (neg) => ({
    toBeDisabled: () => matchers.push('toBeDisabled'),
    toBeChecked: () => matchers.push('toBeChecked'),
    toHaveAttribute: (...a) => matchers.push((neg ? 'not.' : '') + 'toHaveAttribute(' + a.join() + ')'),
    toBeInTheDocument: () => matchers.push((neg ? 'not.' : '') + 'toBeInTheDocument'),
    toBeVisible: () => matchers.push((neg ? 'not.' : '') + 'toBeVisible'),
    get not() { return target(true); },
  });
  const screen = { getByRole: (role, opts) => { roleLog.push([role, opts.name]); return 'checkbox-el'; }, getByTestId: (id) => { ids.push(id); return 'hidden-el'; } };
  load('TST-079', [], { require: ext({ '@testing-library/jest-dom/vitest': {}, '@testing-library/react': { render: (el) => renders.push(el), screen } }), expect: (v) => target(false) });
  ok(renders.length === 2 && renders[0].type === 'input' && renders[0].props.defaultChecked === true && !('checked' in renders[0].props) && renders[0].props.disabled === true, '非受控 checkbox（不触发「受控却没有 onChange」的警告）');
  ok(matchers.join(' | ') === 'toBeDisabled | toBeChecked | toHaveAttribute(type,checkbox) | toBeInTheDocument | not.toBeVisible', '断言链按顺序执行');
  ok(roleLog[0][0] === 'checkbox' && roleLog[0][1] === '同意协议' && ids[0] === 'hidden', 'role + name 查询');
  const { policy } = load('TST-090', ['policy'], {});
  ok(policy.test.length === 5 && policy.skip.length === 4 && policy.tool.assert === 'jest-dom', 'TST-090（核对无误）：速查表');
});

await T('WCN-064 effect 批处理：微任务里统一 flush / Set 去重 / 注册序', async () => {
  const TAIL = "module.exports = { batch, schedule, flush, createSignal, effect, getRuns: () => runs };";
  const m = load('WCN-064', [], {}, TAIL);
  ok(m.getRuns() === 1, '首次同步执行一次');
  await tick();
  ok(m.getRuns() === 2, '一次 batch 里写 3 个 signal：effect 只多跑 1 次（不是 3 次）');
  const order = [];
  const s = m.createSignal(0); const t = m.createSignal(0);
  m.effect(() => { order.push('e1'); }, [s]);
  m.effect(() => { order.push('e2'); }, [s, t]);
  ok(order.join() === 'e1,e2', '注册时各执行一次');
  order.length = 0;
  s.value = 1; s.value = 2; t.value = 1;
  ok(order.length === 0, '写入不立即执行');
  await tick();
  ok(order.join() === 'e1,e2', '微任务里按注册序（近似拓扑序）各跑一次，Set 去重');
  let selfRuns = 0;
  const x = m.createSignal(0);
  m.effect(() => { selfRuns++; if (selfRuns < 4) x.value += 1; }, [x]);
  await tick();
  ok(selfRuns === 4, 'effect 内写自己的依赖：进入下一批，不会同步无限递归');
  const y = m.createSignal(0); let yRuns = 0;
  m.effect(() => { yRuns++; }, [y]);
  await m.batch(async () => { y.value = 1; await new Promise((r) => setTimeout(r, 5)); y.value = 2; });
  ok(yRuns === 2, '显式 batch 跨 await：多段写入合并成一次 flush');
  const z = m.createSignal(0); let zRuns = 0;
  m.effect(() => { zRuns++; }, [z]);
  z.value = 1; z.value = 2; z.value = 3;
  await tick();
  ok(zRuns === 2, '不写 batch 也自动批处理：3 次写入只多跑 1 次');
});

await T('WCN-166 AcmeSwitch：重复接入不重复 attachShadow / 表单值同步 / change 事件', async () => {
  let defined; let shadowCalls = 0; const events = [];
  class HTMLElement {
    constructor() { this.values = []; this._input = { checked: false, listeners: {}, addEventListener: (t, fn) => { (this._input.listeners[t] ||= []).push(fn); } }; this._shadow = null; }
    attachInternals() { return { setFormValue: (v) => this.values.push(v) }; }
    attachShadow() { shadowCalls++; this._shadow = { innerHTML: '', querySelector: () => this._input }; return this._shadow; }
    get shadowRoot() { return this._shadow; }
    dispatchEvent(e) { events.push(e); return true; }
  }
  class CustomEvent { constructor(type, opts) { this.type = type; Object.assign(this, opts); } }
  load('WCN-166', [], { HTMLElement, CustomEvent, customElements: { define: (tag, cls) => { defined = [tag, cls]; } } });
  const [tag, Cls] = defined;
  ok(tag === 'acme-switch' && Cls.formAssociated === true, 'form-associated 自定义元素');
  const el = new Cls();
  el.connectedCallback();
  el.connectedCallback();                       // 移走再插回
  ok(shadowCalls === 1, '重复 connectedCallback 不再 attachShadow（修前第二次接入会抛错）');
  const input = el.shadowRoot.querySelector('input');
  ok(el.values.join() === ',' && el.values.length === 2, '首次接入：未勾选 → 表单值 null');
  input.checked = true;
  input.listeners.change[0]();
  ok(el.values.at(-1) === 'on' && events.length === 1 && events[0].type === 'acme-switch-change' && events[0].bubbles === true && events[0].composed === true && events[0].detail.checked === true, 'change：同步表单值并派发可穿透 shadow 的事件');
  input.checked = false;
  input.listeners.change[0]();
  ok(el.values.at(-1) === null && events[1].detail.checked === false, '取消勾选：表单值重置为 null');
});

await T('WCN-703 atomicPublish（核对无误）：预检不过不发布 / 半发布回滚', async () => {
  const mk = (dryOk, failAt) => {
    const log = [];
    const { atomicPublish } = load('WCN-703', ['atomicPublish'], {
      topoSort: (p) => p.slice(), dryRun: async (p) => { log.push('dry:' + p.name); return dryOk; },
      publish: async (p) => { log.push('pub:' + p.name); if (p.name === failAt) throw new Error('npm ' + failAt); },
      deprecate: async (n) => { log.push('dep:' + n); },
      console: { log: () => {} },
    });
    return { atomicPublish, log };
  };
  const pkgs = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
  const e1 = mk(true);
  await e1.atomicPublish(pkgs);
  ok(e1.log.join() === 'dry:a,dry:b,dry:c,pub:a,pub:b,pub:c', '两阶段：全量预检通过才发布');
  const e2 = mk(false);
  ok((await H.throws(() => e2.atomicPublish(pkgs))).includes('预检失败: a') && !e2.log.some((l) => l.startsWith('pub:')), '预检失败：不进入发布阶段');
  const e3 = mk(true, 'c');
  ok((await H.throws(() => e3.atomicPublish(pkgs))).includes('npm c') && e3.log.slice(-2).join() === 'dep:b,dep:a', '半发布：已发布的包逆序标记 deprecated');
});

await T('VIZ-211 视锥剔除：6 个平面齐全 / WebGPU 与 OpenGL 两种裁剪空间', async () => {
  const m = load('VIZ-211', ['frustumCull', 'extractFrustumPlanes', 'boxIntersectsPlaneSide'], {});
  // 列主序透视矩阵（fovy 90°、near 1、far 101），先按 OpenGL 式 z ∈ [-1,1]
  const P = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.02, -1, 0, 0, -2.02, 0];
  const gl = m.extractFrustumPlanes(P, { zRange01: false });
  ok(gl.length === 6 && gl.every((p) => Math.abs(Math.hypot(p[0], p[1], p[2]) - 1) < 1e-9), '6 个平面且已归一化（修前只提取了 left / right）');
  const inside = (planes, [x, y, z], s = 0.01) => planes.every((p) => m.boxIntersectsPlaneSide({ min: { x: x - s, y: y - s, z: z - s }, max: { x: x + s, y: y + s, z: z + s } }, p));
  ok(inside(gl, [0, 0, -5]), '视锥内的点在 6 个平面的正侧');
  ok(!inside(gl, [0, 0, -0.5]) && inside(gl, [0, 0, -1.5]), 'near 平面：z = -1');
  ok(!inside(gl, [0, 0, -200]) && inside(gl, [0, 0, -90]), 'far 平面：z = -101');
  ok(!inside(gl, [-10, 0, -5]) && !inside(gl, [10, 0, -5]) && inside(gl, [-4, 0, -5]), 'left / right 平面');
  ok(!inside(gl, [0, 10, -5]) && !inside(gl, [0, -10, -5]) && inside(gl, [0, 4, -5]), 'top / bottom 平面');
  // WebGPU 式 z ∈ [0,1] 的投影矩阵
  const Z = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.01, -1, 0, 0, -1.01, 0];
  const gpu = m.extractFrustumPlanes(Z);
  ok(!inside(gpu, [0, 0, -0.5]) && inside(gpu, [0, 0, -1.5]) && !inside(gpu, [0, 0, -200]), 'WebGPU 裁剪空间：near = 第 2 行，far 仍成立');
  const obj = (x, y, z) => ({ boundingBoxWorld: () => ({ min: { x: x - 1, y: y - 1, z: z - 1 }, max: { x: x + 1, y: y + 1, z: z + 1 } }) });
  const kept = m.frustumCull([obj(0, 0, -5), obj(0, 100, -5), obj(0, 0, -300), obj(3, 0, -4)], { matrixVP: Z });
  ok(kept.length === 2 && kept[0] !== kept[1], 'frustumCull：视锥外的对象被剔除');
});

await T('VIZ-213 GPUResourceRegistry：登记 / 批量销毁 / 泄漏对账', async () => {
  const device = { createBuffer: () => ({ destroyed: 0, destroy() { this.destroyed++; } }) };
  const { GPUResourceRegistry } = load('VIZ-213', ['GPUResourceRegistry'], {});
  const reg = new GPUResourceRegistry(device);
  const a = reg.createBuffer({ size: 1 }, 'sceneA'); const b = reg.createBuffer({ size: 2 }, 'sceneA'); const c = reg.createBuffer({ size: 3 }, 'sceneB');
  ok(JSON.stringify(reg.leakCheck()) === '{"live":3,"byOwner":{"sceneA":2,"sceneB":1}}', '按 owner 对账（修前 groupBy 未定义）');
  reg.destroy(a); reg.destroy(a);
  ok(a.destroyed === 1 && reg.live.size === 2, '重复 destroy 只销毁一次');
  reg.destroyByOwner('sceneA');
  ok(b.destroyed === 1 && c.destroyed === 0 && reg.leakCheck().live === 1, '场景卸载：只销毁该 owner 的资源');
  ok(typeof reg.live.get(c).stack === 'string', '登记时留了创建栈，泄漏可溯源');
});

await T('VIZ-222 Octree：跨界对象不无限递归 / 分裂后查询完整', async () => {
  const m = load('VIZ-222', ['Octree', 'subdivide', 'contains', 'intersects'], {});
  const box = (x, y, z, s = 0.5) => ({ min: [x - s, y - s, z - s], max: [x + s, y + s, z + s] });
  const root = { min: [0, 0, 0], max: [100, 100, 100] };
  const t = new m.Octree(root, { maxPer: 2, depth: 8 });
  t.insert({ id: 'huge', bounds: { min: [10, 10, 10], max: [90, 90, 90] } });
  t.insert({ id: 'p1', bounds: box(5, 5, 5) });
  t.insert({ id: 'p2', bounds: box(95, 95, 95, 0.1) });
  t.insert({ id: 'p3', bounds: box(6, 5, 5) });
  ok(t.children !== null && t.objects.some((o) => o.id === 'huge'), '分裂后跨界对象留在本层（修前对自己再次 insert，无限递归）');
  ok(t.query(root).map((o) => o.id).sort().join() === 'huge,p1,p2,p3', '查询不丢对象');
  const u = new m.Octree(root, { maxPer: 2, depth: 8 });
  u.insert({ id: 'a', bounds: box(20, 20, 20) });
  u.insert({ id: 'span', bounds: { min: [40, 40, 40], max: [60, 60, 60] } });
  u.insert({ id: 'b', bounds: box(80, 80, 80) });
  ok(u.objects.some((o) => o.id === 'span') && u.query(root).length === 3, 'split 时遇到的跨界对象被安全留在本层');
  const v = new m.Octree(root, { maxPer: 2, depth: 2 });
  for (let i = 0; i < 20; i++) v.insert({ id: i, bounds: box(3, 3, 3, 0.01) });
  ok(v.query(root).length === 20, '深度用完就不再分裂');
  const subs = m.subdivide(root);
  ok(subs.length === 8 && m.contains(subs[7], box(75, 75, 75, 10)) && !m.contains(subs[0], box(75, 75, 75, 10)), '八分：3 个二进制位枚举 8 个子盒');
  ok(m.intersects(root, box(50, 50, 50, 1)) && !m.intersects(subs[0], box(75, 75, 75, 1)), 'contains / intersects');
  ok(new m.Octree(root).query({ min: [200, 200, 200], max: [300, 300, 300] }).length === 0, '不相交区域剪枝返回空');
});

await T('VIZ-224 LODGroup：近处用高档 / 阈值带滞后防抖', async () => {
  const { LODGroup, distance } = load('VIZ-224', ['LODGroup', 'distance'], {});
  const levels = () => [
    { distance: 0, object: { name: 'high', visible: true } },
    { distance: 50, object: { name: 'mid', visible: true } },
    { distance: 200, object: { name: 'low', visible: true } },
  ];
  const vis = () => ls.map((l) => l.object.visible).join();
  const ls = levels();
  const lod = new LODGroup(ls);
  const cam = [0, 0, 0];
  ok(lod.update(cam, [300, 0, 0]) === 0 && ls[0].object.name === 'low', '300m 远：简化档（levels 自动按距离降序）');
  ok(lod.update(cam, [0, 0, -100]) === 1 && vis() === 'false,true,false', '100m：中档');
  ok(lod.update(cam, [10, 0, 0]) === 2 && vis() === 'false,false,true', '10m 近：全细节（修前比较方向反了，近处拿到最简档）');
  lod.update(cam, [0, 0, -100]);
  ok(lod.update(cam, [49, 0, 0]) === 1 && lod.update(cam, [51, 0, 0]) === 1, '当前档阈值 ±10% 内不切换');
  ok(lod.update(cam, [44, 0, 0]) === 2, '出了滞后带才切到近档');
  ok(lod.update(cam, [55, 0, 0]) === 1, '从近档回到中档：近档阈值是 0，不参与滞后也不除零');
  ok(distance([0, 0, 0], [3, 4, 0]) === 5, 'distance');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(9);
})();
