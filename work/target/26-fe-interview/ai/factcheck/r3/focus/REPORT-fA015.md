# fA015 精读报告（Agent 工程化 · 前端接入 · 笔试手写）

- 范围：45 张（组内代码块 30 个；实跑初态 OK 23 / ERR 3 / SYNTAX 2 / EXT 2）
- 修复：6 张；断言 `ai/scripts/fe26/tests/gfA015a.js` 修前打红、修后 27/27；实跑验证 `OK 6`

## 真实修复

1. **AGT-980**（令牌桶）`tryTakeFor` 方法体内用了 `await` 但未声明 `async`，整块 `SyntaxError`（"await" can only be used inside an async function）。改为 `async tryTakeFor`，等待补令牌的语义与正文一致。
2. **AGT-984**（SSE 选型）顶层直接 `res.writeHead`、`for await (llmStream)`、`new EventSource` 均引用服务端/浏览器运行时对象，加载即 `ReferenceError: res is not defined`。收进 `async function sseHandler(res, llmStream)` 与 `function connectChat(EventSource)` 两个示意函数。
3. **AGT-988**（输出控制）顶层 `await` 且顶层 `return`，cjs 转译报 `Top-level await` + `Top-level return`。收进 `async function callLimited(prompt)`，截断降级逻辑保留。
4. **AGT2-003**（前端成本控制）`const debouncedAsk = debounce(rawAsk, 600)` 顶层引用未定义的 `debounce` / `rawAsk`，加载即 `ReferenceError: debounce is not defined`。补上真实 `debounce`（合并同窗口调用、所有等待者都 resolve）并把 `rawAsk` 改为惰性引用，避免加载期未定义错误。
5. **AGT2-011**（上下文裁剪器）核心连续性规则写反：`rest` 已逆序（新→旧），却在其后（更旧方向）找 `role === 'tool'` 归给宿主 assistant，导致所有 tool 都被当孤儿丢弃，且 assistant 会误吞更旧消息的 tool；同时 `assistant` 单独放得下、tool 放不下时也没成对丢弃。改为先按原顺序把 `assistant + 后续连续 tool` 捆成不可拆单元，再从新到旧整组分配。
6. **AGT2-012**（中断恢复控制器）两处核心缺陷：① `offset` 从未被更新为已收长度，`resume()` 的 `from = offset === 0 ? 0 : text.length` 恒走 0 分支并清空已收内容，违背"以已收内容长度为 offset 续传"；② 服务端 `from !== text.length` 失配时只 `offset = 0; ctrl.abort()`，被 catch 的 aborted 分支直接 return，任务永久停在 `running`，没有按边界说明"从头重生成"；另外 `start(payload)` 的 payload 未传给 `run`。改为 `resume` 以 `text.length` 续传、失配置 `restart` 后从头重跑、payload 透传。

## 存疑/不改

- **AIC-004**：`it(...)`/`expect` 为测试框架全局，属外部测试桩示意，不改（写入说明进本报告）。
- **AGT2-002**：流结束时 `done` 分支直接 `flush()` 未清掉已排的 pending 定时器，流结束后可能再触发一次 `onFrame`（幂等重渲染同内容）；因正文语义"最后一次 flush 交完整缓冲"仍成立，未动代码，记为观察项。
- **AGT2-010**：围栏正则 `^\s{0,3}` 的 `\s` 含换行，空行后续的围栏匹配起点可能落在空行而非围栏行（`pending` 切分会差一个换行）；因该卡为笔试实现题且现有用例下稳定形态正确，未改，记为观察项。
- 其余：AIC-001/002/006/007/008/010/012/013/014/015/016/018/019/020 为规则文本/说明文本示意卡；AGT-970 去重器、AGT-986 批处理、AGT-998 系列配置示意自洽。

## 一致性自检

- 卡片正文仅替换对应代码围栏内容，未改答案文字/front-matter；6 张卡均无多余围栏。
- 实跑验证：6/6 OK。
