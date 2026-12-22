// 题卡行为断言的工具库：直接加载题卡代码块（TS/JSX 经 esbuild 转译）跑断言。
// 用法（在仓库根目录）：
//   const L = require('<仓库根>/ai/scripts/fe26/lib/base.js');
//   await L.T('VIZ-123 段名', async () => {
//     const { foo } = L.load('VIZ-123', ['foo'], { externalDep: stub });   // names=要导出的顶层标识符；stubs=代码里引用的外部标识
//     L.ok(cond, '说明');
//   });
//   L.done();
// 注意：题面（题目/答/评分点）是事实源——断言与题面冲突时先怀疑断言。
// esbuild 装在 ai/scripts/fe26tools/node_modules（被 .gitignore 的 node_modules/ 忽略，不会进提交）。
const fs = require('fs'), path = require('path');
const esbuild = require('../../fe26tools/node_modules/esbuild');
const REPO = path.resolve(__dirname, '../../../..');
const ROOT = path.join(REPO, 'work/target/26-fe-interview');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const noop = () => {};

function find(id) {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
    if (e.name.startsWith('_')) return [];
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : p.startsWith(path.join(d, id + '-')) ? [p] : [];
  });
  const hits = walk(ROOT);
  if (hits.length !== 1) throw new Error(`${id} 命中 ${hits.length} 张`);
  return hits[0];
}
const CODE = new Set(['javascript', 'typescript', 'js', 'ts', 'jsx', 'tsx', 'mjs', 'cjs']);   // 跳过 mermaid、文本块
function block(id, nth = 0) {
  const t = fs.readFileSync(find(id), 'utf8');
  const re = /```(\w+)\n([\s\S]*?)```/g; let m, i = 0;
  while ((m = re.exec(t))) if (CODE.has(m[1]) && i++ === nth) return { lang: m[1], code: m[2] };
  throw new Error('no block ' + id);
}
// zod 最小替身：任何构造、任何链式调用都不抛；parse / safeParse 原样返回。需要真实校验的用例自己传 require
const chain = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : chain), apply: () => chain });
const Z = new Proxy({}, { get: () => chain });
function load(id, names = [], stubs = {}, nth = 0, tail = '') {
  const b = block(id, nth);
  const loader = { javascript: 'js', typescript: 'ts', ts: 'ts', jsx: 'jsx', tsx: 'tsx' }[b.lang] || 'js';
  const src = b.code + tail + (names.length ? `\nmodule.exports = { ${names.join(', ')} };` : '');
  const js = esbuild.transformSync(src, { loader, format: 'cjs', target: 'esnext', jsx: 'automatic' }).code;
  const mod = { exports: {} };
  const keys = Object.keys(stubs).filter(k => k !== 'require');
  const req = stubs.require || (n => { if (n === 'zod') return Z; throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); });
  new Function('require', 'module', 'exports', ...keys, js)(req, mod, mod.exports, ...keys.map(k => stubs[k]));
  return mod.exports;
}
// 每段独立跑：一段抛异常不影响后面的段
async function T(name, fn) {
  try { await fn(); } catch (e) { fail++; console.log('  ✗ [异常] ' + name + '：' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
}
function done() {
  console.log(`\n通过 ${pass}，失败 ${fail}`);
  process.exit(fail ? 1 : 0);
}
module.exports = { ok, near, noop, T, done, load, block, find, ROOT, REPO, Z, chain };
