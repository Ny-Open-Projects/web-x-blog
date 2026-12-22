// g162 行为断言 B 段：TS 16 张（TS-009 ~ TS-041）：4 张改动（TS-009、022、025、040）+ 12 张未改的冒烟
// TS 卡的两道检查：真编译器（本机自带 TypeScript，见 lib/tscheck.js）做类型检查 + esbuild 去类型后跑运行时
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g162b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const TC = require('../lib/tscheck.js');
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')).join('|');
const timerKit = () => { const q = []; return { q, setTimeout: (fn, ms = 0) => { q.push({ fn, ms }); return q.length; }, runAll: () => { for (const t of q.splice(0)) t.fn(); } }; };
// probe(卡号, [[表达式, 期望类型], …])：返回与注释不符的那些；空串 = 全部一致
const probe = (id, pairs) => {
  const base = H.block(id).code.split('\n').length;
  const d = TC.diags(id, { extra: TC.expect(pairs) });
  return d.filter((x) => x.line > base + 2).map((x) => `${pairs[x.line - base - 3][0]} ≠ ${pairs[x.line - base - 3][1]}`).join('；') + d.filter((x) => x.line <= base + 2).map((x) => ` L${x.line} TS${x.code} ${x.message}`).join('；');
};
// errs(卡号, [单行语句, …])：每条语句前面加 @ts-expect-error；报错被压掉说明确实报错。返回「没报错或报错位置不对」的语句；空数组 = 都如预期报错
const errs = (id, stmts) => {
  const base = H.block(id).code.split('\n').length;
  const d = TC.diags(id, { extra: stmts.map((s) => `// @ts-expect-error\n${s}`).join('\n') });
  return stmts.filter((_, i) => d.some((x) => x.line === base + 1 + 2 * i || x.line === base + 2 + 2 * i));
};
const clean = (name, code) => TC.sourceDiags(name, code);

(async () => {
await T('TS-009 any 的漏洞（修前 anything.foo.bar 那行是故意演示的运行时崩溃，没接住，后面的示例全都执行不到）', async () => {
  const c = cap();
  const m = load('TS-009', ['anything', 'list', 'first'], { console: c });
  ok(TC.diags('TS-009').length === 0, '编译零报错：any 上的任何访问都不检查');
  ok(flat(c.logs) === 'TypeError', '运行时才炸：TypeError');
  ok(m.anything === 42 && m.first === 1, '后面的示例照常执行');
  ok(probe('TS-009', [['typeof first', 'any'], ['typeof list', 'any[]']]) === '', 'any 参与后下游失去检查');
});

await T('TS-012（未改，冒烟）never 与裸类型参数', async () => {
  ok(TC.diags('TS-012').length === 0, '编译零报错');
  ok(probe('TS-012', [['A', 'true'], ['B', 'false'], ['C', 'number'], ['D', 'never']]) === '', '注释里的四个结果都对');
  ok(probe('TS-012', [['IsNever<undefined>', 'false'], ['IsNever<void>', 'false'], ['IsNever<string | never>', 'false'], ['WithoutString<boolean>', 'boolean']]) === '', '其它类型不误判；联合里的 never 被分发掉');
});

await T('TS-014（未改，冒烟）interface 与 type', async () => {
  const m = load('TS-014', ['a'], { console: cap() });
  ok(TC.diags('TS-014').length === 0 && m.a.name === 'Tom' && m.a.age === 3, '编译零报错；两个同名 interface 合并成一个对象');
  ok(probe('TS-014', [['Animal', '{ name: string; age: number }'], ['Merged["x"]', 'never'], ['Pet["owner"]', 'string'], ['Status', '"loading" | "done"']]) === '', '注释里的结果都对');
  ok(errs('TS-014', ['interface Conf1 { x: number }', 'type Conf1b = 1; type Conf1b = 2;']).length === 0, '同名 interface 属性类型不一致报错；type 重名直接报错');
});

await T('TS-017（未改，冒烟）声明合并', async () => {
  const m = load('TS-017', ['win'], { console: cap() });
  ok(TC.diags('TS-017').length === 0 && m.win.version === '1.0.0' && m.win.buildTime === 1690000000000, '编译零报错；同名 interface 合并后两个成员都在');
  ok(probe('TS-017', [['AppWindow', '{ version: string; buildTime: number }'], ['import("vue-router").RouteMeta', '{ requiresAuth?: boolean; title?: string }']]) === '', 'declare module 里给 RouteMeta 追加的两个字段能取到');
});

await T('TS-022 收窄手段（修前 hasName 的参数写成 { name?: string }：可选属性让 in 的假分支排除不了这个成员，obj.id 直接编译报错）', async () => {
  const m = load('TS-022', ['describe', 'hasName'], { console: cap() });
  ok(TC.diags('TS-022').length === 0, '编译零报错（strict）');
  ok(m.describe(null) === '空值' && m.describe('ab') === 'AB' && m.describe(3.14159) === '3.14' && m.describe(new Date(0)) === '1970-01-01T00:00:00.000Z', '相等判断、typeof、instanceof 逐层收窄');
  ok(m.hasName({ name: 'x' }) === 'x' && m.hasName({ id: 7 }) === 'id=7', 'in 收窄：真分支取 name，假分支取 id');
  ok(/does not exist on type '\{ name\?: string/.test(clean('TS-022old', 'function hasName(obj: { name?: string } | { id: number }) {\n  if ("name" in obj) return obj.name;\n  return `id=${obj.id}`;\n}').map((x) => x.message).join(' | ')), '可选属性那一版：obj.id 编译报错（编译器实测）');
  ok(errs('TS-022', ['describe(true);', 'hasName({ id: "7" });']).length === 0, '声明类型不变：boolean 进不去 describe；id 只收 number');
});

await T('TS-023（未改，冒烟）类型守卫', async () => {
  const m = load('TS-023', ['isFish', 'move'], { console: cap() });
  ok(TC.diags('TS-023').length === 0, '编译零报错');
  const seen = [];
  const pet = (kind) => ({ [kind === 'fish' ? 'swim' : 'fly']: () => { seen.push(kind); } });
  m.move(pet('fish')); m.move(pet('bird'));
  ok(seen.join() === 'fish,bird' && m.isFish({ swim() {} }) === true && m.isFish({ fly() {} }) === false, '真分支 Fish、假分支 Bird');
  ok(probe('TS-023', [['typeof fishes', 'Fish[]']]) === '', 'filter 配合守卫：结果类型是 Fish[]');
});

await T('TS-025 收窄失效（修前 let id: string | number = 1 之后 typeof id === "string" 的分支被收窄成 never，id.toUpperCase() 编译报错，注释却写「收窄有效」）', async () => {
  const c = cap(); const kit = timerKit();
  const m = load('TS-025', ['el'], { console: c, setTimeout: kit.setTimeout, Math: Object.assign(Object.create(Math), { random: () => 0.1 }) });
  ok(TC.diags('TS-025').length === 0, '编译零报错（strict）');
  ok(kit.q.length === 0 && m.el.value === undefined && flat(c.logs) === 'A', 'el.value 为空：不进分支；id 取到 "a"：同步分支里照常收窄');
  ok(/never/.test(clean('TS-025old', 'let id: string | number = 1;\nif (typeof id === "string") {\n  console.log(id.toUpperCase());\n}').map((x) => x.message).join(' | ')), '修前那两行在编译器下报 never（赋值也会收窄）');
  const d2 = clean('TS-025cb', 'const el: { value?: string } = {};\nif (el.value) {\n  setTimeout(() => { el.value.toUpperCase(); }, 100);\n}');
  ok(d2.length === 1 && /possibly 'undefined'/.test(d2[0].message), '回调里直接用 el.value：报「可能是 undefined」（TS18048）');
});

await T('TS-026（未改，冒烟）穷尽性检查', async () => {
  const m = load('TS-026', ['area'], { console: cap() });
  ok(TC.diags('TS-026').length === 0, '编译零报错');
  ok(m.area({ kind: 'circle', radius: 1 }).toFixed(6) === Math.PI.toFixed(6) && m.area({ kind: 'square', size: 3 }) === 9 && m.area({ kind: 'rect', width: 2, height: 4 }) === 8, '面积计算');
  ok(clean('TS-026x', H.block('TS-026').code.replace('type Shape =', 'type Shape =\n  | { kind: "triangle"; base: number }')).some((x) => x.code === 2322), '新增一个 kind 而不补 case：const _exhaustive: never = s 报错');
});

await T('TS-028（未改，冒烟）可辨识联合建模 action', async () => {
  const m = load('TS-028', ['reducer'], { console: cap() });
  ok(TC.diags('TS-028').length === 0, '编译零报错');
  const s = { count: 5 };
  ok(JSON.stringify(m.reducer(s, { type: 'increment', step: 2 })) === '{"count":7}' && JSON.stringify(m.reducer(s, { type: 'decrement', step: 1 })) === '{"count":4}' && JSON.stringify(m.reducer(s, { type: 'reset' })) === '{"count":0}' && s.count === 5, 'reducer 按分支处理，不改原状态');
  ok(clean('TS-028x', H.block('TS-028').code.replace('type Action =', 'type Action =\n  | { type: "double" }')).some((x) => x.code === 2322), '新增 action 而不补 case：穷尽检查报错');
});

await T('TS-029（未改，冒烟）可辨识联合的严格性', async () => {
  const m = load('TS-029', ['handle', 'assertNever'], { console: cap() });
  ok(TC.diags('TS-029').length === 0, '编译零报错');
  ok(m.handle({ type: 'save', content: 'hi' }) === 'save hi' && m.handle({ type: 'delete', id: 7 }) === 'delete 7', '分支内拿到精确的 payload');
  ok((await H.throws(() => m.assertNever({ type: 'other' }))) === '未处理的分支：{"type":"other"}', '漏分支：运行时也兜得住');
  ok(clean('TS-029x', H.block('TS-029').code.replace('type GoodAction =', 'type GoodAction =\n  | { type: "patch" }')).some((x) => x.code === 2345), '新增成员：assertNever(action) 编译报错');
});

await T('TS-031（未改，冒烟）泛型约束', async () => {
  const c = cap();
  const m = load('TS-031', ['logLength', 'getProp', 'user'], { console: c });
  ok(TC.diags('TS-031').length === 0 && flat(c.logs) === '5|3', '编译零报错；字符串与数组都有 length');
  ok(m.getProp(m.user, 'age') === 18 && m.logLength({ length: 2 }).length === 2, 'keyof 约束下按键取值；满足约束的对象也能传、原样返回');
  ok(probe('TS-031', [['ReturnType<typeof getProp<typeof user, "name">>', 'string'], ['ReturnType<typeof getProp<typeof user, "age">>', 'number']]) === '', '返回类型跟着 key 变');
  ok(errs('TS-031', ['logLength(123);', 'getProp(user, "email");']).length === 0, '没有 length 的传不进去；不存在的 key 传不进去');
});

await T('TS-032（未改，冒烟）泛型接口与默认值', async () => {
  const m = load('TS-032', ['users', 'raw'], { console: cap() });
  ok(TC.diags('TS-032').length === 0 && m.raw.total === 0, '编译零报错');
  ok(probe('TS-032', [['typeof raw.data', 'unknown[]'], ['DefaultResp["payload"]', '{ ok: boolean }'], ['PaginatedResponse<number>["data"]', 'number[]']]) === '', '省略类型参数用默认值；默认值上还能叠约束');
  ok(errs('TS-032', ['const bad: PaginatedResponse<number> = { code: 0, data: ["x"], total: 1 };', 'type Bad2 = ApiResponse<string>;']).length === 0, '类型对不上报错；不满足约束的类型参数报错');
});

await T('TS-035（未改，冒烟）手写 Partial / Required / Readonly', async () => {
  ok(TC.diags('TS-035').length === 0, '编译零报错');
  ok(probe('TS-035', [['P', '{ id?: number; name?: string }'], ['R', '{ id: number; name: string }'], ['RO', '{ readonly id: number; readonly name?: string }']]) === '', '注释里的三个结果都对');
  ok(probe('TS-035', [['MyRequired<{ a?: 1 }>', '{ a: 1 }'], ['MyReadonly<{ a?: 1 }>', '{ readonly a?: 1 }'], ['MyPartial<{ readonly a: 1 }>', '{ readonly a?: 1 }']]) === '', '同态映射保留修饰符；-? 去掉可选');
});

await T('TS-036（未改，冒烟）手写 Pick / Omit / Record', async () => {
  ok(TC.diags('TS-036').length === 0, '编译零报错');
  ok(probe('TS-036', [['UserBrief', '{ id: number; name: string }'], ['UserNoAge', '{ id: number; name: string }'], ['Roles', '{ admin: string[]; user: string[] }']]) === '', '注释里的三个结果都对');
  ok(probe('TS-036', [['MyRecord<string, number>', '{ [x: string]: number }'], ['MyRecord<"a" | 3, boolean>', '{ a: boolean; 3: boolean }']]) === '', 'Record：任意字符串键是索引签名，字面量键是具体属性');
  ok(errs('TS-036', ['type Bad = MyPick<User, "id" | "nope">;']).length === 0, 'Pick 的 key 不在 keyof T 里：报错');
});

await T('TS-040 Partial 的应用（修前 users 只是 declare 出来的、没有运行时的值，顶层两句 updateUser 一跑就 ReferenceError）', async () => {
  const m = load('TS-040', ['users', 'updateUser', 'createConnection'], { console: cap() });
  ok(TC.diags('TS-040').length === 0, '编译零报错');
  const u = m.users.get(1);
  ok(u.id === 1 && u.name === '新名字' && u.age === 20 && u.email === 'new@example.com', '只传要改的字段：两次更新后其余字段保持原样');
  ok(JSON.stringify(m.createConnection()) === '{"host":"localhost","port":6379}' && JSON.stringify(m.createConnection({ port: 1 })) === '{"host":"localhost","port":1}', '默认值合并');
  ok(errs('TS-040', ['updateUser(1, { nickname: "x" });', 'updateUser(1, { age: "20" });']).length === 0, 'patch 里出现 User 没有的字段、类型不对：都报错');
});

await T('TS-041（未改，冒烟）Record 的典型用法', async () => {
  const m = load('TS-041', ['roleLabels', 'permissions', 'nextState'], { console: cap() });
  ok(TC.diags('TS-041').length === 0 && m.roleLabels.admin === '管理员' && m.permissions.viewer === false && m.nextState.idle === 'loading', '编译零报错；三张映射表都能取');
  ok(errs('TS-041', ['const bad: Record<Role, string> = { admin: "a" };', 'const bad2: Record<Role, string> = { admin: "a", editor: "b", viewer: "c", owner: "d" };']).length === 0, '少一个 key、多一个 key 都报错');
});

H.done(16);
process.exit(0);
})();
