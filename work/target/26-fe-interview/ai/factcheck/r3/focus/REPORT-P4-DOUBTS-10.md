# REPORT-P4-DOUBTS-10：P4 存疑逐条裁决 第九批（g083~g084）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g083~g084 的 `P4-未标注需人工读` 共 **23 条**（g083 12 条 + g084 11 条）。
- 逐条读卡裁决：**确定缺陷修复：23 张卡**，其中 PER 7 张 + ALG 16 张。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- 对改写过的关键逻辑做了 node 冒烟验证（PER-880 矩阵、ALG-212 中间通配、ALG-223 不可变与兄弟半选、ALG-244 LCS 输出、ALG-247 多维计数、ALG-262 净 diff、ALG-265 缺键删除、ALG-270 环去重、ALG-236 base64url、ALG-267 MAD=0 兜底）通过。

## 2. 修复清单（23 张）

### 05-性能与安全：PER（7 张）

| 卡片 | 修复点 |
|---|---|
| PER-880 | `flags` 标记写进 `row` 与数据键混排 → 拆独立 `flags` 对象；单端格子不判 inconsistent；`Math.min(...vals)` 空数组得 `Infinity` → 无样本 `min: null` 且排序排最后；阈值比较加 `ms>0` 防除零 |
| PER-882 | 无 viewport 图时 `lcp` 为 undefined 全部走 lazy → 显式 `?? null` 并注释；`sort` 原地改入参 → 拷贝后排序；`verify()` 未接参数、`currentSrc` 绝对 URL 与注册清单相对 src 对不上 → `new URL(src, location.href)` 归一后按绝对 URL 匹配 plan；无 LCP 条目时等后续回调并加 `timeoutMs` 兜底返回 pending，`disconnect` 防重 |
| PER-886 | 隐藏期只记版本，重新可见无触发 → 构造器监听 `visibilitychange` 立即 flush；隐藏期不排刷新定时器；`noChange` 原靠 `||=` 懒初始化 → 构造器初始化；退避到期 `setTimeout` 补拉积压版本；`resume(entity)` 后补 schedule |
| PER-888 | `fastInterval` 正则首参含逗号不命中 → 按括号深度扫描顶层参数取第二参数值（支持 `fn(a, b)`）；间隔为变量记 `null` 并标 `unknown`；「高频 + 无清理 = high」未落实 → 增 `clearInterval` 计数，仅 `fastInterval > clearInt` 才 `high` |
| PER-892 | 全失败的 CDN `p75` 为 `null` 参与 `a.p75 - b.p75` 排序 → 过滤 `p75 != null` 后再排序；`basis` 模板 `nullms` → `?? '-'` |
| PER-958 | 无 req 事件时 `reqs.every(...)` 恒真误判「前端渲染问题」→ 要求 `reqs.length > 0`，否则保留「个案」；需求要求错误序列含间隔 → 错误按时间排序并输出 `errorGaps` |
| PER-963 | 函数名拼写 `layoutThashingFix` → `layoutThrashingFix` |

### 06-算法与手写：ALG（16 张）

| 卡片 | 修复点 |
|---|---|
| ALG-212 | 中间段通配 `/a/*/c` 只 `dfs(wild, i+1)` 跳一段 → 末置 `*` 直接命中剩余全段，中间 `*` 枚举跳过 `1..n` 段；注释补充两种通配语义 |
| ALG-214 | 注释写「零长过滤 + 跨天截断」但实现未做 → 入参按 `[max(workStart,start), min(workEnd,end)]` 截断、`filter(([s,e]) => e > s)` 过滤零长/反向区间 |
| ALG-223 | 原地修改传入 `checked` Set；祖先重算用新建 `half` 导致兄弟子树半选丢失 → 返回新 `checked`/`half` 不改入参，新增 `prevHalf` 入参，按子节点 `full/half/none` 状态自底向上重算 |
| ALG-224 | `Promise.all` reject 跳过 `pool.terminate`（Worker 泄漏）→ `try/finally` 保证回收；`count` 补 `Math.max(0, ...)`；注释说明一次性池每 worker 只挂一次回调 |
| ALG-229 | 空输入加权平均得 `NaN`、robust 循环可能隐式返回 undefined → 空输入返回 `null`，循环末尾兜底 `weighted.at(-1).score` |
| ALG-236 | `static #map` 全局单例多套权限体系位号冲突 → 构造器可注入 `registry`，`grant/revoke/has/and/or/fromJWT` 全走实例注册表；`btoa` 非 URL-safe → `toJWT/fromJWT` 改 base64url（`-` `_` 去 padding） |
| ALG-244 | `move` 判定 `i === j` 在前有增删时误标 → 先回溯收集 LCS 匹配对，LCS 内一律 `keep`（附 `from/to`），共有但不在 LCS 标 `move`，输出按新表顺序、旧独有标 `remove`；（自测发现反向映射 `Map(matched)` 取错方向，已改 `lcsNewToOld`） |
| ALG-247 | 内层每商品重建 `others` 数组 O(n×dims²) → 先算每商品「不合格维度」再判 `fails.some(d => d !== dim)`，单遍 O(n×dims) |
| ALG-251 | 隐私模式/禁 cookie 下 `sessionStorage.setItem` 抛错未包裹 → try/catch 降级（会话锁失效仍有本地禁用 + 服务端幂等）；`r.json()` 非 JSON 响应可能抛错 → `.catch(() => ({}))`；非 2xx 显式抛错；锁释放统一 `finally` |
| ALG-257 | `refresh` 路径不同步调用方 `seen`（旧删项残留、新增项缺失）→ refresh 时 `seen.clear()` 后按合并结果重建 |
| ALG-262 | 合并窗口内多批 diff 直接拼接 `added/removed`，跨批 `removed→added` 被后写覆盖丢变更且同 uid 可能同时在两个数组 → `since` 按 rev 顺序重放为 `net` Map 再输出净 `added/removed` |
| ALG-265 | `undefined`（删除）与「未动」不可区分 → 以「缺键」为删除约定，按 `hasOwnProperty` 判 `draftChanged/serverChanged`，删除落 `delete out[k]`，冲突输出带 `mineDeleted/theirsDeleted` |
| ALG-267 | `mad === 0` 直接跳过，常数基线后的首点突变漏报 → 退化到绝对差兜底（默认偏离基线 5% 或至少 1，可配 `minAbsDev`），输出 `reason: 'constant-baseline'` |
| ALG-270 | 同一环多条回边重复 push、DFS 返回值只部分使用 → 环旋转到字典序最小节点开头作规范形，`seen` 去重；去掉 `dfs` 返回值与 `break` |
| ALG-272 | `groupOrder` 不含 `latin` 时 `buckets.get('latin')` 为 undefined 崩溃、未配置分组被误并入 latin → 未知分组自动补桶追加到末尾；`detectScript` 只看首字符 → 全字符串统计各类字符数取多数组（平局取先出现） |
| ALG-275 | `removed` 用 `newList.some` O(n²) → 预建 `newIds` Set，一次遍历 O(n+m) |

## 3. 不改/维持通过

- 本批 23 条均属可落地缺陷，无维持通过项。

## 4. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9400 fails 0`。
- node 冒烟验证通过（`ALL OK`）。
- 精确提交本批 23 张卡 + 本报告，未带入工作区其他未提交改动。
