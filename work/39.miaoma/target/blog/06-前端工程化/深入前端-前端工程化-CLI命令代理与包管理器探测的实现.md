# 深入前端: 前端工程化-CLI命令代理与包管理器探测的实现

> 脚手架不该自己实现构建，而应该把 `build`、`serve` 代理给项目本地的构建工具。这篇读 `dev-cli` 里 `commands/base/build.ts`、`utils/env.ts` 的真实实现，讲清 `spawn` 的进程模型、`hasPnpm` 的探测代价、以及为什么 `stdio: 'inherit'` 不是可选项。

## 纲要

- 问题背景：脚手架为什么不能自己构建
- 架构位置：命令层、能力层、探测层的三段分工
- 命令代理的实现
  - `createCommand` 与 `registerCommand` 的注册约定
  - `spawn` 的参数选择与 `stdio` 语义
  - 退出码透传与 `process.exit`
- 包管理器探测
  - `hasPnpm` 的 `execSync` 实现
  - 探测失败的降级路径
- 设计思路：为什么不直接调 API
- 坑位：Windows 下的可执行文件解析
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：脚手架为什么不能自己构建

一个自然的想法是：既然脚手架管创建项目，那构建也一并管掉，在 CLI 里直接 `require('vite')` 调 `build()`。

这个思路在技术上可行，但会带来三个问题：

- **版本锁定**。CLI 里内置的 Vite 版本与项目里装的 Vite 版本会打架。项目升级了 Vite，CLI 没升级，构建行为就与项目配置不匹配。
- **依赖膨胀**。把 Vite、Rollup、esbuild 全打进 CLI 包，安装体积从几百 KB 涨到几十 MB，且大部分用户用不到。
- **配置双份**。项目已经有 `vite.config.ts`，CLI 再维护一套自己的配置解析，必然出现两份真相。

`dev-cli` 的选择是只做代理：CLI 负责「判断用哪个包管理器、拼出对应命令、把参数原样透传、把退出码还给 shell」，构建本身的执行权完全交给项目本地的工具。

## 架构位置：命令层、能力层、探测层的三段分工

```mermaid
flowchart TB
    A[cli.ts 入口] --> B[registerCommand 注册]
    B --> C[commands/base/create.ts]
    B --> D[commands/base/build.ts]
    B --> E[commands/base/serve.ts]
    B --> F[commands/base/preview.ts]
    D --> G[utils/env.ts hasPnpm]
    E --> G
    C --> H[utils/loadTemplate.ts]
    C --> I[utils/validateGivenFramework.ts]
    C --> J[utils/validateGivenTemplate.ts]
    C --> K[constants/templates.ts]
    G --> L[node:child_process execSync]
    D --> M[node:child_process spawn]
```

三段职责很清楚：

- **命令层** `commands/base/*`：声明 CLI 子命令、解析参数、编排流程。`build`、`serve` 是纯转发，`preview` 含一次文本提问，`create` 是完整业务流程。
- **能力层** `utils/*`：被命令层复用的纯函数，`loadTemplate` 负责模板落地，`validateGivenFramework` 与 `validateGivenTemplate` 负责入参校验。
- **探测层** `utils/env.ts`：只回答一个问题「这台机器上有没有 pnpm」。

这种分法的收益是命令层可以极薄。`build.ts` 全文不到 30 行，因为它不需要知道构建细节，只需要知道「怎么把命令拼对」。

## 命令代理的实现

### `createCommand` 与 `registerCommand` 的注册约定

`registerCommand` 是整个命令体系的注册入口：

```typescript
type Fn = (p: Command) => Command

export const registerCommand = (fn: Fn) => {
  program.addCommand(fn(program))
}
```

约定是：每个命令模块导出一个函数，接收父级 `program`，返回一个新命令。`registerCommand` 负责把它挂上去。这样命令模块之间零耦合，新增命令只需要加一个文件加一行注册。

`build.ts` 就是按这个约定写的：

```typescript
export const build = (program: Command) =>
  program
    .createCommand('build')
    .description('build project')
    .action(async () => {
      const _hasPnpm = hasPnpm()
      const command = _hasPnpm ? 'pnpm' : 'npm'
      const params = _hasPnpm ? ['build'] : ['run', 'build']

      const child = spawn(command, params, { stdio: 'inherit' })

      child.on('close', (code) => {
        process.exit(code)
      })
    })
```

### `spawn` 的参数选择与 `stdio` 语义

两个细节决定了这段代码能不能用。

**第一，`pnpm build` 与 `npm run build` 的参数不同**。pnpm 支持把脚本名当子命令直接跑（`pnpm build` 等价于 `pnpm run build`），npm 没有 `npm build` 这个脚本快捷方式（v7 起连旧的内部 plumbing 命令也移除了），直接 `npm build` 会报 `Unknown command: "build"` 并以 1 退出，所以必须写 `npm run build`。因此 `params` 要按包管理器分支。

**第二，`stdio: 'inherit'`**。默认值是 `'pipe'`，子进程的输出会被父进程接住，不直接显示。构建工具的输出（进度条、警告、错误堆栈）全部依赖 TTY 特性，走管道会退化成纯文本甚至完全不刷新。`'inherit'` 让子进程直接复用父进程的 stdin/stdout/stderr，等于把终端让给构建工具。

代价是父进程拿不到输出内容做二次处理。如果要做日志收集，就得用 `'pipe'` 再手动 `pipe` 到 `process.stdout`，同时牺牲 TTY 特性。这是一个明确的取舍，代理场景下 `'inherit'` 是正确选择。

### 退出码透传与 `process.exit`

```typescript
child.on('close', (code) => {
  process.exit(code)
})
```

`close` 事件在子进程的 stdio 全部关闭后触发，`code` 是子进程的退出码。把它直接作为 CLI 的退出码，是为了让 CI 能正确判断构建成败：`npm run build && npm run deploy` 这种串联，靠的就是退出码非零即中断。

如果漏掉这一步，CLI 自身会以 0 退出，CI 会把失败的构建当成成功，继续执行部署。这类事故排查起来非常费时，因为日志里明明有错误，流水线却是绿的。

## 包管理器探测

### `hasPnpm` 的 `execSync` 实现

```typescript
export function hasPnpm() {
  return !!getPnpmVersion()
}

export function getPnpmVersion() {
  let _pnpmVersion
  try {
    _pnpmVersion = execSync('pnpm --version', {
      stdio: ['pipe', 'pipe', 'ignore'],
    }).toString()
  } catch {
    _pnpmVersion = undefined
  }
  return _pnpmVersion
}
```

三层设计值得逐条说：

- **`execSync` 而不是 `spawn`**：探测是一个同步的一次性动作，命令层拿到结果立刻决定分支，用同步 API 可以让调用方少一层 `await`，代码更直。
- **`stdio` 第三项 `'ignore'`**：`pnpm --version` 在未安装时会往 stderr 写 `command not found`，这段文字对用户没意义。把 stderr 丢弃，避免污染 CLI 输出。
- **`try/catch` 返回 `undefined`**：`execSync` 在命令不存在时抛异常，捕获后降级为 `undefined`，`hasPnpm()` 再转成布尔值。调用方拿到的是干净的 `true/false`，不需要处理异常。

### 探测失败的降级路径

探测失败等价于「没有 pnpm」，于是走 npm 分支。这条降级路径是必须的：CLI 安装在不熟悉的机器上时，不能假设包管理器一定存在。

但这里有个隐含假设：npm 一定存在。严格来说应该再探测一次 npm，或者直接 `process.exit(1)` 并提示用户安装。真实项目里 npm 随 Node 一起装，这个假设成立的概率很高。

## 设计思路：为什么不直接调 API

回到开头那个问题，为什么不 `import { build } from 'vite'`。

`dev-cli` 的定位是「项目脚手架」，不是「构建工具封装」。它的用户是刚创建完项目的开发者，此时项目里已经有 `vite.config.ts` 和 `package.json` 的 `scripts`。再让 CLI 维护一份配置解析，就会出现「CLI 的 build 与 npm run build 行为不一致」的问题，而这种不一致极难排查。

代理方案把这个责任还给项目本身：

- 项目改 `vite.config.ts`，`cli build` 自动跟随，因为最终执行的是项目本地的 vite。
- 项目切到 Rspack，`cli build` 也能用，因为它只是跑 `pnpm build`。
- CLI 不需要随构建工具升级而发版。

代价是 CLI 失去了对构建过程的控制：拿不到构建统计、做不了产物分析、无法注入自定义插件。这是有意的取舍，把 CLI 的职责收敛到「创建 + 转发」。

## 坑位：Windows 下的可执行文件解析

`spawn('pnpm', ...)` 在 Windows 上会失败，因为 `pnpm` 实际是 `pnpm.cmd`，`spawn` 默认不经过 shell，找不到 `.cmd`。三种解法：

```typescript
// 方案一：开启 shell，让 cmd.exe 解析
spawn('pnpm', ['build'], { stdio: 'inherit', shell: true });

// 方案二：显式补后缀
spawn(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['build'], { stdio: 'inherit' });

// 方案三：用 cross-spawn 统一处理
import crossSpawn from 'cross-spawn';
crossSpawn('pnpm', ['build'], { stdio: 'inherit' });
```

`shell: true` 最省事，但它把参数拼接交给 shell，路径里有空格或特殊字符时需要额外转义，存在注入风险。`cross-spawn` 在内部做了平台分支与转义处理，是跨平台 CLI 的常见选择。

`execSync('pnpm --version')` 不受这个问题影响，因为它在内部默认走 shell。

## API 速览

| API | 所属模块 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `createCommand` | `commander` | `(name: string) => Command` | 创建子命令 | 只创建、不挂载，需 `addCommand` 才进命令树 |
| `.arguments` | `commander` | `(decl: string) => Command` | 声明位置参数 | `'<required>'` 与 `'[optional]'` |
| `.option` | `commander` | `(flags, desc) => Command` | 声明选项 | `-f, --framework <v>` |
| `.action` | `commander` | `(fn) => Command` | 绑定执行逻辑 | 参数按声明顺序注入 |
| `spawn` | `node:child_process` | `(cmd, args, opts) => ChildProcess` | 启动子进程 | 不走 shell，Win 需处理 `.cmd` |
| `stdio: 'inherit'` | 同上 | `string \| array` | 复用父进程 stdio | 保留 TTY 特性 |
| `child.on('close')` | 同上 | `(code) => void` | 监听退出 | stdio 全关后才触发 |
| `execSync` | `node:child_process` | `(cmd, opts) => Buffer` | 同步执行并取输出 | 内部走 shell |
| `process.exit` | Node 全局 | `(code?: number) => never` | 立即退出 | 会跳过未完成的异步写 |

## Demo 简单示例

一个带降级与错误提示的代理实现：

```typescript
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';

type Pm = 'pnpm' | 'npm' | 'yarn';

function detectPm(): Pm {
  const probes: Array<[Pm, string]> = [
    ['pnpm', 'pnpm --version'],
    ['yarn', 'yarn --version'],
  ];
  for (const [name, cmd] of probes) {
    try {
      execSync(cmd, { stdio: ['pipe', 'pipe', 'ignore'] });
      return name;
    } catch {
      continue;
    }
  }
  return 'npm';
}

function runScript(script: string) {
  const pm = detectPm();
  const cmd = process.platform === 'win32' ? `${pm}.cmd` : pm;
  const args = pm === 'npm' ? ['run', script] : [script];

  const child = spawn(cmd, args, { stdio: 'inherit' });

  child.on('error', (err) => {
    console.error(`failed to start ${pm}:`, err.message);
    process.exit(1);
  });

  child.on('close', (code, signal) => {
    if (signal) {
      console.error(`terminated by signal ${signal}`);
      process.exit(1);
    }
    process.exit(code ?? 1);
  });
}

runScript('build');
```

相比原始实现多了两处：`child.on('error')` 捕获启动失败（ENOENT 时 `error` 先于 `close` 触发，`close` 的 `code` 是 -2，只监听 `close` 会把 -2 透传成 254，不给可读提示），以及 `signal` 分支处理被 `SIGINT` 打断的情况。生产级 CLI 这两处都不能省。

## 项目难点与解决方案

**难点：CI 里构建失败但流水线显示成功。**

根因是退出码没透传。CLI 执行完子进程后自己正常退出，shell 拿到 0。修法就是 `child.on('close', code => process.exit(code))`，并额外处理 `code` 为 `null`（被信号终止）的情况。

**难点：Windows 上 `spawn('pnpm')` 报 ENOENT。**

`spawn` 不经过 shell，无法解析 `.cmd`。用 `cross-spawn` 或显式补后缀。注意 `execSync` 不受影响，两者行为不同容易误判。

**难点：构建进度条在 CLI 里变成一堆乱码。**

`stdio: 'pipe'` 让子进程认为输出不是 TTY，进度条库会退化成按行输出或直接不输出。改成 `'inherit'`。

**难点：探测包管理器拖慢启动。**

`execSync` 是同步阻塞的，`pnpm --version` 的耗时取决于平台：Linux 容器里实测约 1.5 ms（含起 shell 的基线），Windows 上因 `cmd.exe` 启动与杀软扫描可能到数百毫秒。优化方式是缓存探测结果，或者直接读 `process.env.npm_config_user_agent` 判断（npm 系工具会注入这个变量）。

## 面试考点精讲

### 题目1：脚手架为什么不直接 import 构建工具

**【标准答案】**

> 因为一旦把 Vite 这类构建工具打进 CLI，版本和配置就都出现了两份真相，而构建的执行权本来就该留给项目本地那一份。

① **版本打架**：CLI 内置的 Vite 版本和项目 `package.json` 里装的版本可以不一致，项目升级了构建工具而 CLI 没跟着发版，同一份配置在两边跑出的产物就不一样，这类差异极难定位。
② **安装膨胀**：把 Rollup、esbuild、Vite 全塞进 CLI，安装体积从几百 KB 变成几十 MB，而绝大多数使用场景只想创建项目，根本用不到构建能力。
③ **配置双份**：项目已经有 `vite.config.ts`，CLI 再维护一套配置解析就必然出现两套解析逻辑，行为差异只在边界场景暴露，排查成本远高于写一行代理命令。
④ **取舍**：代理方案放弃了对构建过程的控制，拿不到产物分析、也注入不了自定义插件；换来的是项目换 Rspack 时 CLI 一行不改照样能用，CLI 也不必跟着构建工具升级而发版。

**【机制串联】**

`cli build` 进入命令层 → `hasPnpm()` 探测包管理器 → 按结果拼出 `pnpm build` 或 `npm run build` → `spawn(command, params, { stdio: 'inherit' })` 把终端让给子进程 → 构建在项目目录里用本地依赖执行 → `close` 事件把子进程退出码透传回 shell。

**【场景延伸】**

- 需要统一团队的构建参数（比如强制开启 sourcemap），走 `vite.config.ts` 或 `npm scripts`，不要做在 CLI 里，否则本地构建和 CI 构建会走两条路径。
- CLI 确实要读构建结果做统计时，可以读产物目录或让构建插件输出 JSON 报告，仍然不引入构建工具本体。
- 同一仓库里有多个技术栈的子项目，代理模式天然适配，每个子项目用自己的 `package.json` 脚本，CLI 只负责转发。

**【追问】**

- 代理模式怎么保证用对了包管理器？答：探测到 pnpm 就走 `pnpm build`，没有就退回 `npm run build`，两条命令在项目根执行，依赖由项目自己声明。
- 如果项目里 `build` 脚本本身包了一层自定义逻辑呢？答：正好，代理的就是这层脚本，CLI 不需要知道里面做了什么，这也是代理比内置 API 更稳的原因。

**【易错】** 说「内置构建工具性能更好，少了进程启动开销」。省下的几百毫秒换来版本与配置双份，工程上不划算，把性能当主论点会被追着问一致性怎么保证。

### 题目2：`stdio: 'inherit'` 和 `'pipe'` 的区别，什么时候必须用前者

**【标准答案】**

> `'inherit'` 让子进程直接复用父进程的 stdin/stdout/stderr 文件描述符，输出直连终端；`'pipe'` 把输出接到父进程的流对象上，必须自己转发，而一旦走管道子进程就检测不到 TTY。

① **文件描述符层面**：`'inherit'` 传的是同一组 fd，子进程写 stdout 就写到当前终端；`'pipe'` 会新建管道，父进程拿到 `child.stdout` 可读流，得手动 `pipe(process.stdout)` 才能看见输出。
② **TTY 语义**：`process.stdout.isTTY` 在管道下为 false，进度条库、颜色检测、交互提示全部退化，表现为进度条变成一行行纯文本或干脆不刷新，构建日志里出现乱码控制符。
③ **必须用 inherit 的场景**：代理 `dev`、`build`、`preview` 这类需要完整终端能力的命令，`vite` 的开发服务器还要接收键盘快捷键（按 `r` 重启、`q` 退出），走管道这些交互直接失效。
④ **取舍**：`'inherit'` 拿不到输出内容，做不了日志采集与关键字告警；要采集只能用 `'pipe'` 并接受 TTY 退化，或者在 `'pipe'` 下手动转发的同时把 `FORCE_COLOR` 之类的环境变量打开做部分补偿。

**【机制串联】**

`spawn(command, params, { stdio: 'inherit' })` → 子进程继承父进程 fd → 构建工具检测到 `isTTY` 为真 → 启用进度条与颜色 → 输出直接打到用户终端 → 父进程只监听 `close` 拿退出码，不碰输出流。

**【场景延伸】**

- CI 里想让日志带上时间戳或做脱敏，就不能用 `'inherit'`，改用 `'pipe'` 按行处理后写 `process.stdout`，同时接受进度条消失。
- 需要同时保留终端体验和日志落盘，可以让子进程 `'inherit'`，再用 `script`/`tee` 在外层记录，而不是在 Node 里截流。
- 用 `stdin: 'ignore'` 单独关掉交互输入，能避免后台任务里子进程等待输入卡死，但 `dev` 命令不能这么干。

**【追问】**

- `'pipe'` 下怎么保留颜色？答：子进程支持 `FORCE_COLOR=1` 这类环境变量时传进去，颜色是应用层开关，进度条依赖的 `isTTY` 则没法伪造得完全一致。
- `'inherit'` 会不会导致输出串行错乱？答：不会，父子进程写同一终端本来就可能交错，但内容不会被吞，管道模式下反而容易出现父进程没及时读导致的阻塞。

**【易错】** 把两者的差别说成「一个能拿到输出一个拿不到」就完了。真正的关键点是 TTY 语义，交互与进度条失效才是这条题的评分点。

### 题目3：`execSync` 探测包管理器有什么代价

**【标准答案】**

> 代价是同步阻塞事件循环，每次探测都要 fork 一个 shell，冷启动可能吃掉几百毫秒；更省的做法是读 `process.env.npm_config_user_agent`，那串字符串里直接写着当前包管理器和版本。

① **阻塞模型**：`execSync` 会一直等到子进程结束才返回，这期间 Node 主线程什么都不能做，CLI 启动的第一屏就卡在这里，网络慢或 shell 初始化重时延迟更明显。
② **fork 开销**：每次探测都起一个 shell 进程，`pnpm --version` 本身很快，但 `cmd.exe` 或 `sh` 的启动在 Windows 上并不便宜，探测三个包管理器就 fork 三次。
③ **环境变量替代**：npm、yarn、pnpm 注入的 `npm_config_user_agent` 形如 `pnpm/9.1.0 npm/? node/v20.11.0 win32 x64`，解析第一段就能拿到包管理器与版本，零进程开销。
④ **取舍**：环境变量在用户直接 `node cli.js` 或某些 IDE 集成终端里可能不存在，所以正确写法是「先读环境变量，读不到再降级到 `execSync` 探测」，并且把探测结果缓存在模块作用域，别在每个命令里重复探测。

**【机制串联】**

CLI 启动 → 读 `process.env.npm_config_user_agent` → 命中则解析首段得到 `pnpm` 与版本 → 未命中才走 `getPnpmVersion()` → `execSync('pnpm --version', { stdio: ['pipe', 'pipe', 'ignore'] })` → 抛错则视为未安装 → 结果写入模块级变量供后续命令复用。

**【场景延伸】**

- 探测结果要在一次进程内复用，写成模块级 `let cached` 即可，一个命令只探一次，避免 `build` 与 `serve` 各探一遍。
- 探测只解决「有没有」，不解决「版本够不够」，需要最低版本时用 `semver` 比对 `npm_config_user_agent` 里的版本号，不要靠再跑一次 `--version`。
- 在容器里用 corepack 管理包管理器版本时，环境变量一定存在，此时探测分支根本不会触发，这也是优先读环境变量的实践依据。

**【追问】**

- `execSync` 和 `exec` 在错误处理上有什么区别？答：`execSync` 失败直接抛异常，用 `try/catch` 接；`exec` 走回调，错误在第一个参数里，混用会让错误处理路径不一致。
- 探测失败要不要直接报错退出？答：不必，探测失败等价于「没有 pnpm」，降级到 npm 是合理路径；但如果 npm 也探不到，就该 `process.exit(1)` 并提示安装 Node。

**【易错】** 说「`execSync` 会阻塞所以不能用」。它是同步的一次性探测，用在启动阶段完全可接受，真正的错误是每个命令都探一次、或者拿它去跑构建这种长任务。

### 题目4：`process.exit(code)` 会丢输出吗

**【标准答案】**

> 会。`process.exit` 立即终止进程，还没 flush 的 stdout/stderr 缓冲会被丢弃，管道模式下尤其明显；稳妥做法是设置 `process.exitCode` 让进程自然退出。

① **丢的原因**：`process.exit()` 不等待异步 IO 与流缓冲完成，直接结束事件循环，终端下的行缓冲通常来得及刷，管道下的块缓冲就不一定，表现为日志尾部缺几行。
② **受影响的场景**：CI 里输出走管道、日志被 `tee` 或平台采集、子进程输出量很大刚好卡在缓冲区边界，这几种情况下丢日志的概率明显上升。
③ **替代写法**：`process.exitCode = code` 只设置退出码，等事件循环自然清空后退出，输出一定完整；必须在回调深处立刻退出时，把 `process.exit` 放进 `process.stdout.write` 的回调里也能保证这一笔写完。
④ **取舍**：自然退出可能被未清理的定时器、未关闭的 socket 拖住进程，此时需要显式 `process.exit`；所以实践是「默认设 `exitCode`，确知有长连接残留时才强退，并且强退前先写完关键错误信息」。

**【机制串联】**

子进程结束 → `close` 事件拿到 `code` 与 `signal` → 若 `signal` 存在说明被信号终止，映射为约定退出码 → 否则 `process.exitCode = code ?? 1` → 事件循环清空、缓冲区 flush 完成 → 进程以该码退出，CI 据此判断构建成败。

**【场景延伸】**

- `child.on('error')` 必须单独处理：ENOENT 时 `error` 先于 `close` 触发，`close` 的 `code` 是 -2（非正常退出码）；只监听 `close` 不会卡住，但会把 -2 直接透传成 254，CI 虽判失败却看不出是命令不存在，正确做法是在 `error` 里给出可读提示并用约定的非零码退出。
- 被 `Ctrl+C` 打断时 `code` 是 `null` 而 `signal` 是 `SIGINT`，直接 `process.exit(null)` 等于退出码 0，CI 会把中断当成成功，必须显式判 `signal`。
- 父进程收到 `SIGINT` 时要转发给子进程，否则构建进程会成为孤儿继续跑，端口一直被占用，下次启动直接报端口冲突。

**【追问】**

- 为什么 `close` 而不是 `exit` 事件？答：`exit` 在子进程退出时触发，`close` 等 stdio 全部关闭后才触发，只有 `close` 才能保证输出已经收完。
- `process.exitCode` 设了之后还能改吗？答：能，在进程真正退出前随时覆盖，所以适合在多个错误分支里逐层设置而不立刻终止。

**【易错】** 以为 `process.exit(code)` 一定可靠。在管道与 CI 环境下它会丢尾部输出，这恰恰是最需要日志的时候，所以默认应该用 `exitCode`。

## 验证与边界

- 退出码透传的验证方式是故意让构建失败，然后 `echo $?` 看是否为非零。
- `stdio` 的行为差异可以在子进程里打印 `process.stdout.isTTY`，`'inherit'` 下为 `true`，`'pipe'` 下为 `false`。
- `cli build` 的执行结果依赖项目根目录存在 `package.json` 与对应脚本，CLI 本身不校验这一点，缺失时报错来自 npm 而非 CLI。
- 源码位置：`packages/cli/src/commands/base/build.ts`、`packages/cli/src/utils/env.ts`。
- 探测逻辑只判断 pnpm，未覆盖 yarn 与 bun，这是实现上的简化，扩展时按同样模式加探测项即可。

## 参考文档

**标准 API**

- Node `child_process.spawn`：https://nodejs.org/api/child_process.html#child_processspawncommand-args-options
- Node `child_process.execSync`：https://nodejs.org/api/child_process.html#child_processexecsynccommand-options
- Node `process.exit`：https://nodejs.org/api/process.html#processexitcode
- Commander 子命令：https://github.com/tj/commander.js#commands

**第三方库**

- `commander`：https://www.npmjs.com/package/commander
- `picocolors`：https://www.npmjs.com/package/picocolors
- `prompts`：https://www.npmjs.com/package/prompts
- `consola`：https://www.npmjs.com/package/consola
- `cross-spawn`：https://www.npmjs.com/package/cross-spawn

**验证工具链**

- `npm_config_user_agent` 说明：https://docs.npmjs.com/cli/v10/using-npm/config

## 总结

命令代理看起来只是「跑一条 shell 命令」，真正的工程量在三个地方：参数要为不同包管理器分支、`stdio` 要保住 TTY、退出码要透传。

这三处任一遗漏，表现都是「本地能跑、CI 出错」或者「Windows 上不能用」。写 CLI 的难度不在功能，在这类环境差异。
