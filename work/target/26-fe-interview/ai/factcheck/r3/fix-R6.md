# fix-R6 修复记录

## 已修

| 组 | 卡片 | 文件 | 改动要点 |
|---|---|---|---|
| g013-1 | ZSM-825 | 12-状态管理新范式/ZSM-825-笔试终章收官：全块笔试清单与复习清单.md | 注释改为「清单节选 80 张」，Day 张数按实测改为 12~13 张（末天 7） |
| g013-2 | ZSM-834 | 12-状态管理新范式/ZSM-834-笔试手写Signal迷你实现.md | 用例改为 `const [mode, setMode] = createSignal(...)` 解构读写，写入调用改 `setXxx` |
| g013-3 | ZSM-840 | 12-状态管理新范式/ZSM-840-笔试手写版本兼容适配层.md | 缓存由模块级单例改为 hook 内 `useRef` 实例缓存；用例改用独立 `demoCache` |
| g013-4 | ZSM-842 | 12-状态管理新范式/ZSM-842-笔试手写状态联邦分层路由器.md | `lintImports` 正则支持数字下标：`[\w$]+(\[[^\]]*\])?\.` |
| g013-5 | ZSM-844 | 12-状态管理新范式/ZSM-844-笔试手写AI规范的上下文打包器.md | budget 500→170，token 标注按实测改 43/28/86/72/23，packed/dropped 注释与实际输出对齐 |
| g013-6 | ZSM-846 | 12-状态管理新范式/ZSM-846-笔试手写叙事一致性校验器.md | 范围锚点只留终值并支持「A 到 B」；指标名改为按锚点邻域最近指标名判定（30 字窗口） |
| g013-7 | ZSM-848 | 12-状态管理新范式/ZSM-848-笔试手写事故率验收计算器.md | r1 注释按实测改为 0.48 / false / '未达标——健康分整改加码' |
| g013-8 | ZSM-856 | 12-状态管理新范式/ZSM-856-笔试手写信息流冻结排序窗口.md | 冻结快照改为按当前展示序切片；`loadMore` 对已存在 id 走 upsert（score 更新生效） |
| g013-9 | ZSM-858 | 12-状态管理新范式/ZSM-858-笔试手写多维表格的公式字段引擎.md | 拓扑序入度递减改为 `indeg.set(fk, indeg.get(fk)-1)`，去掉对函数调用做前缀自减 |
| g013-10 | ZSM-860 | 12-状态管理新范式/ZSM-860-笔试手写答题窗口状态机与进度上报.md | `createClassroom` 增加 api 注入（默认桩）；用例时间推到 61s 使心跳真正触发 |
| g013-11 | ZSM-868 | 12-状态管理新范式/ZSM-868-笔试手写白板元素引擎.md | 压缩点数注释 ~17 → 67（逐点距离过滤实测），并注明比 DP 保守 |
| g013-12 | ZSM-870 | 12-状态管理新范式/ZSM-870-笔试手写OJ判题状态机.md | 每次真实提交重置 `state.cases/verdict`；判题流加 20ms 用例间隔并响应 abort，取消用例生效 |
| g013-13 | ZSM-872 | 12-状态管理新范式/ZSM-872-笔试手写工单SLA状态机.md | 返回值补 `messages` 与 `slaElapsed` getter 供 merge 使用；用例补 `other.resolve()` 释放计时器 |
| g013-14 | ZSM-877 | 12-状态管理新范式/ZSM-877-笔试手写场景方案装配器.md | 先判 misuse 再判 need；注释按实测改为 2 个剔除、5 概念 × 10s |

## 第二轮（重启补修）

### 已修
| 组 | 卡片 | 文件 | 改动要点 |
|---|---|---|---|
| g017-4 | RBL-586 | 13-Rust系构建工具/RBL-586-笔试手写AST规范化比较器.md | `parse` 已补（上位遗留）；补修 `eq`：原始值比较时不再 `Object.keys('v')` 递归（原实现必栈溢出），改为「原始值不等即返回路径」；自测改 `.body[0].name`、不等用例包 try/catch |
| g017-8 | RBL-623 | 13-Rust系构建工具/RBL-623-笔试手写chunk加载失败守卫.md | 第 4 步断言 `reloads === 2` → `=== 1`（maxReload=1 后只上报）；卸载后同断言一并改 1 |
| g017-9 | RBL-629 | 13-Rust系构建工具/RBL-629-笔试手写带CSS配对的chunk加载器.md | `dom.head.appendChild(link)` → `dom.append(link)`；fakeDom.append 改为插入后异步回调 onload/onerror（否则用例永久挂起） |
| g017-10 | RBL-643 | 13-Rust系构建工具/RBL-643-插件间的执行顺序治理与依赖声明.md | `seg` 的 normal 由 1 改为 2、post 改 3，让 core 独占 1 号槽；normal 段真正走 topo |
| g017-11 | RBL-645 | 13-Rust系构建工具/RBL-645-构建器中间产物快照与事后diff诊断.md | `if (out.bad)` 分支改为 `pool.filter(p => !half.includes(p))`（原来方向反，恒丢弃前半） |

### 已存在
| 组 | 卡片 | 核验依据 |
|---|---|---|
| g017-1 | RBL-576 | 第 23 行已是 `if (o[k] === undefined && !(k in out)) continue`，实跑 `Object.keys(cfg)` 无 minify |
| g017-2 | RBL-578 | 第 36 行已是 `if (active >= concurrency) break`，实测峰值并发 2 |
| g017-3 | RBL-583 | 已改为「先 rename 旧目录到 .output.old 再换入 tmp」，二次构建不再 ENOTEMPTY |
| g017-5 | RBL-595 | 两条 return 前均已 `memo.set(key, out)`，实跑 5 条断言全 true |
| g017-6 | RBL-614 | 已是 `if (!refs.has(m)) refs.set(m, new Set()); refs.get(m).add(e.id)` |
| g017-7 | RBL-617 | 自测已在 rebuild 前手动 `f.write('_lock', ...)` 模拟持锁，`locked === 'LOCKED'` 为 true |

### g018（进行中）
| 组 | 卡片 | 文件 | 改动要点 |
|---|---|---|---|
| g018-1 | RBL-649 | 13-Rust系构建工具/RBL-649-笔试手写升级语义diff判定器.md | 资产对比改双向 `new Set([...na,...oa])` + `oa.has(a)!==na.has(a)`；declared 全覆盖补齐 legacy.ts 的 chunk-move；子串不匹配用例改为只留 chunk-move 未覆盖，期望 2 |
| g018-2 | RBL-652 | 13-Rust系构建工具/RBL-652-笔试手写插件兼容矩阵测试选择器.md | `parseRange` 重写：先匹配 `>=x.y.z <a.b.c` 组合区间，再单边 `>=`/`<`，最后 `^`/`~`/精确版本；删掉语义无意义的 `m[5]==='>='` 分支 |
| g018-3 | RBL-652 | 同上 | `~1.1.0` 注释按规则改为仅 `1.1.0`（<1.2.0） |
| g018-4 | RBL-653 | 13-Rust系构建工具/RBL-653-企业内部插件注册表与质量分.md | `// 0.89` → `// 0.90`（加权 0.895 经 toFixed(2) 进位） |
| g018-5 | RBL-658 | 13-Rust系构建工具/RBL-658-笔试手写ddmin崩溃最小化.md | 补 `test3 = ls => ls.includes('crash();')` 供第三个样本使用，避免 ddmin 返回 null 后 `.includes` 抛错 |
| g018-6 | RBL-662 | 13-Rust系构建工具/RBL-662-笔试手写产物体积预算门禁.md | 块内 `const exempt = exemptOf(entry)` 改名 `hit`，不再遮蔽外层 exempt 数组 |
| g018-7 | RBL-664 | 13-Rust系构建工具/RBL-664-笔试手写迁移评估评分器.md | 成本与收益统一为「分钟」量纲：cost 改 4h/2h/8h（240/120/480 分钟），verdict 阈值 20→100；同步改题干模型说明。实跑 big 540 first / small 26.7 later / hacked −5070 stay |
| g018-8 | RBL-669 | 13-Rust系构建工具/RBL-669-构建性能优化的反模式清单.md | detect 改 `config.cacheKey?.includes?.('package.json') === true`，不再返回字符串 `"false"` |
| g018-9/10 | RBL-685 | 13-Rust系构建工具/RBL-685-笔试手写构建矩阵一致性验证器.md | ①基准补 `legacyFmt`（否则 MISSING 对 MISSING 判等、missing-export 永不产生）；②`allowedDiffs` 加 glob→RegExp，`es5.*` 可命中 |
| g018-11 | RBL-691 | 13-Rust系构建工具/RBL-691-笔试手写插件API兼容扫描器.md | 补单行块注释判定 `t.startsWith('/*') && t.includes('*/')`，`this.moduleIds` 行号回 9；另将「未知 API」规则/用例改为「未声明 severity」，与 `Object.keys(compat)` 实现自洽 |
| g018-12 | RBL-694 | 13-Rust系构建工具/RBL-694-笔试手写发布编排器.md | 注释 `pushed 3` → `4`；`push,5,1` → `push,5,2`（asset 两个：logo.png + manifest.json） |
| g018-13 | RBL-696 | 13-Rust系构建工具/RBL-696-笔试手写i18n缺失与冗余审计器.md | error 级缺失数 `=== 2` → `=== 1`（zh 齐全，仅 en 缺 nav.about；xx 三条 warn） |
| g018-14 | RBL-698 | 13-Rust系构建工具/RBL-698-笔试手写token引用解析与循环检测.md | `resolved[name] = expand(...) ?? undefined` 对齐题干「悬空为 undefined」；`border.full` 断言改为完全展开值 `'1px solid #ccc'` |
| g018-15 | RBL-702 | 13-Rust系构建工具/RBL-702-笔试手写包产物新鲜度校验与失效传播.md | 传播条件去掉 `!p.source`：dist 模式无条件传播，`web`（source:true）不再漏标 |
| g018-16 | RBL-714 | 13-Rust系构建工具/RBL-714-笔试手写多包写入隔离校验器.md | 重写路径处理：`norm` 保留并可裁剪前导 `..`，新增 `toAbs` 把相对路径拼 root 后归一；`rel` 段级前缀判断越界返回 null，删掉原 `length < rootSegs.length` 错误分支；`resolvePath` 对绝对路径也取相对展示 |
| g018-17 | RBL-716 | 13-Rust系构建工具/RBL-716-笔试手写导出面契约校验器.md | 重复声明用例改为 `['Modal','Modal']` + 空 runtime，断言 `length === 1 && missing-runtime`，真正验证去重（原 `['Button','Button']` 实际报 2 个 undeclared，测不出去重） |

### 驳回
无。

## 汇总
- g013 14 条：全部已存在（fix-R6 第一轮已落盘，本轮逐卡 `node --check` + 实跑复核，14 张代码块零语法错、零运行时错）
- g017 11 条：新修 5（586/623/629/643/645），已存在 6（576/578/583/595/614/617）
- g018 17 条：新修 17，已存在 0
