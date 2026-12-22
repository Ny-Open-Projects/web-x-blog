// g206 行为断言 A 段：VIZ 26 张（16 张改动 + 10 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g206a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const ext = (t) => (n) => { if (n in t) return t[n]; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));

(async () => {
await T('VIZ-317 ChartFactory：按需加载 / 未知类型与原型键都报 unknown-type', async () => {
  const required = [];
  const chart = (tag) => ({ Chart: class { constructor(el, option) { this.tag = tag; this.el = el; this.option = option; } } });
  const { ChartFactory } = load('VIZ-317', ['ChartFactory'], { import: (n) => { required.push(n); return Promise.resolve(chart(n)); } });
  const inst = await ChartFactory.create('line', '#el', { x: 1 });
  ok(inst.tag === './charts/line' && inst.el === '#el' && inst.option.x === 1 && required.length === 1, '按类型动态 import');
  for (const type of ['pie', 'constructor', 'toString', '__proto__']) {
    let err = '';
    try { await ChartFactory.create(type, '#el', {}); } catch (e) { err = e.message; }
    ok(err === `unknown-type: ${type}`, `未知类型 ${type} → unknown-type（修前原型键会被当成加载器）`);
  }
  ok(required.length === 1, '未知类型不发请求');
});

await T('VIZ-318 generateDocs：必填 / @default / 类型与说明转义 / 缺接口报错', async () => {
  let props = []; let entry = '';
  const mkProp = (o) => ({
    getName: () => o.name, getTypeNode: () => (o.typeNode ? { getText: () => o.typeNode } : null), getType: () => ({ getText: () => o.inferred ?? 'any' }),
    hasQuestionToken: () => !!o.optional, getInitializer: () => undefined,
    getJsDocs: () => (o.docs ?? []).map((d) => ({ getDescription: () => d.desc, getTags: () => (d.tags ?? []).map((t) => ({ getTagName: () => t[0], getComment: () => t[1] })) })),
  });
  class Project { constructor(o) { this.o = o; } addSourceFileAtPath(f) { entry = f; return { getInterface: (n) => (n === 'ChartProps' && props.length ? { getProperties: () => props } : undefined) }; } }
  const { generateDocs } = load('VIZ-318', ['generateDocs'], { require: ext({ 'ts-morph': { Project } }) });
  props = [
    mkProp({ name: 'data', typeNode: 'number[]', docs: [{ desc: '数据源\n第二行 | 带竖线', tags: [['default', '[]']] }] }),
    mkProp({ name: 'size', typeNode: "'sm' | 'lg'", optional: true, docs: [{ desc: '尺寸', tags: [['default', [{ text: "'sm'" }]]] }] }),
    mkProp({ name: 'smooth', docs: [{ desc: '平滑' }] }),
    mkProp({ name: 'autoFit' }),
  ];
  const doc = generateDocs('src/Chart.ts');
  ok(entry === 'src/Chart.ts' && doc.startsWith('## ChartProps\n\n| 属性 | 类型 | 必填 | 默认 | 说明 |\n|---|---|---|---|---|\n| data |'), '入口文件与表头');
  ok(doc.includes('| data | `number[]` | ✓ | [] | 数据源 第二行 \\| 带竖线 |'), '必填 ✓；@default 取到默认值；说明压成一行并转义竖线');
  ok(doc.includes("| size | `'sm' \\| 'lg'` |  | 'sm' | 尺寸 |"), '可选留空；联合类型里的竖线转义；数组形态的 @default 也能读');
  ok(doc.includes('| smooth | `any` | ✓ | — | 平滑 |') && doc.includes('| autoFit | `any` | ✓ | — |  |'), '没有 @default 才是 —；没有 JSDoc、没写类型标注都不抛错');
  props = [];
  ok((await H.throws(() => generateDocs('x.ts'))).includes('没有 ChartProps 接口'), '找不到接口：明确报错（修前直接 TypeError）');
});

await T('VIZ-320 VizPermission（核对无误）：图表级 / 行级 / 字段级三层', async () => {
  let allow = true;
  const authz = { can: async () => allow, getRowScope: async (u, c) => ({ owner: u.id, chart: c }), getFieldMask: async () => ['phone', 'id_card'] };
  const { VizPermission } = load('VIZ-320', ['VizPermission'], { authz });
  const p = new VizPermission();
  allow = false;
  ok(JSON.stringify(await p.resolveChart('c1', { id: 'u1', roles: ['viewer'] })) === '{"visible":false}', '没有图表权限：不可见');
  allow = true;
  const r = await p.resolveChart('c1', { id: 'u1', roles: ['viewer'] });
  ok(r.visible === true && r.rowFilter.owner === 'u1' && r.fieldMask.join() === 'phone,id_card', '行级过滤与字段掩码由服务端裁决');
  ok(JSON.stringify(p.applyFieldMask([{ id: 1, phone: '1', city: 'bj' }], r.fieldMask)) === '[{"id":1,"city":"bj"}]', '按掩码裁剪列');
});

await T('VIZ-322 ChartQueryCache：指纹含权限 / 记录 datasetId / 主动失效只清对应数据集', async () => {
  let now = 1_000_000; const calls = [];
  const { ChartQueryCache } = load('VIZ-322', ['ChartQueryCache'], { hashStr: (s) => s, db: { query: async (sql) => { calls.push(sql); return 'rows:' + sql; } }, Date: { now: () => now } });
  const c = new ChartQueryCache({ ttl: 1000 });
  const a = await c.query('select 1', [], { uid: 'u1' }, 'orders');
  const a2 = await c.query('select 1', [], { uid: 'u1' }, 'orders');
  ok(a === 'rows:select 1' && a2 === a && calls.length === 1, 'TTL 内命中');
  await c.query('select 1', [], { uid: 'u2' }, 'orders');
  await c.query('select 1', [], { uid: 'u1' }, 'users');
  ok(calls.length === 3, '行级权限范围不同、数据集不同：各自一份缓存（修前指纹里的 datasetId 缺省，会串）');
  c.invalidateDataset('orders');
  await c.query('select 1', [], { uid: 'u1' }, 'orders');
  ok(calls.length === 4, '数据集变更 → 该数据集的缓存被清掉');
  await c.query('select 1', [], { uid: 'u1' }, 'users');
  ok(calls.length === 4, '别的数据集不受影响（修前条目从不记 datasetId，主动失效什么都清不掉）');
  now += 5000;
  await c.query('select 1', [], { uid: 'u1' }, 'users');
  ok(calls.length === 5, '被动 TTL：过期重查');
});

await T('VIZ-334 可视化平台清单（核对无误）', async () => {
  const c = load('VIZ-334', ['vizFinalChecklist'], {}).vizFinalChecklist;
  ok(['data', 'render', 'interaction', 'governance'].every((k) => c[k].length === 5) && Object.keys(c.acceptance).length === 4, '四层各 5 项 + 四条验收');
});

await T('VIZ-339 四元数（核对无误）：半角 / slerp 最短路径 / q 与 -q 同旋转', async () => {
  const m = load('VIZ-339', ['quatFromAxisAngle', 'slerp'], {});
  const q = m.quatFromAxisAngle([0, 0, 1], 90);
  ok(near(q[0], Math.SQRT1_2) && near(q[3], Math.SQRT1_2) && q[1] === 0 && q[2] === 0, '绕 z 轴 90°：半角 45°');
  const nq = m.quatFromAxisAngle([0, 0, 5], 90);
  ok(near(nq[3], Math.SQRT1_2), '轴自动归一化');
  const rot = (qq, v) => { const [w, x, y, z] = qq; const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + (y * t[2] - z * t[1]), v[1] + w * t[1] + (z * t[0] - x * t[2]), v[2] + w * t[2] + (x * t[1] - y * t[0])]; };
  const up = [1, 0, 0];
  ok(rot(q, up).every((v, i) => near(v, [0, 1, 0][i])) && rot(q.map((v) => -v), up).every((v, i) => near(v, [0, 1, 0][i])), 'q 与 -q 把 x 轴都转到 y 轴');
  const q2 = m.quatFromAxisAngle([0, 0, 1], 180);
  const mid = m.slerp(q, q2, 0.5);
  ok(near(Math.hypot(...mid), 1) && rot(mid, up).every((v, i) => near(v, [Math.cos(Math.PI * 0.75), Math.sin(Math.PI * 0.75), 0][i])), 'slerp 中点仍是 135° 的旋转');
  ok(m.slerp(q, q2, 0).every((v, i) => near(v, q[i])) && m.slerp(q, q2, 1).every((v, i) => near(v, q2[i])), 'slerp 端点');
  const same = m.slerp(q, q2.map((v) => -v), 0.5);
  ok(rot(same, up).every((v, i) => near(v, rot(mid, up)[i])), 'dot < 0 时翻转：走最短路径');
});

await T('VIZ-341 lookAt：正交基 / 退化（worldUp 与 forward 平行）有 fallback', async () => {
  const { lookAt } = load('VIZ-341', ['lookAt'], {});
  const xf = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
  const ident = lookAt([0, 0, 5], [0, 0, 0]);
  ok(ident.join() === '1,0,0,0,0,1,0,0,0,0,1,0,0,0,-5,1', '相机在 +z 看原点：单位旋转 + 平移 -5');
  const eye = [3, 4, 5], target = [1, 1, 1];
  const m = lookAt(eye, target);
  ok(xf(m, eye).every((v) => near(v, 0)) && near(xf(m, target)[2], -Math.hypot(2, 3, 4)), '相机落在原点，目标在正前方的 -z 上');
  const col = (c) => [m[c], m[4 + c], m[8 + c]];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  ok(near(Math.hypot(...col(0)), 1) && near(Math.hypot(...col(1)), 1) && near(Math.hypot(...col(2)), 1) && near(dot3(col(0), col(1)), 0) && near(dot3(col(0), col(2)), 0) && near(dot3(col(1), col(2)), 0), '三个基向量单位正交');
  ok(col(2).every((v, i) => near(v, [2, 3, 4][i] / Math.hypot(2, 3, 4))), 'forward 与 eye - target 同向');
  ok(near(dot3(col(1), [0, 1, 0]), Math.sqrt(20 / 29)), 'up 尽量贴近 worldUp');
  const deg = lookAt([0, 1, 0], [0, 0, 0]);
  ok(deg.join() === '0,1,0,0,0,0,1,0,1,0,0,0,0,0,-1,1', '从正上方俯视：worldUp 与 forward 平行，换 x 轴来叉，基向量有效（修前退化检测永远不触发）');
  const down = lookAt([0, -2, 0], [0, 0, 0]);
  ok(down.every(Number.isFinite) && near(Math.hypot(down[0], down[1], down[2]), 1) && near(down[14], -2), '从正下方仰视同样有效');
});

await T('VIZ-344 rayAABB：前方命中 / 起点在盒内 / 盒子在身后不算命中', async () => {
  const m = load('VIZ-344', ['rayAABB', 'aabbUnion'], {});
  const box = [-1, -1, -1], far = [1, 1, 1];
  ok(near(m.rayAABB([0, 0, 5], [0, 0, -1], box, far).t, 4), '前方命中：进入点 t = 4');
  ok(near(m.rayAABB([0, 0, 0], [0, 0, -1], box, far).t, 1), '起点在盒内：给离开点');
  ok(m.rayAABB([0, 0, 5], [0, 0, 1], box, far) === null, '盒子整段在射线反方向：null（修前返回负 t）');
  ok(m.rayAABB([1, 0, 0], [1, 0, 0], box, far) === null, '起点在盒面上、朝外走：null（不算零距离命中）');
  ok(near(m.rayAABB([1, 0, 0], [-1, 0, 0], box, far).t, 0), '起点在盒面上、朝里走：t = 0');
  ok(m.rayAABB([0, 2, 0], [1, 0, 0], box, far) === null && m.rayAABB([0, 2, 0], [0, 0, -1], box, far) === null, '平行在盒外、错开都不相交');
  ok(m.rayAABB([0, 0, -5], [0, 0, -1], box, far) === null, '背对盒子');
  ok(JSON.stringify(m.aabbUnion([{ min: [0, 0, 0], max: [1, 1, 1] }, { min: [-1, 2, 0], max: [0.5, 3, 4] }])) === '{"min":[-1,0,0],"max":[1,3,4]}', 'aabbUnion');
});

await T('VIZ-345 de Casteljau / 弧长表：端点 / 二分插值 / s 越界钳制', async () => {
  const m = load('VIZ-345', ['deCasteljau', 'arcTable', 'byArcLength'], {});
  const pts = [[0, 0], [1, 0], [10, 0]];
  ok(m.deCasteljau(pts, 0).join() === '0,0' && m.deCasteljau(pts, 1).join() === '10,0' && near(m.deCasteljau(pts, 0.5)[0], 3), 't=0 在首个控制点、t=1 在末个控制点、中点 x = 3（修前方向反了：t=0 落在末点）');
  const cubic = [[0, 0], [0, 1], [1, 1], [1, 0]];
  ok(near(m.deCasteljau(cubic, 0.5)[0], 0.5) && near(m.deCasteljau(cubic, 0.5)[1], 0.75) && near(m.deCasteljau(cubic, 0.25)[0], 0.15625) && near(m.deCasteljau(cubic, 0.25)[1], 0.5625), '三次贝塞尔：中点与 1/4 处');
  const tab = m.arcTable(pts, 1000);
  ok(near(tab.total, 10, 1e-6) && tab.table.length === 1001, '弧长表：直线长度 = 10');
  const t = m.byArcLength(tab, 0.5);
  ok(near(t, 0.67539, 2e-3), `半程弧长对应的 t ≈ 0.675（实际 ${t.toFixed(5)}）`);
  ok(m.byArcLength(tab, 0) === 0 && m.byArcLength(tab, 1) === 1 && m.byArcLength(tab, 1.5) === 1 && m.byArcLength(tab, -1) === 0, '端点与越界钳制');
  let mono = true; let prev = -1;
  for (let i = 0; i <= 100; i++) { const v = m.byArcLength(tab, i / 100); if (v < prev - 1e-12) mono = false; prev = v; }
  ok(mono, 't 随弧长单调');
  ok(near(m.deCasteljau(pts, m.byArcLength(tab, 0.5))[0], 5, 1e-4), '匀速取点：半程弧长对应的点离起点约 5');
});

await T('VIZ-346 Catmull-Rom：过控制点 / 每段固定 10 个采样', async () => {
  const m = load('VIZ-346', ['catmullRom', 'smoothPath'], {});
  const p = [[0, 0], [1, 1], [2, 0], [3, 1]];
  ok(m.catmullRom(p[0], p[1], p[2], p[3], 0).join() === '1,1' && m.catmullRom(p[0], p[1], p[2], p[3], 1).join() === '2,0', '段两端过 p1、p2');
  const path = m.smoothPath(p);
  ok(path.length === 31, '3 段 × 10 个采样 + 终点 = 31（修前 t += 0.1 累加每段跑 11 次，t≈1 的末点与下一段起点重复）');
  ok(path[0].join() === '0,0' && path[10].join() === '1,1' && path[20].join() === '2,0' && path[30].join() === '3,1' && path[30].length === 2 && path.at(-1).join() === '3,1', '折线经过每个控制点，终点只出现一次');
  ok(new Set(path.map((q) => q.join())).size === 31, '没有重复点');
  ok(m.smoothPath([[5, 5]]).length === 1, '只有一个点');
});

await T('VIZ-348 法线矩阵（核对无误）：逆转置保持正交', async () => {
  const m = load('VIZ-348', ['normalMatrix', 'invert3', 'transpose3'], {});
  const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
  const Mr = [[2 * c, -2 * s, 0], [s, c, 0], [0, 0, 0.5]];                 // 行主序：非均匀缩放 × 绕 z 旋转
  const toCol = (M) => [M[0][0], M[1][0], M[2][0], 0, M[0][1], M[1][1], M[2][1], 0, M[0][2], M[1][2], M[2][2], 0, 0, 0, 0, 1];
  const fromCol = (n) => [[n[0], n[3], n[6]], [n[1], n[4], n[7]], [n[2], n[5], n[8]]];
  const N = fromCol(m.normalMatrix(toCol(Mr)));
  const mul = (M, v) => M.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const n = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
  const t1 = [1 / Math.SQRT2, -1 / Math.SQRT2, 0], t2 = [1 / Math.sqrt(6), 1 / Math.sqrt(6), -2 / Math.sqrt(6)];
  const ts = [t1, t2, t1.map((v, i) => Math.cos(0.7) * v + Math.sin(0.7) * t2[i])];
  ok(ts.every((t) => near(mul(Mr, t).reduce((acc, v, i) => acc + v * mul(N, n)[i], 0), 0)), '切线经 Model、法线经逆转置后仍然垂直');
  ok(m.normalMatrix([2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]).join() === '0.5,0,0,0,0.5,0,0,0,0.5', '均匀缩放：法线矩阵 = 1/s');
  ok(m.invert3([2, 1, 0, 1, 3, 0, 0, 0, 1]).map((v, i) => near(v, [0.6, -0.2, 0, -0.2, 0.4, 0, 0, 0, 1][i])).every(Boolean) && m.transpose3([1, 2, 3, 4, 5, 6, 7, 8, 9]).join() === '1,4,7,2,5,8,3,6,9', 'invert3 / transpose3');
});

await T('VIZ-354 值噪声 + FBM（核对无误）', async () => {
  const m = load('VIZ-354', ['hash2', 'valueNoise', 'fbm'], {});
  ok(m.hash2(3, 7) >= 0 && m.hash2(3, 7) < 1 && m.hash2(3, 7) === m.hash2(3, 7), 'hash2 落在 [0, 1) 且确定');
  let inRange = true;
  for (let i = 0; i < 400; i++) { const v = m.valueNoise(i / 25, i / 40); if (!(v >= 0 && v < 1)) inRange = false; }
  ok(inRange && m.valueNoise(2, 3) === m.hash2(2, 3), '值噪声落在 [0, 1)，整点处等于格点值');
  ok(m.fbm(1.5, 2.5) === m.fbm(1.5, 2.5) && m.fbm(1.5, 2.5, 6) > m.fbm(1.5, 2.5, 1), 'FBM 确定，倍频越多细节越多');
});

await T('VIZ-357 光栅化：顺时针、逆时针绕序结果一致 / 重心坐标 / 退化三角形', async () => {
  const { rasterizeTri } = load('VIZ-357', ['rasterizeTri'], {});
  const run = (a, b, c) => { const px = new Map(); rasterizeTri(a, b, c, (x, y, w) => px.set(x + ',' + y, w)); return px; };
  const ccw = run([0, 0], [4, 0], [0, 4]);
  const cw = run([0, 0], [0, 4], [4, 0]);
  ok(ccw.size > 0 && ccw.size === cw.size && [...ccw.keys()].every((k) => cw.has(k)), '两种绕序覆盖同一批像素（修前顺时针会把包围盒里三角形以外的像素全填上）');
  ok([...ccw.keys()].every((k) => { const a = ccw.get(k), b = cw.get(k); return near(a[0], b[0]) && near(a[1], b[2]) && near(a[2], b[1]); }), '逆时针 (A,B,C) 与顺时针 (A,C,B) 的重心坐标按顶点对应');
  const c = ccw.get('1,1');
  ok(c && c.every((v, i) => near(v, [0.25, 0.375, 0.375][i])), '像素中心 (1.5, 1.5) 的重心坐标');
  ok([...ccw.values()].every((w) => near(w[0] + w[1] + w[2], 1)), '重心坐标和为 1');
  ok(!ccw.has('3,3') && ccw.has('3,0') && ccw.has('0,3'), '斜边外的像素不填，两条直角边上的像素填');
  ok(run([0, 0], [2, 2], [4, 4]).size === 0, '三点共线：不填也不出 NaN');
});

await T('VIZ-359 BVH（核对无误）：构建 / 命中最近图元', async () => {
  const b = load('VIZ-344', ['rayAABB', 'aabbUnion'], {});
  const { buildBVH, bvhRay } = load('VIZ-359', ['buildBVH', 'bvhRay'], { rayAABB: b.rayAABB, aabbUnion: b.aabbUnion });
  const items = Array.from({ length: 40 }, (_, i) => ({ id: i, box: { min: [i * 10, 0, 0], max: [i * 10 + 4, 4, 4] } })).sort(() => Math.random() - 0.5);
  const root = buildBVH(items);
  ok(root.box.min.join() === '0,0,0' && root.box.max.join() === '394,4,4' && root.leaf === undefined && root.left && root.right, '根节点包住全部，非叶节点有左右子树');
  const hitFn = (leaf) => leaf.map((it) => ({ t: b.rayAABB([70, 2, 2], [-1, 0, 0], it.box.min, it.box.max)?.t ?? Infinity, id: it.id })).sort((x, y) => x.t - y.t)[0];
  const hit = bvhRay(root, [70, 2, 2], [-1, 0, 0], hitFn);
  ok(hit.id === 6 && near(hit.t, 6), '从 x = 70 向左：最近的图元是 6 号盒的右壁');
  ok(bvhRay(root, [0, 50, 0], [1, 0, 0], hitFn) === null, '射线打不到：null');
  ok(buildBVH([items[0]]).leaf.length === 1 && buildBVH([items[0], items[1]]).leaf.length === 2, '叶子阈值 ≤ 2');
});

await T('VIZ-366 parallaxUV：表面越低、视线走得越深，偏移越大', async () => {
  const { parallaxUV } = load('VIZ-366', ['parallaxUV'], {});
  const layers = (h) => Math.round((parallaxUV([0.5, 0.5], [1, 0], () => h, { scale: 0.05, steps: 8 })[0] - 0.5) / (0.05 / 8) * 1e6) / 1e6;
  ok(layers(0.9) === 1 && layers(0.5) === 4 && layers(0.2) === 7 && layers(0.05) === 8, '平面高度 0.9 / 0.5 / 0.2 / 0.05 → 走 1 / 4 / 7 / 8 层（修前判断方向相反：高处走满、低处不动）');
  ok(parallaxUV([0.5, 0.5], [1, 0], () => 0.5)[1] === 0.5 && parallaxUV([0.5, 0.5], [1, 1], () => 0.5)[1] > 0.5, '偏移沿视线方向');
  ok(parallaxUV([0.5, 0.5], [1, 0], () => 0.5, { scale: 0.2 })[0] > parallaxUV([0.5, 0.5], [1, 0], () => 0.5, { scale: 0.05 })[0], 'scale 越大偏移越大');
});

await T('VIZ-373 固定时间步（核对无误）：累加器 / 上限 / 插值系数', async () => {
  let now = 1000; let frame; const log = [];
  const raf = (fn) => { frame = fn; return 1; };
  load('VIZ-373', ['gameLoop'], { performance: { now: () => now }, requestAnimationFrame: raf }).gameLoop((a) => log.push(['r', +a.toFixed(3)]), (dt) => log.push(['p', +dt.toFixed(4)]), { dt: 1 / 60, maxSteps: 5 });
  frame(1000);
  ok(log.length === 1 && log[0][0] === 'r' && log[0][1] === 0, '第一帧：不跑物理');
  log.length = 0; frame(1016);
  ok(log.length === 1 && log[0][0] === 'r' && log[0][1] > 0.95, '16ms：不够一步，只渲染，剩余量作为插值系数');
  log.length = 0; frame(1034);
  ok(log.length === 3 && log[0][0] === 'p' && log[1][0] === 'p' && log[0][1] === +0.0167.toFixed(4) && log[2][0] === 'r' && near(log[2][1], 0.667 / 16.667, 0.03), '18ms：连同上一帧的余量共跑两步，剩余量作为插值系数');
  log.length = 0; now += 1000; frame(now);
  ok(log.filter((l) => l[0] === 'p').length === 5 && log.length === 6 && log.at(-1)[1] === 0, '卡了 1 秒：最多 5 步，余量清零防螺旋');
});

await T('VIZ-377 SSR：x、y 两个方向出屏都走环境贴图兜底', async () => {
  const at = [];
  const depth = { at: (uv) => { at.push(uv); return 1; } };
  const base = { viewPos: () => [0, 0, 0], projectToScreen: (p) => [p[0], p[1]], stepSize: () => 0.1, sampleEnv: (rd) => 'env' };
  const miss = []; const far = { at: (uv) => { miss.push(uv); return Infinity; } };
  const m = load('VIZ-377', ['ssr', 'reflect'], { ...base, sampleColor: (uv) => 'color@' + uv.join() });
  ok(m.ssr({}, depth, [0, 0], [0, 1, 1], [0, 0, -1]) === 'env' && at.length === 5 && at.every((uv) => uv[0] >= 0 && uv[0] <= 1 && uv[1] >= 0 && uv[1] <= 1), '沿 y 方向走出屏幕：直接兜底，不再拿屏幕外的坐标去查深度（修前只判了 x）');
  ok(m.ssr({}, { at: () => -1 }, [0, 0], [0, 1, 1], [0, 0, -1]) === 'color@0,0.2', '场景深度比视线点更远：命中，采样屏幕颜色');
  ok(m.ssr({}, depth, [0, 0], [1, 0, 1], [0, 0, -1]) === 'env' && at.slice(5).length === 5, '沿 x 方向出屏同样兜底');
  ok(m.ssr({}, far, [0, 0], [0, 0, 1], [0, 0, -1]) === 'env' && miss.length === 16 && miss.every((uv) => uv.join() === '0,0'), '一直在屏内却没命中：步数用完走兜底');
  ok(m.reflect([1, -1, 0], [0, 1, 0]).join() === '1,1,0', 'reflect');
});

await T('VIZ-379 polyfit：线性 / 二次 / 三次精确解 / 奇异报错', async () => {
  const m = load('VIZ-379', ['polyfit', 'solve'], {});
  ok(m.solve([[2, 1], [1, 3]], [3, 5]).every((v, i) => near(v, [0.8, 1.4][i])), 'solve：2x + y = 3，x + 3y = 5');
  const line = m.polyfit([[0, 1], [1, 3], [2, 5], [3, 7]], 1);
  ok(near(line(0), 1) && near(line(10), 21), '一次拟合：y = 2x + 1');
  const quad = m.polyfit(Array.from({ length: 6 }, (_, i) => [i, i * i - 3 * i + 2]));
  ok(near(quad(4), 6, 1e-7) && near(quad(2.5), 0.75, 1e-7) && near(quad(0), 2, 1e-7), '默认 2 次：精确还原 y = x² - 3x + 2');
  const cubic = m.polyfit(Array.from({ length: 5 }, (_, i) => [i, 2 * i ** 3 - i + 1]), 3);
  ok(near(cubic(2), 15), '三次拟合');
  const noisy = Array.from({ length: 20 }, (_, i) => [i, 3 * i + 1 + Math.sin(i) * 5]);
  const f = m.polyfit(noisy, 1);
  const sse = (g) => noisy.reduce((s, [x, y]) => s + (g(x) - y) ** 2, 0);
  ok(sse(f) < sse(() => noisy.reduce((s, p) => s + p[1], 0) / 20) && near(f(1) - f(0), 3, 0.2), '带噪声数据：最小二乘残差小于常数拟合，斜率接近 3');
  ok((await H.throws(() => m.polyfit([[0, 0], [1, 1]], 2))).includes('至少需要'), '点太少：报错');
  ok((await H.throws(() => m.polyfit([[1, 0], [1, 1], [1, 2]]))).includes('奇异'), '点全在同一条竖线上：正规方程奇异');
});

await T('VIZ-381 KDE：非整数坐标不出 NaN / 归一化 / 越界点', async () => {
  const { kde } = load('VIZ-381', ['kde'], {});
  const { grid, w, h } = kde([{ x: 10.7, y: 20.3 }], { w: 32, h: 32, bandwidth: 2 });
  ok(w === 32 && h === 32 && grid.every(Number.isFinite), '每个格点都是有限值（修前上界用 ceil 会越界读到 undefined，边缘写出 NaN）');
  let max = -1; let argmax = -1;
  for (let i = 0; i < grid.length; i++) if (grid[i] > max) { max = grid[i]; argmax = i; }
  const r = 20 * 32;
  ok(near(max, 1) && argmax === r + 10, '归一化后最大值 1，落在离 (10.7, 20.3) 最近的格点');
  ok(near(grid[r + 10], 1) && grid[r + 11] < 1 && grid[r + 13] < grid[r + 12] && grid[r + 12] < grid[r + 11] && grid[r + 17] === 0 && grid[r + 4] > 0 && grid[r + 3] === 0, '离中心越远密度越小，3σ 半径之外为 0');
  ok(kde([{ x: 100, y: 100 }], { w: 32, h: 32, bandwidth: 2 }).grid.every((v) => v === 0), '点在网格外：全 0');
  ok(kde([{ x: 0.2, y: 0.2 }, { x: 31.8, y: 31.8 }], { w: 32, h: 32, bandwidth: 2 }).grid.every(Number.isFinite), '贴着四个角的点：边界裁剪后仍无 NaN');
});

await T('VIZ-384 数学工具导出面：实现注入、聚合自检', async () => {
  const { createMath } = load('VIZ-384', ['createMath'], {});
  const impl = Object.fromEntries('dot cross norm sub add mul4 invert4 transpose4 lookAt perspective ortho quatFromAxisAngle slerp rayAABB barycentric frustumPlanes sphereInFrustum'.split(' ').map((k) => [k, () => k]));
  const math = createMath(impl);
  ok(math.vec.dot === impl.dot && math.vec.add === impl.add && math.mat4.invert === impl.invert4 && math.mat4.ortho === impl.ortho, '按约定名字聚合');
  ok(math.quat.fromAxisAngle === impl.quatFromAxisAngle && math.intersect.barycentric === impl.barycentric && math.frustum.sphere === impl.sphereInFrustum, '四元数 / 相交 / 视锥分组');
  ok(createMath({}).mat4.mul === undefined, '缺实现时是 undefined，不在加载时抛 ReferenceError');
});

await T('VIZ-401 渲染队列排序：program > 纹理 > 深度 / 透明反序', async () => {
  const { sortDraws, frameStats } = load('VIZ-401', ['sortDraws', 'frameStats'], {});
  const draws = () => [
    { programId: 1, textureId: 5, z: 9 }, { programId: 0, textureId: 2, z: 3 }, { programId: 1, textureId: 1, z: 7 },
    { programId: 1, textureId: 5, z: 2 }, { programId: 0, textureId: 1, z: 8 },
  ];
  const front = sortDraws(draws()).map((d) => d.z);
  ok(front.join() === '8,3,7,2,9', '不透明：program、纹理优先，同组内近 → 远');
  const back = sortDraws(draws(), { frontToBack: false }).map((d) => d.z);
  ok(back.join() === '8,3,7,9,2', '透明 pass：同组内远 → 近（修前只有一种深度顺序，注释里的「透明从后到前」没有对应实现）');
  ok(JSON.stringify(frameStats(sortDraws(draws()))) === '{"pswitch":1,"tswitch":3}', 'frameStats 统计切换次数');
  ok(JSON.stringify(frameStats(sortDraws([]))) === '{"pswitch":0,"tswitch":0}', '空帧：0 次切换');
});

await T('VIZ-402 着色器热更新：全部就绪才切换，失败保留旧 program', async () => {
  const mk = (restoreImpl, compileImpl) => {
    const deleted = []; const cache = new Map([['blur', 'OLD']]);
    const gl = { VERTEX_SHADER: 'vs', FRAGMENT_SHADER: 'fs', deleteProgram: (p) => { deleted.push(p); } };
    const m = load('VIZ-402', ['hotSwap'], {
      gl, compile: compileImpl || ((g, type, src) => type + ':' + src), linkProgram: (g, vs, fs) => ({ vs, fs }),
      restoreUniforms: restoreImpl,
    });
    return { run: (vs, fs, snap) => m.hotSwap(gl, cache, 'blur', vs, fs, snap), cache, deleted };
  };
  const good = mk((g, prog, snap) => { prog.restored = snap; });
  const r1 = good.run('v2', 'f2', { u: 1 });
  ok(r1.ok === true && good.cache.get('blur').restored.u === 1 && good.deleted.join() === 'OLD', '成功：恢复 uniform 后切换，旧 program 删除');
  const bad = mk(() => { throw new Error('uniform boom'); });
  const r2 = bad.run('v3', 'f3', {});
  ok(r2.ok === false && r2.log === 'uniform boom' && bad.cache.get('blur') === 'OLD' && bad.deleted.length === 1 && typeof bad.deleted[0] === 'object', '恢复失败：缓存仍是旧 program，半成品的新 program 被删（修前缓存已指向新 program）');
  const badCompile = mk(() => {}, () => { throw new Error('shader compile error'); });
  ok(badCompile.run('v4', 'f4', {}).ok === false && badCompile.cache.get('blur') === 'OLD' && badCompile.deleted.length === 0, '编译失败：保留旧 program');
});

await T('VIZ-426 体积渲染：吸收概率不越界 / 透射率恒为正', async () => {
  const { volumeRender } = load('VIZ-426', ['volumeRender'], { colormap: (d) => [d, d / 2, 0] });
  const dense = volumeRender([0, 0, 0], [0, 0, 1], () => 1, { steps: 16, maxDist: 5 });
  ok(dense.transmittance > 0 && dense.transmittance <= 0.01 && dense.color.every((c) => Number.isFinite(c) && c >= 0), '大步长 + 满密度：透射率仍为正且早停（修前 a = density·dt·10 会超过 1，透射率乘成负数）');
  const thin = volumeRender([0, 0, 0], [0, 0, 1], () => 0.1, { steps: 200, maxDist: 5 });
  ok(near(thin.transmittance, Math.exp(-0.1 * 10 * 5), 0.02), `低密度：透射率 ≈ e^(-σ·d·L)（实际 ${thin.transmittance.toFixed(5)}）`);
  const empty = volumeRender([0, 0, 0], [0, 0, 1], () => 0);
  ok(empty.transmittance === 1 && empty.color.join() === '0,0,0', '空体数据：完全透明');
});

await T('VIZ-464 / VIZ-469 / VIZ-472 核对无误：冒烟', async () => {
  const audit = load('VIZ-464', ['renderAudit'], {}).renderAudit({ drawCalls: 500, overdraw: 3, texMB: 50, gcEventsPerMin: 0, firstRenderMs: 100 });
  ok(JSON.stringify(audit) === '[{"id":"overdraw","sev":"P1"}]', 'VIZ-464：只报不过关的项');
  const { sortQueue } = load('VIZ-469', ['sortQueue'], {});
  const draws = [
    { transparent: true, program: 1, texture: 1, pos: [0, 0, 1] }, { program: 2, texture: 1, pos: [0, 0, 1] },
    { program: 1, texture: 2, pos: [0, 0, 5] }, { program: 1, texture: 1, pos: [0, 0, 9] }, { transparent: true, pos: [0, 0, 4] }, { transparent: true, program: 1, texture: 1, pos: [0, 0, 2] },
  ];
  const sorted = sortQueue(draws, [0, 0, 0]);
  ok(sorted.opaque.map((d) => d.program + ':' + d.texture + ':' + d.pos[2]).join() === '1:1:9,1:2:5,2:1:1', 'VIZ-469：不透明按 (program, texture, 距离升序)');
  ok(sorted.transparent.map((d) => d.pos[2]).join() === '4,2,1', 'VIZ-469：透明按距离降序，缺字段按 -1 排前');
  ok(JSON.stringify(sortQueue([], [0, 0, 0])) === '{"opaque":[],"transparent":[]}', 'VIZ-469：空列表');
  const fb = load('VIZ-472', ['frameBreakup'], {}).frameBreakup;
  ok(fb({ jsMs: 10, gpuMs: 16 }).verdict === 'gpu-bound' && fb({ jsMs: 10, gpuMs: 16 }).utilization === 1 && fb({ jsMs: 16, gpuMs: 10 }).verdict === 'cpu-bound' && fb({ jsMs: 16, gpuMs: 10 }).utilization === 0.63 && fb({ jsMs: 10, gpuMs: 15 }).verdict === 'balanced', 'VIZ-472：比值判定与利用率');
  ok(fb({ jsMs: 0, gpuMs: 5 }).verdict === 'gpu-bound' && fb({ jsMs: 0, gpuMs: 0 }).verdict === 'balanced' && fb({}).verdict === 'unknown' && fb({ jsMs: 1 }).verdict === 'unknown', 'VIZ-472：零值防除零、缺数据按未知');
  ok(fb({ jsMs: 10, gpuMs: 20 }).note.includes('降分辨率') && fb({ jsMs: 20, gpuMs: 10 }).note.includes('减 draw'), 'VIZ-472：带建议');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(24);
})();
