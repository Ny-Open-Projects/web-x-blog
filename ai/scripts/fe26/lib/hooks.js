// 行为断言公共头（React 类题卡用）：load（javascript 块里有 JSX 时自动回退 jsx loader + 自定义 require）、
// 迷你 Hook 渲染器、可控定时器 / rAF / 事件源 / zustand 替身、段数核对与看门狗。
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g203a.js
//   const H = require('../lib/hooks.js');
//   await H.T('ZSM-133 段名', async () => { ... H.ok(cond, '说明'); });
//   H.done(22);   // 22 = 本文件的断言段数
const path = require('path');
const L = require('./base.js');
const esbuild = require('../../fe26tools/node_modules/esbuild');
const J = JSON.stringify;
// 题卡定位要扫整棵目录树，按 id 缓存代码块
const blockCache = new Map();
const block = (id, nth = 0) => { const k = id + ':' + nth; if (!blockCache.has(k)) blockCache.set(k, L.block(id, nth)); return blockCache.get(k); };
function load(id, names = [], stubs = {}, tail = '') {
  const b = block(id);
  let src = b.code + tail + (names.length ? `\nmodule.exports = { ${names.join(', ')} };` : '');
  // stubs.import(fn)：把动态 import() 改接替身（esbuild 在 cjs 下会原样保留 import()，直接执行会去磁盘找模块）
  const dyn = typeof stubs.import === 'function';
  if (dyn) src = src.replace(/\bimport\s*\(/g, '__dynImport(');
  const base = { format: 'cjs', target: 'esnext', jsx: 'automatic' };
  // 按题卡围栏的语言选 loader；javascript / typescript 块里混有 JSX 时退到 jsx / tsx，标成 javascript 却写了 TS 的依次退到 ts / tsx（与实跑器一致）
  const loaders = { javascript: ['js', 'jsx', 'ts', 'tsx'], js: ['js', 'jsx', 'ts', 'tsx'], typescript: ['ts', 'tsx', 'js', 'jsx'], ts: ['ts', 'tsx', 'js', 'jsx'], jsx: ['jsx'], tsx: ['tsx'] }[b.lang] || ['js', 'jsx'];
  let js; let lastErr;
  for (const loader of loaders) {
    try { js = esbuild.transformSync(src, { ...base, loader }).code; break; } catch (e) { lastErr = e; }
  }
  if (!js) throw lastErr;
  const mod = { exports: {} };
  const keys = Object.keys(stubs).filter((k) => k !== 'require' && k !== 'import');
  if (dyn) keys.push('__dynImport');
  // 没有 import 的题卡经 esbuild 也会 require('react/jsx-runtime')：一律给最小替身
  const req = (n) => n === 'react/jsx-runtime' ? RT : stubs.require ? stubs.require(n) : (() => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); })();
  new Function('require', 'module', 'exports', ...keys, js)(req, mod, mod.exports, ...keys.map((k) => (k === '__dynImport' ? stubs.import : stubs[k])));
  return mod.exports;
}
// 顶层 await 的题卡（cjs 转译不了）：整块包进 async 函数再跑，等它跑完才返回；要取的值用 tail 写到传进来的对象上
//   const out = {}; await H.loadTLA('WEB-062', { fetch, __out: out }, '__out.rows = rows;');
async function loadTLA(id, stubs = {}, tail = '') {
  const b = block(id);
  const src = `async function __fe26main() {\n${b.code}\n${tail}\n}\nreturn __fe26main();`;
  const base = { format: 'cjs', target: 'esnext', jsx: 'automatic' };
  const loaders = { javascript: ['js', 'jsx', 'ts', 'tsx'], js: ['js', 'jsx', 'ts', 'tsx'], typescript: ['ts', 'tsx', 'js', 'jsx'], ts: ['ts', 'tsx', 'js', 'jsx'], jsx: ['jsx'], tsx: ['tsx'] }[b.lang] || ['js', 'jsx'];
  let js; let lastErr;
  for (const loader of loaders) {
    try { js = esbuild.transformSync(src, { ...base, loader }).code; break; } catch (e) { lastErr = e; }
  }
  if (!js) throw lastErr;
  const keys = Object.keys(stubs).filter((k) => k !== 'require' && k !== 'import');
  const req = (n) => n === 'react/jsx-runtime' ? RT : stubs.require ? stubs.require(n) : (() => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); })();
  const mod = { exports: {} };
  return new Function('require', 'module', 'exports', ...keys, js)(req, mod, mod.exports, ...keys.map((k) => stubs[k]));
}
// JSX 自动运行时的最小替身：元素就是普通对象 { type, props, key }
const Fragment = Symbol('Fragment');
const jsx = (type, props, key) => ({ type, props, key });
const RT = { jsx, jsxs: jsx, Fragment };
// 迷你 Hook 渲染器：一个实例对应一个组件实例；set 之后由测试调 rerender / flush 模拟 React 重渲染，effect 在渲染后执行
function h() {
  const slots = []; let idx = 0, dirty = false, Comp = null, lastProps, out, unmounted = false, lateSets = 0;
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const hooks = {
    useState(init) { const k = idx++; if (!(k in slots)) slots[k] = typeof init === 'function' ? init() : init;
      const set = (v) => { if (unmounted) lateSets++; slots[k] = typeof v === 'function' ? v(slots[k]) : v; dirty = true; };
      return [slots[k], set]; },
    useRef(init) { const k = idx++; if (!(k in slots)) slots[k] = { current: init }; return slots[k]; },
    useMemo(fn, deps) { const k = idx++; const p = slots[k]; if (!p || !same(p.deps, deps)) slots[k] = { deps, value: fn() }; return slots[k].value; },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    // deps 变了要重跑 effect：保留上一版的 cleanup（与 React 一致，先清旧的再跑新的）
    useEffect(fn, deps) { const k = idx++; const p = slots[k]; if (!p || !same(p.deps, deps)) slots[k] = { deps, fn, run: true, cleanup: p?.cleanup }; },
  };
  function render(props) {
    lastProps = props; idx = 0; dirty = false;
    out = Comp(props);
    for (const s of slots) if (s && s.run) { s.run = false; if (s.cleanup) s.cleanup(); s.cleanup = s.fn(); }
    return out;
  }
  return {
    hooks,
    mount(C, props) { Comp = C; return render(props); },
    rerender(props = lastProps) { return render(props); },
    flush(max = 10) { let n = 0; while (dirty && n++ < max) render(lastProps); return n; },
    unmount() { unmounted = true; for (const s of slots) if (s && s.cleanup) { s.cleanup(); s.cleanup = null; } },
    dirty: () => dirty, out: () => out, lateSets: () => lateSets,
  };
}
const hookStubs = (hh) => ({ useState: hh.hooks.useState, useRef: hh.hooks.useRef, useMemo: hh.hooks.useMemo, useCallback: hh.hooks.useCallback, useEffect: hh.hooks.useEffect });
// 浅层查找：只看已生成的元素树，不展开子组件（子组件由被测组件自己调用）
function findAll(node, pred, acc = []) {
  if (node == null || typeof node === 'boolean') return acc;
  if (Array.isArray(node)) { node.forEach((n) => findAll(n, pred, acc)); return acc; }
  if (typeof node === 'object' && 'type' in node) { if (pred(node)) acc.push(node); findAll(node.props?.children, pred, acc); }
  return acc;
}
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node === 'object' && 'type' in node) return textOf(node.props?.children);
  return String(node);
}
// require 替身：react → 迷你 hooks；react/jsx-runtime → RT；其余按表查，查不到报 EXT
function reqReact(hooks, extra = {}) {
  return (n) => n === 'react' ? hooks : n === 'react/jsx-runtime' ? RT : n in extra ? extra[n] : (() => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); })();
}
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const throws = async (fn) => { try { await fn(); return ''; } catch (e) { return (e && e.message) || String(e); } };
const noUnhandled = []; process.on('unhandledRejection', (e) => { noUnhandled.push(String((e && e.message) || e)); });
// 可控定时器：setTimeout / clearTimeout 作为自由标识符注入题卡
function fakeTimers() {
  let now = 0, seq = 0; const map = new Map();
  const set = (fn, ms = 0) => { const id = ++seq; map.set(id, { fn, at: now + ms }); return id; };
  const clear = (id) => { map.delete(id); };
  const tickMs = async (ms) => {
    await new Promise((r) => setTimeout(r, 0));   // 先让微任务跑完：题卡里的定时器多半是在 await 之后才注册的
    const end = now + ms;
    for (;;) {
      const next = [...map].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      now = next[1].at; map.delete(next[0]); next[1].fn();
      await new Promise((r) => setTimeout(r, 0));
    }
    now = end;
  };
  return { set, clear, tick: tickMs, size: () => map.size, at: (id) => map.get(id)?.at, now: () => now };
}
// 可控 rAF：requestAnimationFrame / cancelAnimationFrame 作为自由标识符注入题卡；frame() 走一帧
function fakeRaf() {
  let seq = 0; const map = new Map();
  const raf = (fn) => { const id = ++seq; map.set(id, fn); return id; };
  const caf = (id) => { map.delete(id); };
  const frame = () => { const cur = [...map]; map.clear(); for (const [, fn] of cur) fn(); };
  return { raf, caf, frame, size: () => map.size };
}
// 事件源替身：addEventListener / removeEventListener，支持 { signal, once }
function fakeTarget() {
  const map = new Map(); const calls = [];
  const remove = (type, fn) => { const arr = map.get(type) || []; const i = arr.findIndex((x) => x.fn === fn); if (i >= 0) arr.splice(i, 1); };
  const add = (type, fn, opt = {}) => {
    calls.push({ type, fn, opt });
    if (!map.has(type)) map.set(type, []);
    map.get(type).push({ fn, opt });
    if (opt.signal) opt.signal.addEventListener('abort', () => remove(type, fn));
  };
  const fire = (type, ev = {}) => {
    for (const { fn, opt } of [...(map.get(type) || [])]) { if (opt.once) remove(type, fn); fn(ev); }
  };
  return { addEventListener: add, removeEventListener: remove, fire, calls, count: (t) => (map.get(t) || []).length };
}
// zustand 最小替身：create(init) 返回可当 hook 用的函数，带 getState / setState
function fakeZustand() {
  const stores = [];
  const create = (init) => {
    let state;
    const set = (p) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; };
    state = init(set, () => state);
    const use = (sel) => (sel ? sel(state) : state);
    use.getState = () => state;
    use.setState = set;
    stores.push(use);
    use.__init = init;
    return use;
  };
  return { create, stores };
}
// 每段断言记名：结束时核对段数（防「await 等不到 → 事件循环空了进程静默退出、后面的卡根本没跑」）
// 输出一律用 writeSync：macOS 上管道是异步写，console.log 之后紧跟 process.exit 会把输出丢掉
const say = (s) => { try { require('fs').writeSync(1, s + '\n'); } catch (e) {} };
let pass = 0, fail = 0;
const ran = [];
const ok = (c, m) => { if (c) pass++; else { fail++; say('  ✗ ' + m); } };
const T = async (name, fn) => {
  if (process.env.FE26V) say('· ' + name);
  try { await fn(); } catch (e) { fail++; say('  ✗ [异常] ' + name + '：' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); }
  ran.push(name);
};
// 看门狗：有 await 等不到时事件循环会空、进程静默退出（exit 0 无输出）——留着它，到点把已完成的段打出来
const wd = setTimeout(() => { say(`⚠ ${Number(process.env.FE26WD) || 120000}ms 内没跑完，断言在第 ${ran.length + 1} 段卡住；已完成：` + ran.join(' | ')); process.exit(3); }, Number(process.env.FE26WD) || 120000);
const done = (expected) => {
  clearTimeout(wd);
  ok(ran.length === expected, `断言段数 ${ran.length}（应为 ${expected}）`);
  say(`\n通过 ${pass}，失败 ${fail}`);
  process.exit(fail ? 1 : 0);
};
module.exports = { L, J, load, loadTLA, block, ok, near: L.near, T, done, h, hookStubs, findAll, textOf, RT, Fragment, jsx, reqReact, fakeTimers, fakeRaf, fakeTarget, fakeZustand, tick, throws, noUnhandled };
