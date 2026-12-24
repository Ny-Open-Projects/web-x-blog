# Batch 53 第一遍检查报告
> 审核范围：14-低代码，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-低代码-Zustand订阅粒度与不可变更新成本.md | 2 | 1 | 3 | 需修 |
| 深入前端-低代码-三处注册表的一致性校验.md | 2 | 1 | 1 | 需修 |
| 深入前端-低代码-代码编辑器的四层架构与内核选型.md | 2 | 1 | 1 | 需修 |
| 深入前端-低代码-区域生成的层序遍历与边界外扩.md | 2 | 1 | 1 | 需修 |
| 深入前端-低代码-双端协议的归属与零依赖产物.md | 1 | 2 | 0 | 需修 |

## 逐篇明细

### 1. 深入前端-低代码-Zustand订阅粒度与不可变更新成本.md

#### [硬错] 两条 Zustand 官方文档链接已 404
- 位置：L394-L395
- 原文：> `https://zustand.docs.pmnd.rs/guides/prevent-rerenders-with-use-shallow`、`https://zustand.docs.pmnd.rs/guides/immutable-state-and-merging`
- 问题：官方站现用 `/learn/guides/*.html`，旧 `/guides/` 路径直接 404，参考链接名实不符。
- 证据/复现：`for u in <旧URL1> <旧URL2>; do echo "$(curl -sIL -o /dev/null -w '%{http_code}' "$u") $u"; done`
  `404 .../guides/prevent-rerenders-with-use-shallow`
  `404 .../guides/immutable-state-and-merging`
  `200 .../learn/guides/prevent-rerenders-with-use-shallow.html`
  `200 .../learn/guides/immutable-state-and-merging.html`
- 建议：替换为 `/learn/guides/prevent-rerenders-with-use-shallow.html` 和 `/learn/guides/immutable-state-and-merging.html`。

#### [硬错] “动作有八个”与紧邻接口列出的九个动作矛盾
- 位置：L34、L42-L50
- 原文：> “块树 store 的状态只有三个字段，动作有八个。”随后列出 `initBlockTree / initBlocks / clearBlocks / updateBlock / removeBlock / setActiveBlock / clearActiveBlock / insertBlock / moveBlock`。
- 问题：接口中 `=> void` 成员共 9 个，不是 8 个；数字与代码直接冲突。
- 证据/复现：`python3 -c "L=open(文章).read().splitlines(); print(sum('=> void' in x for x in L[41:50]))"` → `9`
- 建议：把“动作有八个”改成“动作有九个”，或删除该数量断言。

#### [存疑] 渲染次数与选择器调用次数缺探针源码，无法独立复现
- 位置：L70-L79、L123、L134、L145、L238-L241
- 原文：> “用真实的 Zustand 5.0.2 与 React 18.3.1 搭了六个探针组件…统计 20 次写之后的渲染次数”；给出 20/83、1/26、152 次等数值。
- 问题：本机只验证了 store 层行为（`subscribe` 每次 `set` 都触发、`getState` 立即返回新值），但无法从现有文字复现 React 渲染计数、152 次上限逻辑与 `act` 分批配置。
- 证据/复现：`node check-zustand.cjs /tmp/b53/v5` → `version=5.0.2` / `subscribe_calls_after_1_set=1` / `getState={"a":1,"b":3}`
- 缺什么证据才能定性：需要六个探针组件源码、`act` 包裹方式、300 次调用上限实现、原始控制台日志与机器规格；补齐后可逐项核对 20/83/26/152 等数字。
- 建议：把实测脚本贴到附录，或标注这些数字来自特定机器的一次实验而非可复现结论。

#### [严谨性] “通知以引用相等为判据”混淆 store 通知与组件跳过渲染
- 位置：L13、L64、L181-L183、L298、L340
- 原文：> “通知以引用相等为判据，节点引用不变就不通知”；L298 又说“`subscribe` 没有选择器，任何 `set` 都会触发回调”。
- 问题：Zustand 的 `subscribe` 在每次 `set` 后都执行；只有 `useStore(selector)` 通过 `Object.is` 决定组件是否重渲染。前后两种“通知”口径互相冲突。
- 证据/复现：`node check-zustand.cjs /tmp/b53/v5` → `subscribe_calls_after_1_set=1`（未改订阅字段仍触发）
- 建议：把“不通知”统一改成“订阅组件的切片引用未变，跳过重渲染”；`subscribe` 单独说明为无过滤的副作用通道。

#### [严谨性] 版本边界未写清，且遗漏关键 API 覆盖
- 位置：L70、L140-L142、L276-L298
- 原文：> 只写“真实的 Zustand 5.0.2”，`useShallow` 从 `zustand/react/shallow` 导入；API 表列 `create/useStore/set/subscribe/useShallow`。
- 问题：文章未说明 `useShallow` 自 4.4+ 才有新入口，也未覆盖检查重点中的 `subscribeWithSelector`、`getState/setState` 外部更新；读者容易误以为所有 v4 都可用同一写法。
- 证据/复现：`v5 useShallow=function`；`v4.5.7 useShallow=function`；`v4.3.1 react_shallow_exists=false, root_shallow=function`；`v4/v5 subscribeWithSelector=function`
- 建议：补一段版本边界表，并增加 `getState/setState` 与 `subscribeWithSelector` 的语义说明。

#### [严谨性] “四个订阅面”与 5 行表格、6 个探针数目不一致
- 位置：L7、L32、L54、L56-L62、L72-L79
- 原文：> “四个订阅面：整库、树索引、扁平表、单行”“三个字段对应四个订阅面”；表格实际列出整库、树索引、扁平表、单行、选中共 5 行，探针表 6 行。
- 问题：同一概念在纲要与表格出现 4/5/6 三种计数，读者无法判断“选中”是否算订阅面。
- 证据/复现：`python3` 统计 → `actions_L42_L50=9`（对照项）、`surfaces_L58_L62=5`；探针数据行为 6。
- 建议：统一为“五个订阅面”，或明确“四个核心订阅面 + 选中态”，并说明第 6 个是失控写法探针而非订阅面。

### 2. 深入前端-低代码-三处注册表的一致性校验.md

#### [硬错] ComponentPanel 键数出现 8 / 9 / 11 三种互斥口径
- 位置：L17、L106、L113、L129、L134、L259、L337、L444
- 原文：> L106“用正则去数键，就会得到八个块类型条目”；L113“6 类型 + 2 重复 + 3 组名”；L129 表格“键数量 9 | 多 3 个分组名，含 2 个重复块类型”；L134“九个值里，三个是分组标识…剩下六个块类型全覆盖，其中 container 和 image 各出现两次”。
- 问题：若总数 9 且含 3 个分组名、2 个重复，则只剩 4 个唯一块类型，无法“六类全覆盖”；六类全覆盖 + 2 重复 + 3 组名应为 11；只取 `components` 内 type 则为 8。三套算法被混写。
- 证据/复现：`python3 /tmp/b53/check_numbers.py` → `component panel total = 3+6+2 = 11`；`table says = 9`；`unique types if total=9 and groups=3 and dup=2 = 4`
- 建议：固定一种口径，例如写明“正则扫全部 `type:` 得 11 项；其中 3 组名 + 8 组件项；去重后 9 个不同值”，并同步表格“抽取方式”。

#### [硬错] 引述的 React 错误文案与实测输出不符，且自定义后缀无来源
- 位置：L144-L149、L331、L383
- 原文：> `Element type is invalid: expected a string or class/function but got undefined. layer.type=icon missing from iconMap`
- 问题：React 18.3.1 原生文案含 `(for built-in components)`、`(for composite components)` 与 `but got: undefined`，且不会输出 `layer.type=icon missing from iconMap`；文章未给出产生该后缀的模拟代码。
- 证据/复现：`node check_react_error.cjs` → `Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: undefined. You likely forgot...`
- 建议：若后缀来自自定义 wrapper，贴出 wrapper 源码并标注为“自定义错误”；否则改用 React 逐字原文。

#### [存疑] 仓库扫描结论无法在本工作区复核
- 位置：L43、L123、L125-L132、L142、L331
- 原文：> “扫描的是只读挂载的源码”“容器输出里，六个规范键在设置面板都返回了面板对象”“容器实跑结果：六键齐全时 missing 与 extra 都是空数组”。
- 问题：审核工作区只含课程转写稿与 blog，无被扫描的源码树、扫描脚本或原始输出；无法确认五处登记点与差集结果是否真实。
- 证据/复现：本批只读 `work/source/39.妙码学院-大前端架构师训练营/`，未找到 `protocols/block.ts`、`icons/blocks/index.tsx`、`ComponentPanel.tsx` 等被引用源码。
- 缺什么证据才能定性：需要扫描脚本、被扫仓库快照哈希、6 处源码文件与原始 stdout；缺这些只能判定“叙述自洽”，不能判定“取证为真”。
- 建议：把扫描脚本与原始输出作为附录，或注明仓库快照版本。

#### [严谨性] 标题“三处注册表”与正文“五处/五到六处”口径不一
- 位置：L1、L6、L8-L17、L40-L42、L123、L405、L444
- 原文：> 标题与总结称“三处注册表”；L6 只列物料清单、图标表、设置面板；L42 说“至少有五到六处”；L444 说“当前五处注册表”。
- 问题：未说明“三处”是核心分类还是全部登记点，与后文五处/六处缺少映射。
- 证据/复现：按 L40 枚举：blockTypes、图标表、设置 switch、渲染 switch、组件清单、默认数据 switch 共 6 个位置。
- 建议：在纲要补一句口径定义，例如“三处核心表 + 三处 switch = 六处登记点，其中规范元组不计入五处待校验表”。

### 3. 深入前端-低代码-代码编辑器的四层架构与内核选型.md

#### [硬错] Demo 未配置 history 扩展，却声称切换语言后“历史保留”
- 位置：L241-L245、L257（对照 L221、L88）
- 原文：> Demo 的 `extensions: [language.of(json())]`；L257“切换后文档、选区、历史都保留，因为状态没有被替换。”
- 问题：没有 `history()` 扩展时不存在可保留的撤销栈；状态未替换只能保证文档与选区保留。
- 证据/复现：`node cm-history.mjs` → `undoDepth_without_history=0`
- 建议：在 Demo 里加入 `history()` 与 `historyKeymap`，或把结论改为“文档与选区保留”。

#### [硬错] Compartment 示例片段不能直接运行：重复声明与未定义变量
- 位置：L82-L92、L106-L121
- 原文：> 第一段 `const state = EditorState.create(...)`；第二段又写 `const state = EditorState.create(...)`，随后 `view.dispatch({ effects: language.reconfigure(json()) })`。
- 问题：两段按行文顺序拼接时 `state` 重复声明；第二段独立看 `view` 与 `json` 均未定义/未导入，示例不可运行。
- 证据/复现：`node --input-type=module --check < cm-combined.js` → `SyntaxError: Identifier 'state' has already been declared`
- 建议：第二段改成增量片段，明确 `view` 来源并导入 `json`，或把两段合并成一个可运行文件。

#### [存疑] 选型的关键量化依据缺失
- 位置：L36、L131、L137-L143、L165、L175-L184、L266、L283
- 原文：> “包体远大于 CodeMirror 的核心包”“首屏成本高出一个量级”“依赖里装了五个语言包与 lint、search 包”“核心包与语言包必须同代锁定”。
- 问题：没有 bundle 体积、启动耗时、依赖版本范围或 `package.json`/lockfile 证据，无法复核“量级”“五个语言包必须裁剪”等判断。
- 证据/复现：全文无 KB/gzip/构建命令产物数字；未提供 `package-lock.json` 或 metafile。
- 缺什么证据才能定性：需要两端同一构建配置下的 bundle 报告（gzip 体积）、依赖清单与语言包版本、首屏加载瀑布或冷启动测量记录。
- 建议：补一张带测量命令的量化表，并注明构建工具与版本。

#### [严谨性] 静态 import 与动态 import 同名遮蔽，写法误导且在严格检查下报错
- 位置：L236、L249-L257
- 原文：> L236 `import { javascript } ...`；L250 `const { javascript } = await import('@codemirror/lang-javascript')`；L257称“语言包动态导入，首屏不加载未使用的语言”。
- 问题：内层 `javascript` 遮蔽外层静态绑定，外层导入实际未被读取；esbuild 会摇掉它，但 TypeScript `noUnusedLocals` 会直接报错，读者也难以看出真正的按需加载点。
- 证据/复现：`tsc --noEmit --allowJs --checkJs --noUnusedLocals cm-demo.js` → `TS6133: 'javascript' is declared but its value is never read.`
- 建议：删除 L236 静态导入，仅保留函数内动态导入；若需首屏语言包，则明确说明它为何必须静态加载。

### 4. 深入前端-低代码-区域生成的层序遍历与边界外扩.md

#### [硬错] “区域数恒等于节点数加一”被过度泛化到多容器
- 位置：L23、L181-L186、L274、L345-L347
- 原文：> “20 至 1000 节点，区域数恒为节点数加一”“实跑给出的最硬结论是区域数恒等于节点数加一”。
- 问题：`isLast` 按父容器的 `data-node-count` 判定，每个有有效子节点的容器都会追加一个 right/bottom 区域。单容器才是 +1；一般关系为“有效节点数 + 有有效子节点的容器数”。
- 证据/复现：`node check_area.cjs | tail -1` → `multi_containers effective_children=6 areas=9`（3 容器 × 2 子节点）；同脚本 `n=20 areas=21`、`n=100 areas=101` 仅覆盖单容器。
- 建议：把“恒等”改为“单容器下成立”，并补一组多容器实跑用例与通用公式。

#### [硬错] “下面四个导出”与紧随其后的 6 行导出表矛盾
- 位置：L203、L205-L212
- 原文：> “下面四个导出构成区域模块的完整对外面。”表格列出 `nodeAreas / generateAreas / createAreaIndicator / updateAreaIndicator / removeAreaIndicator / clearNodeAreas`。
- 问题：表格数据行为 6，不是 4；数字与紧邻表格冲突。
- 证据/复现：`python3 /tmp/b53/check_numbers.py` → `file4 export rows in table L205-L212 = 6`；`file4 stated exports = 4`
- 建议：改为“下面六个导出”，或把生命周期函数合并计数并说明口径。

#### [存疑] 30 次中位耗时无法复现
- 位置：L179-L186
- 原文：> 20/100/500/1000 节点对应 `0.0177 / 0.0678 / 0.3191 / 0.3563 ms`。
- 问题：文中给的是 node:20-alpine 容器本地盘结果，但未给镜像 digest、计时脚本与原始 30 次样本；本机 node v16.13.1 实跑仅能复现区域数，耗时量级不同。
- 证据/复现：`node check_area.cjs` → `scale n=20 areas=21` / `scale n=100 areas=101` / `scale n=500 areas=501` / `scale n=1000 areas=1001`（本机未跑 30 次中位）
- 缺什么证据才能定性：需要镜像 digest、完整计时脚本、原始 30 次样本与机器/磁盘信息；否则这些中位耗时只能视为单次环境数据。
- 建议：把耗时数字标注为“某容器样本”，或附脚本与原始样本。

#### [严谨性] “消费者永远拿到同一个数组引用”与 `clearNodeAreas` 重新赋值冲突
- 位置：L240-L242、L280、L294、L304
- 原文：> L280“好处是消费者拿到的永远是同一个数组引用”；L304 又说“`clearNodeAreas` 重新赋值后，旧引用仍指向旧数组”。
- 问题：模块级 `let` 被重新赋值后，之后导入的 `nodeAreas` 绑定指向新数组；已保存的旧引用不会同步，不能称为“永远同一引用”。
- 证据/复现：`node check_area.cjs` → `clear_keeps_ref=false`
- 建议：改为“生成阶段不换数组引用；清理阶段会换引用”，并提醒消费者不要缓存数组对象本身。

### 5. 深入前端-低代码-双端协议的归属与零依赖产物.md

#### [硬错] block.ts 导出数“十一/九/十”三种拆分互相矛盾
- 位置：L12、L78、L82、L119
- 原文：> 纲要“block 层十一个导出”；L78“导出数 11 | blockTypes、BlockType、六个块接口、BlockProtocol 联合”；L82“十一个导出里，九个是类型，只有 blockTypes 是值”；L119“十一个导出里有十个是类型，只有一个值 survive”。
- 问题：表格枚举相加为 9，L82 为 10，L119 为 11；同一篇给出三种无法同时成立的总数/拆分。
- 证据/复现：`python3 /tmp/b53/check_numbers.py` → `claimed exports detail = 9`；`L82 type+value = 10`；`L119 type+value = 11`
- 建议：核对真实导出列表后统一三处；若确为 11，L78 枚举需补全两项且 L82 改成“十个是类型”。

#### [存疑] “零依赖产物”缺少包级配置与双格式实测
- 位置：L155-L168、L228-L251、L350-L358
- 原文：> “产物扫描给出了可复核的证据”“用产物扫描而不是目录扫描”“两端都只依赖共享协议”；Demo 只给 `tsc` 与 `grep`。
- 问题：检查重点要求的 `peerDependencies`、构建 `externals`、`exports` 字段与 ESM/CJS `require/import` 实测均未在文中出现；仅凭文本扫描不能证明包解析层面的零依赖边界。
- 证据/复现：全文检索无 `peerDependencies`、`externals`、`exports` 字段，`参考文档`只有 MDN Modules 与 Node ESM 页面。
- 缺什么证据才能定性：需要共享包 `package.json`（含 `exports`/`peerDependencies`）、构建配置中的 `externals` 列表、dist 产物树，以及同一包在 Node 下 `require()` 与 `import()` 的实际输出。
- 建议：补一节“包边界实测”，给出 `exports` map 与两种模块格式的加载输出，再谈零依赖。

#### [存疑] 全仓计数与空目录结论无法在本工作区复核
- 位置：L43、L76-L80、L90-L103、L127-L131、L362-L366
- 原文：> “共一百五十九个 TypeScript 与 TSX 文件，引用协议的十三个”“前端运行端与后端运行端目录都是零文件”“监听 8082 端口”。
- 问题：审核工作区没有对应的 `apps/` 源码树与 workspace 配置，无法独立数文件、查引用或验证端口。
- 证据/复现：本批工作区 `work/source/39.妙码学院-大前端架构师训练营/` 下仅有 `source/audio`、`source/video` 与 `blog`，无 `apps/` 目录。
- 缺什么证据才能定性：需要被审计仓库快照（含 commit hash）、递归文件清单、引用匹配脚本与 `pnpm-workspace.yaml`/Nest 配置。
- 建议：标注仓库快照版本并附扫描命令输出，或把这些数字写成“课程素材中声称”而非独立取证结论。
