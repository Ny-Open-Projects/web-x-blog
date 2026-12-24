# 深入前端: 编译与JS超集-TypeScript的工程化落地

## 纲要

- **strict 家族逐项影响**：20 个 JS 风格文件上七个开关全开报 240 条，其中隐式 any 占 180 条；关掉 `noImplicitAny` 后 TS7006 全消失，却新冒出 40 条 TS2345
- **开关之间的依赖**：`strictPropertyInitialization` 不能脱离 `strictNullChecks` 开启，否则编译器报 TS5052 并放弃整次编译
- **在本样例上贡献为零的开关**：`strictFunctionTypes`、`noImplicitThis`、`alwaysStrict`、`strictPropertyInitialization`，与代码写法有关，不代表可以不开
- **增量编译**：冷编译 1479 毫秒，无改动 661 毫秒，改一个文件 730 毫秒
- **项目引用**：跨包引用不存在的导出报 TS2305，修好后产出 `.d.ts` 与 `.js`，第二次构建 619 毫秒
- **类型不改变运行时**：声明为 `number` 的字段运行时是字符串，编译器一条诊断都没有
- **口径**：容器内 TypeScript 5.6.3、Node v20.20.2，示例代码为自建最小复现，不代表仓库源码

---

把 TypeScript 装进一个项目只要一条命令，让它真正起作用则要回答三个问题：开哪些检查，怎么让编译在大项目里不变慢，以及类型检查管不到的地方怎么办。这一篇围绕这三个问题给实测数据。所有数字来自容器内 TypeScript 5.6.3 的命令行编译器，样例是脚本生成的 20 个 JS 风格的 `.ts` 文件，每个文件含 9 处未标注类型的参数、1 个在构造函数里动态挂属性而未声明的类、1 处直接读 `catch` 变量的函数。没有课程仓库可以引用，示例代码为自建最小复现。

## strict 家族逐项影响

`strict` 是一个总开关，等价于同时打开七个检查项。老项目迁移时常常想一项一项地开，那就得知道每一项各自会带来多少报错。做法是七个全开记一个总数，然后每次关掉其中一项再编译，看错误数怎么变。

| 配置 | 错误数 | 构成 |
|---|---|---|
| 七项全开 | 240 | TS7006 隐式 any 180、TS2339 属性不存在 40、TS18046 `unknown` 20 |
| 关 `noImplicitAny` | 100 | TS2345 40、TS2339 40、TS18046 20 |
| 只关 `strictNullChecks`（显式列出七个开关） | 2 | TS5052 配置错误，没有真正编译 |
| 同时关 `strictNullChecks` 与 `strictPropertyInitialization` | 240 | TS7006 180、TS2339 60 |
| 关 `useUnknownInCatchVariables` | 220 | 少掉 20 条 TS18046 |
| 关 `strictFunctionTypes`、`strictPropertyInitialization`、`noImplicitThis`、`alwaysStrict` 中任一项 | 240 | 无变化 |

逐行读这张表。

第一行是基线。隐式 any 占了四分之三，这是 JS 代码迁入 TypeScript 时最典型的分布：函数参数没有类型标注。

第二行最值得注意。关掉 `noImplicitAny` 之后 180 条 TS7006 确实全部消失，但总数只降到 100，不是 60。多出来的 40 条是 TS2345：`const parts = []` 这个空数组，在开启隐式 any 检查时被逐步推导成 `any[]`，往里 `push` 什么都不报；关掉之后它失去推导来源，被推成 `never[]`，于是 `push('x')` 报「`string` 不能赋给 `never`」。每个文件一条，共 40 条。结论是关掉一个检查不一定让日子更好过，可能只是换了一批更难懂的报错。

第三行是一个配置层面的坑。实验里显式列出七个开关，只把 `strictNullChecks` 设为 `false`，编译器报出 2 条 TS5052，都指向 `strictPropertyInitialization` 的位置。`strictPropertyInitialization` 的语义是「类的属性必须在构造函数里赋值」，这个判断依赖「属性可以为 `undefined`」这个前提，所以编译器不允许它脱离空值检查单独开启。整次编译被放弃，所以错误数才显得很少；如果只看错误数，会误以为关掉空值检查几乎没有影响。换一种写法，如果 `strictPropertyInitialization` 只是被 `strict` 隐含打开，关闭空值检查时编译器会自动禁用它，不报 TS5052，编译继续。

第四行是第三行的修正版，两项一起关。总数还是 240，但构成变了：TS18046 归零，因为在非严格空值模式下 `catch` 变量被当作 `any`；TS2339 从 40 涨到 60，每个文件多出一条（从 2 条涨到 3 条），原因是这种模式下类的属性必须显式声明，构造函数里的赋值不再被当作声明，于是 `this.url` 的每一处使用都报错。总量没变，报错的位置却挪了，这也是迁移时常见的情况。

第五行只有一个检查项与样例代码有关，每个文件的 `catch (e) { return e.message; }` 各报一条。

最后一行的四个开关在这份样例上贡献为零。这是样例的局限，不是开关没用的证据：样例里没有回调参数类型不兼容的调用，没有 `this` 指向不明的函数，没有需要显式赋值的类属性。真实项目里各自都会有命中。

```mermaid
flowchart TD
    S["存量 JS 代码迁入 TS"] --> A["先只开 noImplicitAny<br/>看隐式 any 有多少"]
    A --> B{"能接受<br/>逐个补参数类型吗"}
    B -->|"能"| C["补类型<br/>同时保留 strictNullChecks"]
    B -->|"一时补不完"| D["临时关掉<br/>但会换来 never 相关的 TS2345"]
    D --> E["给空数组标注类型<br/>把 TS2345 压回去"]
    C --> F["开 strictNullChecks<br/>处理可能为空的报错"]
    E --> F
    F --> G["剩余五项最后一起打开<br/>其中四项在本样例贡献为零"]
```

一个单独写出来更有观感的探针文件，覆盖五种诊断码、共六条诊断（TS7006 两个参数各一条）：

| 代码 | 诊断 | 来源开关 |
|---|---|---|
| `function g(a, b) { return a + b; }` | TS7006，参数隐式为 `any` | `noImplicitAny`，两个参数各一条 |
| `class C { name: string; }` | TS2564，属性没有初始化 | `strictPropertyInitialization` |
| `catch (e) { e.message; }` | TS18046，`e` 是 `unknown` | `useUnknownInCatchVariables` |
| `const el = document.querySelector('a'); el.href` | TS18047，`el` 可能为 `null` | `strictNullChecks` |
| `let x: number; const v = x + 1;` | TS2454，变量在使用前未赋值 | `strictNullChecks` |

### 迁移时各开关的处理成本

按处理成本从低到高排一下。`alwaysStrict` 只是给每个文件加上严格模式，基本不产生报错。`noImplicitThis` 与 `strictFunctionTypes` 集中在回调与高阶函数上，补上参数类型即可。`useUnknownInCatchVariables` 每处都要加一次收窄，写得多但机械。`strictPropertyInitialization` 要给属性加初始值或者写成确定赋值。`noImplicitAny` 与 `strictNullChecks` 数量最大，而且后者会改变代码里每一处访问属性的写法，是真正的分水岭。

## 增量编译

打开 `incremental` 之后，编译器在输出目录里写一个 `.tsbuildinfo` 文件，记录每个源文件的版本/哈希、文件之间的依赖关系；项目里存在未修复的诊断时也会缓存下来，避免重复计算。下一次编译只重新检查改动过的文件和依赖它们的文件。

| 场景 | 开启增量 | 不开增量 |
|---|---|---|
| 冷编译 | 1479 毫秒 | 1451 毫秒 |
| 无任何改动再编一次 | 661 毫秒 | 1526 毫秒 |
| 改一个文件后再编 | 730 毫秒 | 不适用 |

无改动的第二次编译从 1526 毫秒降到 661 毫秒，省了将近六成。`.tsbuildinfo` 是 37731 字节，写在输出目录里。

有一个细节要说清楚：无改动的编译并没有降到接近零。剩下的 661 毫秒里，大头是启动编译器、读取标准库声明文件、构建程序对象这些每次都要做的事，增量机制省的只是类型检查那一部分。所以在 20 个文件的小项目上，增量的收益是「减少一半多一点」，不是「秒出」。项目越大，检查占的比例越高，增量省下来的绝对时间才越多。

```mermaid
flowchart LR
    A["tsc 第二次运行"] --> B["读取 tsbuildinfo"]
    B --> C["对比每个源文件的版本"]
    C -->|"没变"| D["沿用上次的检查结果"]
    C -->|"变了"| E["重新检查这个文件<br/>以及引用了它的文件"]
    D --> F["合并诊断，写出产物"]
    E --> F
    F --> G["更新 tsbuildinfo"]
```

实践上的两条注意。`.tsbuildinfo` 应该与产物一起管理，清理产物时一并清掉，否则残留的状态文件可能让编译器误判哪些文件是新的。在持续集成环境里每次都是全新目录，增量帮不上忙，冷编译的耗时才是流水线上的真实成本。

## 项目引用与声明产出

单仓库里多个包各自编译时，用 `references` 声明依赖关系，配合 `composite` 让每个包成为可独立复用的编译单元。容器里建了 `core` 与 `app` 两个包，`app` 通过 `references` 指向 `core`，用 `tsc -b packages/app` 以构建模式编译。

| 步骤 | 结果 |
|---|---|
| 首次构建，`app` 里导入了 `core` 没有导出的成员 | 2104 毫秒，报 TS2305：模块没有这个导出成员 |
| 不改动，再构建一次 | 619 毫秒，报告已是最新 |
| 修掉那行导入，再构建 | 671 毫秒，0 错误 |
| 查看产物 | `core` 有 `index.d.ts`，`app` 有 `main.d.ts` 与 `main.js` |
| 删掉 `core` 的 `.d.ts` 后强制构建 `app` | 0 错误，声明文件被 `core` 的构建重新生成 |

产出的 `core/dist/index.d.ts` 内容很短：一个 `Config` 接口、一个 `make` 函数的声明、一个 `VERSION` 常量，函数体全部剥掉，只剩签名。这正是跨包的类型契约：`app` 编译时读的是这份声明，不是 `core` 的源码。

第一行是项目引用最直接的价值。跨包的接口不一致在编译期被发现，报错位置指向 `app` 里那一行导入。最后一行说明构建模式会按依赖顺序重建，被引用的包产物缺失时先补建它。

TS2305 出现的时机也值得记一下：只有当被引用的包先成功构建、产出了声明文件之后，引用方才能拿着声明去比对。所以第一次构建的耗时里包含了两个包各自的完整编译，2104 毫秒比单包冷编译多出来的部分就是这个。

```mermaid
sequenceDiagram
    participant O as 操作者
    participant B as 构建模式
    participant C as core 包
    participant A as app 包
    O->>B: 构建 app
    B->>C: 检查输入是否比产物新
    C-->>B: 需要重建，产出 index.d.ts
    B->>A: 用 core 的声明文件编译
    A-->>B: TS2305，导入了不存在的成员
    O->>O: 修正导入
    O->>B: 再次构建
    B->>C: 已是最新，跳过
    B->>A: 重新编译，通过
```

## 类型与运行时的边界

类型检查只看源码，不参与运行。容器里写了一个函数，声明返回 `User`，其中 `id` 是 `number`，函数体是 `JSON.parse` 一段 `id` 为字符串的文本。

| 事实 | 结果 |
|---|---|
| 声明 | `interface User { id: number; name: string }` |
| 实际数据 | `{"id":"1","name":7}` |
| 该文件的诊断数 | 0 |
| 运行时 `typeof u.id` | `string` |

`JSON.parse` 的返回类型被声明为 `any`，赋给 `User` 不需要任何检查。编译器一句异议都没有，运行时拿到的 `id` 却是字符串，`name` 是数字。调用方如果拿 `id` 做算术运算，字符串会隐式转换；拿 `name` 调 `.toUpperCase()` 则直接抛错。

边界因此很清楚：类型描述的是「我们相信数据长这样」，外部输入是否真的长这样，只能靠运行时校验。写法上用 `unknown` 接住外部数据，经过类型守卫函数收窄之后再交给有类型的代码。守卫函数的返回类型写成 `v is User`，调用之后编译器就把 `v` 当作 `User`，守卫本身的逻辑则由人来保证。

```mermaid
flowchart LR
    E["外部输入<br/>接口、存储、消息"] --> U["类型为 unknown"]
    U --> G{"类型守卫<br/>逐字段判断"}
    G -->|"通过"| T["收窄为具体类型"]
    G -->|"不通过"| R["拒绝或走兜底"]
    T --> B["业务代码<br/>享受编译期检查"]
```

## 渐进开启的路线

把上面的数据串成一条可执行的路线，适用于把一个 JS 项目迁到 TypeScript。

第一步，改扩展名，不开任何检查，先看最基础的报错。容器里这一步是 40 条，全部是类上未声明的属性。数量少，当场修掉。

第二步，只开 `noImplicitAny`，看隐式 any 的数量。这一步给出的是总工作量的估计，容器里 20 个文件就是 180 条。

第三步，评估能否接受。能，就逐个补类型，然后开 `strictNullChecks`；一时补不完，就暂时不开 `noImplicitAny`，同时给所有空数组加上类型标注，避免 TS2345 冒出来。

第四步，开 `strict`，把剩下五项一起打开，按诊断码分类批量处理；其中四项在本样例上贡献为零。

第五步，打开 `incremental`，多包仓库改用 `references` 加构建模式。

## API 速览

| 选项 | 取值 | 作用 |
|---|---|---|
| `strict` | `true` | 一次打开下面七项 |
| `noImplicitAny` | `true` | 参数与变量不能隐式为 `any`，TS7006 |
| `strictNullChecks` | `true` | `null` 与 `undefined` 不属于其他类型，TS18047、TS2454 |
| `strictFunctionTypes` | `true` | 函数参数严格反向协变 |
| `strictPropertyInitialization` | `true` | 类属性必须有初始值，TS2564，依赖空值检查 |
| `noImplicitThis` | `true` | `this` 类型必须明确 |
| `useUnknownInCatchVariables` | `true` | `catch` 变量为 `unknown`，TS18046 |
| `alwaysStrict` | `true` | 每个文件都是严格模式 |
| `incremental` | `true` | 写 `.tsbuildinfo`，复用上次结果 |
| `composite` | `true` | 强制声明产出与文件清单，供引用 |
| `references` | 路径数组 | 声明依赖的其他项目 |
| `declaration` | `true` | 产出 `.d.ts` |
| `-b` | 命令行 | 构建模式，按依赖顺序编译 |

## Demo 简单示例

一个带运行时校验的解析函数，以及一段故意写错的代码在严格模式下的表现。

```ts
// src/model.ts
export interface User { id: number; name: string }

export function isUser(v: unknown): v is User {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o.id === 'number' && typeof o.name === 'string';
}

export function parseUser(raw: string): User | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch (e) {
    console.log('parse failed:', e instanceof Error ? e.message : String(e));
    return null;
  }
  return isUser(v) ? v : null;
}
```

```ts
// src/main.ts
import { parseUser } from './model';

const good = parseUser('{"id":1,"name":"a"}');
const badId = parseUser('{"id":"1","name":"a"}');
const broken = parseUser('{"id":');
if (good) console.log('good   ->', good.id + 1, good.name.toUpperCase());
console.log('badId  ->', badId, '   broken ->', broken);
```

配置是 `strict: true` 加 `incremental: true`。`JSON.parse` 的结果先落进 `unknown`，`catch` 变量用 `instanceof` 收窄，两处都是严格模式会要求的写法。用 Node 直接运行编译产物，输出如下：

```text
parse failed: Unexpected end of JSON input
good   -> 2 A
badId  -> null    broken -> null
```

`id` 为字符串的那份数据被守卫拒绝，返回 `null`；不完整的 JSON 走 `catch`，打印原因后同样返回 `null`。守卫把上一节说的运行时边界补上了，类型不匹配的数据到不了业务代码。

容器里另放了一个写错的 `broken.ts`：声明为可能为空的元素直接取属性，报 TS18047；在 `HTMLElement` 上取 `href`，报 TS2339，因为 `href` 只在链接元素上存在。删掉这个文件之后编译通过，0 条错误。还有一个细节：带着错误的第一次编译同样产出了 `broken.js`，因为默认情况下有类型错误不妨碍输出文件，类型检查与产物生成是两件独立的事，要拦住就得在流水线里把编译命令的退出码当真。

## 项目难点与解决方案

### 难点一：关掉一个检查，报错反而更难懂

老项目迁移时为了少改代码，关掉了 `noImplicitAny`，结果每个文件都多了一条「`string` 不能赋给 `never`」。

原因是空数组失去推导来源被推成 `never[]`。容器里 20 个文件多出 40 条 TS2345。

解决方案是给空数组加类型标注，`const parts: string[] = []`。不要靠关检查来压数量，换成更难懂的报错之后排查成本更高。

### 难点二：只关空值检查，编译器报两条配置错误就停了

配置里显式列出七个开关，写了 `strictPropertyInitialization: true`、`strictNullChecks: false`，编译报出两条 TS5052，所有人都以为代码只有很少的问题。

原因是两个开关存在依赖，编译器拒绝了这个组合，整次编译没有执行。

解决方案是要关就一起关，并且把 TS5052 这类配置错误当成构建失败处理，不要混在代码诊断里统计。流水线里先检查有没有 TS5 开头的诊断，有就直接终止。

### 难点三：增量编译开了，第二次还是慢

小项目开了 `incremental`，第二次编译仍然要半秒以上。

原因是增量只省类型检查，编译器启动、标准库声明文件的读取与程序构建每次都要做。容器里 20 个文件无改动编译 661 毫秒，冷编译 1479 毫秒。

解决方案是接受它，把增量收益的预期放在大项目上；编辑期的反馈交给编辑器里常驻的语言服务，它自己维护内存中的增量状态，不依赖 `.tsbuildinfo`。

### 难点四：接口返回的数据与类型声明不一致

页面在某个环境下报「读取 `undefined` 的 `toUpperCase`」，类型检查一直是通过的。

原因是接口返回的 `name` 为 `null`，声明写的是 `string`。类型只描述了预期，没有验证过数据。

解决方案是在网络层之后加一道类型守卫，输入是 `unknown`，逐字段判断后才进入业务代码；不通过就走兜底并上报。守卫函数集中放在一处，与接口文档一起维护。

## 面试考点精讲

### 题目1：strict 开了哪些检查，各自解决什么问题

【标准答案】

① 结论先行：`strict` 是七个检查项的集合。`noImplicitAny` 禁止隐式 any，`strictNullChecks` 让 `null` 与 `undefined` 成为独立类型，`strictFunctionTypes` 让函数参数严格反向协变，`strictPropertyInitialization` 要求类属性有初始值，`noImplicitThis` 要求 `this` 类型明确，`useUnknownInCatchVariables` 把 `catch` 变量定为 `unknown`，`alwaysStrict` 给每个文件加严格模式。

② 各自的诊断码：隐式 any 是 TS7006，可能为空是 TS18047，使用前未赋值是 TS2454，属性未初始化是 TS2564，`catch` 变量是 `unknown` 是 TS18046。容器里一个探针文件把后四种各触发了一条，加上两个未标注参数的 TS7006，共六条诊断。

③ 在 JS 风格代码上的分布：容器里 20 个文件七项全开报 240 条，隐式 any 占 180 条，四分之三。这说明迁移的主要工作量在给参数补类型，其余检查项的报错数量少得多。

④ 开关之间有依赖：`strictPropertyInitialization` 依赖 `strictNullChecks`，单独开启前者报 TS5052，编译器放弃整次编译。要关空值检查就得一起关属性初始化检查，容器里两项一起关之后总数仍是 240，但 TS2339 从 40 涨到 60，TS18046 归零。

【场景延伸】

- 一个五年历史的 JS 项目要迁到 TypeScript。答：先改扩展名不开检查，修掉类上未声明的属性；只开 `noImplicitAny` 估工作量；补完类型后开 `strict`；最后开增量与项目引用。
- 团队决定先关 `strictNullChecks`，因为改动太多。答：可以，但要连同 `strictPropertyInitialization` 一起关，并且给所有类属性显式声明，否则 `this.x` 的每一处使用都会报属性不存在。

【追问】

- 问：关掉 `noImplicitAny` 之后报错会变少吗？答：TS7006 全部消失，但会多出一批 TS2345。容器里 180 条消失的同时多出 40 条「不能赋给 `never`」，来自失去推导来源的空数组。总数从 240 降到 100，不是降到 60。
- 问：`strictFunctionTypes` 在什么代码上才会有报错？答：在把一个参数更宽的回调赋给参数更窄的函数类型时。容器里的样例没有这种调用，所以关掉它错误数不变；它针对的是回调参数的反向协变。
- 问：`useUnknownInCatchVariables` 怎么处理最省事？答：先判断类型再访问，`e instanceof Error` 之后读 `message`，否则转成字符串。不要直接写 `e: any`，那样等于把这处检查关掉。

【易错】

把「关掉某项之后错误数只有个位数」读成「这项检查几乎不影响代码」。那些错误可能是配置错误 TS5052，编译根本没跑。统计迁移工作量时先确认没有 TS5 开头的诊断，再看数量。

### 题目2：大项目里怎么让 TypeScript 编译不变慢

【标准答案】

① 结论先行：三个层次。单项目开 `incremental`，复用上一次的检查结果；多包仓库用 `references` 加 `composite`，按包拆成独立编译单元，用构建模式只重编改动的包；再往上控制类型本身的复杂度，深层递归类型会让检查变慢。

② 增量的实测：容器里 20 个文件的项目冷编译 1479 毫秒，无改动再编 661 毫秒，改一个文件后 730 毫秒；不开增量时第二次是 1526 毫秒。增量把无改动的情况省了近六成，但没有降到接近零，因为编译器启动与标准库读取每次都要做。

③ 项目引用的实测：`app` 引用 `core`，首次构建 2104 毫秒，包含两个包的完整编译；无改动再构建 619 毫秒，报告已是最新；`core` 的声明文件被删后强制构建，先补建 `core` 再编译 `app`，0 错误。

④ 状态文件：增量编译把状态写进 `.tsbuildinfo`，容器里是 37731 字节，放在输出目录。它应该与产物一起清理。持续集成每次都是全新目录，增量在那里的作用是零。

【场景延伸】

- 单仓库里十几个包，改一个包要全量编译。答：给每个包配 `composite`，用 `references` 连起来，以构建模式编译入口包。没改动的包会被跳过。
- 持续集成上的类型检查越来越慢。答：增量帮不上忙，从两个方向入手，按包拆分并行检查，以及减少单次编译要读的声明文件数量，比如只引入用到的内置库。

【追问】

- 问：`.tsbuildinfo` 里存了什么？答：每个源文件的版本与哈希、文件之间的依赖关系；项目里还有未修复的诊断时，会按文件缓存这些诊断，没有错误时不写诊断字段。编译器靠它判断哪些文件没变、哪些结果可以沿用。
- 问：`composite` 对配置有什么强制要求？答：要求所有源文件都在 `include` 里列出来，强制 `declaration: true` 与 `incremental: true`，默认产出声明文件；`outDir` 不是强制项，省略时产物与源码同目录，建议显式设置以便与源码分离、便于 `tsc -b --clean` 清理。目的是让被引用的项目有一份确定的、可供外部读取的产物清单。
- 问：构建模式与普通编译有什么区别？答：构建模式按依赖拓扑顺序编译多个项目，比较输入与产物的时间决定跳过还是重建，遇到错误就停。普通编译只处理一个项目。

【易错】

清理产物时漏掉 `.tsbuildinfo`。状态文件残留会让编译器沿用上一次的文件版本信息，出现「明明改了却没重新检查」的怪现象。清理脚本里把输出目录整个删掉。

### 题目3：类型检查能保证运行时不出错吗

【标准答案】

① 结论先行：不能。类型在编译之后被完全擦除，运行时没有任何类型信息。类型检查验证的是源码内部的一致性，不验证外部数据。接口返回、用户输入、存储读取这些边界上的数据，类型只是声明，没有经过核对。

② 证据：容器里一个函数声明返回 `User`，`id` 是 `number`，函数体是 `JSON.parse` 一段 `id` 为字符串的文本。该文件 0 条诊断，运行时 `typeof u.id` 是 `string`。编译器没有拦，因为 `JSON.parse` 的返回类型是 `any`。

③ 边界的写法：外部数据先用 `unknown` 接住，经过类型守卫收窄后再进入业务代码。守卫函数的返回类型写成 `v is User`，调用之后编译器把变量当作 `User`。守卫的逻辑由人保证，所以它应该集中在边界层，逐字段判断。

④ 另一类边界：类型断言。`v as User` 只是让编译器闭嘴，不做任何检查。同样写法的 `as` 在键重映射里是语法的一部分，两者不要混。能用守卫的地方不用断言。

【场景延伸】

- 后端某次发布把一个数字字段改成了字符串。答：如果边界有守卫，字段类型不匹配时会被拒绝并上报；没有守卫的话，类型检查照样通过，问题在运行时才暴露。
- 从 localStorage 读一个 JSON 对象。答：读取结果先当 `unknown`，解析失败走 `catch`，解析成功再过守卫。读出来的字符串没有任何类型保证。

【追问】

- 问：`any` 与 `unknown` 有什么区别？答：`any` 关掉该变量的一切检查，可以任意访问属性、赋给任何类型；`unknown` 是类型安全的顶层类型，什么都能赋给它，但在收窄之前不能做任何操作。边界上用 `unknown`。
- 问：类型守卫的判断逻辑写错了会怎样？答：编译器相信守卫的返回类型，不会检查函数体与 `v is User` 是否一致。守卫错了，错误照样漏到运行时，所以守卫函数要有测试。
- 问：`satisfies` 能解决边界问题吗？答：不能，它检查的是表达式是否符合某个类型，同样只看源码。对外部数据无能为力。

【易错】

把接口响应函数的返回类型直接标成业务类型，然后用断言跳过检查。这等于在代码里写下一句没有依据的承诺。边界上的数据一律先 `unknown`，再守卫。

## 参考文档

- TypeScript 手册的编译选项说明：https://www.typescriptlang.org/tsconfig/
- TypeScript 手册的项目引用章节：https://www.typescriptlang.org/docs/handbook/project-references.html
- TypeScript 手册的日常类型章节：https://www.typescriptlang.org/docs/handbook/2/everyday-types.html
- TypeScript 手册的类型收窄章节：https://www.typescriptlang.org/docs/handbook/2/narrowing.html
- TypeScript 命令行编译器文档：https://www.typescriptlang.org/docs/handbook/compiler-options.html
- TypeScript 诊断码索引：https://github.com/microsoft/TypeScript/blob/main/src/compiler/diagnosticMessages.json

## 总结

`strict` 是七项检查的集合。20 个 JS 风格文件全开报 240 条，隐式 any 占 180 条。关掉 `noImplicitAny` 后 TS7006 消失，却多出 40 条 TS2345，空数组失去推导来源被推成 `never[]`。`strictPropertyInitialization` 依赖 `strictNullChecks`，单独配置报 TS5052 并放弃整次编译。

增量编译把无改动的第二次编译从 1526 毫秒降到 661 毫秒，但降不到零，编译器启动与标准库读取每次都要做。项目引用让多包仓库按依赖顺序编译，跨包导入不存在的成员报 TS2305，声明文件是被引用方的类型契约。

类型在编译后被擦除。声明为 `number` 的字段运行时可以是字符串，编译器 0 条诊断。外部数据先 `unknown`，再守卫，最后进入业务代码。
