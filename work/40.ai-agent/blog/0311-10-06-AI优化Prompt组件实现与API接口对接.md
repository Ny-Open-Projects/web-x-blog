---
title: "AI Agent全面进阶: AI优化Prompt组件实现与API接口对接"
date: 2026-11-16 16:00:00
categories: [AI Agent全栈开发, LLMOps应用编排UI页面及交互开发]
tags: [Vue 3, TypeScript, 组合式函数, Arco Design Vue, SSE 流式响应, Promise, Prompt 优化, Tailwind CSS]
---

# AI Agent全面进阶: AI优化Prompt组件实现与API接口对接

上一讲把预设 Prompt 的输入框与增量保存打通，编排页面左下角那块自由文本已经能落库了。留下的缺口是它仍然完全依赖用户手写：一个新人要在输入框里写出完整的人设与回复逻辑，通常要反复迭代才写得清楚。

本讲补上这条链路里「机器先写一版」的那一段。在预设 Prompt 编辑区旁边挂一个优化按钮，点开是一个弹层，弹层里描述你想要什么样的提示词，提交后由后端模型流式产出一版优化结果，满意就一键替换回原来的编辑框，并按上一讲的增量约定保存。

一句话结论：这个组件的复杂度不在界面，而在把一条流式响应接成可等待的 Promise，否则 loading 会在结果到达之前就熄灭，用户看到的是一个空的结果区。

## 纲要

- 优化弹层的位置与四个区域划分
- 触发器的显隐绑定、定位参数与弹层偏移量
- 输入区与发送按钮的绑定契约，以及空输入的前置校验
- useOptimizePrompt 组合式函数的三段职责：置位、清空、累加
- 优化请求的请求体字段与流式响应事件里的数据字段
- handleStream 的 Promise 改造与 loading 生命周期
- 优化结果替换回 preset_prompt 的写回链路与增量保存
- 失败路径、超时与取消在当前实现里的覆盖情况
- 三段文本的职责边界与对比视图的取舍

## 优化弹层在编排页面上的位置

上一讲已经把预设 Prompt 的编辑区拆成独立组件，组件里除了输入框，还预留了一个「优化」按钮和一层 `a-trigger`。本讲做的事情是把这层触发器的弹层内容填满，并把它和后端接口真正连起来。

教学演示用的组件文件是 `PresetPromptTest.vue`，落在 `src/views/space/apps/components/` 目录下；工程实现里它与预设 Prompt 编辑区是同一个组件的上下两块。弹层本身不是独立的对话框组件，而是挂在触发器里的插槽内容，这决定了它的所有交互都围绕「触发器是否可见」这一件事展开。

弹层从下到上分成四个区域。

| 区域 | 容器 | 职责 | 关键状态 |
|---|---|---|---|
| 结果区 | 顶部 | 展示模型产出的优化后提示词 | `optimize_prompt` |
| 操作区 | 结果区下方 | 替换与退出两个动作 | 无 |
| 输入区 | 底部 | 填写本次想优化的文本 | `origin_prompt` |
| 发送按钮 | 输入区右侧 | 提交优化请求 | `loading` |

```mermaid
flowchart TD
    BTN["优化按钮"] --> TR["a-trigger 触发器<br/>v-model:popup-visible 绑 optimizeTriggerVisible"]
    TR --> CARD["a-card 卡片<br/>圆角 宽度 422 像素"]
    CARD --> RES["结果区 顶部<br/>展示 optimize_prompt<br/>最大高度 321 像素 超出可滚动 不显示滚动条<br/>换行原样保留"]
    CARD --> ACT["操作区<br/>替换按钮 主色 小号<br/>退出按钮 点击后关闭弹层"]
    CARD --> IN["输入区 底部<br/>a-input 文本类型 双向绑定 origin_prompt<br/>占位符 你希望如何编写或优化提示词"]
    IN --> SEND["发送按钮<br/>text 类型 圆形图标 加载态绑 loading"]
```

只有输入区和结果区各持有一份文本，操作区只有两个动作，发送按钮只负责触发。好处是状态数量少：弹层里一共只有三个响应式变量在动，显隐归触发器，输入内容归组件，结果内容归组合式函数。

组件里一共出现三段文本，职责边界必须分清楚，否则后面所有的回填逻辑都会写错。

| 文本 | 所在位置 | 语义 | 是否落库 |
|---|---|---|---|
| `preset_prompt` | 页面左侧预设 Prompt 编辑框 | Agent 当前生效的人设与回复逻辑 | 是，走草稿配置增量更新 |
| `origin_prompt` | 弹层底部输入框 | 用户本次想交给模型优化的原始文本 | 否，只存在于组件本地 |
| `optimize_prompt` | 弹层顶部结果区 | 模型流式产出的优化版本 | 否，替换时写进 `preset_prompt` |

`origin_prompt` 这个名字容易看错。它不是编辑框里当前那个 `preset_prompt`，而是用户在弹层里新写的、准备拿去优化的文本。用户填一句人设描述，模型返回一段更完整的版本，替换动作再把这段版本搬到页面编辑框里。所以「优化前后」的对照，是弹层内部的输入区与结果区之间的对照。

## 触发器的显隐与定位参数

触发器承担三件事：控制显隐、决定弹层从哪个方位弹出、决定弹层相对按钮偏移多少。

显隐用 `v-model:popup-visible` 双向绑定，绑到组件内的 `optimizeTriggerVisible`。选双向绑定而不是单向加事件，是因为弹层有两条关闭路径：用户点「退出」按钮，以及用户在弹层外部点击。两条路径都要能改同一个状态，双向绑定把它们统一成「写同一个变量」。

触发类型用 `click`。课程没有做悬停打开，原因是弹层里有一个输入框和一个多行结果区，悬停打开会让用户无法把鼠标移进去。

定位参数是本讲踩到的一个具体坑。最初写的 `position="br"`，浏览器里刷新后弹层出现在了页面左侧，与预期相反。定位参数的取值描述弹层锚点相对触发器的方位，`br` 是右下角，`bl` 是左下角，改成 `bl` 之后弹层挪到了右侧，落在预设 Prompt 编辑区的右边，符合设计稿。

偏移量用 `:popup-translate="[0, 8]"`，数组第一个值是相对触发器左侧的偏移，第二个值是相对顶部的偏移。第一个值取零表示水平方向贴着触发器左边缘，第二个值取八像素表示往下让一点，避免弹层紧贴按钮边框显得粘连。

| 属性 | 取值 | 作用 | 踩过的坑 |
|---|---|---|---|
| `v-model:popup-visible` | 绑 `optimizeTriggerVisible` | 双向控制弹层显隐 | 只用单向会导致外部点击关不掉 |
| `trigger` | `click` | 点击触发 | 悬停触发会挡住弹层内的输入 |
| `position` | `bl` | 弹层锚点方位 | 最初写 `br`，弹层跑到了页面左侧 |
| `popup-translate` | `[0, 8]` | 水平零偏移、垂直让八像素 | 偏移为负会让弹层压住按钮 |

## 输入区与发送按钮的绑定契约

输入区是弹层底部的一个容器，高度五十像素，flex 布局居中，内部间距八像素，左右留白十六像素，带一圈浅灰边框和大圆角。容器里放一个文本输入框，右侧放一个圆形图标按钮。

输入框用双向绑定接到 `origin_prompt`，类型声明为 `text`，占位符是「你希望如何编写或优化提示词」。占位符的措辞是有意选的：它提示的是「写你希望提示词变成什么样」，而不是「写一个提示词」。这个组件是帮用户改写已有的人设描述，不是让用户从零写一个 Agent。

发送按钮是 `text` 类型、`circle` 形状的图标按钮，里面放一个发送图标，尺寸十六，颜色取蓝色。点击事件绑定到 `handleSubmit`，同时把 `loading` 绑到按钮的加载态上。这一步是防重复点击的关键：优化请求走流式通道，一次生成可能持续好几秒，按钮在这段时间里仍然可点的话，用户连点三次就会同时跑三个流，回填的结果还可能互相覆盖。

提交前有一道前置校验：`origin_prompt` 去掉首尾空格后如果为空，就用 Arco 的 `Message` 轻提示一句「原始 prompt 不能为空」并直接中止，不发请求。这道校验放在组件里而不是组合式函数里，理由是提示面向正在操作弹层的用户，组件离用户最近；组合式函数负责请求与数据，不负责交互反馈。

## useOptimizePrompt：置位、清空、累加

优化请求的逻辑被收在一个叫 `useOptimizePrompt` 的组合式函数里，放在 `src/hooks/use-app.ts`。它对外暴露两个响应式变量和一个处理函数。

```ts
import { ref } from 'vue'

export const useOptimizePrompt = () => {
  const loading = ref(false)
  const optimize_prompt = ref('')

  const handleOptimizePrompt = async (prompt: string) => {
    loading.value = true
    // 发起请求
    const response = await fetch('/api/optimize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    })
    const data = await response.json()
    loading.value = false
    return data
  }

  return { loading, handleOptimizePrompt }
}
```

上面是教学版，把接口形态压到最简：一次 `fetch` 拿一个 JSON。函数体里有三件事值得单独拎出来。

第一件是 `loading.value = true` 与末尾的复位。这两行把「请求进行中」暴露给模板，模板拿它控制发送按钮的加载态，也控制结果区与操作区的显示条件。

第二件是发请求之前先把 `optimize_prompt` 置空。这一行看着多余，实际上必要：优化结果是累加出来的，不先清空，第二次生成的结果会拼在第一次后面，用户看到的是两段无关文本首尾相连。清空放在请求之前而不是回调之内，保证「本次结果」与「上次结果」不会混在一起。

第三件是结果要靠累加拼出来。工程实现里请求走流式通道，回调会在整个生成过程中被调用很多次，每次只带一小段增量文本。回调收到的对象是事件对象，取它的 `data` 字段才是文本片段：

```typescript
export const debugChat = (
  app_id: string,
  query: string,
  onData: (event_response: Record<string, any>) => void,
) => {
  return ssePost(`/apps/${app_id}/conversations`, { body: { query } }, onData)
}
```

上面是同一个服务层文件里调试对话的写法，优化请求与它同构：请求体里放 `prompt`，第三个位置放累加回调。回调里的动作只有两步，取 `event_response.data`，再累加到 `optimize_prompt` 上。

累加而不是覆盖，原因是流式响应按片段到达。模型先生成「你是一个」，再生成「资深后端工程师」，再生成「请帮助用户解决问题」，服务端每生成一段就推一个事件。用覆盖的话，每个事件都会把上一段冲掉，结果区永远只显示最后几个字。累加的前提是服务端保证片段按生成顺序推送，这是协议的隐含约定，前端没有做乱序检测。

请求体的字段名是 `prompt`，值就是用户在输入框里写的 `origin_prompt`。

| 方向 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| 请求体 | `prompt` | 字符串 | 是 | 用户在弹层输入区填写的待优化文本 |
| 响应事件 | `event_response.data` | 字符串 | 是 | 单个流式事件携带的增量文本片段 |
| 回填请求体 | `preset_prompt` | 字符串 | 是 | 替换动作写回草稿配置时的唯一字段 |

## 教学版与工程版的两条请求通道

账本里的教学版用原生 `fetch`，工程版用项目自己的 `ssePost`，两者不是同一套东西。

| 维度 | 教学版 | 工程版 |
|---|---|---|
| 请求发起 | 原生 `fetch` | 项目封装的 `ssePost` |
| 路径 | 写死的 `/api/optimize` | 由后端接口约定，与调试对话同构 |
| 响应形态 | 一次性 JSON | 逐事件推送的流 |
| 结果拼接 | 直接取返回值 | 回调里逐段累加 |
| 错误暴露 | 只在网络层失败时 reject | 读流过程中的异常由 `reject` 抛出 |
| 能否被等待 | 能，一次 `await` | 改造前不能，改造后能 |

教学版一次 `await fetch(...)` 就结束了，函数拿到结果时文本已经完整；工程版要面对的是「响应还没结束，但每一段都已经可以显示」的场景，这正是流式接口的意义：结果区边收边显示，用户不用盯着空白等待。

差别也决定了错误处理的差别：`fetch` 拿到的是完整响应体，网络失败会 reject，中间的过程不可见；`ssePost` 要自己去读 `response.body` 的字节流，读的过程中可能抛异常，也可能一直不结束。后者的失败需要把「结束」这件事显式化，这也是下一节要改的东西。

## loading 一闪而过：handleStream 的 Promise 改造

课堂演示到这里出现了一个明显的现象：点发送，按钮短暂地转了一下 loading，然后马上停掉，结果区才慢慢出现内容。看起来像 loading 坏了，实际是等待链断了一环。

根因在 `src/utils/request.ts` 的 `handleStream` 上。改造之前它是一个不返回值的函数，内部用 `reader.read().then(...)` 递归读流，但调用方拿不到任何可以 `await` 的东西。于是 `ssePost` 立刻返回，`handleOptimizePrompt` 里的 `await` 立刻结束，`loading` 立刻复位，而真正的流还在后台跑。结果区之所以还能出现内容，是因为回调 `onData` 提前注册好了，照样会被流事件触发。loading 的生命周期和流的生命周期，就成了两套完全脱节的时间线。

改造后的 `handleStream` 有四个改动点。

| 改动 | 改造前 | 改造后 | 为什么必须改 |
|---|---|---|---|
| 返回值 | 不返回 | 返回 `Promise` | 调用方要能 await 到流结束 |
| 正常结束 | 没有出口 | `done` 时 `resolve()` 并 return | 让等待方知道可以收尾了 |
| 出错处理 | 抛异常 | `reject(new Error(...))` | 抛异常会脱离 Promise，调用方 catch 不到 |
| 异常兜底 | 自己维护 `hasError` 标志 | 直接 `.catch(reject)` | 标志位在链式写法里没人读，是死代码 |

第一行最关键。没有返回值，调用方就没有等待点，`await` 退化成一次普通的微任务等待，`loading` 立刻复位。返回 Promise 之后，`done` 为真时调用 `resolve()` 并 `return`，整条 `await` 链才会解开；少了这个 `return`，同一次回调会继续往下走去判断 `value`，而此时 `value` 已经是 `undefined`，语义上已经乱了。

第三行最容易被忽略。`throw` 抛在 `.then` 回调内部，异常会变成那个 `.then` 所返回的 Promise 的 rejection，而不是外层 `new Promise` 的 rejection。外层没有 `catch`，这个异常就成了无人处理的 rejection，调用方的 `catch` 根本收不到。改成 `reject(new Error(...))` 才是把错误交给外层那个 Promise，调用方的 `try` 与 `catch` 才能接住。

第四行是代码卫生。`hasError` 在改造前由函数自己维护，改造后错误统一走 `reject`，这个标志位再没有任何读取方，属于残留。删掉它同时也删掉了「以为有错误处理其实没有」的风险。

改造之后的时序就正常了：点发送，按钮进入加载态并保持；流式事件逐条到达，回调累加进结果区；流结束，`resolve` 解开等待，`loading` 复位，此时替换与退出两个按钮才出现。

```mermaid
sequenceDiagram
    participant U as 用户
    participant C as 优化弹层组件
    participant H as useOptimizePrompt
    participant S as request 里的 ssePost
    U->>C: 填写待优化文本 点击发送
    C->>C: origin_prompt 去空格 为空则提示并中止
    C->>H: handleOptimizePrompt 传入 origin_prompt
    H->>H: loading 置为真 optimize_prompt 清空
    H->>S: ssePost 请求体 prompt 回调 onData
    S-->>H: 流式事件 event_response
    H->>H: 取 event_response.data 累加进 optimize_prompt
    S-->>H: 流结束 resolve
    H->>H: loading 置回假
    C-->>U: 结果区显示完整结果 出现替换与退出
```

## 结果区的显示条件与对比视图的取舍

结果区、操作区、发送按钮的显示条件是一组配合起来才成立的规则，单独看每一条都像是随手写的。

规则一：结果区只有在 `optimize_prompt` 非空时才显示。没有优化结果却画一个空框，用户会以为功能坏了。

规则二：替换与退出两个按钮只有在加载结束之后才显示，加载期间隐藏。加载中就允许替换，用户可能在只收到一半结果时把它写回编辑框，浪费一次模型调用，还留下半成品提示词。

规则三：发送按钮的加载态绑在 `loading` 上，加载期间禁用，防止重复提交。

三条规则合起来，用户看到的顺序是：点发送，按钮转圈，结果区空着，操作区不出现；生成结束，结果区出现内容，操作区出现，按钮恢复。

至于「优化前后如何对比」，当前实现给的是最朴素的一种：弹层上下并置，输入区在底部是用户写的原文，结果区在顶部是模型产出的版本，两段文本同时可见，用户靠人眼判断。组件没有做逐行 diff，也没有高亮标出增删。

这既是一个取舍也是一个缺口。取舍在于，一次优化的成本是一次模型调用，弹层只服务这一次比较，做成并排 diff 的收益有限；缺口在于，模型常常整段重写而不是局部修改，两段文本长得完全不一样时，人眼比较一段几十行的人设描述并不轻松。

要补上真正的对比视图，需要在弹层里同时持有两份快照：本次输入的 `origin_prompt` 与产出的 `optimize_prompt`，按行做差异计算并给新增、删除、修改三种行分别着色。当前的数据结构已经够用，缺的是一份并排的渲染与一份差异算法。另外要注意，组件里的 `origin_prompt` 是「本次想优化的诉求」，不是页面编辑框里当前的 `preset_prompt`。

## 优化结果回填预设 Prompt 的写回链路

替换按钮是整个弹层的落点，做的是三件事：校验、抛事件、存盘。

校验放在最前面。如果 `optimize_prompt` 去掉首尾空格后是空的，就抛出错误「优化 prompt 为空，请重新生成」并中止。这是必要的防御：按钮的显示条件如果因为后续改动而放宽，用户就会点到一个空替换，把预设提示词清空。

校验通过后，组件抛出 `update:preset_prompt` 事件，值就是 `optimize_prompt`。这一步是组件与父组件之间的边界：组件自己不碰草稿配置对象，只负责把新值往上抛，父组件接到事件后写回 `draftAppConfigForm.preset_prompt`，输入框随之回显。

最后组件调用上一讲的 `handleUpdateDraftAppConfig`，把应用 id 传进去，把这次改动落到草稿配置。请求体里只有 `preset_prompt` 一个键，与上一讲约定的字段级增量完全一致。手打保存是逐字段增量，程序回填也是逐字段增量，两条路径写入同一个字段，服务端的处理逻辑不需要区分来源。

顺序上有一处要留意：抛事件在前，落盘在后。抛事件只改内存里的表单对象，落盘才发请求，两者不冲突。但反过来就不行，先发请求再抛事件的话，请求体里的值取不到刚替换进来的内容。

```mermaid
flowchart TD
    R["点击替换"] --> CHK{"optimize_prompt 去空格后是否为空"}
    CHK -- 是 --> ERR["抛出错误 优化 prompt 为空 请重新生成"]
    CHK -- 否 --> EMIT["组件抛出 update:preset_prompt 事件<br/>值就是 optimize_prompt"]
    EMIT --> FORM["父组件写回 draftAppConfigForm.preset_prompt"]
    FORM --> UPD["handleUpdateDraftAppConfig 传入 app_id"]
    UPD --> POST["POST 草稿配置接口<br/>请求体只带 preset_prompt 一个键"]
    POST --> CLOSE["optimizeTriggerVisible 置为假 弹层关闭"]
```

写回完成后组件把 `optimizeTriggerVisible` 置为假，弹层关闭。这让「替换」和「退出」在结果上变得一致：两个按钮都让弹层消失，区别只在「替换」额外改了编辑框的内容和草稿配置。

退出按钮只做一件事，把 `optimizeTriggerVisible` 置为假。退出不清空 `origin_prompt`，也不清空 `optimize_prompt`，所以用户关掉弹层再点开，上一次的结果还在，可以直接点替换。用户想彻底重来，就改写输入框的内容再点发送，因为每次发送前都会先把 `optimize_prompt` 清空。

## 失败路径、超时与取消

当前实现真正覆盖到的失败路径有四条。

| 失败场景 | 触发位置 | 表现 | 处理方式 |
|---|---|---|---|
| 输入为空 | 组件提交前 | 轻提示「原始 prompt 不能为空」 | 中止，不发请求 |
| 结果为空时点替换 | 组件替换时 | 抛出错误「优化 prompt 为空，请重新生成」 | 中止，不写回 |
| 单行 JSON 解析失败 | 流读取的逐行解析 | 控制台打印「解析失败」 | 跳过该行，继续读下一行 |
| 读流过程中网络异常 | `reader.read()` 的 reject 链 | Promise 被 reject | 交给调用方的 `catch` |

第三条值得多说一句。流式响应常用换行分隔多个 JSON 对象，最后一段可能因为连接关闭而没有换行符结尾，也可能在传输中被截断。逐行解析时对每一行单独 `try`，解析失败就跳过，不会因为一行坏数据把整个流丢掉。代价是坏掉的片段会静默消失，稳妥的做法是记录坏行数量，在流结束时提示「部分内容解析失败」。

第四条是整条链路里唯一真正冒泡的失败。`reject` 把错误交给外层 Promise，`handleOptimizePrompt` 的 `try` 与 `catch` 才有机会处理它。这里有一个必须检查的点：`loading` 的复位要放在 `finally` 里，而不是放在 `try` 的最后一行。放在最后一行意味着请求一旦抛异常就跳过复位，发送按钮会永远停在 loading，用户只能刷新页面。

没有覆盖到的是超时与取消。当前实现没有超时控制，只要后端不关闭连接，读流的递归就会一直读下去，`loading` 会一直亮着，Promise 永远不 resolve。这在正常情况下不会发生，但在大模型服务卡住、网关把连接挂住、或者后端生成过程中崩溃却没有正确关闭流的情况下，前端会一直等下去。

要补超时，最合适的加法是在最外层的请求封装里，而不是在组件里。组件层的超时只能让用户看到一句「超时了」，但底下的流还在跑，用户重试就会变成两个流同时写同一个结果区。请求层加超时的做法是给 `fetch` 传一个 `AbortController`，用定时器在到期时调用它的 `abort()` 方法，读流会因为中断而抛异常，异常顺着 `reject` 链冒泡到组件，组件在 `catch` 里提示「优化请求超时，请重试」。定时器要在流正常结束时清掉。

取消按钮同样属于缺口：当前弹层只有发送，没有「停止生成」。要支持取消，需要暴露一个中止句柄给组件，让组件在用户点停止时调用它，中止之后走的是和超时一样的异常路径。

## 符号基础

**符号基础**：本讲代码里出现的 `$` 属于 JavaScript 的模板字符串插值标记，不是 shell 的命令替换，也不是正则的锚点。

模板字符串用反引号包裹，内部的 `${...}` 会在字符串创建之前先被求值，求值结果拼进字符串里，得到的才是最终文本。本讲的账本里，`src/services/app.ts` 用了大量这种写法，例如 `/apps/${app_id}` 与 `/apps/${app_id}/draft-app-config` 这两段路径。

推导直觉是这样的：`app_id` 是运行时才知道的应用标识，路径前缀是固定的，变化的只有中间那一段。用字符串拼接写成 `'/apps/' + app_id` 也能得到同样的结果，但一旦路径里要出现两段、三段变量，拼接就容易漏掉斜杠或者搞错顺序。

要注意的差别在于：单引号或双引号包裹的字符串里写 `${app_id}` 不会插值，它就是字面上的这几个字符，路径会原样发到后端去，反引号才是模板字符串。另一个坑是 `${}` 里面可以放任意表达式，不只是变量名。shell 里的 `$` 表示变量展开与命令替换，与本讲无关。

## 代码

先看这个组件在工程里的位置：

```text
frontend/
├── src/
│   ├── views/space/apps/components/
│   │   ├── PresetPromptTextarea.vue   # 预设 Prompt 编辑区 上一讲
│   │   └── PresetPromptTest.vue       # 优化弹层 本讲
│   ├── hooks/
│   │   └── use-app.ts                 # useOptimizePrompt 与草稿配置更新
│   ├── services/
│   │   └── app.ts                     # ssePost 与 post 的封装
│   ├── utils/
│   │   └── request.ts                 # handleStream 流式读取
│   └── models/
│       └── app.ts                     # 草稿配置的请求与响应类型
└── package.json
```

优化请求的组合式函数，教学版：

```ts
import { ref } from 'vue'

export const useOptimizePrompt = () => {
  const loading = ref(false)
  const optimize_prompt = ref('')

  const handleOptimizePrompt = async (prompt: string) => {
    loading.value = true
    // 发起请求
    const response = await fetch('/api/optimize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    })
    const data = await response.json()
    loading.value = false
    return data
  }

  return { loading, handleOptimizePrompt }
}
```

流式读取的改造后版本：

```ts
const handleStream = (response: Response, onData: (data: Record<string, any>) => void) => {
  return new Promise((resolve, reject) => {
    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let hasError = false

    const read = () => {
      reader.read().then(({ done, value }) => {
        if (done) {
          resolve()
          return
        }
        if (value) {
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          lines.forEach(line => {
            try {
              const data = JSON.parse(line)
              onData(data)
            } catch (e) {
              console.error('解析失败', e)
            }
          })
          read()
        }
      }).catch(reject)
    }
    read()
  })
}
```

组合式函数所在的文件，里面同时包含本讲的 `useOptimizePrompt` 与上一讲用到的 `useUpdateDraftAppConfig`：

```typescript
import { onMounted, reactive, ref } from 'vue'
import {
  cancelPublish,
  debugChat,
  deleteDebugConversation,
  fallbackHistoryToDraft,
  getApp,
  getDebugConversationMessagesWithPage,
  getDebugConversationSummary,
  getDraftAppConfig,
  getPublishHistoriesWithPage,
  publish,
  stopDebugChat,
  updateDebugConversationSummary,
  updateDraftAppConfig,
} from '@/services/app'
import { Message, Modal } from '@arco-design/web-vue'
import type {
  GetDebugConversationMessagesWithPageResponse,
  UpdateDraftAppConfigRequest,
} from '@/models/app'

export const useGetApp = (app_id: string) => {
  // 1.定义hooks所需的基础数据
  const loading = ref(false)
  const app = reactive<Record<string, any>>({})

  // 2.定义加载数据所需的函数
  const loadApp = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await getApp(app_id)
      const data = resp.data

      Object.assign(app, { ...data })
    } finally {
      loading.value = false
    }
  }

  // 3.页面DOM加载完毕时加载一次数据
  onMounted(async () => await loadApp(app_id))

  return { loading, app, loadApp }
}

export const usePublish = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义更新发布处理器
  const handlePublish = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await publish(app_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handlePublish }
}

export const useCancelPublish = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义取消发布处理器
  const handleCancelPublish = async (app_id: string, callback?: () => void) => {
    // 2.1打开弹窗提示
    Modal.warning({
      title: '要取消发布该Agent应用吗?',
      content:
        '取消发布后，WebApp以及发布的社交平台均无法使用该Agent，如需更新WebApp地址，请使用地址重新生成功能',
      hideCancel: false,
      onOk: async () => {
        try {
          // 2.2 点击确定后向API接口发起请求
          loading.value = true
          const resp = await cancelPublish(app_id)
          Message.success(resp.message)
        } finally {
          // 2.3 调用callback函数指定回调功能
          loading.value = false
          callback && callback()
        }
      },
    })
  }

  return { loading, handleCancelPublish }
}

export const useGetPublishHistoriesWithPage = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)
  const defaultPaginator = {
    current_page: 1,
    page_size: 20,
    total_page: 0,
    total_record: 0,
  }
  const publishHistories = reactive<Array<Record<string, any>>>([])
  const paginator = reactive({ ...defaultPaginator })

  // 2.定义加载数据函数
  const loadPublishHistories = async (app_id: string, init: boolean = false) => {
    try {
      // 2.1 判断是否为初始化，如果是则先初始化分页器
      if (init) {
        Object.assign(paginator, { ...defaultPaginator })
      } else if (paginator.current_page > paginator.total_page) {
        return
      }

      // 2.2 调用API接口获取数据
      loading.value = true
      const resp = await getPublishHistoriesWithPage(app_id, {
        current_page: paginator.current_page,
        page_size: paginator.page_size,
      })
      const data = resp.data

      // 2.3 更新分页器数据
      paginator.current_page = data.paginator.current_page
      paginator.page_size = data.paginator.page_size
      paginator.total_page = data.paginator.total_page
      paginator.total_record = data.paginator.total_record

      // 2.4 是否存在更多数据
      if (paginator.current_page <= paginator.total_page) {
        paginator.current_page += 1
      }

      // 2.5 检测是追加数据还是覆盖数据
      if (init) {
        publishHistories.splice(0, publishHistories.length, ...data.list)
      } else {
        publishHistories.push(...data.list)
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, publishHistories, paginator, loadPublishHistories }
}

export const useFallbackHistoryToDraft = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义回退处理器
  const handleFallbackHistoryToDraft = async (
    app_id: string,
    app_config_version_id: string,
    callback?: () => void,
  ) => {
    try {
      loading.value = true
      const resp = await fallbackHistoryToDraft(app_id, app_config_version_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
      callback && callback()
    }
  }

  return { loading, handleFallbackHistoryToDraft }
}

export const useGetDraftAppConfig = (app_id: string) => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const draftAppConfigForm = reactive<Record<string, any>>({})

  // 2.定义加载数据函数
  const loadDraftAppConfig = async (app_id: string) => {
    try {
      // 2.1 修改loading状态并获取数据
      loading.value = true
      const resp = await getDraftAppConfig(app_id)
      const data = resp.data

      // 2.2 将数据同步到表单中
      Object.assign(draftAppConfigForm, {
        preset_prompt: data.preset_prompt,
        long_term_memory: data.long_term_memory,
        opening_statement: data.opening_statement,
        opening_questions: data.opening_questions,
        suggested_after_answer: data.suggested_after_answer,
        review_config: data.review_config,
        datasets: data.datasets,
        retrieval_config: data.retrieval_config,
        tools: data.tools,
      })
    } finally {
      loading.value = false
    }
  }

  onMounted(async () => await loadDraftAppConfig(app_id))

  return { loading, draftAppConfigForm, loadDraftAppConfig }
}

export const useUpdateDraftAppConfig = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新草稿配置处理器
  const handleUpdateDraftAppConfig = async (
    app_id: string,
    draft_app_config: UpdateDraftAppConfigRequest,
  ) => {
    try {
      loading.value = true
      const resp = await updateDraftAppConfig(app_id, draft_app_config)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateDraftAppConfig }
}

export const useGetDebugConversationSummary = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const debug_conversation_summary = ref('')

  // 2.定义数据加载函数
  const loadDebugConversationSummary = async (app_id: string) => {
    try {
      // 2.1 调用API获取记忆
      loading.value = true
      const resp = await getDebugConversationSummary(app_id)
      const data = resp.data

      debug_conversation_summary.value = data.summary
    } finally {
      loading.value = false
    }
  }

  return { loading, debug_conversation_summary, loadDebugConversationSummary }
}

export const useUpdateDebugConversationSummary = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新处理器
  const handleUpdateDebugConversationSummary = async (app_id: string, summary: string) => {
    try {
      loading.value = true
      const resp = await updateDebugConversationSummary(app_id, summary)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateDebugConversationSummary }
}

export const useDeleteDebugConversation = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义删除调试会话处理器
  const handleDeleteDebugConversation = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await deleteDebugConversation(app_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleDeleteDebugConversation }
}

export const useGetDebugConversationMessagesWithPage = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const messages = ref<GetDebugConversationMessagesWithPageResponse['data']['list']>([])
  const created_at = ref(0)
  const defaultPaginator = {
    current_page: 1,
    page_size: 5,
    total_page: 0,
    total_record: 0,
  }
  const paginator = ref({ ...defaultPaginator })

  // 2.定义加载数据函数
  const loadDebugConversationMessages = async (app_id: string, init: boolean = false) => {
    // 2.1 判断是否是初始化，如果是则先初始化分页器
    if (init) {
      paginator.value = { ...defaultPaginator }
      created_at.value = 0
    } else if (paginator.value.current_page > paginator.value.total_page) {
      return
    }

    // 2.2 加载更多数据
    try {
      loading.value = true
      const resp = await getDebugConversationMessagesWithPage(app_id, {
        current_page: paginator.value.current_page,
        page_size: paginator.value.page_size,
        created_at: created_at.value,
      })
      const data = resp.data

      // 2.3 更新分页器
      paginator.value = data.paginator

      // 2.4 判断是否存在更多数据
      if (paginator.value.current_page <= paginator.value.total_page) {
        paginator.value.current_page += 1
      }

      // 2.5 追加或者覆盖数据
      if (init) {
        messages.value = data.list
      } else {
        messages.value.push(...data.list)
        created_at.value = data.list[0]?.created_at ?? 0
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, messages, paginator, loadDebugConversationMessages }
}

export const useDebugChat = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义调试会话处理器
  const handleDebugChat = async (
    app_id: string,
    query: string,
    onData: (event_response: Record<string, any>) => void,
  ) => {
    try {
      loading.value = true
      await debugChat(app_id, query, onData)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleDebugChat }
}

export const useStopDebugChat = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义停止调试会话处理器
  const handleStopDebugChat = async (app_id: string, task_id: string) => {
    try {
      loading.value = true
      await stopDebugChat(app_id, task_id)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleStopDebugChat }
}
```

服务层，请求封装与全部应用相关接口：

```typescript
import { get, post, ssePost } from '@/utils/request'
import type {
  CreateAppRequest,
  GetAppResponse,
  GetDebugConversationMessagesWithPageRequest,
  GetDebugConversationMessagesWithPageResponse,
  GetDraftAppConfigResponse,
  GetPublishHistoriesWithPageResponse,
  UpdateDraftAppConfigRequest,
} from '@/models/app'
import type { BasePaginatorRequest, BaseResponse } from '@/models/base' // 获取应用基础信息

// 获取应用基础信息
export const getApp = (app_id: string) => {
  return get<GetAppResponse>(`/apps/${app_id}`)
}

// 在个人空间下新增应用
export const createApp = (req: CreateAppRequest) => {
  return post<BaseResponse<{ id: string }>>(`/apps`)
}

// 获取特定应用的草稿配置信息
export const getDraftAppConfig = (app_id: string) => {
  return get<GetDraftAppConfigResponse>(`/apps/${app_id}/draft-app-config`)
}

// 更新特定应用的草稿配置信息
export const updateDraftAppConfig = (app_id: string, req: UpdateDraftAppConfigRequest) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/draft-app-config`, { body: req })
}

// 获取应用的调试长记忆
export const getDebugConversationSummary = (app_id: string) => {
  return get<BaseResponse<{ summary: string }>>(`/apps/${app_id}/summary`)
}

// 更新应用的调试长记忆
export const updateDebugConversationSummary = (app_id: string, summary: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/summary`, { body: { summary } })
}

// 应用调试对话，该接口为流式事件输出
export const debugChat = (
  app_id: string,
  query: string,
  onData: (event_response: Record<string, any>) => void,
) => {
  return ssePost(`/apps/${app_id}/conversations`, { body: { query } }, onData)
}

// 停止某次应用的调试会话
export const stopDebugChat = (app_id: string, task_id: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/conversations/tasks/${task_id}/stop`)
}

// 获取应用的调试会话消息列表
export const getDebugConversationMessagesWithPage = (
  app_id: string,
  req?: GetDebugConversationMessagesWithPageRequest,
) => {
  return get<GetDebugConversationMessagesWithPageResponse>(
    `/apps/${app_id}/conversations/messages`,
    { params: req },
  )
}

// 清空应用的调试会话记录
export const deleteDebugConversation = (app_id: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/conversations/delete-debug-conversation`)
}

// 更新/发布应用的配置信息
export const publish = (app_id: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/publish`)
}

// 取消指定应用的发布
export const cancelPublish = (app_id: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/cancel-publish`)
}

// 获取应用的发布历史列表信息
export const getPublishHistoriesWithPage = (app_id: string, req: BasePaginatorRequest) => {
  return get<GetPublishHistoriesWithPageResponse>(`/apps/${app_id}/publish-histories`, {
    params: req,
  })
}

// 回退指定的历史配置到草稿
export const fallbackHistoryToDraft = (app_id: string, app_config_version_id: string) => {
  return post<BaseResponse<any>>(`/apps/${app_id}/fallback-history`, {
    body: { app_config_version_id },
  })
}
```

数据模型层，草稿配置的请求与响应结构：

```typescript
import {
  type BasePaginatorRequest,
  type BasePaginatorResponse,
  type BaseResponse,
} from '@/models/base' // 获取应用信息响应结构

// 获取应用信息响应结构
export type GetAppResponse = BaseResponse<{
  id: string
  debug_conversation_id: string
  name: string
  icon: string
  description: string
  status: string
  draft_updated_at: number
  updated_at: number
  created_at: number
}>

// 新增应用请求结构
export type CreateAppRequest = { name: string; icon: string; description: string }

// 获取特定应用的草稿配置响应结构
export type GetDraftAppConfigResponse = BaseResponse<{
  id: string
  model_config: { provider: string; model: string; parameters: Record<string, any> }
  dialog_round: number
  preset_prompt: string
  tools: {
    type: string
    provider: { id: string; name: string; label: string; icon: string; description: string }
    tool: {
      id: string
      name: string
      label: string
      description: string
      params: Record<string, any>
    }
  }[]
  workflows: { id: string; name: string; icon: string; description: string }[]
  datasets: { id: string; name: string; icon: string; description: string }[]
  retrieval_config: { retrieval_strategy: string; k: number; score: number }
  long_term_memory: { enable: boolean }
  opening_statement: string
  opening_questions: string[]
  speech_to_text: { enable: boolean }
  text_to_speech: { enable: boolean; voice: string; auto_play: boolean }
  suggested_after_answer: { enable: boolean }
  review_config: {
    enable: boolean
    keywords: string[]
    inputs_config: { enable: boolean; preset_response: string }
    outputs_config: { enable: boolean }
  }
  updated_at: number
  created_at: number
}>

// 更新特定应用的草稿配置请求结构
export type UpdateDraftAppConfigRequest = {
  model?: { provider: string; model: string; parameters: Record<string, any> }
  dialog_round?: number
  preset_prompt?: string
  tools?: { type: string; provider_id: string; tool_id: string; params: Record<string, any> }[]
  workflows?: string[]
  datasets?: string[]
  retrieval_config?: { retrieval_strategy: string; k: number; score: number }
  long_term_memory?: { enable: boolean }
  opening_statement?: string
  opening_questions?: string[]
  speech_to_text?: { enable: boolean }
  text_to_speech?: { enable: boolean; voice: string; auto_play: boolean }
  suggested_after_answer?: { enable: boolean }
  review_config?: {
    enable: boolean
    keywords: string[]
    inputs_config: { enable: boolean; preset_response: string }
    outputs_config: { enable: boolean }
  }
}

// 获取应用的调试会话消息列表响应结构
export type GetDebugConversationMessagesWithPageResponse = BasePaginatorResponse<{
  id: string
  conversation_id: string
  query: string
  answer: string
  total_token_count: number
  latency: number
  agent_thoughts: {
    id: string
    position: number
    event: string
    thought: string
    observation: string
    tool: string
    tool_input: Record<string, any>
    latency: number
    created_at: number
  }[]
  created_at: number
}>

// 获取应用的发布历史配置列表分页响应结构
export type GetPublishHistoriesWithPageResponse = BasePaginatorResponse<{
  id: string
  version: number
  created_at: number
}>

// 获取应用的调试会话消息列表请求结构
export type GetDebugConversationMessagesWithPageRequest = BasePaginatorRequest & {
  created_at?: number
}
```

工程跑起来只需要装依赖并启动开发服务器：

```bash
npm install && npm run dev
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `vue` | `ref(initial)` | 传入初始值，脚本里读写要带 `.value` | `Ref<T>` |
| `@arco-design/web-vue` | `a-trigger` 的 `v-model:popup-visible` | 双向绑定弹层显隐，`trigger` 取 `click` | 无 |
| `@arco-design/web-vue` | `a-trigger` 的 `position` 与 `popup-translate` | 方位取值加偏移数组 | 无 |
| `@arco-design/web-vue` | `a-input` 的 `v-model` | 文本双向绑定，类型声明为 `text` | 无 |
| `@arco-design/web-vue` | `a-button` 的 `type`、`shape` 与 `loading` | `type` 取 `text` 或 `primary`，`shape` 取 `circle`，`loading` 为真时禁用 | 无 |
| `@arco-design/web-vue` | `Message.error(text)` | 轻提示，适合输入校验失败 | 无 |
| 浏览器 `fetch` | `fetch(url, options)` | `options` 带 `method`、`headers`、`body` | `Promise<Response>` |
| 浏览器 Streams | `response.body.getReader()` | 拿到流读取器，按块读 | `ReadableStreamDefaultReader` |
| 浏览器 | `new TextDecoder('utf-8')` | 解码字节为文本，`stream` 为真表示跨块解码 | `TextDecoder` |
| 浏览器 | `AbortController` 与 `abort()` | 中止进行中的请求 | 无 |
| 内置 | `new Promise(executor)` | `resolve` 表示成功结束，`reject` 表示失败 | `Promise<T>` |
| `@/services/app` | `ssePost(url, options, onData)` | 流式 POST，第三个参数是逐事件回调 | `Promise` |
| `@/services/app` | `updateDraftAppConfig(app_id, req)` | POST 草稿配置，路径含 app_id 与 `draft-app-config` | 响应信封 |

## Demo 示例

把开发服务器起起来（`npm install && npm run dev`），打开应用编排页，按下面顺序走一遍就能把整条链路验完。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 打开编排页面，点预设 Prompt 区的「优化」按钮 | 弹层在按钮一侧展开，是一张 422 像素宽的圆角卡片 |
| 二 | 输入框留空，直接点发送 | 轻提示「原始 prompt 不能为空」，Network 面板里没有新请求 |
| 三 | 输入「你是一个拥有十年经验的 Python 工程师，请帮助用户解决问题」并点发送 | 发送按钮进入加载态，替换与退出按钮消失 |
| 四 | 打开 Network 面板观察 | 出现一条 POST 请求，请求体里带 `prompt` 字段，值就是输入框里的文本 |
| 五 | 等待生成 | 结果区逐段出现优化后的提示词，加载态保持到流结束才消失 |
| 六 | 生成完成后看操作区 | 替换与退出按钮出现，结果区显示完整结果 |
| 七 | 点「替换」 | 页面预设 Prompt 编辑框内容被替换，同时出现一条草稿配置 POST，请求体只有 `preset_prompt` 一个键 |
| 八 | 点「退出」 | 弹层关闭，编辑框里的新内容保留 |
| 九 | 再次点「优化」并直接点发送 | 结果区先被清空再重新生成，不会与上一次的文本首尾相连 |
| 十 | 刷新页面 | 编辑框里仍是替换后的内容，说明草稿已经落库 |

第三步和第五步要连着看。第五步之前如果按钮的加载态闪一下就没了，说明读流的 Promise 改造没有生效，结果区后面虽然会出现内容，但那是回调在后台补的，不是等待链正常解开的。第七步验证的是回填链路走通了：编辑框变了、值确实落库了、请求体里确实只有 `preset_prompt` 一个键，三件事同时成立才算这一讲完成。第九步验证的是清空逻辑：第二次生成时结果区里不该出现上一次的内容。

## 面试可能被问到的问题

**优化按钮为什么不直接用一个弹窗组件，而要包一层触发器？**

触发器把「弹层内容」和「弹层的开关状态」分开：内容写在插槽里，状态用 `v-model:popup-visible` 绑到一个变量上，显隐这件事只有一个数据源。弹层有两条关闭路径，点退出按钮是组件内部主动关，点弹层外部是组件外部被动关，两条路径都去改同一个变量，就不会出现「关不掉」或者「关了但内容还在渲染」的问题。用独立的弹窗组件则要自己实现外部点击关闭，代码更多，状态还容易分裂。

**`v-model:popup-visible` 绑的是哪个状态？为什么放在组件里而不是组合式函数里？**

绑的是组件内的 `optimizeTriggerVisible`。它放组件里是因为它只服务于这个弹层的开合，是纯界面状态，不参与任何数据请求；组合式函数里放的是 `loading` 与 `optimize_prompt`，这两个是请求相关的。判断标准很简单：它要不要参与接口调用，要不要被别的组件复用。`optimizeTriggerVisible` 两样都不做。

**结果区为什么要设最大高度，并且要求保留换行？**

最大高度三百二十一像素配合可滚动，是为了不让一段很长的优化结果把弹层撑到屏幕外。保留换行是因为人设与回复逻辑天然是多行结构，模型产出的文本里带段落分隔，把换行折叠成一行，段落结构就没了，读起来是一坨。实现上靠的是 CSS 里控制空白符处理的那个属性，让字符串里的换行符原样生效。

**`origin_prompt` 和 `optimize_prompt` 为什么要分成两个变量？**

一个是用户输入的待优化文本，一个是模型产出的结果，来源不同、生命周期不同、是否落库也不同。合成一个变量就会出现「用户一边打字一边被模型结果覆盖」，或者「模型结果到了却没法区分哪部分是用户写的」。分成两个之后，累加只往结果变量上写，用户输入在整个请求过程中保持稳定。

**为什么发请求前要把 `optimize_prompt` 置空？**

因为结果是累加出来的。不清空的话，第二次生成的内容会拼在第一次后面，用户看到的是两段互不相干的文本首尾相连。清空放在请求之前，保证每次生成得到的是一段独立的结果。

**流式响应用累加而不是覆盖，为什么？**

服务端按生成顺序推送片段，每段只带增量文本。覆盖会把前面的片段冲掉，结果区永远只显示最后几个字。累加的前提是服务端保证片段按序推送，这是协议的隐含约定，前端没有做乱序检测。

**事件对象里为什么只取 `data` 这一个字段？**

事件对象是信封，`data` 才是文本片段。把整个对象拼进结果区，用户看到的就是一串 JSON 字面量。取字段这一步是把传输格式翻译成展示内容的地方，翻译错了界面就废了。

**loading 一闪而过的根因在哪一层？**

在 `src/utils/request.ts` 的 `handleStream`，不在组件也不在组合式函数。它改造之前不返回 Promise，调用方没有等待点，`await` 立刻结束，`loading` 立刻复位，而流还在后台跑。结果区照样有内容，是因为回调早就注册好了，流事件照样触发它。这个 bug 的迷惑性在于「功能看起来是对的」，只有时序不对。

**`handleStream` 改造前后到底差在哪？**

四点：返回 Promise；流正常结束时 `resolve()` 并 return；错误改用 `reject(new Error(...))`；删掉没人读的 `hasError` 标志。核心是第一条，其余三条是让第一条成立之后错误路径与结束路径都能正确地把信号传出去。

**为什么把 `throw` 改成 `reject(new Error(...))`？**

`throw` 抛在 `.then` 回调里，异常会变成那个 `.then` 所返回的 Promise 的 rejection，而不是外层 `new Promise` 的 rejection。外层没有 `catch`，这个异常就成了无人处理的 rejection，调用方的 `try` 与 `catch` 根本收不到。用 `reject` 才是把错误交给外层那个 Promise，调用方才能接住。

**替换动作为什么要先抛事件再调 `handleUpdateDraftAppConfig`，顺序能换吗？**

不能换。抛事件改的是父组件内存里的表单对象，落盘调用的请求体又是从这个表单对象里取的值。先发请求的话，请求里带出去的还是替换前的旧内容，界面变了但库里没变。顺序固定成「先改内存、再落盘、最后关弹层」之后，任何一步失败时的状态都是可预期的：落盘失败时编辑框已经变了但库里没变，用户看到提示再重试即可。

**替换和退出两个按钮为什么要在加载结束后才显示？**

加载期间结果可能只到了一半。这时候允许替换，用户会把半截提示词写回编辑框并落库，既浪费了一次模型调用，又留下一份不完整的配置。隐藏操作区把「结果不完整」这个状态挡在交互之外，比在按钮上加禁用态更直接。

**这个组件有没有做超时控制？如果要加，应该加在哪一层？**

当前实现没有。只要后端不关闭连接，读流的递归就会一直读下去，loading 会一直亮着。加超时的位置应该在请求封装那一层，用 `AbortController` 加定时器实现，而不是在组件里做计时。组件层的超时只能让用户看到一句提示，底下的流还在跑，用户重试就会变成两个流同时往同一个结果变量里写。

**优化结果回填时请求体为什么只带 `preset_prompt` 一个键？**

因为草稿配置接口是字段级增量约定，服务端遍历请求体的键逐个写回，没被点名的列保持原值。带全量字段的风险是前端手里未必有最新的其它字段值，回传一份旧值就等于把用户的改动覆盖掉。手打保存是逐字段增量，程序回填也是逐字段增量，两条路径写入同一个字段，服务端不需要区分来源。

## 参考文档

- [Vue 3 组合式函数基础](https://vuejs.org/guide/reusability/composables.html)：自定义 Hook 的组织方式与响应式状态的暴露约定
- [Arco Design Vue Trigger 组件](https://arco.design/vue/component/trigger)：触发器的 `v-model:popup-visible` 与 `position` 属性说明
- [MDN Streams API](https://developer.mozilla.org/zh-CN/docs/Web/API/Streams_API)：`getReader` 逐块读流与 `TextDecoder` 跨块解码

## 总结

本讲实现的是预设 Prompt 编辑区旁的 AI 优化弹层，要点如下。

- **弹层是触发器的插槽内容**，显隐由 `v-model:popup-visible` 绑到一个变量上，内部关与外部关两条路径统一写同一个状态。
- **三个响应式变量分工明确**：`optimizeTriggerVisible` 管显隐，`origin_prompt` 管用户输入，`optimize_prompt` 管模型产出，三段文本互不覆盖。
- **流式结果必须累加**，发请求前先清空旧结果，回调里只取事件对象的 `data` 字段拼接。
- **回填走同一条增量链路**：组件抛 `update:preset_prompt` 事件，父组件写回表单，再调 `handleUpdateDraftAppConfig`，请求体里只有 `preset_prompt` 一个键。
- **loading 一闪而过的根因是 `handleStream` 不返回 Promise**，改造后用 `resolve` 收尾、用 `reject` 收错，等待链才真正闭合。
- **失败路径分已覆盖与未覆盖两类**：空输入、空结果替换、坏行解析、读流异常已被处理；超时与取消尚未实现，补法是请求层的 `AbortController`。
- **对比视图目前靠并置人工判断**，要做逐行 diff 需要补一份并排渲染与差异算法。

相关度：100%。是否需要继续：否。代码是否可运行：否。
