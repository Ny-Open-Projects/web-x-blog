# R14 修复记录

范围：g035（7 条）、g036（3 条）、g037（15 条），共 25 条。逐条幂等：先定位，已正确记「已存在」。

## 已修

| 批次 | 组 | 卡片 | 改动要点 | 验证 |
|---|---|---|---|---|
| 1 | g035 | WCN-898 | `scan` 行号改为 `pattern instanceof RegExp ? code.search(pattern) : code.indexOf(pattern)`，再按 `code.slice(0,idx)` 的换行数计行；RegExp 不再退化为整段代码 | node 跑通：字符串 2 处命中 line 1；3 行代码中 RegExp 命中返回 line 3（原 4） |
| 1 | g035 | WCN-905 | 求值栈 `stack` 从 `makeComputed` 内部提升到模块级共享，跨节点累积依赖链 | 实测输出 `循环依赖: A -> B -> C -> A`；正常链求值 2 |
| 1 | g035 | WCN-906 | 运行中写入改为置 `dirty` 标记，本轮 `finally` 若脏则再 `schedule`；仅在链路自然结束（无脏）时重置 `runs`；示例传 `limit=5` 并捕获熔断信息打印 | 实测打印 0..5 后 `effect 自触发，已熔断`，n=6 |
| 1 | g035 | WCN-915 | 默认插槽子节点去掉 `slot="default"`，改为 `<div>{children}</div>`（无名默认槽只匹配无 slot 属性的节点） | 语义核对（JSX 无法 node 直跑）：默认槽命中 |
| 1 | g035 | WCN-932 | `toCSS` 增加 `ref(v)=primitive[v.replace(/[{}]/g,'')]`，查表前剥掉引用值的花括号 | 实测输出 `--color.text.primary:#1f1f1f` 等，无 undefined；覆盖率 `[]` |
| 1 | g035 | WCN-943 | ① `genCol` 改为行内累加（`genCol += f[0]`）；② `src/ol/oc` 提升到 `map` 回调外跨行全局累积，且仅 4 字段以上段参与累加 | 实测 `AAAA,IAAI,IAAI` 段列 [0,4,8]，genCol=6 命中第 2 段 column 5；`AACA;AACA;AACA` 行号 [2,3,4]（原 [2,2,2]）；示例仍输出 line 2、越界 null |
| 1 | g035 | WCN-939 | `lum` 先把 3 位简写 hex 逐字符翻倍补成 6 位 | 实测 `contrast('#888','#fff')`=3.54（原 NaN），`#1f1f1f/#fff`=16.48 |
| 2 | g036 | VIZ-217 | `snapshotState` 额外保存 `this.cameraRef = camera`，`restoreState()` 改为 `Object.assign(this.cameraRef, ...)`；不再引用方法作用域里不存在的 `camera` | 实测快照后改动相机再 restore，恢复为 `{x:0,y:0,zoom:1}`，无 ReferenceError |
| 2 | g036 | AGT-198 | `avg` 是函数不能 `Object.entries`；改为 `dims` 数组 `map(d => [d, avg(d)])` 再排序，`barbellRisk` 改用 `avg('engineering')`/`avg('model')` | 实测 roadmap 输出 4 条（data 0.3 → engineering 2.7），barbellRisk 为 null（原数据 model 均值 1.0） |
| 2 | g036 | AGT-407 | ① `collect` 移入 `scheduleDAG` 并改用函数内 `results`（原引用未定义的 `resultsCache`）；② `t.deps?.some(...)` 补空值兜底；③ 报告未覆盖的连带 bug：`dependents` 存 id、后续层 `layer` 成了字符串，新增 `byId` 映射回任务对象 | 实测链路 deps 注入 `a=1,b=2,c=3`；`d` 失败后 `e` 标 skipped；环检测输出 `环: x->y->x` |
| 3 | g037 | AIC-145 | 把「条件段处理」提到「槽位校验」之前，校验改为在条件段剔除后的 `out` 上做（假值段内槽位不再误报缺失） | 实测 `render(tpl,{task:'x',withCode:false})` 正常返回且条件段整段消失；含 code 分支输出完整 |
| 3 | g037 | AIC-160 | 熔断惩罚系数 `failureStreak * 0.1` → `* 0.5`（保留「成本 × 熔断惩罚」教学点，让惩罚真正能改变排序） | 实测 `route({kind:'bugfix'})` 返回 `A-hi`（A 10 分 < B 8×2=16），与原注释一致 |
| 3 | g037 | AIC-163 | 截断断言阈值 210 → 220（200 字符 + 20 字符后缀） | 实测截断后 `length<=220` 为 true，`needConfirm` 为 true |
| 3 | g037 | AIC-172 | 环比告警改用当日项目累计费用 `todayTotal = this.dayTotal(rec.project, today)` 与昨日比较，不再拿日期字符串比数字 | 实测今日为昨日 224 倍时触发 `[Meter:spike]`（原恒不触发）；原示例 `billBy` 不变 |
| 3 | g037 | AIC-173 | 两处注释纠正：start 注明「恰好 90%，未超审批线」，stop 注释改为实际 `{est:9000,used:10050,drift:0.12,verdict:'OK'}` | 实测输出与注释一致 |
| 3 | g037 | AIC-179 | 内网 IP 正则改为 `\b(?:10(?:\.\d{1,3}){3}\|192\.168(?:\.\d{1,3}){2})\b`。**未采纳报告给的 `(?:10\|192\.168)\.x\.y\.z`**：该写法会让 `192.168.x.y` 变成 5 段而失配，反而破坏原本正常的 192 分支 | 实测 `10.0.1.5`、`192.168.1.23` 均整段替换为 `[IP]`（原 `10.0.1.5` 残留 `.5`）；顺带把 audit 注释改为累计值 `{key:2,phone:2,intranet:2}` |
| 3 | g037 | AIC-185 | 注释改为真实输出：en 两条长度告警（22/18、8/2.4），orphans 仍为 `de/old.key` | 实测输出与注释一致 |
| 3 | g037 | AIC-187 | 同名「删后重加」判为签名变更：抽出 `signatureChanged`，`removedExports` 只留真删除；risk 增 `signatureChanged → high`，note 改为签名变更提示（比报告「注释改成 critical」更贴合评分点「签名变更风险高一档」） | 实测样例 risk 为 `high`、note 为签名变更、removedExports 为空；真删除样例仍返回 `critical` |

## 跳过（已存在）

| 组 | 卡片 | 说明 |
|---|---|---|

## 驳回

| 组 | 卡片 | 理由 |
|---|---|---|
