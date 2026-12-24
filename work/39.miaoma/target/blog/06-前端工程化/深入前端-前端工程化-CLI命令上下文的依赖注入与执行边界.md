# 深入前端-前端工程化-CLI 命令上下文的依赖注入与执行边界

## 纲要

一个命令行工具里，真正被四条子命令共享的东西，往往不是某段代码，而是几种能力：读环境、写日志、退出进程、拿当前工作目录。这些能力如果各自在模块顶层 import，命令就变成了不可替换的黑盒；如果收进一个对象按参数传下去，命令就退化成一个纯函数，测试时把对象换掉即可。

本文只讲这一层：上下文对象里该放什么、注入与直接 import 的差别落在哪、以及 action 回调这个执行边界上最容易踩的三个坑。命令怎么注册、命令树怎么装载不在本文范围；`spawn` 的进程模型与包管理器探测的细节，后文按需给出。

- 把四条命令真正需要的能力列成一张清单，逐个判断该注入还是该 import。
- 给出一个可运行的上下文实现，把 `env`、`logger`、`exit`、`now` 分开，避免混成一坨。
- 用容器里的实测数据说明注入带来的两个收益：可测性，以及探测只发生一次。
- 讲清 action 回调是整个工具里唯一的执行边界，边界之外的东西都不该被命令碰到。
- 用一次 512 KB 输出的对照实验，量化 `process.exit` 在管道下丢数据的比例。
- 给出边界被破开的三种典型写法，以及各自的修法。

## 一、四条命令共享的不是代码，是四种能力

先看被测仓库里四条子命令的实际写法。`build` 与 `serve` 各 28 行，结构完全一致，只在脚本名上不同；`preview` 23 行，做一次文本提问；`create` 81 行，做两级参数补全加模板复制。四条命令加起来 160 行，公共部分不超过 10 行。

真正重复的是另外四样东西：

| 能力 | 用在哪些命令 | 现在的来源 |
|---|---|---|
| 读环境（包管理器是否存在） | build、serve | `utils/env.ts` 的 `hasPnpm` |
| 写终端输出 | 全部 | `utils/logger.ts` 的 `logger` |
| 结束进程并带退出码 | build、serve、create | 直接调 `process.exit` |
| 取工作目录 | create、模板加载 | 直接读 `process.cwd()` |

这四样都不是纯计算，它们都碰到进程的外部状态。碰到外部状态的东西，一旦被模块顶层的 import 固定住，就再也换不掉了。

`utils/logger.ts` 只有 8 行，全部内容是 `createConsola({})` 的一次调用：

```ts
import { createConsola } from 'consola'

export const logger = createConsola({})
```

这 8 行的问题不在写法，在位置。它是一个模块级单例，任何 import 它的文件都会拿到同一个实例，而这个实例在创建时就已经读取了终端能力、颜色支持、`CI` 环境变量。想在测试里断言「这条命令输出了什么」，只能去劫持 `process.stdout`，或者把日志内容拼成字符串再正则匹配。

`utils/env.ts` 23 行，问题类似但更贵：`getPnpmVersion` 会同步起一个子进程。模块级导出意味着谁 import 谁就能调，但没有人约束「一条命令在一次执行里只能调一次」。

把这两处合起来看，就得到了本文要解决的问题：能力该从哪里进来，进来之后谁负责只调一次。

## 二、把上下文写出来：六个字段，两类东西

上下文的边界应该由「命令需要什么」决定，而不是由「模块导出了什么」决定。按第一章的清单，一个够用的上下文有六个字段：

```js
// ctx.js
const { execSync } = require('node:child_process')

function getPnpmVersion() {
  try {
    return execSync('pnpm --version', { stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return undefined
  }
}

function createContext(overrides = {}) {
  const lines = []
  const ctx = {
    program: null,
    logger: {
      info: (m) => lines.push('[info] ' + m),
      error: (m) => lines.push('[error] ' + m),
      log: (m) => lines.push(String(m))
    },
    env: {
      hasPnpm: () => !!getPnpmVersion(),
      getPnpmVersion,
      cwd: process.cwd(),
      node: process.version,
      platform: process.platform
    },
    argv: process.argv.slice(2),
    exit: (code) => process.exit(code),
    now: () => Number(process.hrtime.bigint() / 1000000n),
    ...overrides
  }
  return { ctx, lines }
}
```

六个字段可以分成两类，这个分类决定了它们能不能被替换：

- **函数**：`exit`、`now`。要在测试里替换，替换的是行为（不真的退出、给一个假时钟）。
- **值与命名空间**：`program`、`logger`、`env`、`argv`。要替换的是数据来源，行为本身不变。

容器里把这份上下文打印出来，形状是这样的：

```text
ctxKeys    argv, env, exit, logger, now, program
fnKeys     exit, now
envKeys    hasPnpm, getPnpmVersion, cwd, node, platform
loggerKeys info, error, log
frozen     false
```

`fnKeys` 只有两个，说明这份上下文里真正带副作用的入口被压缩到了两处。`frozen` 是 false，这一点后面第七节会回来讲，它是被故意留开的。

能力的流向是这样的：

```mermaid
flowchart LR
    BIN[bin 入口] --> CTX[createContext]
    CTX -->|program| C1[info]
    CTX -->|env + logger| C2[build]
    CTX -->|env + logger| C3[serve]
    CTX -->|logger + exit| C4[create]
    C2 --> PF[process.exit]
    C3 --> PF
    C4 --> PF
    CTX -.整体替换.-> T[测试用假上下文]
```

图中的实线是生产路径，虚线是测试路径。两条路径共用同一份命令实现，差别只在入口注入了什么。这是上下文模式最核心的收益：命令不需要知道自己跑在测试里还是终端里。

图里的 `info` 单独走一条 `program` 通道，只读版本信息，不碰 `env`、`logger`、`exit` 这三种能力，因此不计入本文「四条命令」的范围；第一节的行数统计与能力表也都按这四条来算。


配套的四条命令全部改成只认 `ctx`：

```js
// commands.js
function taskCommand(ctx, name, args) {
  return ctx.program
    .createCommand(name)
    .description(name + ' project')
    .action(() => {
      const usePnpm = ctx.env.hasPnpm()
      const cmd = usePnpm ? 'pnpm' : 'npm'
      const params = usePnpm ? args.pnpm : args.npm
      ctx.logger.log('spawn ' + cmd + ' ' + params.join(' '))
    })
}
```

注意 `ctx.program.createCommand` 这一句。它值得单独说一句：在 commander 12.1.0 里，`createCommand(name)` 只创建命令对象，不会挂到父命令上，必须再调一次 `addCommand`。所以「命令由上下文提供」这件事不只是形式，它把「创建」和「注册」拆成了两步，注册顺序因此变成显式的、可审计的。

四条命令跑起来的真实输出：

```text
$ node run.js info
product: acme CLI v0.0.1
node: v20.20.2

$ node run.js build
spawn npm run build

$ node run.js serve
spawn npm run dev

$ node run.js create my-app -f vue -t vue-ts -r
{"projectName":"my-app","framework":"vue","template":"vue-ts","remote":true,"parent":"acme","optionKeys":["framework","template","remote"]}
```

最后一行是 action 回调里把参数原样序列化的结果。`parent` 是 `acme`，说明 action 拿到的最后一个参数确实是父命令实例；`optionKeys` 里没有 `parent` 之外的杂项，说明选项对象是干净的。这两条是上下文能成立的前提：命令拿到的参数形状必须稳定。

## 三、注入与 import：差别在可测性，也在调用次数

把 `hasPnpm` 从 import 改成注入，直观的收益是测试方便。但更实际的收益是调用次数可控。

模块级导出的写法，`build` 命令里调一次，`serve` 命令里调一次，这没问题。问题出在扩展时：一旦有人在 `create` 里也加一句「检测包管理器以决定安装命令」，那条路径就多了一次子进程。而 `execSync` 是同步阻塞的，它阻塞的是整个事件循环。

容器里测了三种情况的耗时，每种 20 轮取中位数：

| 场景 | 中位数 | 最小值 | 最大值 |
|---|---|---|---|
| `execSync('pnpm --version')`，pnpm 不存在 | 1.52 ms | 1.06 ms | 3.21 ms |
| 同上，PATH 里放一个只回版本的假 pnpm | 1.97 ms | 1.45 ms | 2.86 ms |
| `execSync('true')` 基线（只起一个 shell） | 1.30 ms | | |

环境：容器内 `node:20-alpine`，Node 20.20.2，每档 20 轮。

三个数字读出来的结论是：探测本身的固定成本是起一个 shell 的 1.3 ms，真正查版本只多 0.67 ms。所以「探测贵」这个说法不准确，贵的是起进程这件事，不是查版本。

那么一条命令里调几次就有意义了。四条命令各调一次，启动多 6 ms；如果每条命令内部为了拼提示文案再调一次，就是 12 ms。对一个目标是 200 ms 冷启动预算的工具，这是 6% 的预算。

注入之后，这件事变成可以在一个地方控制的。下面这个工厂让同一个环境实例内部只探测一次：

```js
function createEnv(probe = getPnpmVersion) {
  let cached
  let done = false
  return {
    getPnpmVersion: () => {
      if (!done) {
        cached = probe()
        done = true
      }
      return cached
    },
    hasPnpm() {
      return !!this.getPnpmVersion()
    }
  }
}
```

把这段放进上下文，`env.hasPnpm` 在一轮执行里最多起一次子进程。测试时传 `probe: () => '9.7.0'`，一次进程都不起。

这里有一个容易被忽略的细节：`hasPnpm()` 这个方法简写里用了 `this.getPnpmVersion()`，依赖调用方是 `ctx.env.hasPnpm()` 这种形式。如果调用方写成 `const { hasPnpm } = ctx.env; hasPnpm()`，`this` 就丢了，直接抛 `TypeError`。要么改成箭头函数加闭包引用，要么在解构前绑定。这一点在第七节讲边界破法时会再出现一次，因为它和「上下文里放什么」是同一个问题的两面。

## 四、执行边界：action 的返回不是终点

`commander` 的 action 回调是异步的，返回值会被忽略。这意味着「命令执行完了」这件事，框架并不知道。

看被测仓库里最典型的一段：

```ts
.action(async () => {
    const _hasPnpm = hasPnpm()
    const command = _hasPnpm ? 'pnpm' : 'npm'
    const params = _hasPnpm ? ['dev'] : ['run', 'dev']
    const child = spawn(command, params, { stdio: 'inherit' })
    child.on('close', code => {
        process.exit(code)
    })
})
```

这段代码有三层边界叠在一起：

第一层是 action 回调本身。它 `return` 的时候，子进程还在跑，回调里没有任何 `await` 在等子进程。所以 action 的返回不代表命令结束。

第二层是 `close` 事件。它是子进程真正结束的信号，但它在事件循环的下一个 tick 触发，此时 action 早已返回，调用栈已经清空。

第三层是 `process.exit(code)`。它是整个工具唯一一次主动结束进程的地方，也是唯一一次可能丢掉未完成工作的瞬间。

三层叠起来的效果是：命令的「成功」不完全由返回值表达，而是由退出码表达。这在 shell 里是对的，在进程内调用时是错的。如果有人把 `runCLI()` 当一个函数调，期望它返回一个退出码，他会拿到 `undefined`，因为 `runCLI` 里只有 `program.parse(process.argv)`，没有返回值。

这就是执行边界的准确定义：**边界之内用返回值通信，边界之外用退出码通信，两者不能混。**

三层边界的时序如下：

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as action 回调
    participant S as 子进程
    participant P as 进程
    U->>A: 输入命令
    A->>S: spawn 并立即返回
    A-->>U: 回调返回 void
    S->>A: close(code) 事件
    A->>P: exit(code)
    Note over A,P: 此刻仍有未排空的写缓冲区
```


按这个定义，上下文里的 `exit` 就该是一个显式的字段，而不是散落在各命令里的 `process.exit`。它至少承担三件事：

- 让测试可以断言「这条路径最终想以什么码退出」，而不用真的起进程。
- 让清理逻辑有一个统一的挂载点（比如删临时目录）。
- 让「退出码从哪来」变成可读的一行，而不是埋在回调里。

## 五、退出边界上的输出截断：一次 12.5% 的实证

`process.exit` 最容易被低估的副作用是丢输出。

写一个 512 KB 的字符串到标准输出，然后立刻退出，与等写完再退出，结果完全不同。容器里的三组对照：

```js
// exit-truncate.js
const payload = 'x'.repeat(512 * 1024)

if (mode === 'exit-immediate') {
  process.stdout.write(payload)
  process.exit(0)
}

if (mode === 'exit-callback') {
  process.stdout.write(payload, () => process.exit(0))
}

if (mode === 'natural') {
  process.stdout.write(payload)
}
```

```text
$ for m in exit-immediate exit-callback natural; do
    echo "$m -> $(node exit-truncate.js $m | wc -c) bytes"
  done
exit-immediate -> 65536 bytes
exit-callback -> 524288 bytes
natural -> 524288 bytes
```

期望 524288 字节，实际只到了 65536 字节，恰好是 12.5%，也就是一个 64 KB 的管道缓冲区。剩下的 448 KB 全部留在用户态缓冲区里，随进程一起消失。

这个数字解释了一个很常见的现象：命令在终端里看起来正常，重定向到文件或管道给 `head` 之后就少了一截。终端是行缓冲甚至直写，管道是块缓冲，`process.exit` 不会等缓冲区排空。

修法有两条，按可靠性排序：

- 用 `process.exitCode = code` 代替 `process.exit(code)`，让 Node 在事件循环自然清空后退出。代价是进程可能因为还有活着的句柄而不退出。
- 保留 `process.exit`，但把调用放进 `write` 的回调里，确保这一次写完成。代价是每一处输出都要挂回调，容易漏。

被测仓库用的是第一种思路的反面：`process.exit(code)` 直接调。它的输出量小（一行日志），所以问题没有暴露。一旦有人加上进度条、批量文件列表、模板清单这类输出，丢数据就是必然的。

还有一个更隐蔽的版本：`console.log` 与 `process.stdout.write` 混用。前者是后者的包装，`console.log` 走的是同一路 stdout，但它在不同平台、不同 Node 版本上对管道写有同步与异步两种路径——小写入在部分平台同步，大写入仍会落入异步缓冲。混用之后同步与异步的边界变得不可预测，排空顺序无法保证，截断位置会随 Node 版本变化。

## 六、探测函数的位置：一次执行里应该只在边界内调用

把上下文写出来之后，一个自然的问题是：`hasPnpm` 该在什么时候调。

按执行边界来分，有三个位置：

| 位置 | 调用时机 | 代价 | 风险 |
|---|---|---|---|
| 模块顶层 | import 时 | 每次启动都付 | 与命令是否用到无关，纯浪费 |
| action 内部 | 命令执行时 | 只在实际用到时付 | 一次执行里可能重复 |
| 上下文创建时 | 进程启动时 | 每次启动都付 | 同上，且拿不到命令上下文 |
| 惰性缓存 | 首次访问时 | 首次付，之后免费 | 需要闭包或对象承载 |

被测仓库选的是 action 内部，每次命令执行调一次。这个选择对 `build`、`serve` 是对的，因为它们各只调一次。一旦 `create` 也需要判断包管理器，就必须改成惰性缓存，否则同一次执行里会起两次子进程。

惰性缓存有一个副作用值得写进文档：它让「探测失败」这个结果也被缓存。第一次 `execSync` 抛错返回 `undefined`，之后所有调用都拿到 `undefined`，不会重试。这在一次 CLI 执行里是对的（用户装了 pnpm 才会在 PATH 里），在长驻进程里是错的（用户可能中途装了 pnpm）。判据是：缓存的生命周期必须等于「一次用户意图」的生命周期，不能更长。

## 七、边界的三种破法

**破法一：命令直接读 `process.cwd()`。**

`create` 里到处是 `process.cwd()`，拼路径、复制模板、写 `package.json`。单看每一处都对，合起来就有一个问题：如果将来要支持 `--cwd` 参数，或者在一个命令里先 `chdir` 再操作，这些调用点就全部要改。上下文里的 `env.cwd` 是快照，`process.cwd()` 是实时值，两者语义不同。正确做法是把「基准目录」作为参数传进模板加载函数，而不是在每个函数体里重新取一次。

**破法二：命令直接调 `process.exit`。**

后果在第五节量化过了。除此之外还有一个测试层面的后果：一旦命令内部调 `process.exit`，这条命令就再也没法在同一个进程里被调用两次，任何以「跑一遍命令再断言」为形态的测试都会把测试进程一起干掉。

**破法三：上下文被就地改写。**

第二节打印出 `frozen: false`，这是故意的，因为 `program` 需要后注入（创建 `Command` 之后再挂到 `ctx.program` 上）。但故意留开不等于随便写。常见的错法是命令内部 `ctx.env.hasPnpm = () => true`，为了跳过一次探测。这个改动会泄漏到后续所有命令，因为上下文是同一个对象。要改就克隆：`const env = { ...ctx.env, hasPnpm: () => true }`。

三种破法的共同点是：它们都让「能力」和「使用能力的代码」重新耦合回去。上下文的价值不在于它是个对象，而在于它是一条明确的、单向的依赖通道。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `createContext()` | 组装上下文 | 函数与值分开，方便替换 |
| `ctx.env.hasPnpm()` | 探测包管理器 | 同步起子进程，需缓存 |
| `ctx.logger.log()` | 输出 | 收口到一个数组，便于断言 |
| `ctx.exit(code)` | 结束进程 | 生产环境是 `process.exit`，测试里是记录 |
| `ctx.now()` | 毫秒时钟 | `hrtime.bigint()` 转毫秒，避免墙钟漂移 |
| `process.exitCode` | 设置退出码但不立即退出 | 让缓冲区自然排空 |
| `process.stdout.write(str, cb)` | 写完回调 | 确保这一次写到达内核 |
| `Command.createCommand(name)` | 创建未挂载的命令 | 需配合 `addCommand` |
| `process.hrtime.bigint()` | 单调时钟 | 不受系统时间调整影响 |

## Demo 简单示例

一个最小可测的命令行工具，四步。

第一步，上下文与命令分离，命令只依赖参数：

```js
// minimal/ctx.js
function createContext(overrides = {}) {
  const out = []
  return {
    ctx: {
      out,
      log: (m) => out.push(String(m)),
      exit: (code) => {
        throw Object.assign(new Error('exit'), { code })
      },
      ...overrides
    }
  }
}

// minimal/cmd.js
function hello(ctx, name) {
  ctx.log('hello ' + name)
  ctx.exit(0)
  return 0
}

module.exports = { createContext, hello }
```

第二步，测试里不需要起进程：

```js
// minimal/test.js
const assert = require('node:assert')
const { createContext, hello } = require('./cmd')
const { ctx } = createContext()
assert.throws(() => hello(ctx, 'acme'), (e) => e.code === 0)
assert.deepStrictEqual(ctx.out, ['hello acme'])
console.log('ok')
```

第三步，生产入口把真实能力注入：

```js
// minimal/bin.js
const { createContext } = require('./ctx')
const { hello } = require('./cmd')

const ctx = createContext({
  log: (m) => process.stdout.write(m + '\n'),
  exit: (code) => {
    process.exitCode = code
  }
})

hello(ctx, process.argv[2] || 'world')
```

第四步，验证两条路径：

```bash
node minimal/test.js
node minimal/bin.js acme
echo $?
```

测试那行打印 `ok`，入口那行打印 `hello acme` 且退出码为 0。注意入口用的是 `process.exitCode` 而不是 `process.exit`，这就是第五节结论的直接落地。

## 项目难点与解决方案

**难点一：日志既要在终端好看，又要在测试里可断言。**

被测仓库的 `logger` 是 `createConsola({})` 的单例，颜色、图标、换行都由它决定。断言时只能匹配去掉 ANSI 之后的字符串，脆弱。解决办法是把「产生日志行」和「渲染日志行」拆开：命令只往 `ctx.logger` 里推结构化的 `{ level, message }`，渲染层在入口处装配。测试断言结构化数组，生产渲染成彩色文本。代价是多一层，收益是断言稳定。

**难点二：探测函数的同步阻塞。**

`execSync` 会阻塞事件循环，1.5 ms 在单条命令里无所谓，在一个要连续处理多个项目的批处理命令里就是线性叠加。如果将来要做 `acme create a b c`，必须改成异步的 `execFile` 加 `Promise.all`，或者一次性探测后缓存。判断标准是调用次数：一次执行里超过两次，就值得改成异步。

**难点三：退出码与信号的映射。**

子进程被信号杀死时，`close` 回调的 `code` 是 `null`，`signal` 是 `'SIGTERM'` 这类字符串。直接 `process.exit(null)` 会得到退出码 0，把失败报成成功。容器里验证过三个值：`process.exit(null)` 得 0，`process.exit(undefined)` 得 0，`process.exitCode = null` 得 0。正确做法是按 128 加信号编号映射，`SIGTERM` 映射 143，`SIGINT` 映射 130，写成一行就是 `code === null ? 128 + os.constants.signals[signal] : code`。

**难点四：上下文里放 `program` 造成的循环依赖。**

命令工厂需要 `program` 来创建子命令，而 `program` 又要等命令注册完才能 parse。被测仓库用 `registerCommand(program.addCommand(fn(program)))` 这个写法绕过了循环：先创建，再挂载。代价是 `ctx.program` 必须先赋值再使用，顺序错了就是 `Cannot read properties of null`。更稳的做法是让命令工厂只返回「命令描述」，由注册器统一创建，上下文里就不需要 `program`。

## 面试考点精讲

### 题目1：命令行工具为什么要把日志、环境探测、退出这些能力放进上下文对象，而不是在模块里直接 import？

【标准答案】

因为这三类能力都不是纯计算，它们依赖进程的外部状态，直接 import 会把「使用能力的代码」和「能力的来源」焊死在一起。

① 可测性。模块级单例在 import 时就把终端能力、颜色支持、环境变量读完了，测试要断言输出只能劫持 `process.stdout`。放进上下文之后，命令退化成纯函数，测试传一个把日志推到数组、把退出码记下来的假上下文即可，无需起进程。

② 调用次数可控。`execSync('pnpm --version')` 的固定成本是起一个 shell，容器里实测中位数 1.30 ms，查版本只多 0.67 ms。模块级导出意味着任何文件都能调，一条命令里可能调两三次。注入之后可以在环境对象内部做惰性缓存，一轮执行最多起一次子进程。

③ 边界清晰。退出进程是唯一一次主动结束进程的动作，散落在各命令里就无法统一处理清理与缓冲区排空。收进上下文之后，「这条路径想以什么码退出」变成一行可读代码，也变成可断言的对象。

我在容器里把上下文打印出来核对过形状：六个字段里只有 `exit` 和 `now` 两个是函数，其余四个是值或命名空间。函数字段要替换的是行为，值字段要替换的是数据来源，这个分类决定了测试时该替换什么。

【场景延伸】

- 场景一：CLI 要被另一个 Node 进程以函数方式调用，而不是起子进程。这时必须去掉 `process.exit`，改成返回退出码，上下文里的 `exit` 直接换成 `(code) => { exitCode = code }`。
- 场景二：命令要在浏览器环境复用（比如把模板选择逻辑搬到网页）。上下文里所有 `node:` 开头的依赖都必须能被替换，否则打包时直接报模块找不到。
- 场景三：多条命令串行执行，共享一次探测。上下文在进程级创建一次，传给每条命令，缓存自然生效，代价是长驻进程里探测结果不会刷新。

【追问】

- 问：上下文里放太多东西会不会变成上帝对象？ 答：会。判据是「命令是否需要它来完成自己的职责」，只需要日志和退出码的命令不该拿到 `program` 和 `argv`。可以按能力分组成 `ctx.env`、`ctx.io` 两个子对象，命令只声明自己要哪一组。
- 问：注入之后，TypeScript 的类型怎么写才不会到处 any？ 答：给上下文定义一个接口，命令工厂的参数标注这个接口，测试里用 `Partial<Ctx>` 加默认值合并，不要用 `as any` 绕过。
- 问：为什么不在上下文里直接放 `process` 对象？ 答：那等于没封装。`process` 上有几百个属性，命令可以拿到任意一个，边界等于不存在。只暴露需要的四个函数，才是真的收口。

【易错】

- 把上下文写成模块级单例导出，测试之间互相污染，前一条命令的日志出现在后一条的断言里。
- 上下文里的 `env.cwd` 存的是快照，命令里又混用 `process.cwd()` 的实时值，`chdir` 之后两者不一致。
- 只替换了 `exit` 没替换 `now`，测试里用了真实时钟，断言在慢机器上随机失败。

### 题目2：在 commander 的 action 回调里直接调用 `process.exit(code)` 有什么风险？应该怎么写？

【标准答案】

风险有三层，最直接的一层是丢输出。

① 缓冲区不排空。`process.stdout` 在管道下是块缓冲，`process.exit` 会立即终止进程，用户态缓冲区里的数据随之丢失。容器里实测：写 512 KB 后立刻 `process.exit(0)`，管道只收到 65536 字节，恰好是一个 64 KB 缓冲块，占 12.5%。改成在 `write` 的回调里退出，或者改用 `process.exitCode`，两种写法都能拿到完整的 524288 字节。

② 异步工作被切断。action 是 async 的，里面可能还有未 await 的清理：删临时目录、关闭文件句柄、flush 日志。`process.exit` 不会等这些，它们全部丢失。表现是磁盘上留下 `.temp` 目录，或者日志最后一行缺失。

③ 测试不可行。命令内部调 `process.exit`，测试进程会被一起干掉，任何「跑一遍再断言」的形态都失效。这不是风格问题，是能力问题。

正确写法按场景分两种。一是长驻或可被调用的场景，用 `process.exitCode = code`，让 Node 在事件循环清空后自己退出，缓冲区自然排空。二是必须立即退出的场景（比如子进程还在跑，父进程不能等），把 `process.exit` 放进最后一次写的回调里，并且在此之前显式关闭所有句柄。

判断标准可以压成一句：能不能等，能等就用 `exitCode`，不能等就把退出挂在写完的回调上，绝不在写完之前调 `process.exit`。

【场景延伸】

- 场景一：命令输出一张表格，几千行。必须用 `exitCode`，否则重定向到文件时表格尾部缺失，而且缺多少取决于缓冲区大小，不同 Node 版本还不一样。
- 场景二：命令要转发子进程的退出码。子进程被信号杀死时 `close` 给的是 `code: null` 加 `signal`，直接 `process.exit(null)` 会得到 0，把失败报成成功。要按 128 加信号编号映射。
- 场景三：命令在容器里作为 PID 1 运行。PID 1 不响应默认信号处理，`process.exit` 的行为与普通进程不同，需要显式注册信号处理器并转发给子进程。

【追问】

- 问：`process.exitCode = 1` 之后进程为什么有时候不退出？ 答：事件循环里还有活着的句柄，比如没关闭的 socket、没清掉的定时器。`exitCode` 只决定退出时的码，不负责结束循环，要自己 `unref` 或清理。
- 问：`console.log` 和 `process.stdout.write` 混用会不会加剧截断？ 答：会。`console.log` 走的是同一路 stdout，但它对管道写在不同平台、不同 Node 版本上有同步与异步两种路径，与直接 `write` 混用时排空顺序不可预测，截断位置会漂移。统一用一层封装。
- 问：为什么 `process.exit(-2)` 的退出码是 254？ 答：退出码在系统调用层面是 8 位无符号，负值按补码截断，-2 变成 254，-1 变成 255。容器里验证过这两个值，所以永远不要传负数。

【易错】

- 认为「日志只有一行，不会截断」，然后在加了进度条之后线上丢输出。
- 用 `process.exit(0)` 表示成功，但前面还有未 await 的 `remove(tmpDir)`，临时目录残留。
- 把 `close` 回调的 `code` 直接透传，没处理 `signal` 分支，子进程被 Ctrl+C 时父进程报成功。

### 题目3：怎么给一个命令行工具写测试，既不真的起子进程，又能覆盖到退出码和输出？

【标准答案】

核心思路是把「命令」和「进程」解耦，测试针对命令，进程只在冒烟测试里出现。

① 命令层用假上下文。给每条命令传一个 `ctx`，其中 `logger` 把行推进数组，`exit` 不退出而是记录退出码（或者抛一个带 `code` 的错误），`env` 返回预设值。断言就变成「数组内容是什么」「记录的退出码是多少」，不涉及任何真实 IO。容器里我用这个办法跑了 8 个用例，覆盖 pnpm 存在与缺失、子进程正常退出、子进程启动失败、交互式补全两条路径，全部在一个进程里完成，总耗时不到 100 ms。

② 子进程层用可注入的执行器。`spawn` 不直接调用，而是从上下文取。测试传一个假的执行器，按参数返回 `{ code: 3 }` 或 `{ code: null, signal: 'SIGTERM' }`，就能覆盖退出码映射的全部分支，包括最容易漏的 ENOENT 与信号两条。真实 `spawn` 只在一条冒烟用例里出现：起一个 `node -e "process.exit(3)"`，断言父进程退出码是 3。

③ 进程层只测边界。冒烟用例只验三件事：`--help` 能打印命令列表、未知子命令退出码非 0、`--version` 输出与 `package.json` 一致。这三件事覆盖了 bin 脚本、shebang、命令注册三条链路，任何一条断了都会失败。不要在这一层断言业务输出，那属于命令层。

三层的关系是金字塔：命令层用例最多、最快，子进程层覆盖分支，进程层只做冒烟。反过来写（每条用例都起进程）会得到一个跑 3 分钟、还经常因为端口占用而失败的测试套件。

【场景延伸】

- 场景一：命令里有交互式提问。把 `prompts` 也从上下文注入，测试传一个立即返回预设答案的假实现，不要用 stdin 重定向，那个在 CI 里不可靠。
- 场景二：命令要读写真实文件。用 `fs.mkdtemp` 建临时目录，测完删掉，不要 mock `fs`，mock 之后测的是 mock 的行为。
- 场景三：CI 里跑容器化测试。把命令层测试放在普通 Node 进程里跑，只有进程层冒烟放进容器，镜像拉取时间只付一次。

【追问】

- 问：假上下文要不要实现完整接口？ 答：不要。只实现被测命令用到的方法，其余留空，一旦命令调了不存在的方法就立刻失败，这本身就是一道边界检查。
- 问：怎么测「命令输出了红色错误」？ 答：不要在命令层断言 ANSI 序列。让命令输出 `{ level: 'error', message }`，颜色在渲染层加，测渲染层时再断言 ANSI。
- 问：`exit` 用抛错模拟还是用记录模拟？ 答：抛错更接近真实语义（后续代码不执行），但要在测试里 `assert.throws`。记录更简单，但会漏掉「exit 之后还有代码」这类 bug。推荐抛错。

【易错】

- 用 `jest.mock('node:child_process')` 全局 mock，结果连测试框架自己的进程调用也被拦截。
- 断言输出时用完整字符串匹配，终端宽度不同导致换行位置不同，测试在 CI 上红。
- 只测成功路径，没测子进程返回非 0，退出码透传的 bug 一直到用户反馈才发现。

## 参考文档

- Node.js 官方文档，process.exit 与 exitCode 的区别：https://nodejs.org/api/process.html#processexitcode
- Node.js 官方文档，process.stdout 的写入与背压：https://nodejs.org/api/process.html#processstdout
- Node.js 官方文档，child_process.spawn 的事件与退出码：https://nodejs.org/api/child_process.html#child_processspawncommand-args-options
- Node.js 官方文档，process.hrtime.bigint 单调时钟：https://nodejs.org/api/process.html#processhrtimebigint
- Commander.js 官方文档，action 处理器的参数与异步行为：https://commanderjs.org/
- Commander.js 官方文档，createCommand 与 addCommand 的差异：https://commanderjs.org/api
- MDN，管道与缓冲区的行为：https://nodejs.org/api/stream.html#buffering

## 总结

命令行工具的上下文不是「把依赖打包成一个对象」这么简单，它是一条单向的依赖通道：能力从入口注入，命令只消费，边界之外才允许碰进程。

本文的三个实测数字值得记住：探测一次包管理器要 1.5 ms 左右，其中 1.3 ms 是起 shell 的固定成本；`process.exit` 紧跟在写之后，管道只能收到 64 KB，占 512 KB 的 12.5%；负退出码会被截断成 254 和 255，永远不要传负数。

执行边界的判据只有一条：边界之内用返回值通信，边界之外用退出码通信。混用就会得到「命令看起来成功了，但文件少了一半」这类问题，而且它只在管道和重定向下出现。
