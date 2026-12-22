#!/usr/bin/env node
'use strict';
// 26 号课题卡代码块实跑子进程（由 fe26_block_runner.js 经 IPC 派单，不要直接调用）。
// 每个代码块在全新的 vm 上下文里执行：时间加速 10 倍（定时器与 Date / performance 时钟同步缩放），
// 可选挂载记录式 DOM 垫片（已知 API 走最小实现，未知成员放行并记名，交人工判断）。
const vm = require('vm');
const util = require('util');
const { setTimeout: setTimeoutReal, setInterval: setIntervalReal,
  clearTimeout: clearTimeoutReal, clearInterval: clearIntervalReal } = require('timers');

const TIME_SCALE = 10;      // 1s 定时器 → 100ms 真实时间
const BUDGET_MS = 3000;     // 单块异步等待的真实时间上限（≈ 30s 演示时间）
const SYNC_TIMEOUT = 4000;  // 同步死循环的 vm 中断阈值

let cur = null;             // 当前作业的收集器；作业结束后到达的异步错误丢弃
const note = s => { if (cur) cur.problems.push(s); };
process.on('uncaughtException', e => note(errText(e)));
process.on('unhandledRejection', r => note(errText(r)));

function errText(e) {
  if (typeof e === 'string') return { msg: e, frames: [] };
  const name = e && e.name !== undefined ? String(e.name) : 'Error';
  const message = e && e.message !== undefined ? String(e.message) : String(e);
  const frames = [];
  const stack = typeof (e && e.stack) === 'string' ? e.stack : '';
  for (const m of stack.matchAll(/block\.js:(\d+):(\d+)/g)) frames.push([+m[1], +m[2]]);
  return { msg: name + ': ' + message, frames, code: e && e.code };
}

function fmt(v) {
  if (v && typeof v === 'object' && typeof v.message === 'string' &&
      typeof v.name === 'string' && typeof v.stack === 'string') return v.name + ': ' + v.message;
  return util.inspect(v, { depth: 4, breakLength: 160, maxArrayLength: 40, maxStringLength: 300, compact: 3 });
}

async function run(job) {
  const t0 = Date.now();
  const out = []; const problems = []; const hits = new Set();
  cur = { out, problems, hits };
  const timers = new Set(); const intervals = new Set();
  const base = count(process.getActiveResourcesInfo());
  const clock = () => t0 + (Date.now() - t0) * TIME_SCALE;
  // 题卡常临时改写 Date.now（时钟 mock / 确定性重放）：拦截 set，别写到真实 Date 上把 clock() 变成递归
  let nowOverride = null;
  const FakeDate = new Proxy(Date, {
    construct(t, a) { return a.length === 0 ? new t(clock()) : Reflect.construct(t, a); },
    apply() { return new Date(clock()).toString(); },
    get(t, p) { return p === 'now' ? (nowOverride || (() => clock())) : Reflect.get(t, p); },
    set(t, p, v) { if (p === 'now') { nowOverride = v; return true; } return Reflect.set(t, p, v); },
  });
  const line = (...a) => {
    if (out.length >= 80) return;
    out.push(a.map(x => (typeof x === 'string' ? x : fmt(x))).join(' ').replace(/\s+/g, ' ').slice(0, 500));
  };
  const setT = (fn, ms, rep) => {
    if (typeof fn !== 'function') throw new TypeError('"callback" argument must be of type function');
    const delay = Math.max(1, Math.round((Number(ms) || 0) / TIME_SCALE));
    let id;
    const cb = () => { if (!rep) timers.delete(id); fn(); };
    id = rep ? setIntervalReal(cb, delay) : setTimeoutReal(cb, delay);
    (rep ? intervals : timers).add(id);
    return id;
  };
  const clear = (id, rep) => {
    (rep ? clearIntervalReal : clearTimeoutReal)(id);
    timers.delete(id); intervals.delete(id);
  };

  const g = {};
  const ctx = vm.createContext(g);
  g.console = {
    log: line, info: line, warn: line, error: line, debug: line, dir: line, table: line, trace() {},
    group() {}, groupCollapsed() {}, groupEnd() {}, time() {}, timeEnd() {}, timeLog() {}, count() {}, countReset() {},
    assert(c, ...m) { if (!c) problems.push({ msg: 'console.assert 失败: ' + m.map(fmt).join(' '), frames: [] }); },
  };
  g.require = makeRequire(hits);
  g.module = { exports: {} };
  g.exports = g.module.exports;
  g.setTimeout = (fn, ms) => setT(fn, ms, false);
  g.clearTimeout = id => clear(id, false);
  g.setInterval = (fn, ms) => setT(fn, ms, true);
  g.clearInterval = id => clear(id, true);
  g.requestAnimationFrame = fn => setT(fn, 16, false);
  g.cancelAnimationFrame = id => clear(id, false);
  g.requestIdleCallback = fn => setT(() => fn({ timeRemaining: () => 50, didTimeout: false }), 0, false);
  g.cancelIdleCallback = id => clear(id, false);
  g.queueMicrotask = queueMicrotask;
  g.setImmediate = setImmediate;
  g.clearImmediate = clearImmediate;
  g.Date = FakeDate;
  g.performance = {
    now: () => clock() - t0, timeOrigin: t0, mark: () => ({}), measure() {}, clearMarks() {}, clearMeasures() {},
    getEntries: () => [], getEntriesByType: () => [], getEntriesByName: () => [], timing: {}, navigation: {},
  };
  for (const k of ['process', 'Buffer', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder', 'AbortController',
    'AbortSignal', 'structuredClone', 'crypto', 'Blob', 'File', 'ReadableStream', 'WritableStream', 'TransformStream',
    'CompressionStream', 'DecompressionStream', 'MessageChannel', 'MessagePort', 'atob', 'btoa']) {
    if (globalThis[k] !== undefined) g[k] = globalThis[k];
  }
  // 离线：真实网络一律拒绝（题卡若自带 mock 会覆盖 globalThis.fetch）
  g.fetch = () => Promise.reject(Object.assign(new Error('EXT fetch：离线垫片不可用'), { code: 'EXT' }));
  if (job.shim) installDom(g, hits, line, clock);
  vm.runInContext('window = self = parent = top = frames = globalThis;', ctx);

  let syncErr = null; let timedOut = false;
  try {
    new vm.Script(job.code, { filename: 'block.js' }).runInContext(ctx, { timeout: SYNC_TIMEOUT });
  } catch (e) {
    if (/Script execution timed out/.test(e.message)) timedOut = true; else syncErr = errText(e);
  }
  const deadline = t0 + BUDGET_MS;
  if (!timedOut) {
    for (;;) {
      await new Promise(r => setImmediate(r));
      if (timers.size === 0 || Date.now() > deadline) break;
      await new Promise(r => setTimeoutReal(r, 2));
    }
  }
  const pending = timedOut ? timers.size + intervals.size : intervals.size;
  for (const id of [...timers, ...intervals]) clear(id, intervals.has(id));
  cur = null;

  // 题卡若留下 server / socket 等句柄，作业结束后直接退出子进程，由父进程按需重拉
  const left = count(process.getActiveResourcesInfo());
  const leftover = [...left.keys()].filter(k => !/ImmediateWrap/.test(k) && left.get(k) > (base.get(k) || 0));

  const status = timedOut ? 'TIMEOUT' : (syncErr || problems.length) ? 'ERR' : pending ? 'OK*' : 'OK';
  return {
    status, out, pending,
    err: syncErr ? { msg: syncErr.msg, code: syncErr.code, frames: syncErr.frames.slice(0, 3) } : null,
    problems: problems.slice(0, 5).map(p => (p.frames ? { msg: p.msg, code: p.code, frames: p.frames.slice(0, 3) } : p)),
    hits: [...hits].slice(0, 40), ms: Date.now() - t0,
    exit: leftover.length > 0, leftover,
  };
}

function count(a) { return a.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map()); }

process.on('message', async job => {
  let res;
  try { res = await run(job); } catch (e) { cur = null; res = { status: 'ERR', out: [], err: errText(e), problems: [], hits: [], ms: 0 }; }
  res.id = job.id;
  process.send(res);
  if (res.exit) setTimeoutReal(() => process.exit(0), 5);
});

// ---------- 外部包垫片：只提供“能定义、不渲染”的最小实现；其余包一律 EXT_DEP ----------
function makeRequire(hits) {
  const real = require('module').createRequire(__filename);
  const builtin = new Set(require('module').builtinModules.flatMap(m => [m, 'node:' + m]));
  const react = fakeReact();
  const fakes = {
    react: () => react,
    'react/jsx-runtime': () => ({ jsx: react.createElement, jsxs: react.createElement, Fragment: 'fragment' }),
    'react/jsx-dev-runtime': () => ({ jsxDEV: react.createElement, Fragment: 'fragment' }),
    'react-dom': () => ({ createPortal: () => null, flushSync: fn => fn(), hydrate() {}, render() {}, unmountComponentAtNode() {} }),
    'react-dom/client': () => ({ createRoot: () => ({ render() {}, unmount() {} }), hydrateRoot: () => ({ render() {}, unmount() {} }) }),
    'react-dom/server': () => ({ renderToString: () => '', renderToStaticMarkup: () => '' }),
    'react-dom/test-utils': () => ({ act: fn => fn() }),
    'react-test-renderer': () => ({ create: () => ({ toJSON: () => null, unmount() {} }) }),
    vue: () => fakeVue(), '@vue/reactivity': () => fakeVue(), '@vue/composition-api': () => fakeVue(),
    'solid-js': () => fakeSolid(), preact: () => react, 'preact/hooks': () => react,
  };
  return id => {
    if (id in fakes) { hits.add('fake:' + id); return fakes[id](); }
    if (id.startsWith('node:') || builtin.has(id)) return real(id);
    throw Object.assign(new Error('EXT_DEP: ' + id + '（外部依赖，离线不可用）'), { code: 'EXT_DEP' });
  };
}

function noop() {}
// React 垫片：类/组件能定义、createElement 出普通对象、hooks 可在顶层调用；不渲染
function fakeReact() {
  const R = {
    version: '19.0.0', Fragment: 'fragment', Suspense: 'suspense', StrictMode: 'strict', Profiler: 'profiler',
    createElement: (type, props, ...children) => ({
      type, props: { ...(props || {}), children: children.length > 1 ? children : children[0] }, key: (props && props.key) ?? null }),
    cloneElement: (e, p) => ({ ...e, props: { ...e.props, ...p } }), isValidElement: e => !!(e && e.type),
    createContext: v => ({ _v: v, Provider: 'provider', Consumer: 'consumer', displayName: '' }),
    Component: class { constructor(p) { this.props = p || {}; this.state = {}; } },
    createRef: () => ({ current: null }), memo: c => c, forwardRef: r => r, lazy: () => null, startTransition: fn => fn(),
    Children: { map: (a, f) => [].concat(a).map(f), toArray: a => [].concat(a), only: a => a, forEach: (a, f) => [].concat(a).forEach(f) },
    useCallback: fn => fn, useMemo: fn => fn(), useDebugValue() {}, useImperativeHandle() {}, useId: () => ':r0:',
    useRef: v => ({ current: v }), useState: v => [typeof v === 'function' ? v() : v, () => {}],
    useReducer: (r, init, initFn) => [initFn ? initFn(init) : init, () => {}],
    useEffect() {}, useLayoutEffect() {}, useInsertionEffect() {}, useContext: c => c._v,
    useDeferredValue: v => v, useTransition: () => [false, fn => fn()], useSyncExternalStore: (s, get) => get(),
    useOptimistic: v => [v, () => {}], useActionState: (fn, init) => [init, () => {}],
  };
  R.PureComponent = class extends R.Component {};
  R.default = R;
  return R;
}

// Vue 垫片：ref/computed 顶层可用，无响应式依赖收集
function fakeVue() {
  const isRef = v => !!v && typeof v === 'object' && 'value' in v;
  const V = {
    version: '3.5.0', ref: v => ({ value: v }), shallowRef: v => ({ value: v }), reactive: v => v, shallowReactive: v => v,
    readonly: v => v, toRef: (o, k) => ({ get value() { return o[k]; }, set value(v) { o[k] = v; } }), toRefs: o => o,
    computed: f => (typeof f === 'function' ? { get value() { return f(); } }
      : { get value() { return f.get(); }, set value(v) { if (f.set) f.set(v); } }),
    customRef: f => { const r = f(noop, noop); return { get value() { return r.get(); }, set value(v) { r.set(v); } }; },
    triggerRef() {}, watch: () => () => {}, watchEffect: () => () => {}, watchPostEffect: () => () => {}, watchSyncEffect: () => () => {},
    effect: fn => fn(), effectScope: () => ({ run: fn => fn && fn(), stop() {} }),
    onMounted: noop, onUnmounted: noop, onBeforeMount: noop, onBeforeUnmount: noop, onUpdated: noop, onActivated: noop, onDeactivated: noop,
    onErrorCaptured: noop, onRenderTracked: noop, onRenderTriggered: noop, onServerPrefetch: noop,
    nextTick: () => Promise.resolve(), defineComponent: c => c, defineAsyncComponent: () => null, defineExpose: noop,
    h: (type, props, children) => ({ type, props: props || {}, children }), getCurrentInstance: () => null, inject: (k, d) => d, provide: noop,
    isRef, unref: v => (isRef(v) ? v.value : v), toRaw: v => v, markRaw: v => v,
    useModel: () => ({ value: undefined }), useSlots: () => ({}), useAttrs: () => ({}), useCssModule: () => ({}),
  };
  V.default = V;
  return V;
}

// Solid 垫片：signal 顶层可用，无依赖收集
function fakeSolid() {
  const S = {
    createSignal: v => [() => v, () => {}], createMemo: fn => () => fn(), createEffect: fn => fn(), createComputed: fn => fn(),
    createRenderEffect: fn => fn(), onMount: noop, onCleanup: noop, untrack: fn => fn(), batch: fn => fn(),
    createRoot: dispose => fn(dispose), createContext: v => ({ Provider: 'provider', _v: v }), useContext: c => c._v, getOwner: () => null,
    createComponent: (c, p) => ({ type: c, props: p }), For: 'for', Show: 'show', Switch: 'switch', Match: 'match',
    ErrorBoundary: 'error-boundary', Suspense: 'suspense', lazy: () => null,
    createResource: f => [f, { mutate() {}, refetch() {} }], observable: v => v, from: v => v,
    mapArray: (a, f) => a.map(f), indexArray: (a, f) => a.map((x, i) => () => f(x, i)),
  };
  S.default = S;
  return S;
}

// ---------- DOM 垫片：记录式，未知成员放行并记名 ----------
function installDom(g, hits, line, clock) {
  const hit = s => hits.add(s);
  // lenient：未知成员的替身，可调用可链式，不抛错
  const lenient = label => {
    const f = function () { return lenient(label + '()'); };
    return new Proxy(f, {
      get(_, p) {
        if (p === 'then') return undefined;
        if (p === Symbol.toPrimitive) return () => 0;
        if (p === 'length') return 0;
        if (typeof p === 'symbol') return undefined;
        return lenient(label + '.' + String(p));
      },
      set() { return true; },
      apply() { return lenient(label + '()'); },
      construct() { return lenient('new ' + label); },
      getPrototypeOf() { return HTMLElement1.prototype; },
    });
  };
  // strict：已知成员原样返回，未知成员放行并记名（供人工判断是不是真 bug）
  const strict = (label, obj) => new Proxy(obj, {
    get(t, p, r) {
      if (typeof p === 'symbol' || p in t) return Reflect.get(t, p, r);
      hit(label + '.' + p);
      return lenient(label + '.' + p);
    },
    set(t, p, v, r) {
      if (typeof p === 'symbol' || p in t) return Reflect.set(t, p, v, r);
      hit('set ' + label + '.' + p);
      t[p] = v;
      return true;
    },
  });
  // silent：已知是桩、无需逐个记名的对象（canvas 2d 等），未知方法一律空函数
  const silent = obj => new Proxy(obj, {
    get(t, p, r) { return typeof p === 'symbol' || p in t ? Reflect.get(t, p, r) : () => undefined; },
  });
  let stubConst = 0x100;   // webgl 常量桩：每个大写名分配一个稳定编号
  const glConst = () => ++stubConst;

  class Ev {
    constructor(type, init = {}) {
      this.type = type; this.detail = init.detail; this.bubbles = !!init.bubbles; this.cancelable = !!init.cancelable;
      this.defaultPrevented = false; this.target = null; this.currentTarget = null; this.timeStamp = clock(); this.isTrusted = false;
      Object.assign(this, init, { type, timeStamp: this.timeStamp });
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() {}
    stopImmediatePropagation() {}
    initEvent() {}
  }
  const evType = () => class extends Ev {};
  class EvTarget {
    constructor() { this._l = {}; }
    addEventListener(type, fn) { (this._l[type] ||= new Set()).add(fn); }
    removeEventListener(type, fn) { if (this._l[type]) this._l[type].delete(fn); }
    dispatchEvent(ev) {
      if (typeof ev === 'string') ev = new Ev(ev);
      if (!ev || typeof ev.type !== 'string') throw new TypeError("Failed to execute 'dispatchEvent': 事件对象缺少 type");
      ev.target = this; ev.currentTarget = this;
      const list = this._l[ev.type];
      if (list) for (const fn of [...list]) fn.call(this, ev);
      const key = 'on' + ev.type;
      if (key in this && typeof this[key] === 'function') this[key].call(this, ev);   // in 检查避免把 onxxx 记成未知成员
      return true;
    }
  }
  class Node1 extends EvTarget {
    get ownerDocument() { return g.document; }
    get isConnected() { return true; }
    getRootNode() { return g.document; }
    compareDocumentPosition() { return 0; }
    contains() { return false; }
  }
  class Text1 extends Node1 {
    constructor(t) { super(); this.nodeType = 3; this.textContent = String(t); this.data = String(t); this.nodeName = '#text'; this.parentNode = null; }
  }
  class Element1 extends Node1 {}
  const RECT = { x: 0, y: 0, top: 0, left: 0, right: 100, bottom: 20, width: 100, height: 20 };
  const styleObj = () => new Proxy({ setProperty() {}, getPropertyValue: () => '', removeProperty() {}, cssText: '' }, {
    get(t, p) { return p in t ? t[p] : (typeof p === 'string' ? '' : undefined); },
    set(t, p, v) { t[p] = v; return true; },
  });
  class TokenList {
    constructor(set) { this._s = set; }
    add(...c) { c.forEach(x => this._s.add(x)); }
    remove(...c) { c.forEach(x => this._s.delete(x)); }
    contains(c) { return this._s.has(c); }
    toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; on ? this._s.add(c) : this._s.delete(c); return on; }
    item(i) { return [...this._s][i] || null; }
    toString() { return [...this._s].join(' '); }
    [Symbol.iterator]() { return this._s[Symbol.iterator](); }
  }
  class HTMLElement1 extends Element1 {
    constructor(tag = 'div') {
      super();
      this.tagName = String(tag).toUpperCase(); this.nodeName = this.tagName; this.nodeType = 1;
      this.style = styleObj(); this.dataset = {};
      this.children = []; this.childNodes = this.children; this.attributes = {}; this.parentNode = null; this.parentElement = null;
      this._text = ''; this._html = ''; this.id = ''; this.className = ''; this.value = ''; this.title = ''; this.name = ''; this.type = '';
      this.classList = new TokenList(new Set());
      this.offsetWidth = 100; this.offsetHeight = 20; this.offsetTop = 0; this.offsetLeft = 0; this.offsetParent = null;
      this.clientWidth = 100; this.clientHeight = 20; this.scrollWidth = 100; this.scrollHeight = 20;
      this.scrollTop = 0; this.scrollLeft = 0; this.disabled = false; this.hidden = false;
    }
    get textContent() { return this._text + this.children.map(c => (c.nodeType === 3 ? c.textContent : c.textContent || '')).join(''); }
    set textContent(v) { this._text = String(v); this.children = []; this.childNodes = this.children; }
    get innerText() { return this.textContent; }
    set innerText(v) { this.textContent = v; }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this._html = String(v); this.children = []; this.childNodes = this.children; }
    get outerHTML() { return this._html || `<${this.tagName.toLowerCase()}${this.id ? ' id="' + this.id + '"' : ''}></${this.tagName.toLowerCase()}>`; }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      if (k === 'value') this.value = String(v);
    }
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
    removeAttribute(k) { delete this.attributes[k]; if (k === 'id') this.id = ''; }
    hasAttribute(k) { return k in this.attributes; }
    hasAttributes() { return Object.keys(this.attributes).length > 0; }
    toggleAttribute(k, f) { const on = f === undefined ? !this.hasAttribute(k) : !!f; on ? this.setAttribute(k, '') : this.removeAttribute(k); return on; }
    appendChild(c) {
      if (c === null || c === undefined) throw new TypeError("Failed to execute 'appendChild': parameter 1 is not of type 'Node'");
      this.children.push(c); c.parentNode = this; c.parentElement = this;
      return c;
    }
    append(...cs) { cs.forEach(c => this.appendChild(typeof c === 'string' ? new Text1(c) : c)); }
    prepend(...cs) { this.children.unshift(...cs.map(c => (typeof c === 'string' ? new Text1(c) : c))); }
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i < 0) throw new Error('NotFoundError: The node to be removed is not a child of this node');
      this.children.splice(i, 1); c.parentNode = null;
      return c;
    }
    insertBefore(n, r) { const i = r ? this.children.indexOf(r) : -1; i < 0 ? this.children.push(n) : this.children.splice(i, 0, n); n.parentNode = this; return n; }
    replaceChild(n, o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1, n); n.parentNode = this; return o; }
    replaceChildren(...cs) { this.children = []; cs.forEach(c => this.appendChild(typeof c === 'string' ? new Text1(c) : c)); this.childNodes = this.children; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    after() {} before() {}
    querySelector(sel) { return document.querySelector(sel); }   // 选择器不解析：返回稳定桩元素
    querySelectorAll() { return []; }
    getElementsByClassName() { return []; }
    getElementsByTagName() { return []; }
    matches() { return false; }
    closest() { return null; }
    getBoundingClientRect() { return { ...RECT }; }
    getClientRects() { return [{ ...RECT }]; }
    focus() {} blur() {} scrollTo() {} scrollBy() {} scrollIntoView() {}
    click() { this.dispatchEvent(new Ev('click')); }
    animate() { return { finished: Promise.resolve(), cancel() {} }; }
    attachShadow() { return new HTMLElement1('#shadow-root'); }
  }
  class HTMLCanvasElement1 extends HTMLElement1 {
    constructor() { super('canvas'); this.width = 300; this.height = 150; }
    getContext(type) {
      if (type === '2d') {
        hit('canvas-2d-stub');
        return silent({ canvas: this, measureText: () => ({ width: 10 }), getLineDash: () => [],
          getImageData: (x = 0, y = 0, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
          createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
          createPattern: () => null, isPointInPath: () => false, isPointInStroke: () => false, getContextAttributes: () => ({}) });
      }
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
        hit('webgl-stub');
        return new Proxy({ canvas: this }, {
          get(t, p) {
            if (typeof p === 'symbol' || p in t) return Reflect.get(t, p);
            if (/^[A-Z0-9_]+$/.test(p)) return glConst();
            if (/^(create|getUniformLocation|getAttribLocation)/.test(p)) return () => ({});
            if (/^get(Shader|Program)Parameter$/.test(p)) return () => true;
            if (p === 'getShaderInfoLog' || p === 'getProgramInfoLog') return () => '';
            if (p === 'checkFramebufferStatus') return () => 36053;
            if (p === 'isContextLost') return () => false;
            if (p === 'getExtension') return () => null;
            if (p === 'getSupportedExtensions') return () => [];
            return () => 0;
          },
        });
      }
      hit('canvas-' + type + '-stub');
      return lenient('ctx:' + type);
    }
    toDataURL() { return 'data:image/png;base64,'; }
    toBlob(cb) { if (cb) cb(new Blob([''])); }
    transferControlToOffscreen() { return new OffscreenCanvas1(300, 150); }
  }
  class OffscreenCanvas1 {
    constructor(w = 300, h = 150) { this.width = w; this.height = h; }
    getContext(type) { return HTMLCanvasElement1.prototype.getContext.call(this, type); }
  }
  class Image1 extends HTMLElement1 { constructor() { super('img'); } }
  class CSSSheet { constructor() { this.cssRules = []; } replaceSync() {} async replace() {} insertRule() { return 0; } deleteRule() {} }

  const byId = new Map(); const bySel = new Map(); const customRegistry = new Map();
  const makeEl = tag => strict('el', new HTMLElement1(tag));
  const bodyEl = makeEl('body'); const htmlEl = makeEl('html'); const headEl = makeEl('head');
  const root = new EvTarget();
  const parseDoc = () => strict('parsedDoc', {
    body: makeEl('body'), querySelector: sel => strict('el', new HTMLElement1('div')), querySelectorAll: () => [],
    getElementById: () => null, addEventListener() {}, removeEventListener() {},
  });
  const document = {
    readyState: 'complete', visibilityState: 'visible', hidden: false, title: '', charset: 'UTF-8', characterSet: 'UTF-8',
    contentType: 'text/html', cookie: '', domain: 'localhost', referrer: '', fullscreenElement: null, compatMode: 'CSS1Compat',
    styleSheets: [], adoptedStyleSheets: [], currentScript: null, scrollingElement: htmlEl,
    body: bodyEl, documentElement: htmlEl, head: headEl, activeElement: bodyEl, defaultView: null,
    fonts: { ready: Promise.resolve(), check: async () => true, load: async () => [], forEach() {} },
    createElement: makeEl, createElementNS: (ns, tag) => makeEl(tag), createDocumentFragment: () => makeEl('#fragment'),
    createTextNode: t => strict('textNode', new Text1(t)),
    createComment: t => ({ nodeType: 8, textContent: String(t), data: String(t) }),
    createEvent: () => ({ initEvent() {} }),
    createRange: () => ({ setStart() {}, setEnd() {}, getBoundingClientRect: () => ({ ...RECT }), selectNodeContents() {}, collapse() {},
      cloneRange() { return this; }, cloneContents: () => makeEl('#fragment') }),
    createTreeWalker: () => ({ nextNode: () => null, currentNode: null }),
    createNodeIterator: () => ({ nextNode: () => null }),
    getElementById: id => { if (!byId.has(id)) byId.set(id, makeEl('div')); return byId.get(id); },
    // 选择器不解析：同一选择器稳定返回同一个桩元素
    querySelector: sel => { const k = String(sel); if (!bySel.has(k)) bySel.set(k, makeEl('div')); return bySel.get(k); },
    querySelectorAll: () => [], getElementsByClassName: () => [], getElementsByTagName: () => [], getElementsByName: () => [],
    addEventListener: root.addEventListener.bind(root), removeEventListener: root.removeEventListener.bind(root), dispatchEvent: root.dispatchEvent.bind(root),
    hasFocus: () => true, execCommand: () => false, elementFromPoint: () => null, elementsFromPoint: () => [],
    hasStorageAccess: async () => true, exitFullscreen() {}, exitPictureInPicture() {},
    evaluate: () => ({ snapshotItem: () => null, snapshotLength: 0 }),
    implementation: { createHTMLDocument: () => document, hasFeature: () => true },
  };
  document.defaultView = g;

  const makeStorage = () => {
    const m = new Map();
    return {
      getItem: k => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); },
      removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; },
    };
  };
  const observer = () => class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  const loc = new URL('http://localhost:3000/path?query=1#hash');
  const location = {
    href: loc.href, protocol: loc.protocol, host: loc.host, hostname: loc.hostname, port: loc.port, origin: loc.origin,
    pathname: loc.pathname, search: loc.search, hash: loc.hash, ancestorOrigins: [],
    assign: () => {}, replace: () => {}, reload: () => {}, toString() { return this.href; },
  };
  // pushState / replaceState 同步 location（SPA 路由演示依赖）
  const setUrl = u => {
    try { const n = new URL(String(u), location.href); location.href = n.href; location.pathname = n.pathname; location.search = n.search; location.hash = n.hash; } catch {}
  };
  let histState = null;
  const history = {
    get length() { return 2; }, get state() { return histState; }, scrollRestoration: 'auto',
    pushState(s, t, u) { histState = s; if (u !== undefined && u !== null) setUrl(u); },
    replaceState(s, t, u) { histState = s; if (u !== undefined && u !== null) setUrl(u); },
    back() {}, forward() {}, go() {},
  };
  class XHR extends EvTarget {
    constructor() { super(); this.readyState = 0; this.status = 0; this.responseText = ''; this.response = ''; this.responseType = ''; this.withCredentials = false; this.timeout = 0; }
    open(m, u) { this.method = m; this.url = u; this.readyState = 1; }
    setRequestHeader() {}
    abort() {}
    // 离线桩：立即以 200 + 空响应回调
    send() { setTimeoutReal(() => { this.readyState = 4; this.status = 200; this.dispatchEvent(new Ev('load')); this.dispatchEvent(new Ev('loadend')); }, 1); }
    getResponseHeader() { return null; }
  }
  class Worker1 extends EvTarget { postMessage() {} terminate() {} }

  const nav = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    language: 'zh-CN', languages: ['zh-CN', 'zh', 'en'], platform: 'MacIntel', hardwareConcurrency: 8, deviceMemory: 8,
    onLine: true, cookieEnabled: true, maxTouchPoints: 0, webdriver: false, doNotTrack: null, vendor: 'Google Inc.',
    clipboard: { writeText: async () => {}, readText: async () => '' },
    connection: { effectiveType: '4g', rtt: 50, downlink: 10, saveData: false, addEventListener() {}, removeEventListener() {}, onchange: null },
    serviceWorker: { register: async () => ({}), ready: Promise.resolve({}), controller: null, addEventListener() {} },
    gpu: undefined,   // WebGPU 不可用：让题卡的特性检测走「不支持」分支
    permissions: { query: async () => ({ state: 'granted', onchange: null }) },
    sendBeacon: () => true, vibrate: () => true, javaEnabled: () => false,
    mediaDevices: { enumerateDevices: async () => [], getUserMedia: () => Promise.reject(Object.assign(new Error('EXT getUserMedia：离线垫片'), { code: 'EXT' })) },
    geolocation: { getCurrentPosition() {}, watchPosition: () => 0, clearWatch() {} },
    credentials: { get: async () => null, create: async () => null },
    locks: { request: async (n, fn) => fn({}) },
  };
  Object.assign(g, {
    document: strict('document', document),
    navigator: strict('navigator', nav),
    location: strict('location', location),
    history: strict('history', history),
    screen: { width: 1920, height: 1080, availWidth: 1920, availHeight: 1055, colorDepth: 24, pixelDepth: 24,
      orientation: { type: 'landscape-primary', angle: 0, addEventListener() {}, removeEventListener() {}, onchange: null } },
    localStorage: strict('localStorage', makeStorage()), sessionStorage: strict('sessionStorage', makeStorage()),
    innerWidth: 1440, innerHeight: 900, outerWidth: 1440, outerHeight: 900, devicePixelRatio: 2, scrollX: 0, scrollY: 0,
    pageXOffset: 0, pageYOffset: 0, name: '', origin: loc.origin, isSecureContext: true, closed: false, opener: null, status: '', length: 0,
    visualViewport: { width: 1440, height: 900, scale: 1, offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, addEventListener() {}, removeEventListener() {} },
    speechSynthesis: { getVoices: () => [], speak() {}, cancel() {} },
    alert: m => line('[alert] ' + m), confirm: () => false, prompt: () => null,
    open: () => null, close() {}, focus() {}, blur() {}, print() {}, stop() {},
    scrollTo() {}, scrollBy() {}, scroll() {}, resizeTo() {}, resizeBy() {}, moveTo() {}, moveBy() {},
    getComputedStyle: () => strict('computedStyle', styleObj()),
    matchMedia: () => ({ matches: false, media: '', onchange: null, addEventListener() {}, removeEventListener() {},
      addListener() {}, removeListener() {}, dispatchEvent: () => true }),
    addEventListener: root.addEventListener.bind(root), removeEventListener: root.removeEventListener.bind(root), dispatchEvent: root.dispatchEvent.bind(root),
    postMessage: m => line('[postMessage] ' + String(m)),
    reportError: e => note(errText(e)),
    Node: Node1, Element: Element1, HTMLElement: HTMLElement1, HTMLCanvasElement: HTMLCanvasElement1, OffscreenCanvas: OffscreenCanvas1,
    SVGElement: HTMLElement1, HTMLImageElement: Image1, Image: Image1,
    Event: Ev, CustomEvent: evType(), UIEvent: evType(), MouseEvent: evType(), KeyboardEvent: evType(), PointerEvent: evType(),
    WheelEvent: evType(), FocusEvent: evType(), InputEvent: evType(), ErrorEvent: evType(), MessageEvent: evType(),
    ProgressEvent: evType(), PopStateEvent: evType(), HashChangeEvent: evType(), EventTarget: EvTarget,
    DOMParser: class { parseFromString() { return parseDoc(); } },
    XMLSerializer: class { serializeToString() { return ''; } },
    DOMRect: class { constructor(x = 0, y = 0, w = 0, h = 0) { Object.assign(this, { x, y, width: w, height: h, top: y, left: x, right: x + w, bottom: y + h }); } },
    DOMPoint: class {}, DOMMatrix: class {}, Range: class {}, NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 },
    IntersectionObserver: observer(), ResizeObserver: observer(), MutationObserver: observer(), PerformanceObserver: observer(),
    ReportingObserver: observer(),
    WebSocket: class extends EvTarget { constructor() { super(); this.readyState = 0; } send() {} close() {} },
    Worker: Worker1, SharedWorker: Worker1, XMLHttpRequest: XHR,
    CSSStyleSheet: CSSSheet, CSS: { escape: s => String(s).replace(/([^\w-])/g, '\\$1'), supports: () => false },
    FontFace: class { async load() { return this; } }, ImageData: class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
    Path2D: class {}, MediaSource: class { static isTypeSupported() { return false; } },
    Notification: Object.assign(class { close() {} }, { permission: 'default', requestPermission: async () => 'denied' }),
    caches: { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => false }) },
    indexedDB: { open: () => ({ onsuccess: null, onerror: null, onupgradeneeded: null }) },
    customElements: { define: (n, c) => customRegistry.set(n, c), get: n => customRegistry.get(n), whenDefined: async n => customRegistry.get(n), getName: () => null },
    getSelection: () => null, createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
    MediaQueryList: class {}, MediaStream: class {},
    RTCPeerConnection: class { createDataChannel() { return new EvTarget(); } close() {} },
    AudioContext: class { get currentTime() { return 0; } async decodeAudioData() { return { getChannelData: () => new Float32Array(0) }; } async close() {} },
    DOMTokenList: TokenList,
  });
}
