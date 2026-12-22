// g162 行为断言 C 段：TS 19 张（TS-045 ~ TS-097）：4 张改动（TS-048、056、062、096）+ 15 张未改的冒烟
// TS 卡的两道检查：真编译器（本机自带 TypeScript，见 lib/tscheck.js）做类型检查 + esbuild 去类型后跑运行时
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g162c.js
process.env.FE26WD = process.env.FE26WD || '280000';   // 每条类型检查都要起一次编译，放宽看门狗
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const TC = require('../lib/tscheck.js');
const esbuild = require('../../fe26tools/node_modules/esbuild');
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')).join('|');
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

(async () => {
await T('TS-045（未改，冒烟）分布式条件类型', async () => {
  ok(TC.diags('TS-045').length === 0, '编译零报错');
  ok(probe('TS-045', [['A', '(string | number)[]'], ['B', 'string[] | number[]'], ['Strings', 'string | boolean']]) === '', '注释里的结果都对');
  ok(probe('TS-045', [['IsUnion<string | number>', 'true'], ['IsUnion<string>', 'false'], ['IsUnion<never>', 'false'], ['IsUnion<[string | number]>', 'false'], ['IsUnion<any>', 'false']]) === '', 'IsUnion：联合为 true，单个类型、never、元组、any 都是 false');
});

await T('TS-047（未改，冒烟）infer 与模板字面量', async () => {
  ok(TC.diags('TS-047').length === 0, '编译零报错');
  ok(probe('TS-047', [['A', '"Change"'], ['Path', '"a" | "b" | "c"'], ['B', '"user"'], ['EventName<"on">', '""'], ['EventName<"change">', 'never'], ['Split<"a">', '"a"']]) === '', '注释里的结果都对；匹配不上走 never');
});

await T('TS-048 递归条件类型（修前 Join<["a", "b", "c"], "."> 实际是 "a.b.c."：[] 也 extends string[]，最后一个元素后面照样拼了分隔符，注释写的是 "a.b.c"）', async () => {
  ok(TC.diags('TS-048').length === 0, '编译零报错');
  ok(probe('TS-048', [['A', 'number'], ['B', 'string | number'], ['C', '"ok"'], ['D', '"a.b.c"']]) === '', '注释里的四个结果都对');
  ok(probe('TS-048', [['Join<["a"], ".">', '"a"'], ['Join<[], ".">', '""'], ['Join<["a", "b", "c"], "-">', '"a-b-c"']]) === '', '单个元素、空元组都正确');
  ok(TC.diags('TS-048', { extra: TC.expect([['D', '"a.b.c."']]) }).length === 1, '不再带尾分隔符');
});

await T('TS-050（未改，冒烟）模板字面量 + 映射类型生成 getter', async () => {
  ok(TC.diags('TS-050').length === 0, '编译零报错');
  ok(probe('TS-050', [['PersonGetters', '{ getName: () => string; getAge: () => number }'], ['Validators<Person>', '{ validate_name: (value: string) => boolean; validate_age: (value: number) => boolean }']]) === '', '注释里的两个结果都对');
});

await T('TS-051（未改，冒烟）as 重映射', async () => {
  ok(TC.diags('TS-051').length === 0, '编译零报错');
  ok(probe('TS-051', [['NoKind', '{ id: number; name: string }'], ['Prefixed', '{ _id: number; _name: string; _kind: string }']]) === '', '注释里的两个结果都对');
  ok(probe('TS-051', [['{ [K in keyof { readonly a?: string } as `_${string & K}`]: { readonly a?: string }[K] }', '{ readonly _a?: string }']]) === '', '同态映射保留 readonly 与可选');
});

await T('TS-052（未改，冒烟）映射类型的修饰符', async () => {
  ok(TC.diags('TS-052').length === 0, '编译零报错');
  ok(probe('TS-052', [['Editable', '{ id: number; name: string }'], ['Complete', '{ readonly id: number; readonly name: string }']]) === '', '注释里的两个结果都对');
});

await T('TS-053（未改；Node 还不支持装饰器语法，esbuild 在 esnext 目标下原样透传，实跑器报 SyntaxError，工具限制）标准装饰器', async () => {
  ok(TC.diags('TS-053').length === 0, '编译零报错：标准装饰器的签名与用法都对');
  const c = cap();
  const js = esbuild.transformSync(H.block('TS-053').code, { loader: 'ts', format: 'cjs', target: 'es2022' }).code;   // 降到 es2022：装饰器被改写成普通调用
  const ret = new Function('console', `${js}\nreturn new OrderService().pay(7);`)(c);
  ok(flat(c.logs) === '调用 pay，参数： [100]|调用 pay 完成|调用 pay，参数： [7]|调用 pay 完成' && ret === '支付 7 元', '先打印日志再执行原方法，返回值原样透出');
});

await T('TS-056 声明文件（修前 declare module 里写 export default { request, debounce, version }：环境声明里的 export default 后面只能是标识符，编译报 TS2714）', async () => {
  ok(TC.diags('TS-056').length === 0, '编译零报错');
  // 声明文件要配上一个使用方才测得准：两份虚拟文件一起编译
  const decl = H.block('TS-056').code;
  const useOk = 'import lib, { request, type RequestOptions } from "untyped-lib";\nconst a1: Promise<unknown> = lib.request("/x", { timeout: 1 });\nconst a2: (n: number) => void = lib.debounce((n: number) => {}, 100);\nconst a3: string = lib.version;\nconst a4: RequestOptions = { retries: 2 };\nrequest("/y");';
  ok(TC.multi({ 'untyped-lib.ts': decl, 'use.ts': useOk }).length === 0, '命名导出与默认导出：请求、防抖（保留参数类型）、版本号都按声明检查');
  const bad = TC.multi({ 'untyped-lib.ts': decl, 'use.ts': 'import lib from "untyped-lib";\nlib.nope;\nlib.request("/x", { timeout: "1" });' });
  ok(bad.length === 2 && bad.every((x) => x.file === 'use.ts'), '不存在的导出、类型不对的参数：报错落在使用方');
  ok(TC.multi({ 'env.ts': decl.slice(decl.indexOf('// 全局环境变量声明')), 'use.ts': 'const url: string = import.meta.env.VITE_API_URL;' }).length === 1, '全局环境变量声明要配合 ImportMeta.env 才能取到（卡里只写了 ImportMetaEnv）');
  ok(TC.multi({ 'untyped-lib.ts': decl.replace(/const untypedLib: \{[\s\S]*?\};\n  export default untypedLib;[^\n]*/, 'export default { request, debounce, version };'), 'use.ts': 'const x = 1;' }).some((x) => x.code === 2714), '修前那句 export default { … } 在编译器下报 TS2714');
});

await T('TS-057（未改，冒烟）enum 与 const enum', async () => {
  const c = cap();
  const m = load('TS-057', ['Color', 'fast', 'Status'], { console: c });
  ok(TC.diags('TS-057').length === 0 && flat(c.logs) === 'Red', '编译零报错；数字枚举能反向取到名字');
  ok(m.Color.Red === 1 && m.Color.Green === 2 && m.Color.Blue === 3 && m.Color[3] === 'Blue' && m.fast === 2, '枚举成员的值；const enum 的引用被内联成数值');
  ok(probe('TS-057', [['Status', '"idle" | "loading" | "done"'], ['keyof typeof Status', '"Idle" | "Loading" | "Done"']]) === '', 'as const 替代方案：值与键的类型');
});

await T('TS-058（未改，冒烟）协变与逆变', async () => {
  const c = cap();
  const m = load('TS-058', ['feedAnimal', 'dogs', 'animals'], { console: c });
  ok(TC.diags('TS-058').length === 0 && m.animals === m.dogs, '编译零报错；Dog[] 赋给 Animal[]');
  m.feedAnimal({ name: 'a' });
  ok(flat(c.logs) === 'a', '能喂所有动物的函数也能喂狗');
  ok(errs('TS-058', ['const feedAnimal2: Feed<Animal> = (d: Dog) => d.breed;']).length === 0, '反过来：只喂狗的函数不能赋给 Feed<Animal>');
  ok(TC.diags('TS-058', { extra: 'interface M<T> { handle(t: T): void }\nconst m1: M<Animal> = { handle(d: Dog) { d.breed; } };' }).length === 0, '方法简写：参数双变');
  const d = TC.diags('TS-058', { extra: 'interface P<T> { handle: (t: T) => void }\nconst p1: P<Animal> = { handle: (d: Dog) => d.breed };' });
  ok(d.length === 1 && d[0].code === 2322, '属性箭头形式：严格逆变，同样的实现赋不进去');
});

await T('TS-059（未改，冒烟）手写 DeepPartial', async () => {
  ok(TC.diags('TS-059').length === 0, '编译零报错');
  ok(probe('TS-059', [['DeepPartial<Profile["user"]>', '{ name?: string | undefined; tags?: DeepPartial<string>[] | undefined; greet?: (() => void) | undefined }']]) === '', '每一层都可选，函数保持原样');
  ok(errs('TS-059', ['const bad: DeepPartial<Profile> = { version: "1" };']).length === 0, '类型不对：报错');
});

await T('TS-060（未改，冒烟）路由字符串提取参数类型', async () => {
  ok(TC.diags('TS-060').length === 0, '编译零报错');
  ok(probe('TS-060', [['Params', '{ id: string } & { postId: string }'], ['RouteParams<"/u/:id">', '{ id: string }'], ['RouteParams<"/home">', 'unknown']]) === '', '注释里的结果对；没有参数的路由是 unknown');
  ok(errs('TS-060', ['navigate("/user/:id/post/:postId", { id: "1" });']).length === 0, '缺少 postId：报错');
  ok(TC.diags('TS-060', { extra: 'navigate("/user/:id/post/:postId", { id: "1", postId: "9" });' }).length === 0, '参数齐全：不报错');
});

await T('TS-062 手写 Readonly 与 DeepReadonly（修前 DeepReadonly 用到的 Primitive 在这块代码里没定义，单独编译报 Cannot find name）', async () => {
  const m = load('TS-062', ['f'], { console: cap() });
  ok(TC.diags('TS-062').length === 0, '编译零报错（补上 Primitive 的定义之后）');
  ok(probe('TS-062', [['Frozen["user"]', '{ readonly name: string; readonly tags: readonly string[] }'], ['Frozen["onSave"]', '() => void']]) === '', '嵌套只读、数组变 readonly、函数保持原样');
  ok(errs('TS-062', ['f.user.name = "b";', 'f.user.tags.push("y");']).length === 0, '深层属性与只读数组都不能改');
  ok(m.f.user.name === 'a', '运行时照常');
});

await T('TS-064（未改，冒烟）PartialByKeys 与 OmitByKeys', async () => {
  const m = load('TS-064', ['p'], { console: cap() });
  ok(TC.diags('TS-064').length === 0 && m.p.id === 1, '编译零报错');
  ok(probe('TS-064', [['Patch', '{ id: number; name?: string; age?: number }'], ['NoAge', '{ id: number; name: string }']]) === '', '注释里的两个结果都对（交叉被 Omit 拍平成单一对象类型）');
  ok(errs('TS-064', ['const p2: Patch = {};']).length === 0, '缺少必填的 id：报错');
});

await T('TS-090（未改，冒烟）手写 DeepMutable', async () => {
  const m = load('TS-090', ['s'], { console: cap() });
  ok(TC.diags('TS-090').length === 0, '编译零报错');
  ok(probe('TS-090', [['Editable["user"]', '{ name: string; roles: string[] }']]) === '', '嵌套的 readonly 与只读数组都被去掉');
  ok(TC.diags('TS-090', { extra: 's.user.roles.push("x"); s.user.name = "c";' }).length === 0 && m.s.version === 2 && m.s.user.name === 'b', '深层属性可以改（卡里自己改过一次）');
});

await T('TS-092（未改，冒烟）Replace 与 ReplaceAll', async () => {
  ok(TC.diags('TS-092').length === 0, '编译零报错');
  ok(probe('TS-092', [['R1', '"foo-qux-baz"'], ['R2', '"foo-qux-qux"'], ['R3', '"abc"'], ['Replace<"aaaa", "aa", "b">', '"baa"'], ['ReplaceAll<"a-b-c", "-", "+">', '"a+b+c"']]) === '', '只替换第一处、递归替换全部、空 From 短路');
});

await T('TS-094（未改，冒烟）KebabCase 与 CamelCase', async () => {
  ok(TC.diags('TS-094').length === 0, '编译零报错');
  ok(probe('TS-094', [['K1', '"get-user-name-by-id"'], ['K2', '"user-id2-name"'], ['C1', '"getUserName"'], ['C2', '"userId2"'], ['KebabCase<"Get">', '"-get"'], ['KebabCase<"get">', '"get"'], ['CamelCase<"get">', '"get"']]) === '', '注释里的四个结果都对；首字母大写会带前导 -（答里已说明）');
});

await T('TS-096 递归统计字符串长度（修前 fixedLen 只是 declare 出来的、没有运行时的实现，顶层那句调用一跑就 ReferenceError）', async () => {
  ok(esbuild.transformSync(H.block('TS-096').code, { loader: 'ts', format: 'cjs', target: 'esnext' }).code.trim() === '', '去掉类型后没有任何运行时代码（调用留在注释里）');
  ok(TC.diags('TS-096').length === 0, '编译零报错');
  ok(probe('TS-096', [['L1', '3'], ['L2', '0'], ['L3', '2']]) === '', '注释里的三个结果都对');
  ok(probe('TS-096', [['LengthOfString<"a😀b">', '4']]) === '', '按码元计数：代理对算 2');
  ok(errs('TS-096', ['fixedLen("abc");']).length === 0 && TC.diags('TS-096', { extra: 'fixedLen("abcd");' }).length === 0, '长度不是 4 的传不进去');
});

await T('TS-097（未改，冒烟）类型解析相对路径', async () => {
  ok(TC.diags('TS-097').length === 0, '编译零报错');
  ok(probe('TS-097', [['P1', '"/a/b"'], ['P2', '"/a/c"'], ['P3', '"/a/b"'], ['DropLastSegment<"/a/b/c">', '"/a/b"'], ['ResolvePath<"/a/b">', '"/a/b"'], ['ResolvePath<"//a//b//">', '"/a/b/"']]) === '', '注释里的三个结果都对；连续斜杠合并');
});

H.done(19);
process.exit(0);
})();
