// g163 行为断言 C 段：TS 15 张（TS-159 ~ TS-193）：4 张改动（TS-159、175、186、193）+ 11 张未改的冒烟
// TS 卡的三道检查：真编译器类型检查（本机自带 TypeScript + 仓库内隔离目录里的第三方类型包）+ 注释里的类型结果探针 + esbuild 去类型后跑运行时
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g163c.js
process.env.FE26WD = process.env.FE26WD || '280000';   // 每条类型检查都要起一次编译，放宽看门狗
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { probe, errs, eq, count, TC } = require('../lib/tsassert.js');
const esbuild = require('../../fe26tools/node_modules/esbuild');
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')).join('|');
const clean = (id) => TC.diags(id).length === 0;
const jsOf = (id) => esbuild.transformSync(H.block(id).code, { loader: 'ts', format: 'cjs', target: 'esnext' }).code;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const realSetTimeout = setTimeout;

(async () => {
await T('TS-159 递归深度限制（修前注释写「前五层精确，f 处降级为 unknown」：实际 a 到 d 四层键精确，e 的值已经是 unknown，f 根本到不了）', async () => {
  ok(clean('TS-159'), '编译零报错');
  ok(eq('TS-159', 'S', '{ a: { b: { c: { d: { e: unknown } } } } }') && eq('TS-159', 'S["a"]["b"]["c"]["d"]["e"]', 'unknown') && H.block('TS-159').code.includes('e 的值'), '深度到 5 时降级为 unknown，注释已改正');
  let deep = '{ v: 1 }'; for (let i = 0; i < 20; i++) deep = `{ x${i}: ${deep} }`;
  ok(count('TS-159', `type Deep = ${deep};\ntype D2 = SafeJsonify<Deep>;`, 0), '二十层的嵌套：有了保险丝照样编译得过');
  ok(TC.diags('TS-159', { extra: 'type Seq<N extends number, T extends unknown[] = []> = T["length"] extends N ? T : Seq<N, [...T, 0]>;\ntype R = Seq<10000>;' }).some((x) => x.code === 2589), 'Range<10000>：编译器报 TS2589（卡里注释成立；这里改名 Seq，避开 DOM 库里的全局 Range）');
});

await T('TS-162（未改，冒烟）大类型体操的性能测试', async () => {
  ok(jsOf('TS-162').trim() === '' && clean('TS-162'), '整块是注释与一个占位类型：去掉类型后没有运行时代码，编译零报错');
  ok(H.block('TS-162').code.includes('--extendedDiagnostics') && H.block('TS-162').code.includes('--generateTrace'), '两条诊断命令都在');
});

await T('TS-166（未改，冒烟）第三方无类型资产补类型', async () => {
  ok(clean('TS-166'), '编译零报错');
  const user = 'import logo from "./logo.png";\nimport styles from "./a.module.css";\nconst s: string = logo;\nconst c: string = styles.a;';
  ok(TC.multi({ 'a.ts': H.block('TS-166').code, 'use.ts': user }).length === 0, '通配符声明覆盖 *.png 与 *.module.css：使用方按声明取到类型');
  ok(TC.multi({ 'a.ts': H.block('TS-166').code, 'use.ts': 'import logo from "./logo.png";\nconst n: number = logo;\nimport styles from "./a.module.css";\nstyles.a = "x";' }).length === 2, '类型不对、给只读索引签名赋值：都报错');
});

await T('TS-170（未改；zustand 是外部依赖，实跑器记 EXT）三种 action 类型安全', async () => {
  const c = cap();
  const m = load('TS-170', ['reduce', 'useStore'], {
    console: c,
    require: (n) => (n === 'zustand' ? { create: () => (init) => { let s; const set = (fn) => { s = fn(s); }; s = init(set); return { getState: () => s }; } } : ext(n)),
  });
  ok(clean('TS-170'), '编译零报错（对着 zustand 4 的类型）');
  ok(m.reduce(1, { type: 'increment', step: 2 }) === 3 && m.reduce(1, { type: 'reset' }) === 0, '可辨识联合 action');
  ok(count('TS-170', 'const act: { readonly type: "increment"; readonly step: number } = inc({ step: 1 });\nconst all: AllActions = act;', 0) && m.useStore.getState().count === 2, 'action creator 的类型自动汇聚；顶层那句 increment(2) 生效');
});

await T('TS-173（未改，冒烟）URL query 类型化解析', async () => {
  const c = cap();
  const m = load('TS-173', ['parseQuery'], { console: c });
  ok(clean('TS-173'), '编译零报错');
  const q = m.parseQuery('?page=2&vip=1', { page: Number, vip: (v) => v === '1', miss: Number });
  ok(JSON.stringify(q) === '{"page":2,"vip":true}', '有的键解析，没有的键不出现在结果里');
  ok(eq('TS-173', 'typeof q.page', 'number | undefined') && eq('TS-173', 'typeof q.vip', 'boolean | undefined') && count('TS-173', 'q.nope;', 1), '返回 Partial：每个键都可能缺；schema 之外的键报错');
});

await T('TS-175 Web Worker 消息协议（修前 worker 端写成 worker.onmessage = …：worker 全局里只有 self，没有 worker，加载即崩）', async () => {
  const c = cap(); const posted = [];
  const self = { onmessage: null, postMessage: (msg) => { posted.push(msg); } };
  const m = load('TS-175', ['callWorker'], { console: c, self });
  ok(typeof self.onmessage === 'function' && H.block('TS-175').code.includes('self.onmessage = (e: MessageEvent<WorkerRequest>)'), 'worker 端把处理函数挂在 self.onmessage 上');
  self.onmessage({ data: { id: 1, type: 'sum', nums: [1, 2, 3] } });
  self.onmessage({ data: { id: 2, type: 'sort', nums: [3, 1, 2] } });
  ok(posted.length === 2 && JSON.stringify(posted[0]) === '{"id":1,"type":"sum","result":6}' && JSON.stringify(posted[1]) === '{"id":2,"type":"sort","result":[1,2,3]}', 'sum 求和、sort 排序，响应带回请求 id');
  const sent = []; let handler = null;
  const worker = { set onmessage(fn) { handler = fn; }, get onmessage() { return handler; }, postMessage: (req) => { sent.push(req); realSetTimeout(() => handler({ data: { id: 9, type: 'sum', result: 99 } }), 0); } };
  const p = m.callWorker(worker, { id: 1, type: 'sum', nums: [4] });
  let settled = false; p.then(() => { settled = true; });
  await new Promise((r) => realSetTimeout(r, 20));
  ok(sent.length === 1 && settled === false, '主线程：按 id 关联，别人的响应不落定');
  handler({ data: { id: 1, type: 'sum', result: 4 } });
  ok((await p).result === 4, 'id 对上的响应才落定');
  ok(clean('TS-175') && TC.sourceDiags('x', H.block('TS-175').code.replace('type WorkerRequest =', 'type WorkerRequest =\n  | { id: number; type: "mul"; nums: number[] }')).some((x) => x.code === 2322), '编译零报错；新增请求类型不补分支：never 检查处报错');
});

await T('TS-177（未改，冒烟）映射键重映射 as 子句', async () => {
  ok(clean('TS-177'), '编译零报错');
  ok(eq('TS-177', 'P', '{ id: string; maxRetry: number }') && eq('TS-177', 'G', '{ getId: () => string; getMaxRetry: () => number }') && eq('TS-177', 'PG', '{ getId: () => string; getMaxRetry: () => number }'), '注释里的三个结果都对');
});

await T('TS-179（未改，冒烟）this 类型与流式 API', async () => {
  const c = cap();
  const m = load('TS-179', ['QueryBuilder', 'SoftDeleteQuery', 'q'], { console: c });
  ok(clean('TS-179'), '编译零报错');
  ok(JSON.stringify(new m.SoftDeleteQuery().where('a', '=', 1).withDeleted().where('b', '=', 2).build()) === '{"sql":"a = ? AND b = ?"}', 'where 与子类方法可以混着链式调用');
  ok(eq('TS-179', 'typeof q', 'SoftDeleteQuery<{ id: number; name: string }>'), '链式之后类型仍是子类');
  ok(count('TS-179', 'const qb = new QueryBuilder<{ a: 1; b: 2 }>().select("a");\nqb.where("a", "=", 1);\n// @ts-expect-error\nqb.where("b", "=", 2);', 0), 'select 之后只剩选中的字段');
});

await T('TS-180（未改，冒烟）多态 this 与 F-bounded 泛型', async () => {
  const c = cap();
  const m = load('TS-180', ['Shape', 'Circle', 'styled'], { console: c });
  ok(clean('TS-180') && eq('TS-180', 'typeof c', 'Circle') && eq('TS-180', 'typeof c2', 'Circle'), '编译零报错；链式之后类型仍是 Circle');
  ok(m.styled(new m.Circle()).setRadius(3).setFill('red') instanceof m.Circle, '泛型函数的显式写法：返回同一个实例');
});

await T('TS-181（未改，冒烟）getter / setter 访问器', async () => {
  const c = cap();
  const m = load('TS-181', ['Temperature', 't'], { console: c });
  ok(clean('TS-181'), '编译零报错');
  m.t.raw = '37';
  ok(m.t.celsius === 37 && m.t.raw === 37, '读窄写宽：set 收 string | number，get 给 number');
  ok(errs('TS-181', ['const bad: string = t.celsius;']).length === 0 && count('TS-181', 't.raw = "38";', 0), '读出来只能是 number');
});

await T('TS-184（未改，冒烟）useUnknownInCatchVariables', async () => {
  const c = cap();
  const m = load('TS-184', ['toError'], { console: c });
  ok(clean('TS-184') && c.logs.length === 1 && String(c.logs[0][0]).startsWith('Expected property name'), '编译零报错；SyntaxError 分支打印出信息');
  ok(m.toError('x').message === 'x' && m.toError({ a: 1 }).message === '{"a":1}' && m.toError(new Error('e')).message === 'e', 'toError：字符串、对象、Error 各归各');
  ok(count('TS-184', 'try { JSON.parse("{"); } catch (e) { e.message; }', 1), 'catch 变量是 unknown：直接取 message 报错');
});

await T('TS-186 批量治理（修前 @ts-expect-error 写在报错那一行的行尾：指令不生效，示例自己留着一条类型错误）', async () => {
  const c = cap();
  load('TS-186', [], { console: c });
  ok(clean('TS-186') && flat(c.logs) === '1', '编译零报错：指令挪到上一行之后生效');
  ok(count('TS-186', '// @ts-expect-error 已修好的遗留赋值\nconst y: number = 1;', 1), '自愈特性：被压住的错误修好了，指令所在行反而报「未使用」');
});

await T('TS-190（未改，冒烟）路由路径参数提取完整版', async () => {
  ok(clean('TS-190'), '编译零报错');
  ok(eq('TS-190', 'P1', '{ id: string }') && eq('TS-190', 'P2', '{ id?: string }') && eq('TS-190', 'P3', '{ "*": string[] }') && eq('TS-190', 'P4', '{ id: string; pid: string }'), '注释里的四个结果都对');
  ok(eq('TS-190', 'RouteParams<"/files/*/:name">', '{ "*": string[]; name: string }') && eq('TS-190', 'RouteParams<"/static/about">', '{}'), '通配符与参数并存；没有参数的路由是空对象');
});

await T('TS-192（未改，冒烟）express 风格的类型安全路由', async () => {
  const c = cap(); const seen = [];
  const m = load('TS-192', ['app'], { console: c });
  ok(clean('TS-192') && m.app.routes.length === 2, '编译零报错；卡里注册了两条路由');
  m.app.get('/x/:a/:b', (req) => { seen.push(req.params); });
  ok(m.app.routes.length === 3, '再注册一条');
  m.app.routes[0][1]({ params: { id: '7' }, query: {} }, { json: (d) => { seen.push(d); } });
  ok(JSON.stringify(seen[0]) === '{"id":"7"}' && seen.length === 1, 'handler 按注册时的形状被调用');
  ok(count('TS-192', 'app.get("/users/:id", (req) => { req.params.nope; });', 1) && count('TS-192', 'app.get("/users/:id", (req) => { const id: number = req.params.id; });', 1), '参数不存在、类型不对：都报错');
});

await T('TS-193 DeepMerge（修前的代码会把两个数组按下标合并成对象，与答里「数组按整体覆盖」不符）', async () => {
  ok(clean('TS-193'), '编译零报错');
  ok(eq('TS-193', 'Cfg', '{ api: { base: string; timeout: 5000 }; retries: 3 }'), '同名对象键递归合并，标量键取后者');
  ok(eq('TS-193', 'DeepMerge<{ a: number[]; k: 1 }, { a: string[] }>', '{ a: string[]; k: 1 }') && eq('TS-193', 'DeepMerge<{ a: 1 }, { a: number[] }>', '{ a: number[] }'), '数组整体覆盖：不按下标合并');
  ok(eq('TS-193', 'DeepMerge<{ a: { x: 1; y: 2 } }, { a: { y: 3 } }>', '{ a: { x: 1; y: 3 } }') && eq('TS-193', 'DeepMerge<{ a: 1 }, { b: 2 }>', '{ a: 1; b: 2 }'), '深层合并；两边独有的键都保留');
});

H.done(15);
process.exit(0);
})();
