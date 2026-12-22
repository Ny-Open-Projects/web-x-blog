// g163 行为断言 A 段：TS 15 张（TS-099 ~ TS-129）：3 张改动（TS-099、101、108）+ 12 张未改的冒烟
// TS 卡的三道检查：真编译器类型检查（本机自带 TypeScript + 仓库内隔离目录里的第三方类型包）+ 注释里的类型结果探针 + esbuild 去类型后跑运行时
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g163a.js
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

(async () => {
await T('TS-099 DeepPick 与 DeepOmit（修前注释把 Picked 写成一个合并后的对象：路径是联合时条件类型会分发，实际是两个对象的联合）', async () => {
  ok(clean('TS-099'), '编译零报错');
  ok(eq('TS-099', 'Safe', '{ id: number; owner: { name: string; contact: { email: string } } }') && eq('TS-099', 'DeepPick<Org, "owner.name">', '{ owner: { name: string } }'), 'DeepOmit 剔除嵌套键；单条路径的 DeepPick 形状如注释');
  ok(eq('TS-099', 'Picked', '{ owner: { name: string } } | { owner: { contact: { email: string } } }') && H.block('TS-099').code.includes('两个对象的联合'), '路径是联合：结果是两个对象的联合，注释已改正');
  ok(eq('TS-099', 'DeepPick<Org, "nope.x">', 'never') && eq('TS-099', 'DeepOmit<Org, "nope">', '{ id: number; owner: { name: string; secret: string; contact: { email: string } } }'), '路径不存在的键：DeepPick 得 never，DeepOmit 原样返回');
});

await T('TS-101 GetByPath（修前顶层调用只有类型声明的 getValue，一跑就 ReferenceError）', async () => {
  ok(!jsOf('TS-101').includes('getValue(store'), '调用留在注释里：去掉类型后没有对 getValue 的调用');
  ok(clean('TS-101') && eq('TS-101', 'G1', 'number') && eq('TS-101', 'G2', 'string') && eq('TS-101', 'G3', '{ id: number }[]') && eq('TS-101', 'G4', 'never'), '编译零报错；注释里的四个结果都对');
  ok(count('TS-101', 'const n: number = getValue(store, "cart.total");', 0) && errs('TS-101', ['const s: string = getValue(store, "cart.total");']).length === 0, '按路径推导返回类型：cart.total 是 number');
});

await T('TS-103（未改，冒烟）指定深度的 PartialDeep', async () => {
  ok(clean('TS-103'), '编译零报错');
  ok(eq('TS-103', 'P1', '{ user?: Profile["user"]; version?: number }') && eq('TS-103', 'P2', '{ user?: { name?: string; addr?: Profile["user"]["addr"] }; version?: number }') && eq('TS-103', 'P3', 'PartialAtDepth<Profile, 1>'), '深度 1 只动第一层，深度 2 多下钻一层，默认深度 1');
  ok(eq('TS-103', 'PartialAtDepth<{ a: { b: { c: 1 } } }, 3>', '{ a?: { b?: { c?: 1 } } }') && eq('TS-103', 'PartialAtDepth<Profile, 0>', 'Profile'), '深度 3 下钻三层；深度 0 原样返回');
});

await T('TS-105（未改，冒烟）类型版 Concat / Includes / TupleIndexOf', async () => {
  ok(clean('TS-105'), '编译零报错');
  ok(eq('TS-105', 'C1', '[1, 2, 3, 4]') && eq('TS-105', 'I1', 'true') && eq('TS-105', 'I2', 'false') && eq('TS-105', 'I3', 'false') && eq('TS-105', 'I4', 'false') && eq('TS-105', 'X1', '1') && eq('TS-105', 'X2', '-1'), '注释里的七个结果都对（联合元素严格比较不等于 1）');
  ok(eq('TS-105', 'Concat<readonly [1], readonly [2]>', '[1, 2]') && eq('TS-105', 'Includes<[boolean], true>', 'false') && eq('TS-105', 'TupleIndexOf<[1, 2, 2], 2>', '1'), '只读元组也能拼接；boolean 不等于 true；重复元素取第一个下标');
});

await T('TS-108 Flatten（修前两处：F extends any[] 会按元素分发，Flatten<[string, [number, boolean]]> 实际是两个元组的联合；FlatKeys 从头到尾没往结果里放 key，任何输入都得 []）', async () => {
  ok(clean('TS-108'), '编译零报错');
  ok(eq('TS-108', 'FL1', '[1, 2, 3, 4, 5]') && eq('TS-108', 'FL2', '[string, number, boolean]') && eq('TS-108', 'Flatten<[number, boolean]>', '[number, boolean]'), '注释里的两个结果都对；元素是联合时不再分发');
  ok(eq('TS-108', 'FK', '["id", "user", "name"]') && eq('TS-108', 'FlatKeys<[{ key: "a"; children: [{ key: "b" }] }]>', '["a", "b"]') && eq('TS-108', 'FlatKeys<[]>', '[]'), 'FlatKeys 真的拍平出 key 列表：父列在前、子列跟后');
});

await T('TS-109（未改，冒烟）类型版 Zip 与 Unzip', async () => {
  ok(clean('TS-109'), '编译零报错');
  ok(eq('TS-109', 'Z1', '[[1, "a"], [2, "b"]]') && eq('TS-109', 'Z2', '[]') && eq('TS-109', 'U1', '[[1, 2], ["a", "b"]]'), '注释里的三个结果都对（短的一方决定长度）');
  ok(eq('TS-109', 'Zip<[1], ["a", "b", "c"]>', '[[1, "a"]]') && eq('TS-109', 'Unzip<[]>', '[[], []]'), '长的一方多出来的丢弃；空输入解压成两个空元组');
});

await T('TS-110（未改，冒烟）类型版 Take 与 Drop', async () => {
  ok(clean('TS-110'), '编译零报错');
  ok(eq('TS-110', 'TK1', '[1, 2]') && eq('TS-110', 'TK2', '[1]') && eq('TS-110', 'DP1', '[3, 4]') && eq('TS-110', 'DP2', '[]') && eq('TS-110', 'Paginate', '[1, 2, 3]'), '注释里的五个结果都对');
  ok(eq('TS-110', 'Take<[1, 2, 3], 0>', '[]') && eq('TS-110', 'Drop<[1, 2, 3], 0>', '[1, 2, 3]'), '取 0 个得空元组，丢 0 个原样返回');
});

await T('TS-113（未改，冒烟）字段名与校验器联动的泛型表单', async () => {
  const c = cap();
  const m = load('TS-113', ['useForm'], { console: c });
  ok(clean('TS-113'), '编译零报错');
  const validators = { name: (v) => (v.length === 0 ? '必填' : null), age: (v) => (v < 0 ? '不能为负' : null) };
  ok(m.useForm({ name: '', age: 0 }, validators).validate() === false, '空名字：校验不通过');
  ok(m.useForm({ name: 'a', age: 1 }, validators).validate() === true && m.useForm({ name: '' }).validate() === true, '合法值通过；没给校验器的字段不拦');
  ok(count('TS-113', 'const f2 = useForm({ n: 0 }, { n: (v) => v.length });', 1), '把 string 的校验逻辑安到 number 字段上：报错');
});

await T('TS-115（未改，冒烟）类型安全的事件系统', async () => {
  const c = cap();
  const m = load('TS-115', ['Emitter'], { console: c });
  ok(clean('TS-115'), '编译零报错');
  const bus = new m.Emitter(); const got = [];
  const onLogin = (p) => { got.push(['login', p]); };
  const onLogout = () => { got.push(['logout']); };
  bus.on('login', onLogin); bus.on('logout', onLogout);
  bus.emit('login', { userId: 'u1', at: 1 }); bus.emit('logout');
  bus.off('login', onLogin); bus.emit('login', { userId: 'u2', at: 2 });
  ok(got.length === 2 && got[0][0] === 'login' && got[0][1].userId === 'u1' && got[1][0] === 'logout' && c.logs.length === 0, '带载荷与无载荷的事件都能发；off 之后不再收到');
  ok(count('TS-115', 'bus.on("login", (p) => p.foo);', 1) && count('TS-115', 'bus.emit("login");', 1) && count('TS-115', 'bus.emit("nope", 1);', 1), '载荷上没有的字段、缺参数、未声明的事件名：都报错');
});

await T('TS-118（未改，冒烟）CSV 表头映射', async () => {
  const c = cap();
  const m = load('TS-118', ['parseCsvRow', 'parsed'], { console: c });
  ok(clean('TS-118') && eq('TS-118', 'Header', '"姓名" | "年龄" | "邮箱"') && eq('TS-118', 'Field', '"name" | "age" | "email"') && eq('TS-118', 'ParsedRow', '{ name: string; age: string; email: string }'), '编译零报错；表头、字段、解析结果三个类型如注释');
  ok(JSON.stringify(m.parseCsvRow({ 姓名: '张三', 年龄: '18', 邮箱: 'a@b.c' })) === '{"name":"张三","age":"18","email":"a@b.c"}' && m.parsed.name === '张三' && m.parsed.email === 'a@b.c', '中文表头转英文字段');
  ok(errs('TS-118', ['const bad: CsvRow = { "姓名": "a" };']).length === 0 && count('TS-118', 'const bad2: CsvRow = { "姓名": "a", "年龄": "1", "邮箱": "x", "多余": "y" };', 1), '少一个表头、多一个表头都报错');
});

await T('TS-119（未改，冒烟）类型守卫的适用场景', async () => {
  const c = cap();
  const m = load('TS-119', ['isApiError', 'describe', 'HttpError', 'handle'], { console: c });
  ok(clean('TS-119'), '编译零报错');
  ok(m.isApiError({ code: 1, message: 'x' }) === true && m.isApiError({ code: 1, data: 1 }) === false && m.describe({ kind: 'a' }) === undefined && m.describe(null) === undefined, 'is 按字段存在性判断；in 收窄前先排掉 null');
  const httpErr = new m.HttpError('boom');
  ok(Object.prototype.toString.call(httpErr) === '[object Error]' && httpErr instanceof Error && 'stack' in httpErr, 'class HttpError extends Error 的实例 instanceof Error');
  ok(errs('TS-119', ['const s: string = {};']).length === 0 && count('TS-119', 'function f(res: ApiSuccess<number> | ApiError) { return res.data; }', 1), '联合类型上直接读 data（ApiError 没有）：报错，卡里的注释成立');
});

await T('TS-120（未改；zod 是外部依赖，实跑器记 EXT）Zod 单一来源', async () => {
  const chain = {}; for (const k of ['int', 'min', 'max', 'email', 'optional']) chain[k] = () => chain;   // 链式调用都返回自己
  const z = { object: (shape) => ({ parse: (v) => { if (!v || v.role === 'x') throw new Error('ZodError: role'); return v; } }), number: () => chain, string: () => chain, enum: () => chain };
  const c = cap();
  const m = load('TS-120', ['parseUser'], { console: c, require: (n) => (n === 'zod' ? { z } : ext(n)) });
  ok(clean('TS-120'), '编译零报错（对着仓库里隔离目录中的 zod 3.25 类型包）');
  ok(eq('TS-120', 'User', '{ id: number; name: string; email?: string | undefined; role: "admin" | "user" }') && eq('TS-120', 'ReturnType<typeof parseUser>', 'User'), 'z.infer 反推出的类型如注释；parseUser 返回的就是它');
  ok(m.parseUser({ id: 1, name: 'a', role: 'admin' }).id === 1 && (await H.throws(() => m.parseUser({ id: 1, name: 'a', role: 'x' }))).includes('ZodError') && c.logs.length === 0, '运行时校验失败抛错；卡里顶层的 try/catch 把它接住了');
});

await T('TS-122（未改，冒烟）数据库行映射成视图模型', async () => {
  const c = cap();
  const m = load('TS-122', ['toUserVM', 'toListItem'], { console: c });
  ok(clean('TS-122'), '编译零报错');
  const vm = m.toUserVM({ id: 1, name: 'a', password_hash: 'h', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z' });
  ok(vm.createdAt instanceof Date && vm.createdAt.toISOString() === '2026-01-01T00:00:00.000Z' && !('password_hash' in vm) && JSON.stringify(m.toListItem(vm)) === '{"id":1,"name":"a"}', '敏感字段剔除、时间转 Date；列表项只留两个字段');
  ok(count('TS-122', 'const ok1: UserVM = { id: 1, name: "a", createdAt: new Date(), updatedAt: new Date() };', 0) && count('TS-122', 'const bad1: UserVM = { id: 1, name: "a", password_hash: "x", createdAt: new Date(), updatedAt: new Date() };', 1), '视图模型里放不进 password_hash');
});

await T('TS-128（未改；axios 是外部依赖，实跑器记 EXT）声明合并与模块扩展', async () => {
  const calls = [];
  const m = load('TS-128', [], { console: cap(), require: (n) => (n === 'axios' ? { __esModule: true, default: { get: (...a) => { calls.push(a); } } } : ext(n)) });
  ok(clean('TS-128'), '编译零报错（axios 的 AxiosRequestConfig 增强生效）');
  ok(calls.length === 1 && calls[0][0] === '/api/list' && calls[0][1].skipLoading === true && calls[0][1].retry === 3, '顶层那句 axios.get 跑到了，带上扩展字段');
  ok(count('TS-128', 'declare const win: Window;\nwin.__APP_VERSION__;', 0) && count('TS-128', 'axios.get("/x", { nope: 1 });', 1), 'Window 的全局扩展可取；没扩展过的配置项报错');
});

await T('TS-129（未改，冒烟）循环引用排查', async () => {
  const c = cap();
  const m = load('TS-129', ['config'], { console: c });
  ok(clean('TS-129') && m.config.port === 8080, '编译零报错；Json 的递归别名合法');
  ok(count('TS-129', 'type A = A;', 1) && count('TS-129', 'type Foo<T> = T extends Foo<infer U> ? U : never;', 2) && count('TS-129', 'const cfg = { port: cfg.port || 8080 };', 2), '卡里注释掉的三个反例确实都报错（编译器实测）');
});

H.done(15);
process.exit(0);
})();
