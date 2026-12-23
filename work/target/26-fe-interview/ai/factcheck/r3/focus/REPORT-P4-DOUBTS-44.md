# REPORT-P4-DOUBTS-44：P4 存疑逐条裁决 第四十三批（g121）

日期：2026-12-23

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g121 共 **7 条**存疑（覆盖 TST-402/403、TST-129/136/140、TST-143、TST-147、TST-148、TST-152；组文件 45 张卡，全部位于 `16-自动化测试` 目录）。
- 逐条读卡裁决：**确定缺陷修复：9 张卡**（TST-402、TST-403、TST-129、TST-136、TST-140、TST-143、TST-147、TST-148、TST-152）；无「不改」卡。
- 修复后全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`（TST-148 新增被测 hook 最小实现代码块，块数 9400→9401）。
- 冒烟验证采用**从卡片实抽代码块执行**的方式（`/tmp/tg121.mjs`，JS/JSX 块经 esbuild transform 后以 AsyncFunction 注入测试框架 stub 执行），覆盖 9 张改动卡，`ALL OK`。

## 2. 修复清单（9 张）

| 卡片 | 修复点 |
|---|---|
| TST-402 | `results`/`queue` 未定义（依赖 TST-401 上下文，单卡不可运行）；`runIt` 超时 `setTimeout` 成功后不清理（每个用例悬挂 5s 定时器，进程驻留/泄漏）；`fn()` 同步抛错虽被 try 捕获但无统一 Promise 化；`run()` 跑完不清队列无法重复执行 → 卡内补 `results` 与 `queue` 定义；重写 `runIt(name, fn, timeoutMs = 5000)`：可清除 `timer` 并在 `finally` 中 `clearTimeout`，`Promise.race([Promise.resolve().then(fn), timeout])` 统一同步/异步，失败分类（`timeout` vs `assert`）保留；`run()` 串行执行并在结束后清空队列（超时后继续后续用例） |
| TST-403 | `match` 对 `obj` 为 null/undefined 或期望对象而实际值为 null/原始值时，`k in obj` 直接抛 TypeError（递归炸）而非带路径的断言错误；`in` 会误取原型链属性；数组与对象类型不校验；正则仅支持嵌套值但不能作根期望；`expect` 未定义（依赖外部断言库） → 重写 `match`：根/任意层先判 `RegExp` 期望，再判对象/数组递归（校验实际值非 null、对象/数组类型一致，错误文案给出「期望 X 实得 Y」，null/undefined/对象/数组中文名明确）；键存在性用 `Object.prototype.hasOwnProperty`；原始值严格比较带路径；补最小 `expect(obj).toMatchObject(sub)` 挂载使演示自治 |
| TST-129 | 测试片段缺 `test`/`expect` 与被测组件 `CheckoutButton` 导入（单卡不可运行） → 补 `import { test, expect } from 'vitest';` 与 `import CheckoutButton from './CheckoutButton';` |
| TST-136 | 片段缺 `beforeAll/afterAll/afterEach/test/expect/vi`、RTL/MSW/server/`InfiniteList` 导入；`beforeAll` 覆盖 `global.IntersectionObserver` 后只有 `afterEach` 清实例，**未还原全局 stub**（污染同进程其他测试）；加载中去重依赖组件实现未注明 → 补齐全部导入；记录 `OriginalIO` 并新增 `afterAll` 还原；`io.trigger(true)` 第二次注释明确「组件侧需忽略 loading 中的重复相交（本用例断言只发一次）」 |
| TST-140 | 片段缺 `test/expect` 导入；核心竞态测试存在两处「假绿」：① 第二次 `user.type(input, 'ab')` 是**追加输入**，输入框实际变成 `aab` 而非 `ab`（请求 B 的 q 为 `aab`，`结果-ab` 永远不出现）；② `vi.waitFor(() => { /* A 已返回 */ })` 空回调**立即通过**，根本没等旧请求 A 的 800ms → 补 `import { test, expect } from 'vitest';` 与 `act`；第二次输入改 `user.type(input, 'b')`（值变为 `ab`）；在 MSW handler 中为 `q === 'a'` 的响应建立 `aResolved` 信号，测试中 `await act(async () => { await aResolved; await new Promise(r => setTimeout(r, 20)); })` 真实等待旧响应返回并 flush React 更新后再断言过期结果未进入 |
| TST-143 | 片段缺 `test/expect` 导入；重连测试二次 `await wsServer.connected` 不成立（该 promise 首次 resolve 后表示首次连接，不会为下一次重连重置，导致重连断言依赖时序/假绿）；`close({ code: 1006 })` 语义未说明 → 补 `import { test, expect } from 'vitest';`；注释明确 `jest-websocket-mock` 的 `close(options)` 是模拟服务端主动关闭（1006/!wasClean 只是异常断线近似，非真实网络层断连）；重连改为 `await screen.findByText('连接已恢复', {}, { timeout: 3000 })` 等 UI 恢复（给退避重连留时间） |
| TST-147 | 片段缺 `test/expect` 导入；「冻结法」只 `Object.freeze(state)` 浅冻结，嵌套 `items`/item 未被冻结，注释「冻结后修改会抛错」对嵌套 in-place 突变不成立；共享 `base` 未冻结，变更用例的入参可能被前序突变污染 → 补 `import { test, expect } from 'vitest';`；新增 `deepFreeze` 递归冻结并冻结 `base`；纯函数用例改用 `deepFreeze(...)` 断言嵌套突变也会抛 TypeError |
| TST-148 | 片段缺 `afterEach/test/expect/vi` 导入；`vi.spyOn` 未还原可能污染后续用例；测试断点边界（768/1023/1024）但无 hook 实现/约定依据 → 补 `import { afterEach, test, expect, vi } from 'vitest';`；`afterEach` 中 `vi.restoreAllMocks()` 再恢复宽度；顶部注明边界约定（<768 sm / 768~1023 md / ≥1024 lg）；新增第二代码块 `useBreakpoint.ts` 最小实现（初始值取当前宽度、SSR 默认 `lg`、resize 监听与卸载清理） |
| TST-152 | `pick([])` 未显式处理（依赖 `arr[0]` 越界返回 undefined，且 `next()` 已被调用推进 PRNG 状态） → `pick` 首行 `if (!arr.length) return undefined;` 显式返回且不消耗随机数；演示补空数组边界断言 `expect(r3.pick([])).toBeUndefined()` |

## 3. 验证与提交

- 全库 esbuild 复扫：`cards 10849 blocks 9401 fails 0`。
- 从卡片实抽代码执行冒烟（TST-402 `results`/`queue` 卡内自洽、通过/同步抛错/超时三分类、成功后定时器清零无悬挂、超时后继续执行、`itAsync`+`run` 串行且跑完清队列；TST-403 深层递归/正则/数组短于实际/键缺失含原型链排除/null 与 undefined 给路径类型错误（非 TypeError）、根 null、数组对象类型不符、值不匹配路径、正则不匹配、数组索引缺失；TST-129/136/140/143 经 esbuild JSX 转译与结构断言：导入补齐、测试名注册、IOStub trigger 行为、beforeAll/afterEach/afterAll 全局还原、TST-140 第二次输入追加 `b` 且等待 `aResolved`+`act` 非空 waitFor、TST-143 等 UI `findByText` 带 3000ms timeout；TST-147 深冻结嵌套 `Object.isFrozen` 三层为 true 且赋值抛 TypeError、表驱动 5 例与纯函数守卫用例在参考 reducer 下全部通过；TST-148 两代码块、`getBp` 边界 0/767→sm、768/1023→md、1024/1400→lg、卸载清理监听源码断言；TST-152 同种子序列一致、int 含两端 1000 次均落 [1,6] 且 6 个值均出现、`pick([])` 返回 undefined 且不推进 PRNG、shuffle 不改原数组、seed=0/-1 可用）：`ALL OK`。
- 精确提交本批 9 张卡 + 本报告，未带入工作区其他未提交改动。
