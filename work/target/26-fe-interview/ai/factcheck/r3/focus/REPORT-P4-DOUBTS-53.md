# REPORT-P4-DOUBTS-53：P4 存疑逐条裁决 第五十二批（g130）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g130 共 **37 条**存疑（WCN-476、477、478、479、481、483、484、486、488、489、490、494、497、501、505、517、522、525、534、537、540、543、546、552、558、566、577、588、597、601、602、604、606、607、608、611、612），均位于 `17-去框架化组件/`；组文件 `groups/g130.txt` 共 45 张卡。
- 逐条读卡裁决：**修复 34 张**；**不改维持 3 张**（WCN-490、558、612）；**台账滞后 0 条**（37 条台账卡号全部实读存在，无卡片缺失）。
- 修复判定口径：仅对「确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误」下补丁；仅属示意简化且与答文自洽的条目不改，并在 §3 写明维持理由。
- 冒烟验证采用**从卡片实抽代码块执行**（`/tmp/tg130.mjs`，JS 块以 AsyncFunction 注入 stub），覆盖本批全部 34 张改动卡，`ALL OK`。

## 2. 修复清单（34 张）

| 卡片 | 修复点 |
|---|---|
| WCN-476 | `cmpVer` / `auditLeaksAll` / `lintTokensAll` 三处被调用但从未定义（运行必 ReferenceError）；`register` 未写 `data-version` 而评分点声称要写 → 补三个函数定义；`register` 改为「版本号写入 `data-version`」并用 `customElements.get(tag)` 保护重复 define（同名标签二次 define 会抛错）；低版本只 warn 不覆盖高版本登记 |
| WCN-477 | 答句与评分点均宣称 `oneEvent(el, name)` 为 Promise 化事件断言，但代码块只有 `waitForProp`，`oneEvent` 缺失 → 补 `oneEvent` 实现（超时 reject 并移除监听器）；`cleanup` 只 `el.remove()` 未调 `dispose`，与评分点「移除+dispose」不符 → 改为 `cleanup: () => { el.dispose?.(); el.remove(); }` |
| WCN-478 | DSD 统计正则要求 `<template>` 紧跟开标签且只容一个空白，遇到属性换行或中间注释即整条漏统计 → 放宽为允许空白/注释、允许 template 上带额外属性（`shadowrootmode` 用 `\s*=\s*` 兼容引号与空格） |
| WCN-479 | `fetch(url).finally(...)` 未接 catch，失败会产生 unhandled rejection 并中断队列；优先级方向未定义 → 补 `.catch(() => {})` 确保失败也归还并发额度；注明「priority 数值小者先执行」 |
| WCN-481 | prop 命中数按**原行** `match` 统计而替换作用于**已改写**的 `out`，多映射时计数偏大；event/tag 替换完全不进 `count` → 命中数改按 `out` 统计；event/tag 命中数一并计入 `count` |
| WCN-483 | LRU 的 `meta` 是实例内 `new Map()`，每个实例 `size ≤ 1`，跨实例逐出生效不了（与答句「命名空间存储 + LRU 逐出」口径冲突）→ `meta` 提升为模块级 `NS_META` 跨实例共享；`if (meta.size > limit)` 只逐出一次 → 改 `while`；补 `NS_SENSITIVE` 敏感字段集与 `allow` 白名单，`save` 时过滤不落盘（评分点仅口头提及，实现缺失） |
| WCN-484 | 答句签名 `{sri, timeout}` 与实现 `(urls, sris)` 不一致；script 加载失败/超时后旧节点残留在 head → `loadWithFallback` 改为 `(urls, { sri, sris, timeout = 5000 })` 并按索引取 integrity；`loadScript` 的 timeout/onerror 分支补 `s.remove()` 清理节点 |
| WCN-486 | `MutationObserver` 只看 `addedNodes` 顶层，内嵌自定义元素漏计；`catalog` 未定义直接 ReferenceError → 新增递归 `eachElement` 遍历子孙；`catalog` 兜底为 `globalThis.__catalog`（平台注入） |
| WCN-488 | perf 事件缺 `fingerprintHash` 时 `NaN < rate` 恒 false，全不采样；`seen` Map 无上限无界增长 → 补 `hashOf` 按 fingerprint 稳定散列兜底；补 `maxKeys` 上限与过期清理 |
| WCN-489 | 五维取值未归一到 0-1（`budgetRate`/`adoptionGrowth` 可越界、`errPerMount*100` 未封顶），加权分可能越界 → 统一 `clamp01` 归一 |
| WCN-494 | 评分点明确要求「排序（阻塞链深度）」，实现完全没有排序 → 新增 `depth()` 计算阻塞链深度并按深度降序、同深按 name 排序输出 `blocked`；`blocked` 递归对 `status==='wc'`（已完成）的依赖仍继续下钻其 `blockedBy`，与「依赖未完成的 WC 才阻塞」口径冲突 → 已完成依赖不再下钻 |
| WCN-497 | 主题文件体积硬编码 `kb: 4` 为 mock；答句要求「产物 = 元素代码（共享）+ 品牌主题 CSS」但输出只有主题文件、无共享 chunk；「重复打包检测」无实现 → 体积参数化为 `themeKB`，新增 `manifest`（共享 chunk + 各品牌主题）、`duplicated` 检测，共享率阈值参数化为 `shareThreshold`；末尾示例同步为 manifest 长度 5 |
| WCN-501 | `satisfies` 简化为前缀匹配（`^2.0.0` 只命中 2.0.0 而非整个 2.x 区间）；`defaultImpl` 未定义 → 实现 `parseSemver`/`cmpSemver` 数值比较，`satisfies` 支持 `*`/精确/`^`/`~`；`resolve` 补 `defaultImpl = null` 默认值 |
| WCN-505 | 答句要求「按宿主声明的 semver 区间仲裁，返回兼容的最高版本」，实现却只比 major 且冲突时直接 `return cur.promise` 复用旧 Promise → registry 改为 `tag -> Map<version, Promise>`；新增 `parseSemver`/`cmpSemver`/`satisfies`/`pickCompatible`/`highest`，冲突时按区间仲裁兼容的最高版本，无兼容才回退已加载最高版本；`inventory` 随之按最高版本盘点 |
| WCN-517 | `props` 用对象而 `events`/`slots` 用字符串 `includes`，三类口径不一（事件改名/payload 变更、slot 改名全部漏检）；`breaking` 结论与 `newApi.major` 未交叉校验 → 新增 `toItems` 统一三类描述为 `{name, type|payload}`，补事件 payload 变更、slot 改名检测与新增项 minor 记录；`diffAPI` 与 `newApi.major` 交叉校验并输出 `notes`（检出破坏但 major 未提升 / major 提升但未检出破坏）；`analyze` 的影响面判定由 `startsWith('^'+major)` 改为 semver 区间 `satisfies` |
| WCN-522 | TTL 取全 `targets` 的 `min`，任一 target 的 TTL 过期就把所有故障注入关闭（与「配置带 TTL，过期自动降级为透传」的按 target 语义冲突）→ 先定位命中的 target，再按该 target 自身 `ttl` 判定过期降级 |
| WCN-525 | `pickVersion` 与 501 同款前缀简化；答句要求「同名多依赖取满足所有区间的版本」，但 `range` 在递归中传下去后从未参与定版，子依赖的版本约束完全丢失 → 递归阶段只累计区间（`ranges`），收集完全部约束后再统一定版；`pickVersion` 支持多区间交集并取最高版本；区间无交集时报「版本冲突」 |
| WCN-534 | `signal` 未定义（运行必 ReferenceError）；`{__date}` 只序列化无反解；函数型降级只在标题/答句；`deps` 只解析到 signal 层 → 补最小 `signal` 实现与 `fromPlain` 反解（`{__date}` 还原为 Date，非法值降级并告警）、`WARNINGS` 告警收集；反序列化改为 signal → computed（按依赖深度排序）→ effect 三阶段恢复，computed 可依赖其它 computed（`resolve`） |
| WCN-537 | `orig(v)` 裸调用丢 `this`，方法式 signal 必崩；`deps`/`subs` 从未填充，`dumpGraph` 恒空（答句要求展示订阅关系与触发热度）→ 改 `orig.call(s, v)`；新增 `link` 双向登记依赖/订阅，`trackSignal` 支持 deps 入参；补触发链 `chain` 记录（写信号 → 脏标记 → effect） |
| WCN-540 | `mark` 向 `deps`（依赖方/上游）传播脏标记，方向与「订阅传播」惯例相反（脏标记应向下游订阅者扩散）；`s.run` 未定义，`flush` 的 `s.run?.()` 恒空转 → `add` 建立 deps（上游）/subs（下游）双向边，`mark` 改沿 `subs` 传播；`add` 补默认 `run` 重算钩子；`dispose` 补本片节点订阅清理（分片可独立 dispose） |
| WCN-543 | 答句要求「按版本链升级老数据」「不兼容则丢弃并告警」，实现只有单个 `migrate` 函数且无法表达版本链；多标签页 LWW 只在答句 → `migrate` 支持传 `[{version, migrate}]` 版本链并按版本号逐级升级，无可用路径时丢弃并 `onWarn` 告警；补 `storage` 事件跨标签页同步 + 时间戳 LWW（后写胜出） |
| WCN-546 | `deps` 签名用值的 `join`，不同依赖序列可能拼出同一串（弱校验，答句要求「校验 deps 签名」）→ 新增 `stableHash` 与 `depSignature`（依赖标识 + 值散列，区分同名不同序）；签名不一致时按答句「重算并覆盖」调用 `c.get()` 覆盖缓存 |
| WCN-552 | `ObjectPattern` 分支未校验 `init` 是否 `Identifier`，会拼出 `'undefined.x'`；`unwrap` 只在命中作用域内解链，别名跨块无法解析 → 校验 `init.type === 'Identifier'` 且 `p.value.type === 'Identifier'`，否则标记 unknown；`unwrap` 改为跨作用域 `lookup` 并保留属性引用路径；`CallExpression` 的 `deps` 只输出已解析项 |
| WCN-566 | 答句/评分点要求输出各组加载顺序与 chunk 名，实现完全没有 chunk；追问的「合并小 chunk 到相邻优先级，设最小体积阈值」只在答句 → 新增 `chunks`（名称/分组/项/体积）、`merged` 组与 `minSize` 阈值合并逻辑，`loadOrder` 保持优先级序 |
| WCN-577 | 资产缺 `score` 时 `b.score - a.score` 为 NaN，排序结果未定义；`reg` 假定 `a.tokens` 必为数组（缺失即抛错）；答句要求「注册时记录 asset→索引键映射，下线时反向删除」但无下线能力 → 排序兜底 `|| 0`、`tokens` 兜底 `[]`；新增 `keys` 映射与 `unreg(id)` 反向删除索引并清空空桶 |
| WCN-588 | 每行只报首个命中（同行多个裸值漏报）；`'0px'` 不在白名单（答句豁免「0、1px」，0px 属零值同样应豁免）→ 改 `matchAll` 逐个上报；白名单扩为 `0 / 0px / 1px / currentColor` |
| WCN-597 | `blocked: over > hard` 是「超预算 20% 才阻断」，与答句「当期实际超预算硬阻断」口径不一致；`hard` 阈值语义含混 → 硬阻断改为 `current > budget`，`soft` 仅用于比例软告警（`over > soft || prediction > budget`），参数收敛为 `{ soft = 0.05 }` |
| WCN-601 | 答句要求「属性用 property、事件用 addEventListener 桥接」，实现 `React.createElement('cart-badge', { count })` 对自定义元素只会传字符串 attribute → 改为 `useRef` + `useEffect` 写 property；组件侧 `render` 优先读 `this.count`，回退 `getAttribute` |
| WCN-602 | 「样式隔离」只有一条 `all:revert` 属性选择器规则，答句/评分点要求的「注入带属性选择器的 style」与「子应用样式注入/回收机制」完全缺失 → 新增 `buildScopedCss` 将子应用裸选择器改写为 `[data-wc-scope="..."]` 前缀；`mount` 幂等（style 只注入一次、scope 属性每次设置）；`captureGlobal` snapshot 记录「首次原值 + 是否原本存在」，`dispose` 回滚原值并删除本次新增的全局；`dispose` 移除注入的 style |
| WCN-604 | registry 只存构造器引用，答句宣称「可观测」但无任何观测/协商能力 → 新增 `negotiate(tag, range)` 运行时版本协商（semver 区间取最高兼容版本）、`onVersionChange` 订阅 + `notifyVersionChange` 通知、`inventory()` 版本盘点（按 semver 排序） |
| WCN-606 | reconnect 场景 `attachShadow` 二次调用抛 NotSupportedError（未判空）；`link` 样式未就绪即初始化，依赖全局 CSS 的组件首帧布局错乱 → `attachShadow` 前判 `this.shadowRoot`；初始化改为等 `link` 的 `load` 事件（已就绪则直接执行），并在 `disconnectedCallback` 置空 `instance` |
| WCN-607 | 事件名硬编码 `'ds-change'`，答句宣称通用事件映射 → `wrap(tag, events = [])` 支持配置事件名列表，默认回退 `ds-change`；`useEffect` 依赖含 `props` 对象每次渲染新引用导致反复重挂 → 改用 `propsRef` + `events.join(',')` 作为稳定依赖 |
| WCN-608 | `useEffect` 依赖 `[props, handlers]` 每次渲染重跑；事件名 `slice(2).toLowerCase()` 使 `onDSCustom` 还原成 `dscustom` 而非 `ds-custom`（评分点要求映射正确）→ 拆成属性/事件两个 effect，依赖改用 `propKey`/`evtKey` 稳定签名；新增 `toEventName` 按驼峰分段（`onDsChange→ds-change`、`onDSCustom→ds-custom`） |
| WCN-611 | 循环依赖用 Set 防死循环但无任何告警；`rev` 把不属于任何包的依赖也入图；变更文件不在任何包时静默丢弃（答句要求「忽略但记录」）→ 新增 DFS 三色标记检出循环并 `console.warn`；`rev` 只对 `packages` 中存在的依赖建边；输出改为 `{ affected, orphans, cycles }`；末尾示例同步为 `.affected` |

## 3. 不改 / 台账滞后（3 条）

| 卡片 | 裁决 |
|---|---|
| WCN-490 | **不改维持**：台账标注的是 `wall 60min` 边界（`wall > 60` 才告警，恰好 60 不触发）。这是「墙钟预算上限」的阈值语义表达，答句与评分点（job 数 / 墙钟 / 成本 / 扩容决策）均未规定「等于预算即告警」，实现与答文自洽，属阈值口径选择而非缺陷。 |
| WCN-558 | **不改维持**：台账标注「dirty 与 hoistable 判定冗余（同一条件两算）」「component/slot 污染未区分是否真不可提升」。经读卡确认：答句明确「任一命中则该子树及其祖先不可提升」，即 component/slot 命中即不可提升，**不区分**正是答句要求；`dirty` 与 `hoistable` 互为补集（`dirty = !hoistable`），只是命名冗余，输出语义正确。属表述冗余而非行为缺陷，维持。 |
| WCN-612 | **不改维持**：台账标注「portal 持有 host 强引用（移除时未从 body 摘除前的时序依赖守卫，语义可用但模式较重）」。经读卡确认：`disconnectedCallback` 的 `this.portal.parentNode !== document.body` 守卫正是为 teleport 重入时序兜底，逻辑自洽；「模式较重」是实现风格评价而非可验证缺陷，且该卡已被同批 worker 修复过一次（幂等守卫已就位）。维持现状。 |

## 4. 验证与提交

- **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g130.txt` → `touched 34 blocks 34 fails 0`。
- **实抽代码冒烟**：`NODE_OPTIONS= node /tmp/tg130.mjs` → `ALL OK (34 cards)`。从卡片代码块实抽执行，覆盖本批全部 34 张改动卡，逐卡断言要点：
  - WCN-476 data-version 写入 / 版本登记 / audit 盘点；WCN-477 oneEvent resolve+超时 reject / cleanup 同时 remove+dispose / waitForProp；WCN-478 注释与额外属性不漏统计；WCN-479 priority 小者先执行 / dup 与 budget 计数；WCN-481 event+tag 计入 count；WCN-483 跨实例 LRU 逐出 / 敏感字段与白名单不落盘；WCN-484 全部失败抛错且失败节点被清理；WCN-486 顶层+子孙+深层均计入 / unused 正确；WCN-488 缺 fingerprintHash 仍可采样 / 错误去重窗口 / maxKeys 上限；WCN-489 分数落在 0-100；WCN-494 按阻塞链深度排序 / 依赖已完成不阻塞；WCN-497 manifest=1共享+4主题 / 共享率 / 低共享率告警；WCN-501 `^`/`~`/精确/`*` 四种区间与 fallback；WCN-505 同版本复用同一 Promise / inventory 盘点；WCN-517 类型变更与事件移除判定 / major 交叉校验 notes / 影响面筛选；WCN-522 按 target TTL 过期降级 / 未命中透传；WCN-525 传递依赖参与定版 / 区间交集 / 无交集报错 / 循环依赖报错 / external 不入 lock；WCN-534 Date 反解 / computed 依赖解析 / 未知 expr 忽略；WCN-537 orig 保留 this / deps+subs 填充 / 触发计数；WCN-540 脏标记向下游传播 / 跨域交 external 边界且不入本片脏集；WCN-543 版本链迁移 / 不兼容丢弃告警；WCN-546 签名一致直读、不一致重算覆盖；WCN-552 不拼出 `undefined.x`；WCN-566 chunk 清单与最小体积合并；WCN-577 缺 score 不产生 NaN / 无 tokens 不抛错 / unreg 清索引；WCN-588 同行多裸值全报 / 0px 与 1px 豁免；WCN-597 当期超预算硬阻断 / 未超不阻断；WCN-601 property 同步后渲染正确；WCN-602 选择器作用域改写 / 二次 capture 仍记首次原值 / 新增全局被删除 / style 回收；WCN-604 版本协商命中 / inventory 排序 / 订阅通知与退订；WCN-606 reconnect 不二次 attachShadow / 样式就绪后初始化 / 卸载销毁插件；WCN-607 事件名可配置 / 依赖不含 props 对象 / 清理移除监听器；WCN-608 驼峰事件名映射 / false 移除属性 / 数组写 property / 清理无泄漏；WCN-611 传递依赖扩散 / 未归属文件记录 / 循环依赖检出告警。
- 本批仅改动 g130 分配批次内的 34 张卡片文件，未触碰台账、组清单、其它批次卡片、其它编号报告与公共脚本。
- 未执行任何 git 写操作（`git add/commit/push/checkout/reset`），提交由主会话「前端1」统一串行完成。
