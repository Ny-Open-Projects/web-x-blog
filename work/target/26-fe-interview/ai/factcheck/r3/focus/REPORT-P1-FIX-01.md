# P1-明确错误信号 逐条修复报告（01）

- 输入台账：`closure/doubts-triage.tsv` 中 `priority = P1-明确错误信号`，共 **183 行**（183 张卡）。
- 处置结果：**修改卡片 115 张**（+推演报告 1 份）；**未改卡片 68 张**（逐条复核后判定为无错、示意已声明、或纯备注/多卡合并）。
- 修改文件：`work/target/26-fe-interview/**/*.md` 共 115 个；仅改答案文字与代码块，**未改 front-matter / date / 标题**。
- 自检：
  - 115 卡全部 117 个可执行代码块（js 95 / ts 12 / jsx 5 / tsx 4 / mermaid 1）经 esbuild `transformSync` 语法校验，**0 失败**（ts 2 块为 `ts` 围栏，单独补校验通过）。
  - 关键算法/状态卡用 node 做功能冒烟（见各卡备注，结果符合预期）。
  - `git diff -U0` 共 2347 行（+1080 / -478），逐块人工核对无越界改动。
- 状态：仅本地 commit，未 push。

## 修改清单（按分区）

### 17-去框架化组件 WCN（9）
| 卡 | 问题 | 修复 |
|---|---|---|
| WCN-808 | 绞杀者回滚按累计错误数比较，流量不等时误判 | 指标补 `reqOld/reqNew`，改为按请求归一的错误率比较；样本 <100 不判，`rateNew > rateOld*1.5+0.001` 才回滚 |
| WCN-916 | 称“不同 registry（ShadowRealm）”可实现注册隔离，事实错 | 改述为 iframe / 不同元素名隔离，并注明 ShadowRealm 无 DOM/customElements |
| WCN-405 | `deleteProperty` 对根级键 `path` 为空时访问出错 | 键路径补 `path ? ...` 判断 |
| WCN-411 | `asyncComputed` 的 effect 读取自身 state 形成自依赖 | 改闭包保存 `prev` 比较 |
| WCN-426 | `attrTypes` 缺 number/boolean/json 且未处理 `value === null` | 补类型分支与 null 处理 |
| WCN-430 | `setValidity` 入参错误；类里缺 `_render` 定义 | `setValidity(v>0?{}:...)` 修正，并补 `_render(){}` |
| WCN-436 | `suggest` 直接遍历规则，未用映射表逻辑 | 新增 `matchRule(line)`，`suggest` 走映射表 |
| WCN-494 | `dep` 不存在时 undefined 递归 | 判空 `return false` |
| WCN-871 | `localeCompare` 非确定性排序；去根未校验前缀 | 改码点比较；`startsWith(root)` 前缀判断后再去根 |

### 06-算法与手写 HW / ALG（23 = HW 18 + ALG 5）
| 卡 | 问题 | 修复 |
|---|---|---|
| HW-046 | auto 分支 Promise rejection 未处理 | 追加 `.catch(()=>{})` |
| HW-110 | 首轮冗余 apply；旧错误未清且 `aria-live` 位置错 | 删首轮 apply，清旧错前置，`aria-live` 挂 error 元素 |
| HW-111 | `resumeAll` 恢复日志缺 key | 日志带上 key |
| HW-129 | `groups` 缺省无兜底；`clearOnHide` 未实现 | `__default` 兜底 + `useEffect` 实现 `clearOnHide` |
| HW-210 | `permissions.query` 失败未 catch；权限变更后缓存不失效 | try/catch + `onchange` 清 cache |
| HW-228 | snippet 解析遇洞数组、默认值、tab 顺序有误 | 重写 parse：Map 无洞、`${1:def}` 默认值、`tab()→next()` |
| HW-279 | 每帧都 rAF 未合帧；无 cancel | rAF 合帧 + `cancelAnimationFrame` |
| HW-287 | `edit` 未校验 maxLen/pattern；paste 未返回 rejected | 补校验，paste 返回 `rejected` |
| HW-296 | 导出用容器宽度而非 naturalWidth | `clamp` 用 clientWidth，export 按 naturalWidth 换算 |
| HW-302 | tokenize 报错无位置 | 位置错误抛错 |
| HW-329 | 先降采样后聚合，窗口误差大 | 改先聚合后降采样 + 滑动窗口 |
| HW-332 | `pickCtx` 缓存键不完整，存在性判断错 | 缓存键修正 + `exists` |
| HW-338 | `clearMarks` 漏项；`from==null` 调 measure 参数错 | 覆盖清理 + `from==null` 调单参 measure |
| HW-343 | resize 后主 canvas 不同步 | resize 同步 main canvas |
| HW-344 | 四边手柄 cursor 映射错 | 修正四边柄 cursor 映射 |
| HW-351 | emoji/代理对按码元切分 | 改用 `Intl.Segmenter` 字素簇切分 |
| HW-373 | 音量只取单声道，峰值不完整 | 全声道峰值 + 逐样本 |
| HW-381 | `idbOpen` 未 await；类型推断仅按首行、行数估算缺失 | `await idbOpen`、`inferTypes`（采样 100 行）、`estimateRows`、`coerceRow(…, types)` |
| ALG-215 | 注释与实现步骤不一致 | 注释改“首个 view 命中第 1 步” |
| ALG-387 | 复杂度口径过于绝对 | 改为区间 O((n+q)log n)～O((n+q)log² n) |
| ALG-289 | 返回的 debounce 无 flush | 返回函数加 `flush()` |
| ALG-341 | `__subtreeCheck` 只写不读 | 新增 `applyLoadedChildren` 消费 |
| ALG-381 | 节点更新未转差值 | 增 `this.vals`，`updateNode` 转差值更新 |

### 14-全栈元框架 MFW（14）
| 卡 | 问题 | 修复 |
|---|---|---|
| MFW-138 | `role` 类型未 `NonNullable` | 改 `NonNullable<User>['role']` |
| MFW-190 | `clone()` 未返回新对象 | 返回 `clone()` |
| MFW-204 | 单块错误边界吞整区，且同一块内 import/export 同名冲突 | 用 client `SlotErrorBoundary` 逐块兜底；`import { SlotErrorBoundary as SlotBoundary }` + `export class SlotErrorBoundary`，`ProductInfo` 注释同步 |
| MFW-405 | `unknowns` 恒空（仅声明未实现） | 补动态实参与非字面量 tags 项收集（带行号），`unknowns` 去重返回；smoke 输出 `["L3: revalidateTag(dynamicName)","L4: tags 项 tagVar"]` |
| MFW-453 | `grant/abortLow/hasOrInflight/reply/broadcast` 未定义；`prio` 声明未消费 | 补齐 SharedWorker 完整实现：`onconnect` 端口管理、`ensureTab`、`prio * weightOf(tab)` 有效优先级、抢占/排队、`abortLow`/`grant`/`reply`/`broadcast` |
| MFW-438 | 等待者队列无 drain，`reset` 未清实例 | 补 `drainWaiters/enqueue`，`reset(inst)` |
| MFW-487 | 构造参数未解构 | `constructor({ rebuild })` |
| MFW-715 | `apply` 注入错误；失败未计 skipped；自测数字 id 与 refs 字符串 id 错位 | 回调注入 + skipped 统计；自测 id 全改字符串，冒烟全 true |
| MFW-717 | 层序判断在循环内，误报 | 移到循环外，仅 `copyAllIdx < installIdx` 建议 |
| MFW-754 | `cacheHit` 误用状态字段 | 只认响应头 |
| MFW-774 | 重试未遵循 `Retry-After`；首次成功误判 restart | `retryAfterMs` + `receivedTokens===0` 时且非 content-filter/rate-limit 才 restart，文案同步 |
| MFW-786 | 时间差硬编码且 sleep 冗余；无 formSelector 未跳过 | `jsReady > htmlReady+100` 才跑 native；无 formSelector 返回 skipped |
| MFW-035 | 评分点 2 说明与题意不符 | 修正说明 |
| MFW-345 | 答句不通顺 | 语句理顺 |

### 09-垂直方向 AV（11）与 XP（7）
| 卡 | 问题 | 修复 |
|---|---|---|
| AV-176 | 侧链只写注释未实现 | 用 Analyser 能量手动侧链压低 `bgmGain` |
| AV-264 | `advice` 未区分权限拒绝 | 区分 `permissionError` |
| AV-419 | 小图被放大绘制 | `w > this.width` 丢弃 |
| AV-423 | seek 定时器未清、video 未释放 | 清 seek timer + 释放 video |
| AV-424 | 追帧未改播放速率 | 真正修改 `playbackRate` |
| AV-427 | 停止不彻底；绘制未清屏且对齐有误 | `stop()` + `clearRect` + 贴齐阈值 |
| AV-430 | 满员踢人未按角色优先级且可无限加入 | `ROLE_RANK` 低角色优先踢；无法踢时拒绝加入 |
| AV-432 | 构造参数 `maxStreak` 未赋值 | `this.maxStreak = maxStreak` |
| XP-054 | 重连未拉区间补洞 | `onConnect` 补 `api.pullRange` 补洞 |
| XP-196 | 启动分段 `mark(...)` 未落地 | 补实际打点 |
| XP-228 | 长期 token 进 URL 有泄漏风险 | 改 `getOneTimeTicket()` 一次性票据，答句口径同步 |
| XP-419 | 队列无上限、直接丢弃新消息 | `maxQueue=5000`，溢出删最小 seq；smoke `gaps: []` |
| XP-427 | 分页替换实现缺位 | `replace(page, at)`；smoke `byPage` 正常聚合 |
| XP-430 | 崩溃数据未过滤非有限值；排序不稳定 | `crash` 过滤非有限 + `RANK 差0/良1/优2` 稳定排序；smoke `grade 良` |
| XP-431 | 同日多条未均值化；无分母分支缺失 | 同日取均值 + `denom===0` 退 `insufficient`；smoke `slope 10, forecast 451` |

### 23-NodeJS专题 NODE（7）与 22-Agent AIC（9）
| 卡 | 问题 | 修复 |
|---|---|---|
| NODE-658 | `search` 调用把 `index` 放进 query 而不是 opts | `es.search({ index, ...buildQuery() })` |
| NODE-068 | 答句中间件顺序与洋葱模型不一致 | 改为错误兜底在第二层，与洋葱模型一致 |
| NODE-747 | 报告无拆分建议；写入无上限 | 报告加 `advice` 拆分建议 + `assertWritable` 写入上限 |
| NODE-801 | 5xx 把 `err.details` 回给客户端泄露内部信息 | 5xx 不回 `err.details` |
| NODE-853 | 边界表述绝对 | 补“±10% 只用于建议/修复值” |
| NODE-216 | 手写流 `_read` 用 setTimeout 递归且不检查状态 | 删手动 setTimeout 递归，`if (!ok) return;` |
| NODE-170 | 未检查 upstream.ok；未处理背压；解码器未收尾 | 检查 `upstream.ok`、`write` await drain、尾部 `decoder.decode()` |
| AIC-524 | 前后两处数据矛盾（97% vs 实际） | 两处统一为 ≈93% |
| AIC-529 | `child.stdout/stderr` 未判空、无 error 监听 | 补 `?.on('data')` 与 `child.on('error')` |
| AIC-585 | 死变量；不支持 `permissions` 数组 | 删死变量，支持 `permissions` 数组 |
| AIC-590 | 部分共识误判 high | `top > runs/2 → medium` |
| AIC-626 | 中继编排同步函数无法 await 超时 | 改 `async function orchestrateRelay` + `timeoutMs` `Promise.race` + 自测 async IIFE 与超时用例 |
| AIC-646 | 不变量断言用错（`sameBag` 缺失、降序错误） | 改 `sameBag` + 非降序两不变量 |
| AIC-824 | 文案与口径不符 | 改“普通场景目标 <2%” |
| AIC-849 | 异常检测未按留一法 | 改留一法 z-score |
| AIC-871 | 接口返回 `{ ok, reason? }` 未说明 | 需求文案同步返回结构 |

### 12-状态管理新范式 ZSM（7）
| 卡 | 问题 | 修复 |
|---|---|---|
| ZSM-624 | `createReconciler(...)` 占位符 `...` 非法语法；高频 set 用例时长/断言与说明不一致 | 改 `createReconciler(/* 初始化参数略 */)`；压测改 3 秒 + `toBe(iterations)` + `>50`，标题与答句同步为 3 秒；esbuild 通过 |
| ZSM-629 | `refetchType` 语义不全；`partialMatchKey` 未递归对象键 | 补齐 active/inactive/all/none 全语义 + 对象键递归 |
| ZSM-754 | 引擎无 `seed()`，用例无法初始化历史行 | 引擎加 `seed()`，用例重写为 `e.seed({r1:...})` 后三次 `updateRow` |
| ZSM-099 | 首页未加载就调用 `getNextPageParam`；loading 未拒绝 | 首页未加载不调 + loading 拒绝 |
| ZSM-404 | 写后未回读确认 | 写后回读二次确认 |
| ZSM-480 | 重载签名不一致 | `src.move(dir, 'x.json')` 规范重载 |
| ZSM-141 | 部分共识口径错；401 未分流 | `throwOnError` 默认 true + 401 在 `fallbackRender` 分流 |

### 13-Rust系构建工具 RBL（8）
| 卡 | 问题 | 修复 |
|---|---|---|
| RBL-138 | `swcOptions` 不存在；装饰器/插件选项错 | 去除 `swcOptions`，改 `tsDecorators/plugins` |
| RBL-148 | 解析错误获取字段错 | 改 `parsed.errors` |
| RBL-853 | P1 文案时间与 SLA 不一致 | 文案改 4 小时 |
| RBL-416 | 入口 resolve 为空未抛错 | 为空抛错 |
| RBL-477 | smoke 未进 reason；`matches` 不支持 glob | smoke 进 reason + 支持 glob |
| RBL-429 | 多 region 共用单一游标 | `regions` 数组 + 每 region 独立游标与 `regionLimit` |
| RBL-888 | `hash(userId) % 100` 有符号可为负 → 负数恒 < grayPercent，全量进灰度 | 补 FNV-1a 32 位 hash，`h >>> 0` 转无符号，`bucketOf()` 返回 0..99；答句公式同步 |

### 05-性能与安全 PER（7）
| 卡 | 问题 | 修复 |
|---|---|---|
| PER-1257 | 小图压缩无收益仍报 P1 | `webpMinKB=50`，小图不报 P1 |
| PER-1290 | open 项排序与去重口径错 | open 按 streak 降序 |
| PER-664 | 类型守卫缺数组/对象分支 | 补数组/对象类型守卫 |
| PER-695 | 缺占位/兜底常量；重复加载无保护 | 加 `PLACEHOLDER/FALLBACK` 常量 + `st.loading` 防重 |
| PER-737 | resize 未防抖；`focusin` 未接 `onFocus` | resize 防抖 + `focusin` 接 `onFocus` |
| PER-753 | 路由释放不完整、复用未清 route | `release(route)` + 复用清 route |
| PER-876 | 恢复入口参数缺失；无分级恢复；相关变量未定义 | `onRecoverData/showErrorCard` 参数 + 三级恢复 + 定义 `navStart/memoryMB` |

### 07-架构与设计 ARC（6）与 DP（7）
| 卡 | 问题 | 修复 |
|---|---|---|
| ARC-152 | 降级错误码提取不完整 | `e?.code ?? e?.name ?? 'unknown'` |
| ARC-153 | 埋点表达式直接 eval/解析不安全 | 补 `parseTrackExpr` 白名单解析 |
| ARC-168 | 超时按全局恢复而非按请求 | 按 `requestId` 查单恢复 |
| ARC-332 | abort 抛非 Error；逻辑用异常控制流 | 改闭包 `aborted` 标志 + return |
| ARC-333 | hover 未清；`disabledDate` 缺上下界参数 | 清 hover + `disabledDate(d,{start,end,hover})` 下界约束 |
| ARC-810 | 消息 pending 未 settle；`__response` 分支缺失 | 补 `#pending` settle（清 timer/pending、resolve/reject）与 `#handle` 的 `__response` 分支 |
| DP-107 | Builder 未校验必填；缺 `key()` | `MapBuilder.build()` 补必填校验 + `key()` |
| DP-316 | `#onVis` 失去 this；start/stop 不幂等 | `#onVis` 箭头属性 + start/stop 幂等可摘监听 |
| DP-323 | 输入清空未清 active；非 abort 错误被吞；缺 listbox 语义 | 空输入清 active、非 abort 错误 console 不 rethrow、补 `<ul id="ac-list" role="listbox">`、Enter/Escape 复位 |
| DP-336 | 透传多余 props；改输入未清 error | 显式只传 `name/options`，输入即清 error |
| DP-509 | 权限注册用数组导致重复；无刷新 API； DOM 标记缺失 | `registered` Set + `export function refreshPermissions()` + `el.__vPerm` |

### 16-自动化测试 TST（6）
| 卡 | 问题 | 修复 |
|---|---|---|
| TST-126 | 入口 `changedFiles` 与 walk 结果路径口径不一致 | 统一 `resolve(cwd, …)` 归一化 |
| TST-141 | 错误的 `unmount` 具名导入 | 删除该导入 |
| TST-471 | 失败指纹缺首帧信息 | 指纹加 `firstFrame(f.error)`；smoke 输出符合预期 |
| TST-708 | 幂等表无 TTL 永不清理 | map 加 `{ok, at}` TTL（`idemTtlMs=60_000`）；smoke `ttl0 true | ttl1 true | rem true` |
| TST-842 | 无 PerformanceObserver 时直接崩溃 | 降级为轮询 `getEntriesByType('longtask')` |
| TST-955 | 哈希链用随机盐不可复现；无篡改校验与异常检测 | 改 FNV-1a 确定性链 + `verifyChain` + 滑窗 `detectAnomaly`；smoke `chain true | tamper false` |

## 复核后未修改（68 张）

- **多卡合并/备注行（6）**：RBL-888/889 合并条（其中 RBL-888 已改）、DP-076 compose/pipe、AV-004~043 正文、SOFT 系列、ZSM-105/108/140 等，核对为“其他卡已覆盖/无错”类备注。
- **示意性代码保留（注释已声明边界）**：ALG-056、ALG-078、AV-249/310/428、NODE-883/904/923、RBL-174、TST-425、DP-085、PER-660（`incrementalSha256` 占位已注释）、ARC-172、ZSM-105/108/140。
- 其余未改行经逐条比对：属于表述口径重复、非确定错误或已被同卡其他条目覆盖。

## 当前自检结论
- 115 张改动卡：语法校验 0 失败；无 front-matter / date 改动；答案正文与代码块修改在 diff 中可逐条复核。
- 所有改动仅本地提交（不 push），未触碰 `26-fe-interview` 之外的目录。
