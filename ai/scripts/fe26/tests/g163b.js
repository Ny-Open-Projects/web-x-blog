// g163 行为断言 B 段：TS 15 张（TS-131 ~ TS-158）：8 张改动（TS-138、141、145、149、150、151、155、158）+ 7 张未改的冒烟
// TS 卡的三道检查：真编译器类型检查（本机自带 TypeScript + 仓库内隔离目录里的第三方类型包）+ 注释里的类型结果探针 + esbuild 去类型后跑运行时
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g163b.js
process.env.FE26WD = process.env.FE26WD || '280000';   // 每条类型检查都要起一次编译，放宽看门狗
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const { probe, errs, eq, count, TC } = require('../lib/tsassert.js');
process.on('uncaughtException', (e) => { process.stderr.write(`UNCAUGHT ${e && e.message}\n`); });
const cap = () => { const logs = []; const c = { logs }; for (const k of ['log', 'error', 'warn', 'info', 'debug']) c[k] = (...a) => { logs.push(a); }; c.time = () => {}; c.timeEnd = () => {}; return c; };
const flat = (logs) => logs.map((a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')).join('|');
const clean = (id) => TC.diags(id).length === 0;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('TS-131（未改；defineProps / withDefaults 是 Vue 编译宏，Node 里没有，实跑器报错，工具限制）defineProps 泛型声明', async () => {
  const c = cap();
  load('TS-131', [], { console: c, defineProps: () => ({ title: 't', items: [] }), withDefaults: (p, d) => ({ ...d, ...p }) });
  ok(TC.vueDiags('TS-131').length === 0 && flat(c.logs) === 't 0', '对着 vue 3.5 的类型检查零报错；默认值补上了 count');
  ok(TC.vueDiags('TS-131', { extra: 'const n: number = props.count;\nconst w: string = props.title;' }).length === 0, 'count 的类型是 number：withDefaults 去掉了 undefined');
  ok(TC.vueDiags('TS-131', { files: { 'w.tsx': 'const p = withDefaults(defineProps<{ a?: number; b?: number }>(), { a: 1 });\nconst q: number = p.a;\nconst r: number = p.b;' } }).length === 1, '没给默认值的可选 prop 仍是 number | undefined');
});

await T('TS-132（未改；defineEmits 是 Vue 编译宏，工具限制）defineEmits 类型签名', async () => {
  const emitted = [];
  const c = cap();
  load('TS-132', [], { console: c, defineEmits: () => (name, ...args) => { emitted.push([name, ...args]); } });
  ok(TC.vueDiags('TS-132').length === 0 && emitted.length === 2 && emitted[0].join() === 'change,a' && JSON.stringify(emitted[1][1]) === '{"id":1,"ok":true}', '两种写法都通过类型检查；顶层的两次 emit 参数如预期');
  ok(TC.vueDiags('TS-132', { files: { 'y.tsx': 'export {};\nconst emit = defineEmits<{ (e: "change", value: string): void }>();\nemit("change", 1);\nemit("nope");\nemit("change");' } }).length === 3, '调用签名：payload 类型不对、事件名不在范围内、缺参数，都报错');
  ok(TC.vueDiags('TS-132', { files: { 'z.tsx': 'export {};\nconst emit2 = defineEmits<{ submit: [p: { id: number }] }>();\nemit2("submit", { id: "1" });' } }).length === 1, '命名元组写法同样校验 payload');
});

await T('TS-134（未改；vue 是外部依赖，实跑器靠假包）ref 自动解包的类型', async () => {
  ok(clean('TS-134'), '编译零报错（对着 vue 3.5 的类型）');
  ok(eq('TS-134', 'typeof state.n', 'number') && eq('TS-134', 'typeof state.counter.count', 'number') && eq('TS-134', 'typeof raw.value', 'Counter'), 'reactive 对象里的 ref 被解包成值；shallowRef 原样持有类实例');
  ok(eq('TS-134', 'typeof list[0]', 'import("vue").Ref<number>'), '数组里的 ref 不解包：仍是 Ref<number>');
});

await T('TS-136（未改；vue 是外部依赖）InjectionKey', async () => {
  ok(clean('TS-136'), '编译零报错');
  ok(eq('TS-136', 'NonNullable<typeof theme>', '{ color: string; toggle: () => void }') && eq('TS-136', 'typeof theme2', '{ color: string; toggle: () => void }'), 'inject 的返回类型从 key 推导；带默认值时没有 undefined');
  ok(count('TS-136', 'const c1: string = theme.color;', 1) && count('TS-136', 'const c2: string = theme2.color;', 0) && count('TS-136', 'provide(ThemeKey, { color: "dark" });', 1), '不带默认值可能是 undefined；provide 少给字段报错');
});

await T('TS-138 React 泛型组件（修前 ComponentProps 没导入，块里也没有别的 import：编译报 Cannot find name）', async () => {
  const c = cap();
  const m = load('TS-138', ['List'], { console: c });
  ok(clean('TS-138'), '编译零报错（按 React JSX 编译，对着 @types/react 18）');
  ok(eq('TS-138', 'UserListProps["render"]', '(item: User) => React.ReactNode') && eq('TS-138', 'UserListProps["onSelect"]', '((item: User) => void) | undefined'), '先具象化再提取 Props：render 的入参是 User');
  ok(errs('TS-138', ['const r2: UserListProps["render"] = (u: { id: string }) => u;']).length === 0, '只收 id 的函数当不了 render：User 还有 name');
  const seen = [];
  const tree = m.List({ items: [{ id: '1' }, { id: '2' }], render: (i) => i.id, onSelect: (i) => { seen.push(i.id); } });
  const lis = tree.props.children;
  ok(tree.type === 'ul' && lis.length === 2 && lis[0].type === 'li' && lis[0].key === '1' && lis[0].props.children === '1', '渲染出列表：每项的 key 是 id，内容来自 render');
  lis[1].props.onClick();
  ok(seen.join() === '2', '点击把整项交给 onSelect');
});

await T('TS-140（未改，冒烟）事件处理器类型', async () => {
  const c = cap();
  const m = load('TS-140', ['onNameChange', 'onSelect', 'TextField'], { console: c });
  ok(clean('TS-140'), '编译零报错');
  ok(m.onNameChange({ target: { value: 'x' } }) === 'x' && m.onSelect({ target: { value: 'v' } }) === 'v', '原生事件处理器取到 target.value');
  const got = [];
  const el = m.TextField({ value: 5, onChange: (v) => { got.push(v); } });
  el.props.onChange({ target: { value: '6' } });
  ok(el.type === 'input' && el.props.value === 5 && got.join() === '6', '业务组件只向外抛值，不泄漏 event');
});

await T('TS-141 useReducer / useState（修前既没有 import react、Item 也没定义：useState、Item、useReducer 全是未声明标识符）', async () => {
  const c = cap();
  const m = load('TS-141', ['reducer'], { console: c, require: (n) => (n === 'react' ? { useState: (v) => [v, () => {}], useReducer: (r, init) => [init, () => {}] } : ext(n)) });
  ok(clean('TS-141'), '编译零报错');
  const a = { id: 'a', name: 'a' }; const b = { id: 'b', name: 'b' };
  ok(JSON.stringify(m.reducer({ list: [a], loading: false }, { type: 'add', item: b })) === JSON.stringify({ list: [a, b], loading: false }) && JSON.stringify(m.reducer({ list: [a], loading: false }, { type: 'clear' })) === '{"list":[],"loading":false}' && m.reducer({ list: [], loading: false }, { type: 'loading', on: true }).loading === true, 'reducer 三个分支');
  ok(count('TS-141', 'dispatch({ type: "nope" });\ndispatch({ type: "add" });', 2) && count('TS-141', 'setItems([...items, { id: "1", name: "x" }]);', 0), 'dispatch 的 type 不在联合中、缺字段都报错；items 的类型是 Item[]');
});

await T('TS-144（未改，冒烟）DeepPartialStrict', async () => {
  const c = cap();
  load('TS-144', [], { console: c });
  ok(clean('TS-144'), '编译零报错');
  ok(eq('TS-144', 'Patchable', '{ callback?: ((v: number) => void) | undefined; createdAt?: Date | undefined; meta?: { nested?: { deep?: string | undefined } | undefined } | undefined }'), '函数与 Date 原样保留，对象逐层可选');
  ok(eq('TS-144', 'DeepPartialStrict<Map<string, Date>>', 'Map<string, Date>') && eq('TS-144', 'DeepPartialStrict<Promise<{ a: 1 }>>', 'Promise<{ a?: 1 }>'), 'Map / Set 的键值递归，Promise 的值递归');
});

await T('TS-145 Jsonify（修前顶层 await 一个没定义的 res：加载即崩；注释把 Wire 写成 { tags: string[] }，实际 id 的键还在、值是 never，Date 也转成了 string）', async () => {
  const c = cap();
  const m = load('TS-145', ['fetchModel'], { console: c });
  ok(clean('TS-145'), '编译零报错');
  ok(eq('TS-145', 'Wire', '{ id: never; createdAt: string; tags: string[] }') && H.block('TS-145').code.includes('{ id: never; createdAt: string; tags: string[] }'), 'Jsonify 的结果与注释一致：方法剔除、Date 变 string、bigint 变 never');
  ok(eq('TS-145', 'Jsonify<{ a: Date; b: symbol; c: () => void; d: bigint[] }>', '{ a: string; b: never; d: never[] }'), '嵌套数组里的 bigint 也是 never；symbol 与方法的键被处理');
  const data = { tags: ['a'] };
  ok((await m.fetchModel({ json: async () => data })) === data, '断言留在函数里，调用时才执行');
});

await T('TS-149 Brand 品牌类型（修前顶层调用只有类型声明的 loadUser，一跑就 ReferenceError）', async () => {
  const c = cap();
  const m = load('TS-149', ['uid', 'oid'], { console: c });
  ok(clean('TS-149') && m.uid === 1 && m.oid === 2, '编译零报错；两个品牌值铸造出来，调用留在注释里');
  ok(errs('TS-149', ['loadUser(oid);', 'loadUser(1);']).length === 0, 'OrderId 与裸 number 都传不进 loadUser');
  ok(count('TS-149', 'const j: Jwt = "x";', 1) && count('TS-149', 'const j2: Jwt = makeJwt("x");', 0), 'Opaque 之后裸字符串不能直接当 Jwt');
});

await T('TS-150 DeepCamelize（修前顶层 await 一个没定义的 res：加载即崩）', async () => {
  const c = cap();
  const m = load('TS-150', ['loadUser'], { console: c });
  ok(clean('TS-150'), '编译零报错');
  ok(eq('TS-150', 'ViewModel', '{ userId: number; fullName: string; addressInfo: { streetName: string; zipCode: string } }') && eq('TS-150', 'UnderscoreToCamelCase<"a_b_c">', '"aBC"'), '注释里的结果对：键名深层转驼峰（每个下划线后面的那一段首字母大写）');
  ok(eq('TS-150', 'DeepCamelize<{ a_list: { b_key: string }[]; fn: () => void }>', '{ aList: { bKey: string }[]; fn: () => void }'), '数组元素递归，函数短路');
  await m.loadUser({ json: async () => ({ addressInfo: { zipCode: '1' } }) });
  ok(true, '断言留在函数里，调用不报错');
});

await T('TS-151 MutableDeep 严格版（修前 T extends readonly (infer U)[] ? DeepMutableStrict<U>[] 把元组也拍成普通数组，与答里「元组保持形状」不符）', async () => {
  const c = cap();
  const m = load('TS-151', ['e'], { console: c });
  ok(clean('TS-151'), '编译零报错');
  ok(eq('TS-151', 'Editable', '{ name: string; tags: string[]; format: (s: string) => string; meta: { version: number[] } }') && m.e.meta.version.join() === '1,2', '注释里的结果对；深层 readonly 全部解除');
  ok(eq('TS-151', 'DeepMutableStrict<readonly [1, 2]>', '[1, 2]') && eq('TS-151', 'DeepMutableStrict<readonly (readonly string[])[]>', 'string[][]'), '元组保持形状；嵌套只读数组逐层解除');
});

await T('TS-152（未改，冒烟）All / Any 元组布尔聚合', async () => {
  ok(clean('TS-152'), '编译零报错');
  ok(eq('TS-152', 'T1', 'true') && eq('TS-152', 'T2', 'false') && eq('TS-152', 'T3', 'false') && eq('TS-152', 'T4', 'true') && eq('TS-152', 'T5', 'true') && eq('TS-152', 'T6', 'false'), '注释里的六个结果都对');
  ok(eq('TS-152', 'All<[boolean, true]>', 'false') && eq('TS-152', 'Any<[true, false]>', 'true'), '包一层元组：boolean 不被拆成两半');
});

await T('TS-155 Filter 类型（修前联合版的 [T] extends [U] 锁不住 boolean：外层 T extends unknown 已经分发过，UnionFilter<string | boolean, true> 实际得 string | false，与「防 boolean 分发陷阱」不符）', async () => {
  ok(clean('TS-155'), '编译零报错');
  ok(eq('TS-155', 'Kept', '[1, 2]') && eq('TS-155', 'Clean', 'string | number'), '注释里的两个结果都对');
  ok(eq('TS-155', 'KeepBoolean', 'string | boolean') && eq('TS-155', 'UnionFilter<boolean, true>', 'boolean') && H.block('TS-155').code.includes('KeepBoolean'), 'boolean 整份判断：剔除 true 时 boolean 原样保留');
  ok(count('TS-155', 'type Naive<T, U> = T extends unknown ? (T extends U ? never : T) : never;\n' + TC.expect([['Naive<string | boolean, true>', 'string | false']]), 0), '朴素写法：boolean 拆成两半，剔除 true 后残留 false（编译器实测）');
});

await T('TS-158 递归类型的终止条件（修前 FlattenDeep 的 F extends unknown[] 会按元素分发：FlattenDeep<[1, boolean]> 得到 [1, true] 与 [1, false] 的联合）', async () => {
  ok(clean('TS-158'), '编译零报错');
  ok(eq('TS-158', 'L', '3') && eq('TS-158', 'U', '1 | "a" | true'), '注释里的两个结果都对');
  ok(eq('TS-158', 'FlattenDeep<[1, boolean, [2]]>', '[1, boolean, 2]') && eq('TS-158', 'FlattenDeep<[1, [2, [3]]]>', '[1, 2, 3]'), '元素是联合时不分发；嵌套数组拍平');
});

H.done(15);
process.exit(0);
})();
