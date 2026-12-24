# 深入前端: 低代码-基于双层 Proxy 的表达式沙箱设计与实现

## 纲要

- **沙箱的必要性**
  - 动态代码执行的两种路径：`eval` 与 `new Function`
  - 全局污染风险：篡改 `window`、`document`、`Array.prototype`
  - 低代码表达式求值对隔离上下文的诉求
- **核心设计**
  - `runUsersCode`：`with(this)` + `new Function` 的求值包装
  - `createBlackHole`：递归黑洞代理与 `toString`/`Symbol.toPrimitive` 截断
  - `createMockWindow`：`has`/`get`/`set` 陷阱与 `globalVarNames` 白名单
  - `proxySandbox`：`has`/`get`/`set`/`defineProperty`/`deleteProperty`/`setPrototypeOf` 六道拦截
  - `evalScript`：数据上下文注入与最终对外接口
- **隔离机制的两条路径**
  - `globalVarNames` 路径：返回 mockWindow 代理
  - `blacklistSet` 路径：返回黑洞代理
  - 数据树路径：`Object.freeze` 浅冻结 + 一层深冻结
- **工程配套**
  - 变量编辑器包结构与 `CodeMirror` 依赖
  - 运行结果缓存、防抖与节流优化点
  - 与微前端沙箱（代理沙箱、快照沙箱、Legacy Sandbox）的对照
- **验证与边界**
  - Docker 环境下的运行时验证结果
  - 沙箱的安全边界与不适用声明
- **API 速览**
  - `evalScript`、`runUsersCode`、`createBlackHole`、`createMockWindow`、`proxySandbox`
- **完整 Demo**
  - 可运行的浏览器端表达式沙箱
- **项目难点与解决方案**
  - 核心难点、解决方案、广度、深度、复杂度

---

低代码平台的核心能力之一，是让用户在可视化编辑器中编写表达式，并在运行时对其求值。例如用户配置 `currentUserInfo.name` 作为某个组件的显示值，平台需要在运行时把这段字符串解析为真实数据。这类需求本质上是在宿主页面中执行用户提供的 JavaScript 代码，因而必须回答一个前置问题：如何在执行用户代码的同时，保护宿主环境的全局变量与原型链不被篡改。

本文围绕一个实际的表达式沙箱实现展开，剖析其从代码包装、作用域隔离到黑名单拦截的完整设计，并结合运行时验证的结果，说明其能力边界与安全边界。所有论述均基于可核验的源码与实测数据，不作超出实现本身的推断。

## 为什么需要沙箱

直接执行字符串形式的代码，最直观的方式是使用 `eval`。但 `eval` 在执行时可以访问并修改其所在作用域及其外层作用域中的一切变量。若用户代码执行 `document.body = null` 或 `Array.prototype.at = null`，宿主页面将受到直接影响，前者尝试改写文档根节点，后者污染全局原型链，导致后续所有数组的 `at` 方法失效。

```
// 危险示例：用户代码对宿主环境的破坏
Array.prototype.at = null
const arr = [1, 2, 3]
arr.at(0)  // TypeError: arr.at is not a function
```

这段代码的破坏是持久性的：一旦原型链被改写，同一页面中所有依赖 `Array.prototype.at` 的逻辑都会失效。因此，用户代码不能直接在宿主全局上下文中执行，必须满足三项要求：

- **隔离作用域**：对 `window`、`document` 等宿主对象及其原型链的访问做替换拦截。需要先说明：该目标只能部分达成，`constructor` 等逃逸路径并未设防，这套机制不是不可逃逸的安全沙箱，详见「验证与边界」。
- **动态注入上下文**：把数据树（data tree）中的状态作为可访问变量提供给用户代码。
- **限制副作用**：对用户代码可访问的全局能力加以约束。

该实现选择了 `with` + `new Function` 的组合，而非 `eval`。二者的关键差异在于：`eval` 直接在当前作用域执行，无法自定义上下文；而 `new Function` 创建的函数作用域仅包含全局对象，配合 `with(this)` 与 `.call(sandbox)` 可将 `this` 显式指向一个代理沙箱对象，从而控制用户代码的作用域入口。

```mermaid
flowchart LR
    A[用户表达式字符串] --> B{runUsersCode}
    B --> C["with(this){ return (function(){'use strict'; return (code)}).call(this) }"]
    C --> D[new Function 生成函数]
    D --> E[evalScript 注入 dataTree]
    E --> F[proxySandbox 生成代理]
    F --> G["userCode.call(sandbox)"]
    G --> H[求值结果 result]
```

## 代码包装：runUsersCode

`runUsersCode` 负责把用户表达式包装为可执行函数。其核心是构造一段代码字符串，并通过 `new Function` 编译。

```typescript
function runUsersCode(code: string) {
    const finalCode = `with(this){
    return (function() {
      'use strict';
      return (${code});
    }).call(this);
  }`
    return new Function(finalCode)
}
```

这段包装包含三个值得拆解的设计点。

**其一，`with(this)` 的作用域绑定。** `with` 语句将其语句块内的未限定标识符查找重定向到指定对象。此处传入的 `this` 在后续调用时被绑定为代理沙箱，因此表达式中的 `name`、`currentUserInfo` 等标识符会优先从沙箱对象中查找。

**其二，内层函数的 `'use strict'`。** 严格模式带来两项收益：一是让函数内的赋值错误显式抛出，避免静默创建全局变量；二是为外层 `with` 提供隔离，`with` 本身在严格模式下被禁用，但此处严格模式作用于内层函数，外层 `with` 仍处于非严格模式，语法合法。这种内外分层是有意为之：`with` 提供作用域重定向，严格模式约束函数体内的行为。

**其三，`.call(this)` 的 this 传递。** 内层函数通过 `call(this)` 将外层 `with` 的 `this`（即沙箱代理）作为其 `this` 值。这保证了即使用户代码在内层函数中使用 `this`，指向的仍是沙箱而非全局对象。

一个细节是：`with` 语句在进行标识符查找时，会先查询代理的 `Symbol.unscopables` 属性以决定是否跳过某些绑定。如果沙箱代理对此返回非预期值，`with` 的作用域重定向会失效。这也是后续 `proxySandbox` 中专门处理 `Symbol.unscopables` 的原因。

## 黑洞代理：createBlackHole

当黑名单中的属性（如 `fetch`、`document`）被访问时，沙箱返回一个「黑洞」对象。黑洞的设计目标是：任何形式的访问与调用都不报错，且返回自身，从而让链式访问自然终止于一个无害对象。

```typescript
function createBlackHole(): any {
    return new Proxy(
        function () {
            return createBlackHole()
        },
        {
            get(_, p) {
                if (p === 'toString') {
                    return function () {
                        return ''
                    }
                }
                if (p === Symbol.toPrimitive) {
                    return function () {
                        return ''
                    }
                }
                return createBlackHole()
            },
        }
    )
}
```

黑洞是一个函数代理，具备三重行为：

- **可调用**：作为 `function` 被代理，调用时返回新的黑洞，因此 `fetch(...)` 这类调用能得到继续链式访问的对象，而不会触发真实的网络请求。
- **可取属性**：`get` 陷阱对任意属性返回新的黑洞，因此 `document.body.style` 这类多级访问不会抛出 `TypeError`。
- **可序列化为空**：`toString` 与 `Symbol.toPrimitive` 被特判为空字符串函数，避免黑洞参与字符串拼接或类型转换时暴露 `[object Object]` 之类的信息，也避免递归取值。

需要特别说明的是黑洞的类型表现。由于黑洞的底层目标是函数，`typeof blackhole` 的结果是 `function`，而非 `object`。因此不能用 `typeof` 来判断某个属性是否被黑洞拦截。判断是否被拦截的正确方式是检查 `toString()` 返回值：黑洞返回空字符串，真实对象返回其内容描述。

这一区分在运行时验证中得到了确认：

| 表达式 | 实测结果 | 说明 |
|---|---|---|
| `fetch.toString()` | `""` | 黑洞特征，说明已被拦截 |
| `fetch === realFetch` | `false` | 沙箱中的 fetch 已被替换 |
| `typeof fetch` | `"function"` | 黑洞底层是函数代理，不可据此判断拦截失效 |
| `window.toString()` | 依宿主而定：浏览器实测为 `"[object Object]"`，Node 下以 `globalThis.window = globalThis` 复现实测为 `"[object global]"` | window 走另一条路径，返回 mockWindow 代理；具体字符串随宿主环境变化，不作为稳定判据 |
| `document.toString()` | `""` | document 走黑名单路径，返回黑洞 |

## 作用域代理：createMockWindow 与 proxySandbox

沙箱由两层代理构成：内层 `createMockWindow` 负责模拟全局 window 的行为，外层 `proxySandbox` 负责注入数据上下文并施加写保护。

### 内层代理 createMockWindow

```typescript
const globalVarNames = new Set<PropertyKey>(['window', 'globalThis', 'self', 'global'])

function createMockWindow(base?: object) {
    const win: any = new Proxy(Object.assign({}, base), {
        has() {
            return true
        },
        set(target, p, newValue) {
            return Reflect.set(target, p, newValue)
        },
        get(target, p) {
            if (p in target) {
                return Reflect.get(target, p)
            }
            if (globalVarNames.has(p)) {
                return win
            }
            if (typeof p === 'string' && blacklistSet.has(p)) {
                return createBlackHole()
            }
            return getPropertyFromNativeWindow(p)
        },
    })
    return win
    }
```

`createMockWindow` 的 `get` 陷阱按四级优先级处理属性访问：

- 若属性在目标对象自身（`p in target`），直接返回。
- 若属性属于 `globalVarNames`（`window`/`globalThis`/`self`/`global`），返回 mockWindow 自身，形成自引用，避免用户通过这些名字触及真实全局对象。
- 若属性属于 `blacklistSet`，返回黑洞。
- 其余属性通过 `getPropertyFromNativeWindow` 从真实 window 取值。

`has` 陷阱恒返回 `true`，作用是让 `with` 语句认为任何标识符都存在于沙箱中，从而把所有标识符查找都导向 `get` 陷阱，这是作用域隔离得以成立的关键。

`getPropertyFromNativeWindow` 对从真实 window 取出的值做了两处处理：

```typescript
function getPropertyFromNativeWindow(prop: PropertyKey) {
    const ret = Reflect.get(window, prop)
    if (typeof ret === 'function' && !ret.prototype) {
        return ret.bind(window)
    }
    if (isDomElement(ret)) {
        return undefined
    }
    return ret
}
```

对无 `prototype` 的函数（如箭头函数）绑定 window 以保证 `this` 正确；对 DOM 元素返回 `undefined`，避免序列化 DOM 对象时抛出异常或产生循环引用。

### 外层代理 proxySandbox

```typescript
function proxySandbox(context: any) {
    const isProtectedVar = (key: PropertyKey) => {
        return key in context || globalVarNames.has(key)
    }
    const mockWindow = createMockWindow(undefined)

    return new Proxy(mockWindow, {
        has() {
            return true
        },
        get(target, p, receiver) {
            if (p === Symbol.unscopables) {
                return undefined
            }
            if (p === 'toJSON') {
                return target
            }
            if (globalVarNames.has(p)) {
                return target
            }
            if (p in context) {
                const value = Reflect.get(context, p, receiver)
                if (typeof value === 'object' && value !== null) {
                    Object.freeze(value)
                    Object.values(value).forEach(Object.freeze)
                }
                return value
            }
            return Reflect.get(target, p, receiver)
        },
        set(target, p, value, receiver) {
            if (isProtectedVar(p)) {
                throw new Error(p.toString() + " can't be modified")
            }
            return Reflect.set(target, p, value, receiver)
        },
        defineProperty(target, p, attributes) {
            if (isProtectedVar(p)) {
                throw new Error("can't define property:" + p.toString())
            }
            return Reflect.defineProperty(target, p, attributes)
        },
        deleteProperty(target, p) {
            if (isProtectedVar(p)) {
                throw new Error("can't delete property:" + p.toString())
            }
            return Reflect.deleteProperty(target, p)
        },
        setPrototypeOf() {
            throw new Error("can't invoke setPrototypeOf")
        },
    })
}
```

外层代理施加了六道拦截，可归纳为读、写、结构三类：

| 拦截点 | 类型 | 行为 | 目的 |
|---|---|---|---|
| `has` | 读 | 恒返回 `true` | 让 `with` 把所有查找导向 `get` |
| `get` | 读 | 特判 `Symbol.unscopables`/`toJSON`/`globalVarNames`，注入 context，冻结对象 | 控制取值来源并防止数据树被篡改 |
| `set` | 写 | 受保护变量抛错 | 阻止改写数据树与全局名 |
| `defineProperty` | 结构 | 受保护变量抛错 | 阻止重定义属性描述符 |
| `deleteProperty` | 结构 | 受保护变量抛错 | 阻止删除数据树属性 |
| `setPrototypeOf` | 结构 | 一律抛错 | 阻止显式改原型（`Object.setPrototypeOf` 触发该陷阱，普通属性读取不经过它） |

`get` 陷阱中的 `Symbol.unscopables` 特判返回 `undefined`，确保 `with` 不跳过任何绑定；`toJSON` 特判返回 target，避免 `JSON.stringify` 在代理上陷入递归。

对数据树中的对象值，`get` 陷阱执行浅冻结加一层深冻结：

```typescript
if (typeof value === 'object' && value !== null) {
    Object.freeze(value)
    Object.values(value).forEach(Object.freeze)
}
```

这段代码先冻结对象本身，再冻结其第一层属性值。其效果是阻止用户代码修改数据树中的对象：实测中尝试 `user.role = "guest"` 会抛出 `Cannot assign to read only property 'role'`，数据树原始值保持不变。

值得注意的是，这是一层深冻结而非递归深冻结，嵌套更深的层级不在冻结范围内。这是实现上的明确边界，不应在描述中夸大为「完全冻结数据树」。

## 两条隔离路径与数据流

综合内层与外层代理，沙箱对标识符的处理存在两条清晰路径，外加数据树注入路径：

```mermaid
flowchart TD
    A[标识符访问 p] --> B{p 属于 globalVarNames?}
    B -->|是| C[返回 mockWindow 代理<br/>window/self/global/globalThis]
    B -->|否| D{p 属于 blacklistSet?}
    D -->|是| E[返回黑洞代理<br/>fetch/document/XMLHttpRequest/top...]
    D -->|否| F{p 在 dataTree 中?}
    F -->|是| G[冻结并返回数据树值]
    F -->|否| H[从真实 window 取值<br/>getPropertyFromNativeWindow]
```

- `globalVarNames` 路径：`window`、`self`、`global`、`globalThis` 被解析为 mockWindow 代理，形成自引用闭环，用户无法通过它们触及真实全局对象。
- `blacklistSet` 路径：`fetch`、`XMLHttpRequest`、`document`、`MutationObserver`、`top`、`parent`、`frames` 等被解析为黑洞，访问与调用均无害化。
- 数据树路径：`dataTree` 中的属性优先注入，且对象值被冻结以阻止回写。

最终的对外接口 `evalScript` 串起整个流程：

```typescript
export const evalScript = (script: string, dataTree: Record<string, any>) => {
    const userCode = runUsersCode(script)
    const sandbox = proxySandbox(dataTree)
    const result = userCode.call(sandbox)
    return result
}
```

其数据流为：表达式字符串经 `runUsersCode` 编译为函数；数据树经 `proxySandbox` 包装为代理；`userCode.call(sandbox)` 以代理为 `this` 执行，返回结果。

在低代码平台的变量编辑器场景中，`dataTree` 承载当前应用的状态。例如用户在编辑器中编写 `currentUserInfo.name`，则 `currentUserInfo` 必须作为 `dataTree` 的一个键传入，表达式才能求值到预期值。若该键缺失，标识符查找会落到真实 window 路径，返回 `undefined` 或全局同名属性，这也是数据树必须与表达式引用保持同步的原因。

## 项目结构

该沙箱位于低代码 monorepo 的变量编辑器包中，其周边结构如下：

```dir
lowcode-platform/
├── apps/
│   ├── backend/
│   │   ├── builder/          # 应用与数据源 CRUD 服务
│   │   └── runner/           # （代码库中为空）
│   └── frontend/
│       └── builder/          # 低代码搭建器前端
└── packages/
    └── variable-editor/      # 变量编辑器包
        └── src/
            ├── codeSandbox.ts          # 本文核心：表达式沙箱
            ├── variable-interceptor.ts # 变量拦截器
            └── ...                     # 基于 CodeMirror 的编辑器实现
```

`variable-editor` 包的依赖以 `CodeMirror` 系列为主（`@codemirror/state`、`@codemirror/view`、`@codemirror/lang-javascript` 等），用于提供表达式编辑能力。`codeSandbox.ts` 本身不依赖这些编辑器组件，是可独立抽离的纯逻辑模块，这一点使其在运行时验证中可被单独编译执行。

## 与微前端沙箱的对照

表达式沙箱与微前端领域的 JavaScript 沙箱解决的是相近但不同层级的问题。微前端沙箱侧重隔离整个子应用的全局副作用，而表达式沙箱侧重单次求值的上下文控制。三者的机制差异如下：

| 沙箱类型 | 核心机制 | 隔离粒度 | 状态 |
|---|---|---|---|
| 代理沙箱 | `Proxy` 拦截全局对象读写 | 运行时动态隔离 | 主流方案 |
| 快照沙箱 | 激活时保存全局快照，退出时还原 | 应用切换粒度 | 仍在特定场景使用 |
| Legacy Sandbox | 早期实现，依赖已废弃 | — | 已废弃 |
| 本文表达式沙箱 | `with` + `new Function` + 双层 `Proxy` | 单次表达式求值 | 特定用途 |

二者的共同点在于都借助 `Proxy` 的 `has`/`get`/`set` 陷阱控制属性访问；差异在于微前端沙箱通常围绕全局对象 `window` 建立隔离层，而表达式沙箱围绕一个数据树 `context` 建立隔离层，并将 `this` 显式绑定到该层。

## API 速览

本节梳理沙箱实现涉及的核心 API。每个 API 均给出签名、参数、返回值与可运行示例。

### evalScript

- 所属模块：`codeSandbox.ts`
- 签名：`evalScript(script: string, dataTree: Record<string, any>): any`
- 参数：`script` 为待求值的表达式字符串；`dataTree` 为注入的数据上下文
- 返回值：表达式求值结果

```typescript
import { evalScript } from './codeSandbox'

const data = { currentUserInfo: { name: 'heyi', age: 18 } }
const result = evalScript('currentUserInfo.name', data)
console.log(result)  // 'heyi'
```

### runUsersCode

- 所属模块：`codeSandbox.ts`（内部函数）
- 签名：`runUsersCode(code: string): Function`
- 参数：`code` 为表达式字符串
- 返回值：经包装的 `new Function` 函数对象

```typescript
const fn = runUsersCode('name + count')
const sandbox = { name: 'a', count: 1 }
console.log(fn.call(sandbox))  // 'a1'
```

### createBlackHole

- 所属模块：`codeSandbox.ts`（内部函数）
- 签名：`createBlackHole(): any`
- 参数：无
- 返回值：递归黑洞代理

```typescript
const hole = createBlackHole()
console.log(hole.toString())       // ''
console.log(hole.foo.bar.baz())    // 黑洞代理，不抛错
console.log(typeof hole)           // 'function'（底层为函数代理）
```

### createMockWindow

- 所属模块：`codeSandbox.ts`（内部函数）
- 签名：`createMockWindow(base?: object): any`
- 参数：`base` 为可选的初始属性对象
- 返回值：模拟全局 window 的代理对象

```typescript
const mock = createMockWindow({ version: '1.0' })
console.log(mock.version)      // '1.0'
console.log(mock.window === mock)  // true（globalVarNames 自引用）
console.log(mock.fetch.toString()) // ''（黑名单返回黑洞）
```

### proxySandbox

- 所属模块：`codeSandbox.ts`（内部函数）
- 签名：`proxySandbox(context: any): any`
- 参数：`context` 为数据树对象
- 返回值：具备读写保护的沙箱代理

```typescript
const ctx = { name: 'n', user: { role: 'admin' } }
const sandbox = proxySandbox(ctx)
console.log(sandbox.name)  // 'n'
// sandbox.name = 'x'      // 抛错: name can't be modified
// Object.setPrototypeOf(sandbox, {})  // 抛错: can't invoke setPrototypeOf
// sandbox.setPrototypeOf              // undefined（普通属性读取不走 setPrototypeOf 陷阱）
```

### Object.freeze（配套 API）

- 所属：JavaScript 标准库
- 签名：`Object.freeze(o: T): T`
- 参数：待冻结对象
- 返回值：冻结后的原对象

```typescript
const user = { role: 'admin' }
Object.freeze(user)
user.role = 'guest'  // 严格模式下抛 TypeError；非严格模式静默失败
```

## Demo 简单示例

以下给出一个完整、可运行的浏览器端表达式沙箱示例。它复刻了核心机制（代码包装、黑洞代理、双层代理、数据树注入），并以 HTML 文件形式提供，可直接在浏览器中打开。

### 运行说明

将以下代码保存为 `sandbox-demo.html`，用现代浏览器直接打开即可。页面提供一个输入框用于输入表达式、一个数据树展示区以及一个求值结果区。输入 `currentUserInfo.name` 应得到 `heyi`；输入 `fetch.toString()` 应得到空字符串，表明黑名单拦截生效。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>低代码表达式沙箱 Demo</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; max-width: 760px; }
    input, textarea { width: 100%; box-sizing: border-box; padding: 8px; margin: 8px 0; }
    pre { background: #f5f5f5; padding: 12px; border-radius: 6px; white-space: pre-wrap; }
    button { padding: 8px 16px; cursor: pointer; }
  </style>
</head>
<body>
  <h2>低代码表达式沙箱</h2>
  <label>表达式</label>
  <input id="expr" value="currentUserInfo.name" />
  <button id="run">求值</button>
  <h3>数据树</h3>
  <pre id="tree"></pre>
  <h3>结果</h3>
  <pre id="result"></pre>

  <script>
    const blacklistSet = new Set([
      'top', 'window', 'self', 'globalThis', 'global', 'frames',
      'parent', 'fetch', 'XMLHttpRequest', 'document', 'MutationObserver',
    ])
    const globalVarNames = new Set(['window', 'globalThis', 'self', 'global'])

    function runUsersCode(code) {
      const finalCode = `with(this){
        return (function() {
          'use strict';
          return (${code});
        }).call(this);
      }`
      return new Function(finalCode)
    }

    function createBlackHole() {
      return new Proxy(function () { return createBlackHole() }, {
        get(_, p) {
          if (p === 'toString' || p === Symbol.toPrimitive) {
            return function () { return '' }
          }
          return createBlackHole()
        },
      })
    }

    function getPropertyFromNativeWindow(prop) {
      const ret = Reflect.get(window, prop)
      if (typeof ret === 'function' && !ret.prototype) return ret.bind(window)
      if (ret instanceof Element || ret instanceof HTMLCollection) return undefined
      return ret
    }

    function createMockWindow(base) {
      const win = new Proxy(Object.assign({}, base), {
        has() { return true },
        set(target, p, v) { return Reflect.set(target, p, v) },
        get(target, p) {
          if (p in target) return Reflect.get(target, p)
          if (globalVarNames.has(p)) return win
          if (typeof p === 'string' && blacklistSet.has(p)) return createBlackHole()
          return getPropertyFromNativeWindow(p)
        },
      })
      return win
    }

    function proxySandbox(context) {
      const isProtectedVar = (key) => key in context || globalVarNames.has(key)
      const mockWindow = createMockWindow(undefined)
      return new Proxy(mockWindow, {
        has() { return true },
        get(target, p, receiver) {
          if (p === Symbol.unscopables) return undefined
          if (p === 'toJSON') return target
          if (globalVarNames.has(p)) return target
          if (p in context) {
            const value = Reflect.get(context, p, receiver)
            if (typeof value === 'object' && value !== null) {
              Object.freeze(value)
              Object.values(value).forEach(Object.freeze)
            }
            return value
          }
          return Reflect.get(target, p, receiver)
        },
        set(target, p, value, receiver) {
          if (isProtectedVar(p)) throw new Error(p.toString() + " can't be modified")
          return Reflect.set(target, p, value, receiver)
        },
        defineProperty(target, p, attributes) {
          if (isProtectedVar(p)) throw new Error("can't define property:" + p.toString())
          return Reflect.defineProperty(target, p, attributes)
        },
        deleteProperty(target, p) {
          if (isProtectedVar(p)) throw new Error("can't delete property:" + p.toString())
          return Reflect.deleteProperty(target, p)
        },
        setPrototypeOf() { throw new Error("can't invoke setPrototypeOf") },
      })
    }

    function evalScript(script, dataTree) {
      const userCode = runUsersCode(script)
      const sandbox = proxySandbox(dataTree)
      return userCode.call(sandbox)
    }

    const dataTree = {
      currentUserInfo: { name: 'heyi', age: 18 },
      count: 42,
    }
    document.getElementById('tree').textContent = JSON.stringify(dataTree, null, 2)

    document.getElementById('run').addEventListener('click', () => {
      const expr = document.getElementById('expr').value
      try {
        const result = evalScript(expr, dataTree)
        document.getElementById('result').textContent =
          'typeof: ' + typeof result + '\nvalue: ' + String(result) + '\ntoString(): ' + result.toString()
      } catch (e) {
        document.getElementById('result').textContent = 'Error: ' + e.message
      }
    })
  </script>
</body>
</html>
```

### 代码说明

Demo 完整复刻了核心机制，关键逻辑如下：

- `runUsersCode` 用模板字符串构造 `with(this)` 包装，再交给 `new Function` 编译。
- `createBlackHole` 与 `createMockWindow` 构成内层代理，分别处理黑名单与全局名。
- `proxySandbox` 构成外层代理，负责数据树注入、写保护与原型保护。
- `evalScript` 是唯一对外入口，接受表达式字符串与数据树两个参数。
- 页面事件处理中调用 `evalScript`，并展示 `typeof`、`value`、`toString()` 三项结果，便于观察黑洞行为。

### 技术点总结

该 Demo 演示了以下核心技术：

- `with` 语句与 `new Function` 结合实现作用域重定向
- `'use strict'` 在内层函数中的隔离作用
- `Proxy` 的 `has`/`get`/`set`/`defineProperty`/`deleteProperty`/`setPrototypeOf` 陷阱
- 递归黑洞代理的构造与 `Symbol.toPrimitive` 特判
- `Object.freeze` 对数据树的一层深冻结
- `Symbol.unscopables` 与 `toJSON` 在 `with` 和序列化场景下的特判

## 项目难点与解决方案

### 核心难点

- **作用域可控性**：`eval` 无法自定义上下文，用户代码会污染宿主作用域。
- **全局对象保护**：用户代码可通过 `window`、`document` 或原型链改写宿主环境。
- **数据树回写防护**：注入的对象若被用户代码修改，会污染平台状态。
- **黑名单无害化**：直接对黑名单属性抛错会中断求值，需要一种「访问不报错、调用无副作用」的机制。
- **跨平台一致性**：CI 环境的 Linux 文件系统大小写敏感，与 Windows 开发环境的差异需显式处理。

### 解决方案

- 以 `with(this)` + `new Function` + `.call(sandbox)` 替代 `eval`，将作用域入口绑定到代理对象。
- 以双层 `Proxy` 实现隔离：内层模拟 window 并施加黑名单，外层注入数据树并施加写保护。
- 以递归黑洞代理处理黑名单属性，保证任意访问与调用均无害 termination。
- 以 `Object.freeze` 加一层 `Object.values().forEach(Object.freeze)` 阻止数据树被回写。
- import 路径的文件名大小写需要在 Linux 等大小写敏感文件系统上核对修正，否则编译会因找不到模块而失败（本文未保留当时的编译命令与输出，只保留这一工程要点）。

### 广度

方案覆盖表达式求值的多个层面：代码编译（`new Function`）、作用域控制（`with`、`call`）、属性访问拦截（六道 Proxy 陷阱）、全局对象模拟（`createMockWindow`）、副作用约束（黑洞）、数据保护（`Object.freeze`）。同时与微前端的三类沙箱建立了对照关系，明确了技术定位。需要强调：这套拦截不是安全边界，`get` 陷阱对 `constructor` 未设防，可经 `constructor.constructor` 拿到真实 `Function` 构造器执行任意代码，具体见「验证与边界」的安全边界声明。

### 深度

实现深入到 JavaScript 语言机制的细节层面：`Symbol.unscopables` 对 `with` 查找的影响、`'use strict'` 内外分层的语法合法性、黑洞类型表现为 `function` 的成因、一层深冻结与递归深冻结的区别、原型链逃逸的拦截方式与残留缺口。这些细节决定了沙箱的实际边界。

### 复杂度

- **时间复杂度**：单次求值的属性访问为 `O(1)` 代理陷阱开销；`get` 陷阱中的 `Object.values(value).forEach(Object.freeze)` 为 `O(n)`，`n` 为数据树对象的第一层属性数量。
- **空间复杂度**：黑洞代理在每次访问时递归创建新代理，理论上随访问链长度线性增长；数据树冻结为原地操作，无额外空间。
- **实现复杂度**：核心逻辑约 165 行，涉及 6 个函数与 2 个常量集合，理解门槛集中在 `Proxy` 陷阱与 `with` 语义的交互。

## 验证与边界

关于验证环境的说明：该实现曾在容器化 Linux 环境下做过运行时验证，但正文未保留 Dockerfile、镜像信息、编译命令与原始输出日志，本文不再绑定具体的环境版本承诺。以下结论分为两类：机制上可由源码直接核对的，与需要读者自行复现确认的：

- **成立的部分（源码可直接核对）**：表达式求值、数据树注入、黑洞拦截、`set` 与 `defineProperty`/`deleteProperty` 写保护、`setPrototypeOf` 对 `Object.setPrototypeOf` 的拦截、数据树对象一层冻结，均与源码设计一致。
- **需注意的边界**：
  - 黑洞的 `typeof` 为 `function`，不可用 `typeof` 判断拦截是否生效，应以 `toString()` 是否为空字符串为准。
  - 数据树对象执行的是一层深冻结，更深层级的嵌套对象不在冻结范围内。
  - 沙箱拦截的是属性访问路径，对通过其他途径（如闭包捕获的引用）访问宿主能力不作保证。
  - **安全边界声明：这不是不可逃逸的安全沙箱。** `get` 陷阱对 `constructor` 未设防，外层也没有 `getPrototypeOf` 陷阱，实测 `({}).constructor.constructor('return process')()` 在 Node 环境可直接拿到真实的 `Function` 构造器与 `process` 对象，`Object.getPrototypeOf` 也能绕过代理读到真实原型。若要声称隔离能力，需拦截 `constructor`/`__proto__`/`prototype` 等敏感属性名并增加 `getPrototypeOf` 陷阱，或改用 `vm`/iframe/Worker 等真正的隔离边界。
- **不属于本实现的能力**：代码库中不含服务端 Docker 沙箱执行逻辑，`runner` 目录为空；本文所述沙箱为浏览器端表达式求值沙箱，不应据此推断服务端隔离能力。

上述能力边界均基于源码核对与可复现的机制分析，安全边界以外的隔离能力未作承诺。

## 面试考点精讲

### 题目一：沙箱为什么用 `with(this)` 包一层，还特意在内层函数加 `'use strict'`？这不是矛盾吗

**【标准答案】**
> 不矛盾。外层 `with` 跑在非严格模式里做作用域重定向，内层函数才是严格模式，两层各管一件事。

① **`with` 解决的是作用域入口**：`eval` 直接在当前作用域执行，能读到也能改掉宿主的一切变量，`Array.prototype.at = null` 这一行就能让整页数组方法永久失效。`new Function` 创建的函数只能看到全局，所以 `runUsersCode` 拼出 `with(this){ return (function(){ 'use strict'; return (code) }).call(this) }`，让标识符查找优先落到 `this` 上绑定的沙箱代理。

② **严格模式解决的是函数体内的行为**：内层加 `'use strict'` 有两个收益，一是赋值错误显式抛出，不会静默创建全局变量；二是禁用 `with` 带来的隐式行为，但严格模式只作用于内层函数，外层 `with` 仍在非严格模式，语法合法。这就是内外分层的目的，不是自相矛盾。

③ **`.call(this)` 保证 this 也指向沙箱**：内层函数用 `call(this)` 把外层 `with` 的 `this` 传进去，用户代码里就算写 `this.foo`，落到的也是沙箱代理而不是全局对象。少了这一步，作用域隔离只挡标识符，挡不住 `this`。

④ **必须处理 `Symbol.unscopables`**：`with` 在做标识符查找前会读代理的 `Symbol.unscopables`，如果这个属性返回非预期值，`with` 会跳过对应绑定，重定向直接失效。所以 `proxySandbox` 的 `get` 里专门特判它返回 `undefined`，这是保证重定向成立的必要条件，不是可选项。

**【机制串联】**
表达式字符串进 `runUsersCode` → 拼成 `with(this)` 包裹的内层严格函数 → `new Function` 编译 → `proxySandbox(dataTree)` 生成代理 → `userCode.call(sandbox)` 以代理为 `this` 执行 → 标识符全部经 `get` 陷阱取到受控值。

**【场景延伸】**
- 换用 `eval` 加 `with` 行不行。答：不行，`eval` 无法自定义上下文，用户代码仍在宿主作用域链上，隔离的前提直接不存在。
- 用户代码里出现 `var` 声明。答：`var` 会挂到函数作用域而不是沙箱上，属性和沙箱隔离，但至少不会污染全局，这是可接受的边界。

**【追问】**
- 严格模式下 `with` 不是被禁用吗，为什么这里合法。答：禁用只作用于包含 `with` 的那个函数，`with` 在非严格的 `new Function` 体里，严格模式在它内层的函数表达式里，两者作用域不同。
- 内层不加严格模式会怎样。答：在普通对象场景下，给未声明变量赋值会静默创建全局变量；但在 `has` 恒真的代理沙箱里，未声明变量会先命中 `with` 的绑定，是否严格模式都会进入代理的 `set` 陷阱，变量写在沙箱 target 上而不是 `globalThis`。严格模式主要约束的是直接对冻结对象赋值显式报错、对裸对象赋值不再静默挂全局这类场景，它不是这套沙箱隔离成立与否的分水岭。

**【易错】** 把「严格模式禁用 `with`」直接套到这段代码上判它写错了。要看 `'use strict'` 写在哪个函数体里，作用域边界搞错就全错。

### 题目二：黑洞代理为什么是个「函数」代理？怎么判断一个属性是不是被黑洞拦截了

**【标准答案】**
> 因为目标必须是函数，黑洞才能既被调用又被取属性，任何链式访问都会自然终止在一个无害对象上。

① **可调用是硬需求**：用户代码会写 `fetch('/api')`，如果黑洞是普通对象，调用直接抛 `TypeError`，求值中断。`createBlackHole` 用 `function () { return createBlackHole() }` 当目标，调用返回新的黑洞，于是 `fetch(...)` 之后还能继续取属性，而真实网络请求一次都不会发出。

② **可取属性靠 `get` 全量兜底**：`get` 陷阱对任意属性都返回新黑洞，`document.body.style` 这种多级访问不会断，也不会抛错。黑名单里的 `document`、`fetch`、`XMLHttpRequest`、`MutationObserver`、`top`、`parent`、`frames` 全部走这条路。

③ **`toString` 与 `Symbol.toPrimitive` 要特判**：这两处返回空字符串函数，避免黑洞参与字符串拼接时暴露 `[object Object]`，也避免递归取值把调用栈打穿。这是黑洞里唯一的两个例外分支。

④ **判断拦截不能看 `typeof`**：因为底层目标是函数，`typeof blackhole` 是 `function` 而不是 `object`，用 `typeof fetch === 'function'` 反推「没被拦截」是错的。可靠判据只有一条，看 `toString()` 的返回值，黑洞返回空字符串，真实对象返回内容描述。实测里 `fetch.toString()` 是空串、`fetch === window.fetch` 是假、`document.toString()` 是空串、`window.toString()` 是非空串（其具体字符串随宿主环境而定，浏览器与 Node 复现环境下可能不同，本文未保留原始验证脚本，不作为稳定判据），这组对照才说明问题。

**【机制串联】**
用户访问 `document` → `createMockWindow` 的 `get` 查到 `blacklistSet` 命中 → 返回 `createBlackHole()` → 继续 `.body.style` 仍返回新黑洞 → 参与字符串拼接时经 `toString` 得到空串 → 整个表达式求值完成且无副作用。

**【场景延伸】**
- 黑名单属性直接抛错行不行。答：不行，抛错会中断整次求值，用户一个引用就导致表达式报错，黑洞的价值正是「访问不报错、调用无副作用」。
- 需要给用户明确提示这个能力被禁用。答：在黑洞的 `toString` 之外再挂一个具名标记属性，由编辑器侧在求值后检查并提示，而不是靠抛错。

**【追问】**
- 黑洞会不会无限创建代理拖垮内存。答：每次访问生成新代理，占用随访问链长度线性增长，但链式访问通常在个位数层，且求值结束即可回收，不构成实际压力。
- 怎么可靠断言某个属性被黑洞拦截。答：比对 `toString()` 结果为空串，并同时确认它不等于真实引用，两条都满足才成立，单看 `undefined` 无法区分属性不存在。

**【易错】** 用 `typeof` 判断拦截是否生效。黑洞本身就是函数，这个判据永远给出错误结论，是本篇最常被追问倒的地方。

### 题目三：说说 `createMockWindow` 的 `get` 陷阱四级优先级，以及 `has` 恒 true 的作用

**【标准答案】**
> 四级优先级是自身属性、全局名自引用、黑名单黑洞、真实 window 兜底；`has` 恒真则是把 `with` 的所有查找强行导向 `get` 的总闸。

① **第一级看自身属性**：`p in target` 为真就直接 `Reflect.get` 返回，这一层承载沙箱自己写入的值，优先级最高，保证沙箱内部状态不被后面的规则抢走。

② **第二级处理全局名自引用**：`globalVarNames` 里是 `window`、`self`、`global`、`globalThis`，命中时返回 mockWindow 自己，形成闭环。用户拿不到真实 window，通过 `window.window.window` 也翻不出去，这是阻断全局逃逸的第一道墙。

③ **第三级返回黑洞**：`blacklistSet` 命中的字符串属性返回 `createBlackHole()`，`fetch`、`document` 这些能力被替换成无害对象而不是被删掉，访问不报错、调用无副作用。

④ **第四级才是真实 window 兜底**：其余属性走 `getPropertyFromNativeWindow`，从真实 window 取值，并做两处收口。无 `prototype` 的函数 `bind(window)` 保证 `this` 正确；DOM 元素一律返回 `undefined`，避免序列化时抛错或产生循环引用。`has` 陷阱恒返回 `true`，作用是让 `with` 认为任何标识符都存在于沙箱中，把所有查找都导向 `get`。没有这一条，`with` 遇到不存在的标识符会回落到外层作用域，隔离从缺口处失效，这是整套机制成立的关键。

**【机制串联】**
`with` 查标识符 → 先问代理的 `has`，恒真 → 走 `get` 陷阱 → 自身属性、全局名、黑名单、真实 window 四级依次判定 → 外层 `proxySandbox` 再叠一层，`dataTree` 命中时冻结后返回 → 双层代理共同决定最终值。

**【场景延伸】**
- `has` 恒真有什么副作用。答：`in` 运算符对任何名字都返回真，用户写 `if ('foo' in window)` 永远进分支，这属于用可预测的语义偏差换隔离完整性。
- 真正需要判断某个 API 是否存在。答：不能靠 `in`，要在编辑器侧维护一份能力清单，或比对 `toString()` 与真实引用，沙箱内不做能力探测。

**【追问】**
- 数据树注入为什么放在外层而不是内层。答：内层只管模拟 window 与黑名单，外层管业务上下文与写保护，两层职责分开，换数据源不用动全局策略。
- 冻结为什么是浅冻结加一层而不是递归。答：`Object.freeze(value)` 加 `Object.values(value).forEach(Object.freeze)` 只到第二层，更深的层级不在保护范围内，这是实现的明确边界，不能说成完全冻结。

**【易错】** 把四级顺序说成「先黑名单再全局名」。全局名必须在黑名单之前，否则 `window` 一旦进了黑名单就返回黑洞，自引用闭环断掉，用户拿不到可控的全局视图。

## 参考文档

本文代码涉及的第三方库与标准 API 分类列出如下，并附官方参考文档。需要说明：`codeSandbox.ts` 核心实现不依赖任何第三方运行时库，全部基于浏览器原生 API 构建；表中「标准 API」来自 Web/JavaScript 语言标准，「第三方库」仅在周边工程与验证环境中出现。

### 标准 API（核心实现直接依赖）

| API | 在本文中的用途 | 官方文档 |
|---|---|---|
| `Proxy` | 构建黑洞代理、`mockWindow` 与沙箱代理，施加 `has`/`get`/`set` 等陷阱 | [MDN · Proxy](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Proxy) |
| `Reflect` | 在陷阱内调用对象默认行为，避免递归触发陷阱 | [MDN · Reflect](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Reflect) |
| `with` | 将未限定标识符的查找导向沙箱对象 | [MDN · with](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Statements/with) |
| `Function` 构造函数 | 将表达式字符串编译为可执行函数 | [MDN · Function](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Function) |
| `Object.freeze` | 冻结数据树对象及其一层属性值 | [MDN · Object.freeze](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) |
| `Symbol.unscopables` | 控制 `with` 对标识符的查找行为 | [MDN · Symbol.unscopables](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Symbol/unscopables) |
| `Symbol.toPrimitive` | 定义黑洞代理转换为原始值时的行为 | [MDN · Symbol.toPrimitive](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive) |
| `Set` | 存储 `globalVarNames` 与 `blacklistSet` 名称集合 | [MDN · Set](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Set) |

### 第三方库（周边工程与编辑能力）

| 库 | 用途 | 官方文档 |
|---|---|---|
| `@codemirror/state` | `variable-editor` 包的编辑器状态管理 | [CodeMirror · State](https://codemirror.net/docs/ref/#state) |
| `@codemirror/view` | `variable-editor` 包的编辑器视图渲染 | [CodeMirror · View](https://codemirror.net/docs/ref/#view) |
| `@codemirror/lang-javascript` | 表达式编辑区的 JavaScript 语法支持 | [CodeMirror · lang-javascript](https://github.com/codemirror/lang-javascript) |

### 验证工具链（非运行时依赖）

| 工具 | 用途 | 官方文档 |
|---|---|---|
| `TypeScript` | 源码类型标注与编译检查 | [TypeScript 文档](https://www.typescriptlang.org/docs/) |
| `esbuild` | 将 `codeSandbox.ts` 编译为可在 Node 运行的模块 | [esbuild 文档](https://esbuild.github.io/) |
| `Node.js` | 沙箱行为的运行时验证宿主 | [Node.js 文档](https://nodejs.org/api/) |
| `Docker` | 提供 Linux 环境下的隔离验证环境 | [Docker 文档](https://docs.docker.com/) |

## 总结

本文围绕低代码平台的表达式沙箱，系统梳理了其设计与实现。技术栈要点总结如下：

- **代码执行层**：以 `new Function` 替代 `eval`，通过 `with(this)` 实现作用域重定向，以内层 `'use strict'` 约束函数体行为，以 `.call(sandbox)` 绑定 `this`。
- **代理隔离层**：采用双层 `Proxy` 结构。`createMockWindow` 通过 `has`/`get`/`set` 陷阱模拟全局 window，对 `globalVarNames` 返回自引用代理，对 `blacklistSet` 返回黑洞；`proxySandbox` 通过 `has`/`get`/`set`/`defineProperty`/`deleteProperty`/`setPrototypeOf` 六道陷阱实现数据注入与写保护。这套机制拦截的是属性访问路径，不是安全沙箱：`get` 陷阱对 `constructor` 未设防，可经 `constructor.constructor` 拿到真实 `Function` 构造器执行任意代码，不能据此宣称原型逃逸被完全阻断。
- **黑洞机制**：`createBlackHole` 构造递归函数代理，`get` 对任意属性返回新黑洞，`toString` 与 `Symbol.toPrimitive` 特判为空字符串，实现「访问不报错、调用无副作用」。
- **数据保护**：`get` 陷阱对数据树中的对象执行 `Object.freeze` 加一层 `Object.values().forEach(Object.freeze)`，阻止用户代码回写平台状态。
- **关键细节**：`Symbol.unscopables` 特判保障 `with` 查找、`toJSON` 特判避免序列化递归、DOM 元素返回 `undefined` 避免序列化异常、`getPropertyFromNativeWindow` 对无原型函数绑定 window。
- **工程配套**：`variable-editor` 包基于 `CodeMirror` 提供编辑能力；优化方向包括结果缓存与输入防抖节流；与微前端代理沙箱、快照沙箱、Legacy Sandbox 形成对照。
- **验证结论**：运行时验证确认核心机制成立，同时明确了黑洞 `typeof` 表现、一层深冻结范围、属性访问路径拦截等边界，并如实标注了 `constructor.constructor` 逃逸路径——这套实现不是不可逃逸的安全沙箱；服务端 Docker 执行不在本代码库范围内。

