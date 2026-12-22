# R13 修复记录

## g032（3 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | TST-578 | `attrRatio` 补零除保护：`recent.length ? ... : 1`。history 非空但 30 天内无 healing 时不再 `0/0=NaN`，实测该用例由 `{NaN,reject}` 变为 `{100,adopt}`。 |
| 2 | TST-596 | `noDup` 判据由 `msgs.length`（去重后必然等于唯一数，恒真）改为 `output.length`，即「原始条数 === 唯一 id 数」。实测 3 条同 id 输出为 `{noDup:false, valid:false}`。 |
| 3 | TST-958 | `validIdCard` 恒真桩替换为真实 mod11-2 校验位实现（加权 17 位 + 校验码表），并补 `s.length !== 18` 早退（该函数会拿到 phone 字段的 11 位值）。实测 18 位订单号被 verify 拦下，输出仅剩 phone，注释结论成立。 |

### 跳过

| # | 卡片 | 原因 |
|---|---|---|
| — | — | 无 |

## g033（7 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | WCN-528 | `queueMicrotask` 无返回 id（`timer` 恒 undefined，`if (timer) return` 永不成立），改用独立布尔标记 `scheduled`，保留微任务批量语义。实测 A 连写 3 次 → 仅 1 次 `B.set(3)`。 |
| 2 | WCN-530 | `topoEval` 重写为真正的 Kahn：先从 `changed` 求可达子图，只在该子图内统计入度、入度 0 入队、出队时递减并执行 `run`，处理数 < 可达数才抛环。原实现 `seen` 会拦回访节点导致 A→B→A 不报错。实测线性 A→B→C 得 `['A','B','C']`，A↔B 与自环均正确抛错。 |
| 3 | WCN-532 | `prefix` 由「signal 包一个函数」改为显式求值的 computed（`get()` 内 reduce，`prefixCache` 置空后重算）；`remeasure` 里无参 `prefix.set()` 改为 `prefixCache = null`。实测改行高后窗口从 `[0,3]` 变为 `[0,1]`，不再是恒 `[0,0]`。 |
| 4 | WCN-556 | 逆序 `insertBefore` 每压入一条 op 后补 `ref = newKeys[i]`，让已移动节点成为下一个锚点。实测 `abcd→cdab` 得 `cdab`、`abc→cba` 得 `cba`（原实现分别得 `ba`/`ba`）。 |
| 5 | WCN-593 | 语法预检 `new Function`（只能解析 script，遇 import/export 必抛）改为 `esbuild.transform(code, { loader:'js', format:'esm' })`，按 `errors` 判定并输出行列号；`compile`/`mountSandbox` 相应改 async。桩测：含 import/export 的合法模块 `ok:true`，`const 1 = 2` 被拦。 |
| 6 | WCN-595 | `bind` 保存 `{el,key}` 对象引用 `b`，解绑返回 `() => bindings.delete(b)`（原来 `delete(el)` 删不到，size 不减）。实测解绑后切换 locale，该元素文本保持旧值，其余正常更新。 |
| 7 | WCN-810 | 注释结论按实测数据改正：onboarding 17 / support 60 / incident -75，最低为 **incident**，改为「incident 最低，优先优化事故兜底」。 |

### 跳过

| # | 卡片 | 原因 |
|---|---|---|
| — | — | 无 |

## g034（7 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | WCN-828 | `computed` 改为「脏标记 + 读时求值 + 依赖收集」：新增模块级 `current`，`signal.get` 在求值期把自己登记进上游 `subs`，上游 `set` 只调 `invalidate` 标脏，`get()` 见脏才重算。实测 `count.set(3)` 后打印 `changed: 6`（原为 2）。 |
| 2 | WCN-834 | 补 `src.subs.add(() => c.markDirty())`（上游变更只标脏），并把 `src` 定义提到 `lazyComputed` 之前。实测两次 `c.get()` 输出 `2` / `6`，与注释一致。 |
| 3 | WCN-854 | `compileFile` 增加 `force` 参数，`if (!force && hit && hit.hash === h)` 才复用；`rebuild` 对 dirty 集中除 changed 以外的文件传 `force=true`，让「传递失效」真正生效。实测把 b 的缓存替换为 `STALE` 后 rebuild 会重编 b。 |
| 4 | WCN-860 | ① 重同步后无条件 `if (i < tokens.length) i++`（原来只在 `;` 上递增，停在 `const` 上死循环）；② `parseOne` 的 `next` 改为扫到 `;` 再 `+1`，跳过整条语句。实测由不终止变为正常输出 `stmts:[a,c]` + 2 条错误。 |
| 5 | WCN-870 | `dec` 中先建壳并 `refs.set(v.__id, node)` 再填充属性（原来填充完才登记，回指祖先的 `__ref` 取到 `undefined`）。实测自引用 `S.self`、`P.children[0].parentRef` 均还原为同一对象。**附带**：原 `enc` 未区分数组，`children: []` 会被序列化成 `{__id}` 丢掉内容，补 `__arr` 标记（`enc`/`dec` 各一处），数组还原正常。 |
| 6 | WCN-868 | `getStats()` 按题面 ⑤ 的契约改回 `{ compiled, reused, total }`：`build` 内记录 `last` 统计，`getStats` 返回其副本。原实现返回 `{ compiled: cache.size, cachedFiles }`，`compiled` 是累计缓存条数。实测三次 build 的统计分别为 `{2,0,2}` / `{0,2,2}` / `{1,1,2}`。 |
| 7 | WCN-878 | `contrast` 改为标准 WCAG 相对亮度：展开 3 位 hex、按 R/G/B 通道取 sRGB 并做 gamma 校正（`<=0.03928` 分段），再按 0.2126/0.7152/0.0722 加权。实测 `#000` vs `#fff` = 21.00（原 1.00），`#ccc` vs `#fff` = 1.61 仍被拒，`#06c` vs `#fff` = 5.57 通过。 |

### 跳过

| # | 卡片 | 原因 |
|---|---|---|
| — | — | 无 |

## 汇总

- 新修 17 / 已存在 0 / 驳回 0。
- 全部 `javascript` 块过 `node --check`；可运行示例均实跑核对输出（578/596/958、528/530/532/556/595/810、828/834/854/860/868/870/878）。
- WCN-593 依赖 `esbuild.transform`，用等价桩验证「合法 ESM 不被误判 + 真语法错误被拦」。
