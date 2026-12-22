// TS 题卡的类型检查工具：用本机已装的 TypeScript 对卡内 typescript 围栏做真正的类型检查（不经网络、不下载）
// 编译器路径取环境变量 FE26_TSDIR，默认指向本机某个应用自带的稳定版 typescript（只读调用，不改动它）
// 用法：const TC = require('../lib/tscheck.js'); TC.diags('TS-012') → [{ line, code, message }]
//       TC.diags('TS-012', { extra: TC.expect([['A', 'true'], ['B', 'false']]) }) → 追加「类型必须相等」的探针后应无报错
const fs = require('fs');
const path = require('path');
const L = require('./base.js');
const TSDIR = process.env.FE26_TSDIR || '/Applications/Qoder CN IDE.app/Contents/Resources/app/node_modules/typescript';   // 6.0.0-dev 自带 lib 的 .d.ts；AionClaw 自带的 6.0.3 稳定版把 lib 的 .d.ts 精简掉了，用不了
const ts = require(path.join(TSDIR, 'lib/typescript.js'));
// 第三方库的类型：仓库内隔离目录 ai/backups/fe26/pkgs/_tslibs（npm install --ignore-scripts 装的，只读 .d.ts，不执行包内代码）
const LIBS = path.join(__dirname, '..', '..', '..', 'backups', 'fe26', 'pkgs', '_tslibs', 'node_modules');
const HAS_LIBS = fs.existsSync(LIBS);
const OPTIONS = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  types: [],
  skipLibCheck: true,
  ...(HAS_LIBS ? { typeRoots: [LIBS] } : {}),
};
// 虚拟文件放在类型包目录的旁边（…/_tslibs/virtual/x.ts），import 就能按 node_modules 的查找规则找到那些类型包；没装类型包时放 /virtual
const VROOT = HAS_LIBS ? path.join(LIBS, '..', 'virtual') : '/virtual';
const JSX = { jsx: ts.JsxEmit.ReactJSX, jsxImportSource: 'react' };
const cache = new Map();
function host() {
  if (cache.has('host')) return cache.get('host');
  const h = ts.createCompilerHost(OPTIONS);
  cache.set('host', h);
  return h;
}
// diags(卡号, { extra, options, lib }): 卡内代码（+ extra 追加代码）的报错列表，只含卡本身这一份虚拟文件的
function diags(id, { extra = '', options = {}, lib } = {}) {
  const code = L.block(id).code + (extra ? '\n' + extra : '');
  const lang = L.block(id).lang;
  const tsx = lang === 'tsx' || lang === 'jsx';
  return multi({ [`${id}${tsx ? '.tsx' : '.ts'}`]: code }, { options: tsx ? { ...JSX, ...options } : options, lib });
}
// sourceDiags('名字.tsx' 或 '名字', 代码)：单份虚拟文件；名字以 .tsx 结尾时按 React JSX 编译
function sourceDiags(name, code, opts = {}) {
  const tsx = /\.tsx$/.test(name);
  return multi({ [`${name}${tsx ? '' : '.ts'}`]: code }, tsx ? { options: { ...JSX, ...opts.options } } : opts);
}
// vueDiags(卡号, { extra, files })：带上 Vue 的 <script setup> 编译宏（defineProps / withDefaults / defineEmits 是全局声明，随 import 'vue' 进入程序）
function vueDiags(id, { extra = '', files = {} } = {}) {
  return multi({ 'vue-globals.ts': "import 'vue';", [`${id}.ts`]: L.block(id).code + (extra ? '\n' + extra : ''), ...files }).filter((d) => d.file !== 'vue-globals.ts');
}
// multi({ 虚拟文件名: 代码, … })：多份虚拟文件一起编译（声明文件 + 使用方这种两份文件的场景），返回全部报错，带 file 字段
function multi(files, { options = {}, lib } = {}) {
  const opts = { ...OPTIONS, ...options, ...(lib ? { lib } : {}) };
  const h = ts.createCompilerHost(opts);
  const names = Object.keys(files);
  const virt = (f) => names.find((n) => path.resolve(f) === path.resolve(VROOT, n));
  const origRead = h.readFile;
  const origGet = h.getSourceFile;
  const origExists = h.fileExists;
  h.readFile = (f) => (virt(f) ? files[virt(f)] : origRead.call(h, f));
  h.fileExists = (f) => !!virt(f) || origExists(f);
  h.getSourceFile = (f, lang, onError, shouldCreate) => {
    const n = virt(f);
    return n ? ts.createSourceFile(f, files[n], lang, true) : origGet.call(h, f, lang, onError, shouldCreate);
  };
  const prog = ts.createProgram({ rootNames: names.map((n) => path.resolve(VROOT, n)), options: opts, host: h });
  const out = [];
  for (const d of ts.getPreEmitDiagnostics(prog)) {
    if (!d.file) continue;   // 只报虚拟文件里的，标准库的报错不关心
    const pos = d.file.getLineAndCharacterOfPosition(d.start || 0);
    out.push({ file: virt(d.file.fileName), line: pos.line + 1, code: d.code, message: ts.flattenDiagnosticMessageText(d.messageText, '\n') });
  }
  return out;
}
// 严格相等（比 Assignable 更严：能区分 any / 联合的先后 / 可选性）
// 探针辅助类型用带前缀的名字：题卡自己常定义 Equal / Expect（类型体操卡），重名会报 Duplicate identifier
const EQUAL = 'type __Fe26Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;\ntype __Fe26Expect<T extends true> = T;\n';
function expect(pairs) {
  // pairs: [[表达式, 期望类型]]，每对生成一条 `type __pN = __Fe26Expect<__Fe26Equal<表达式, 期望类型>>`
  return EQUAL + pairs.map(([a, b], i) => `type __p${i} = __Fe26Expect<__Fe26Equal<${a}, ${b}>>;`).join('\n');
}
// 应当报错 / 不应当报错的语句：每条前面加 @ts-expect-error，报错位置不对或没报错都会留下诊断
function errors(stmts) {
  return stmts.map((s) => `// @ts-expect-error\n${s}`).join('\n');
}
module.exports = { ts, version: ts.version, diags, sourceDiags, multi, vueDiags, expect, errors };
if (require.main === module) {
  for (const id of process.argv.slice(2)) {
    const d = diags(id);
    console.log(`${id} [ts ${ts.version}] ${d.length ? d.length + ' 条报错' : '无报错'}`);
    for (const x of d) console.log(`  L${x.line} TS${x.code} ${x.message}`);
  }
  process.exit(0);
}
