# Batch 45 第一遍检查报告
> 审核范围：13-飞书文档，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总
| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-飞书文档-Markdown导出的两段式管线.md | 1 | 0 | 1 | 需修 |
| 深入前端-飞书文档-ProseMirror事务批处理与appendTransaction合并成本.md | 2 | 0 | 3 | 需修 |
| 深入前端-飞书文档-Spec 工厂的默认值与类型收敛.md | 0 | 0 | 1 | 小修 |
| 深入前端-飞书文档-WebSocket网关的适配与文档连接管理.md | 3 | 0 | 2 | 需修 |
| 深入前端-飞书文档-Yjs协同文档结构与CRDT取舍.md | 2 | 0 | 1 | 需修 |

## 逐篇明细

### 1. 深入前端-飞书文档-Markdown导出的两段式管线.md

#### [硬错] addSpacesToCheckboxes 不是 rehype 插件工厂，返回的 transformer 是 undefined
- 位置：L224-L250
- 原文：> `export function addSpacesToCheckboxes() { const helper = (tree: HASTParent) => { ... } }`
- 问题：函数体只定义了 `helper`，末尾没有 `return helper`。但 L392 的 API 速览写签名是 `() => (tree: HASTParent) => void`，L125 又把它直接 `.use(addSpacesToCheckboxes)` 放进 unified 管线；按原文复制会得到 undefined transformer。
- 证据/复现：`cd /tmp/b45 && node md-addspaces.mjs` → `plugin transformer = undefined`
- 建议：在 L249 的 `}` 后补 `return helper;`，并把递归调用子节点的逻辑补齐，保持与 Demo 版 `spaceCheckboxes` 一致。

#### [严谨性] 「表格保留」需要限定：禁用文本转义会把单元格里的 `|` 破坏掉
- 位置：L168-L170、L341
- 原文：> 「表格 | 保留 | GFM 表格语法，合并单元格不支持（GFM 也没有）」
- 问题：`handlers: { text: node => node.value }` 关掉默认转义后，正文里的 `|` 不会变成 `\|`。GFM 表格单元格包含裸 `|` 时会多出一列，因此「表格保留」只在文本不含管道符时成立。
- 证据/复现：`cd /tmp/b45 && node md-pipeline.mjs` → `| a   | b |` / `| --- | - |` / `| x|y | z |`
- 建议：在保真度表把「表格」改为「条件保留：单元格内 `|`、换行需要按 GFM 规则转义」，或恢复默认 text handler 并说明转义取舍。

### 2. 深入前端-飞书文档-ProseMirror事务批处理与appendTransaction合并成本.md

#### [硬错] appendTransaction 的执行模型写成了「所有插件每轮都重跑」
- 位置：L30-L34、L137-L148、L277-L279
- 原文：> 「如果某个插件返回了一个新事务，把它应用上去，然后回到第三步，再跑一轮」「所有插件都会再被调用一次，而不只是返回事务的那个插件」
- 问题：prosemirror-state 一次 `applyTransaction` 内用 `seen[i].n` 记录每个插件已消费的事务位置；已经返回过事务的插件在同一轮循环中会被跳过，后面的插件最多再被调到一次并看到累积事务，并非「所有插件重复跑 N 轮」。实测三插件 A/B/C，A 追加一条改文档事务，调用日志是 A,B,C 共 3 次，文档变成 `xA`。
- 证据/复现：`cd /tmp/b45 && node pm-test2.mjs` → `callLog A,B,C` / `total 3` / `transactions doc("xA")`
- 建议：改为准确表述：所有插件在一次派发中各调用一次；追加事务会被后续插件看到；同一 `applyTransaction` 内不会再次调用已追加过事务的插件。

#### [硬错] 插件调用次数 5 与表格算式 3+3 自相矛盾，也与实测不符
- 位置：L141-L148、L279
- 原文：> 「总计 6 次调用里有一次是无效的收尾轮？实际记录是 5 次」「三个插件、两轮，就是六次调用。容器里实测每次按键的插件调用次数是 5」
- 问题：独立相加：表格第一轮 `3` + 第二轮 `3` = `6`，正文却写 `5`，`6 ≠ 5`；按实测模型本例是 `A+B+C = 3` 次，也不是 5。L141 还说第二轮「一个又没返回，循环结束」，若又返回事务则不会结束，语义也冲突。
- 证据/复现：`cd /tmp/b45 && node pm-test2.mjs` → `calls {"A":1,"B":1,"C":1}` 的总数为 `3`；独立算式 `3+3=6≠5`
- 建议：删掉「5 次」和「总 6 次里有一次无效」的自修补段，按实测重新给出调用次数与轮次定义。

#### [严谨性] 尾部兜底片段含多个未定义变量，作为仓库摘录需标注省略
- 位置：L95-L100
- 原文：> `return tr.insert(endPosition, type.create(undefined, contentType.create()))`
- 问题：`tr`、`endPosition`、`type`、`contentType` 在片段内均未定义；虽然文章是节选，但未像其他段落那样用注释标明省略，读者容易误当作可直接插入的钩子实现。
- 证据/复现：`grep -n 'return tr.insert' 原文` → L99；该代码块 L95-L100 无变量声明或 `// ...`
- 建议：补 `const tr = newState.tr`、`const { type, contentType } = ...`、`endPosition` 的求法，或在代码块首行加「节选，变量来自插件 state」。

#### [严谨性] priority 的归属没写清：prosemirror-state 的 PluginSpec 没有该字段
- 位置：L75、L344
- 原文：> 「priority 越大越先跑吗？答：是的。唯一 ID 设一万，就是为了排在所有插件前面。」
- 问题：这里的 `priority` 是 Tiptap `Extension` 的字段；`prosemirror-state` 的 `PluginSpec` 类型没有 `priority`，裸 `Plugin({ priority })` 不会自动排序。实测裸插件按注册顺序调用，而不是按 priority 降序。
- 证据/复现：`grep -n priority node_modules/prosemirror-state/dist/index.d.ts` → 无命中；`node pm-test.mjs` → `pluginOrder 1,100,10000`，`appendOrder p10,p10000,p100`
- 建议：明确写成「Tiptap 扩展 priority 影响插件生成顺序；若直接用 ProseMirror Plugin，需要自己按 priority 排序」。

#### [严谨性] 跨篇引用残留「另一篇」
- 位置：L22
- 原文：> 「块命令的原子性与撤销分组在另一篇里讲过，这里只在必要处提一句，不重复。」
- 问题：独立博客不应指向不存在的「另一篇」，属于跨篇引用残留。
- 证据/复现：`grep -n '另一篇' 原文` → L22
- 建议：删除该句，或改成自包含的「本文只在必要处说明与撤销分组的关系」。

### 3. 深入前端-飞书文档-Spec 工厂的默认值与类型收敛.md

#### [严谨性] 跨篇引用残留「另一篇」
- 位置：L7
- 原文：> 「三类 Spec 的注册与解析在另一篇里已经铺过，这里只引用结论，不重述装配流程。」
- 问题：独立博客里「另一篇」没有可执行指向，属于跨篇引用残留；读者无法知道指的是哪篇，也打不开。
- 证据/复现：`grep -n '另一篇' 原文` → L7
- 建议：改成「本文只讨论默认值的声明、推导、解析与序列化，不展开 Spec 注册流程」，或补一个明确标题与链接。

### 4. 深入前端-飞书文档-WebSocket网关的适配与文档连接管理.md

#### [硬错] 消息分流表把协议内建的 2、3 错写成「其余自定义」
- 位置：L200-L204
- 原文：> 「| 其余 | 自定义 | 业务扩展 | 按约定处理 |」
- 问题：y-websocket 协议首字节 0 是 sync、1 是 awareness、2 是 auth、3 是 queryAwareness，2/3 不是业务自定义。按文章表格实现会把鉴权与查询 awareness 消息误归类。
- 证据/复现：`sed -n '20,23p' /tmp/b45/node_modules/y-websocket/src/y-websocket.js` → `messageSync = 0` / `messageQueryAwareness = 3` / `messageAwareness = 1` / `messageAuth = 2`
- 建议：把表格补成 0/1/2/3 四行，2 走鉴权协议、3 返回当前 awareness 状态，再写「4 及以上可自定义」。

#### [硬错] 「协同协议有 ping/pong」与 ApiFox 发文本 ping 收到 pong 都不成立
- 位置：L256、L280、L400
- 原文：> 「协同协议本身有 `ping` 与 `pong` 的自定义消息」「发送 `ping`，应收到 `pong`」
- 问题：当前 y-websocket 消息常量没有 `messagePing/messagePong`，provider 也不 emit `pong`；ApiFox 发文本 `ping` 的首字节 VarUint 是 112，服务端不会按协议回复 `pong`。能验证的是 WebSocket 控制帧 ping/pong，不是业务帧文本。
- 证据/复现：`grep -nE 'messagePing|messagePong|ping|pong' node_modules/y-websocket/src/y-websocket.js` → 无输出；`node -e "...readVarUint(new TextEncoder().encode('ping'))"` → `messageType= 112`
- 建议：把 ApiFox 步骤改成「确认 upgrade 成功并看到同步二进制帧」；若要文本 ping/pong，必须补自定义消息处理器，不能说协议自带。

#### [硬错] awareness 载荷取值错误：示例用了未定义 `payload`，Demo 又用 `raw.slice(1)`
- 位置：L145-L150、L391-L393
- 原文：> `applyAwarenessUpdate(awareness, payload, conn);` / `applyAwarenessUpdate(awareness, raw.slice(1), conn);`
- 问题：`payload` 在片段里没有定义；`raw.slice(1)` 既没有使用已建好的 decoder，也不是 `Uint8Array` 的可靠载荷起点。y-websocket 的真实实现读的是 `decoding.readVarUint8Array(decoder)`，y-protocols 的 `applyAwarenessUpdate` 第二参要求是编码后的 update。
- 证据/复现：`sed -n '77,80p' node_modules/y-websocket/src/y-websocket.js` → `applyAwarenessUpdate(provider.awareness, decoding.readVarUint8Array(decoder), provider)`；`awareness.js:241` → `(awareness, update, origin)`
- 建议：改成 `const payload = decoding.readVarUint8Array(decoder); applyAwarenessUpdate(awareness, payload, conn);`，Demo 同步修正。

#### [严谨性] 跨篇引用残留「前一篇」
- 位置：L20
- 原文：> 「前一篇讲了客户端怎么建 `Y.Doc`、怎么连 `provider`。」
- 问题：博客单独发布时没有「前一篇」，属于跨篇材料残留。
- 证据/复现：`grep -n '前一篇' 原文` → L20
- 建议：改为自包含开场，例如「客户端已经用 `Y.Doc` 与 provider 建立协同，本文讨论服务端入口」。

#### [严谨性] 场景延伸先说可并存两个网关，回答又说全局适配器，结论打架
- 位置：L435-L443
- 原文：> 「可以并存两个网关，一个 socket.io 一个 ws，路径不同。答：适配器是全局的，需要按实例区分或拆服务。」
- 问题：前半句把「同一服务并存」当可行方案，后面的答案又否定它；读者会误以为只要路径不同即可。
- 证据/复现：`grep -n '可以并存两个网关\|适配器是全局的' 原文` → L437、L442-L443
- 建议：把前半句改成问题形式「如果同一个服务里既有业务推送又有协同，能否并存两个网关？」并保留后面的正确回答。

### 5. 深入前端-飞书文档-Yjs协同文档结构与CRDT取舍.md

#### [硬错] provider.on('update') 不是 y-websocket 的事件，监听不到更新
- 位置：L210-L212、L305、L329-L331
- 原文：> `provider.on('update', (update: Uint8Array) => { console.log('update bytes', update.byteLength); });`
- 问题：y-websocket 的 `WebsocketProvider` emit 的是 status/sync/synced/connection-close/connection-error/closed，没有 `update`；`update` 是 `Y.Doc` 的事件。按原文写不会收到回调。
- 证据/复现：`grep -n "emit('" /tmp/b45/node_modules/y-websocket/src/y-websocket.js` → `connection-close`、`status`、`closed`、`connection-error`、`synced`、`sync`
- 建议：改成 `doc.on('update', (update: Uint8Array, origin) => { ... })`；API 表也把 `provider.on('update')` 改为 `doc.on('update')`。

#### [硬错] Demo 写入的是 paragraph，却声称解析结果首元素是 blockGroup
- 位置：L324-L326、L348-L352
- 原文：> `const paragraph = new Y.XmlElement('paragraph'); ... fragment.insert(0, [paragraph]);` / `console.log(json.elements?.[0]?.name); // blockGroup`
- 问题：示例没有创建 `blockGroup` 或 `blockContainer`，`fragment.toString()` 的首个元素只能是被插入的 `paragraph`。实测 yjs 输出也是 `<paragraph>...`。
- 证据/复现：`node /tmp/b45/yjs-test.mjs` → `fragmentToString <paragraph>第一段内容</paragraph><paragraph>第一段内容</paragraph>`
- 建议：Demo 中先构造 `blockGroup`、`blockContainer` 再插入，或把注释改为 `// paragraph`，并说明完整三层结构见前文示例。

#### [严谨性] 「历史更新按序应用」不是 Yjs 的必要条件
- 位置：L223
- 原文：> 「恢复文档时把历史更新按序应用回 `Y.Doc`，得到当前状态。」
- 问题：Yjs 更新的合并按因果与唯一 ID 收敛，不要求严格按写入顺序应用；说成「按序」会让读者误以为乱序更新会坏。只要更新完整且去重，不同顺序可达同一状态。
- 证据/复现：`node /tmp/b45/yjs-test.mjs` → `anyOrderConverges ab ab true`（`[u1,u2]` 与 `[u2,u1]` 结果相同）
- 建议：改为「把历史更新（可乱序、需去重）应用回 `Y.Doc`，Yjs 会按因果规则收敛到当前状态」。
