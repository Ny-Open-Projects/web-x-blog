# 深入前端: 服务端开发-child_process与worker_threads选型

## 纲要

Node 常被贴上单线程的标签，但真正跑到生产环境，进程和线程的选择直接决定服务能不能扛住 CPU 密集任务、崩了会不会拖垮整体。这块内容在面试里出现频率很高，可以归成四个必须能答上来的问题：怎么开启子进程、有哪些方法、方法之间差在哪、什么时候该用线程。本文按这四个问题组织，把 child_process 的 exec、spawn、fork 与 worker_threads 放在同一张选型表里对比。

核心结论先行：exec 接收一条 shell 命令并把输出攒在内存里返回，适合短小命令；spawn 接收命令与参数数组、以流的方式逐段吐出 stdout 与 stderr，适合输出量大或需要实时处理的场景；fork 专用于派生一个运行 Node 模块的子进程并建立通信通道；worker_threads 则是同一进程内的线程，共享内存、切换更轻，适合 CPU 密集计算。选错的典型后果不是跑不起来，而是输出截断、内存暴涨或一颗计算任务卡住整个事件循环。

全文分六层：先讲 process 与子进程的关系，再逐个讲 exec 与 spawn 的差异、fork 的通信、worker_threads 的定位，然后给选型表与三个落地坑点，最后用三道标准答案题收尾。

## 问题背景：单线程标签下的并发现实

Node 的主线程是单线程的，JavaScript 代码在一个调用栈上执行，CPU 密集任务会堵住事件循环。Node 文档把 process 与子进程分成两块讲，这两者要区分：process 是当前进程，而需要隔离或并行时，要么开子进程，要么开线程。

为什么不全用多线程？线程在 Node 里有单独的模块 worker_threads，可以通过它 fork 一个线程来处理内容，但这类内容相对复杂，通常与 C++、WebAssembly 结合或用于并行处理任务时才深入。换句话说，能力存在，但不是默认选项。

子进程之所以更常被推荐，是因为它的隔离性。子进程有独立的内存空间和独立的事件循环，一个子进程崩溃不会直接带走主进程。PM2 这类进程管理工具在容错上的做法，正是建立在子进程隔离之上。

把需求先分成两类，选型就清晰一半。第一类需求是「执行一个外部命令或脚本」，比如调系统命令、跑 shell 脚本、启动一个独立程序，这属于子进程范畴。第二类需求是「把一段计算密集的 JS 挪走，别堵主循环」，这时候线程更合适，因为它共享内存、通信成本低于进程。

## exec：把输出攒起来的短命令工具

exec 是最常用的子进程方法之一。它的用法是传入一个 shell 命令，执行完成后通过回调拿到三个结果：error、stdout 和 stderr。Node 文档对它的描述就是「简单地执行」一条命令，接收的是一个 shell 命令字符串。

这句「简单执行」决定了它的适用场景与边界。exec 会把子进程的完整输出缓冲在内存里，等进程结束后一次性交给回调。命令输出很小、执行时间短时，这非常方便，一行代码就能拿到结果。输出量一大，缓冲会占用大量内存；输出小时不明显，输出上兆时风险陡增。

最典型的用法是用 exec 查看当前目录下的文件，输出只有几行文本，这类场景正合适。脚手架开发里也常有用 exec 执行一条命令的写法，与「短命令、拿结果」的定位一致。

exec 的另一个特征是走 shell。命令字符串由 shell 解析，这意味着拼接字符串时要格外小心参数来源。把用户输入直接拼进命令字符串，等于把 shell 的解析能力暴露给外部，属于典型的注入风险。参数越复杂、越不可信，越不该用 exec。

看一段最小用法。代码都用 ESM 写法，直接存成 `.js` 运行需要在 `package.json` 里加 `"type": "module"`，或者把后缀改成 `.mjs`。

```javascript
import { exec } from 'node:child_process';

exec('ls -al', (error, stdout, stderr) => {
  if (error) {
    console.error('执行失败', error.message);
    return;
  }
  if (stderr) console.error('标准错误', stderr);
  console.log('标准输出', stdout);
});
```

这段代码有三个细节。第一，error 存在时优先处理，不要继续读 stdout。第二，stdout 与 stderr 是两个独立通道，命令既可能正常输出也可能写错误日志。第三，回调里的 stdout 是完整字符串，这也印证了 exec 的缓冲特性。

## spawn：以流的方式处理长输出

Node 文档推荐以流的方式处理子进程输出。理由是 spawn 基于流式通信开启新进程，而 exec 只是把整条命令简单执行完再回调。这句话点出了两者的本质差异，也解释了为什么推荐 spawn。

用法上，spawn 接收的第一个参数是命令本身，第二个参数是参数数组，不再把整条命令交给 shell 解析。用查看当前目录的例子就能对比出两者的区别：exec 传一整条命令字符串，spawn 传命令加参数数组。这个差别带来两个好处：参数不需要转义拼接，注入风险大幅降低；命令与参数分离，语义更清楚。

spawn 的输出不是一次性给回调，而是通过 stdout 与 stderr 两个流逐段吐出。spawn 的 stdout 是一个可读流，可以单独取出来做处理，也可以用 stdout 与 stdin 串起来做管道。监听 data 事件可以在数据到达时立即处理，不必等进程结束。

这就是为什么流式通信更适合长输出：内存里始终只有当前数据块，不会随输出总量线性增长。日志跟随、构建工具输出、长时间运行的任务监控，都应该用 spawn。

看一段对照用法。

```javascript
import { spawn } from 'node:child_process';

const child = spawn('ls', ['-al']);

child.stdout.on('data', (chunk) => {
  console.log('收到一块输出', chunk.toString());
});

child.stderr.on('data', (chunk) => {
  console.error('错误输出', chunk.toString());
});

child.on('close', (code) => {
  console.log('子进程退出码', code);
});
```

注意参数是以数组形式传入的，ls 是命令，-al 是数组里的一个参数。这个写法和 exec 的字符串拼接形成鲜明对比，也是「spawn 接收命令，参数通过第二个参数指定进去」这句话的直接落地。

还有一点值得点出：spawn 的 stdout 与 stdin 可以串接，实现流之间的转发。这正是管道能力的来源，也是「流式通信」这个词的实际含义。

## fork：派生一个运行 Node 模块的进程

fork 可以派生一个子进程，子进程运行一个 JS 文件，两者之间可以通信。这个模型类比前端的 Web Worker，更接近「把一段 JS 挪到另一个执行上下文里跑」。

fork 与 spawn 的关系值得澄清。两者都属于 child_process，但定位不同：spawn 面向任意外部命令，参数数组告诉它执行什么；fork 面向 Node 模块，传入的是一个 JS 文件路径，派生出来的进程天然能与父进程建立消息通道。它通常只在需要做特殊通信的子进程场景下才会用到，这个定位很准确。

fork 的典型用法是主进程派一个子进程跑重任务，两边通过消息通信，主进程保持响应。子进程有独立的内存空间，即使它崩了，主进程还能捕获退出事件并做重启或降级。

| 方法 | 入参形态 | 输出方式 | 适用场景 |
|---|---|---|---|
| exec | shell 命令字符串 | 缓冲后一次性回调 | 短命令、输出小 |
| spawn | 命令加参数数组 | stdout 与 stderr 流 | 长输出、实时处理、管道 |
| fork | Node 模块路径 | 进程间消息通信 | 派生 JS 子进程、需要通信 |

## worker_threads：同进程内的线程

Node 里有单独的 worker_threads 模块，可以通过它 fork 一个线程来处理内容，实现多线程处理。这里复用 fork 这个词是为了说明「派生一个执行单元」的动作相似，但底层完全不同的模块。

线程与进程的关键差别是内存。子进程有独立的地址空间，数据传递要走序列化；线程共享同一进程的内存，可以通过共享内存结构交换数据，通信成本更低。代价是隔离性下降，一个线程里的严重错误可能影响整个进程。

这就给出了清晰的选型边界。执行外部命令、需要强隔离、允许较高通信成本，用 child_process 的 spawn 或 fork。纯计算密集任务、数据量大、希望低通信开销、能接受共享内存带来的风险，用 worker_threads。

前面提到的 Web Worker 类比在这里也有用：前端用 Web Worker 把计算挪出主线程，Node 用 worker_threads 做同类事情，模型相近，只是运行环境不同。熟悉前端的读者顺着这个类比理解，比从这里重新理解线程概念更快。

## 一张选型表收束

把四个选项放进同一张表，面试时可以直接按行讲。

| 选项 | 执行单元 | 内存 | 通信 | 首选场景 |
|---|---|---|---|---|
| exec | 子进程 | 隔离，输出全缓冲 | 回调拿完整输出 | 短命令、输出小 |
| spawn | 子进程 | 隔离，流式输出 | stdout 与 stderr 流 | 长输出、管道、实时处理 |
| fork | 子进程 | 隔离 | 进程间消息 | 派生 Node 模块、需要通信 |
| worker_threads | 线程 | 共享 | 线程消息与共享内存 | CPU 密集计算、低通信开销 |

一条决策链：先看任务是不是外部命令，是的话在 exec 与 spawn 之间选，输出小选 exec，输出大或要实时处理选 spawn；再看是不是要派生 Node 模块并通信，是的话用 fork；最后看是不是纯计算且要低通信成本，是的话用 worker_threads。

## 处理链路示意

下图把从需求到选型的决策路径画出来，重点看外部命令与计算任务的分叉，以及 exec 与 spawn 的输出差异。

```mermaid
flowchart TD
    A[有一个需要并行或隔离的任务] --> B{任务是外部命令吗}
    B -->|是| C{输出大或小}
    C -->|小且短| D[exec 回调拿 stdout]
    C -->|大或需实时| E[spawn 监听 stdout 流]
    B -->|否| F{是派生 Node 模块并通信吗}
    F -->|是| G[fork 子进程]
    F -->|否| H{是 CPU 密集计算吗}
    H -->|是| I[worker_threads 线程]
    H -->|否| J[留在主进程即可]
```

## 三个高频坑点与边界

第一个坑是用 exec 跑长输出命令。现状是构建脚本跑一半内存暴涨，或输出被截断。原因是 exec 把完整 stdout 缓冲到内存再回调。解法是改用 spawn，监听 stdout 的 data 事件逐块处理，只在 close 事件里收尾。

第二个坑是参数拼接引发注入。现状是用户可控的字符串被拼进 exec 的命令参数，执行了预期之外的命令。原因是 exec 走 shell 解析整条字符串。解法是改用 spawn，把命令与参数分开传入数组，让参数不经过 shell 解析。

第三个坑是把线程当成隔离手段。现状是用 worker_threads 跑一段不稳定的第三方计算，出错后整个服务退出。原因是线程共享进程地址空间，隔离性弱于进程。解法是明确需求：要容错隔离用子进程，要低通信开销的纯计算才用线程。

还有一个边界要写清：spawn 的 stdout 与 stderr 是两个独立流，只监听 stdout 会漏掉错误信息。两个流都挂上监听才完整，stderr 里往往是排查问题最快的那句话。

## API 速览

下列是本文涉及的核心标识符及其语义。

| 标识符 | 语义 |
|---|---|
| process | 当前进程对象，与子进程、线程要区分 |
| child_process | 子进程模块 |
| exec | 执行 shell 命令，回调拿 error 与 stdout 与 stderr |
| spawn | 执行命令加参数数组，流式输出 |
| fork | 派生运行 Node 模块的子进程并可通信 |
| worker_threads | 线程模块，派生线程处理任务 |
| stdout | 标准输出流 |
| stderr | 标准错误流 |
| Web Worker | 前端类比对象，帮助理解线程模型 |

## Demo 简单示例

下面用一段代码同时演示 exec 的短命令、spawn 的流式输出与 fork 的消息通信。

```javascript
import { exec, spawn, fork } from 'node:child_process';

exec('ls -al', (error, stdout, stderr) => {
  if (error) return console.error('exec 失败', error.message);
  console.log('exec 完整输出', stdout.length);
});

const child = spawn('ls', ['-al']);
child.stdout.on('data', (chunk) => console.log('spawn 数据块', chunk.length));
child.stderr.on('data', (chunk) => console.error('spawn 错误', chunk.toString()));
child.on('close', (code) => console.log('spawn 退出码', code));

const worker = fork('./task.js');
worker.on('message', (message) => console.log('收到子进程消息', message));
worker.on('exit', (code) => console.log('子进程退出', code));
worker.send({ type: 'start' });
```

`fork` 指向的 `task.js` 必须和主文件放在同一目录，内容就四行：

```javascript
// task.js —— 由 fork 拉起的子进程
process.on('message', (message) => {
  process.send({ reply: `收到 ${message.type}`, pid: process.pid });
});
```

三个片段的分工很清楚：exec 一次拿到完整输出，用 stdout.length 验证它是缓冲后的字符串；spawn 按块接收，适合长输出；fork 派生一个跑 task.js 的子进程，通过 send 与 message 双向通信。把这三个例子摆在一起看，选型差异不再是抽象概念。

两个文件都存成 `.mjs` 可以直接跑；若用 `.js`，`package.json` 里要写 `"type": "module"`，否则 `import` 会报 `Cannot use import statement outside a module`。子进程会继承父进程的模块解析方式，所以主文件是 ESM，`task.js` 也要按同样的规则写好。

## 项目难点与解决方案

### 难点一：长输出任务用 exec 导致内存暴涨

现状是日志采集脚本用 exec 读取一个很大的目录清单，进程内存随输出增长，最终被系统回收。原因是 exec 缓冲完整 stdout。解法是换成 spawn 监听 data 事件逐块处理，只保留需要的统计结果，不保存全量输出。

### 难点二：外部参数被拼进命令字符串

现状是文件名来自上传参数，被直接拼进 exec 的命令，出现执行预期外命令的风险。原因是 exec 交由 shell 解析整条字符串。解法是改用 spawn 的命令加参数数组形式，让参数作为独立字段传递，不经过 shell 解析。

### 难点三：计算任务堵住事件循环

现状是一个大数组排序或加密计算跑起来后，服务不再响应其它请求。原因是 CPU 密集任务占用主线程。解法是判断通信成本：数据小且要低延迟用 worker_threads，数据需要强隔离用 fork 子进程，把重任务挪出主循环。

## 面试考点精讲

### 题目1：Node 里怎么开启子进程，exec 与 spawn 有什么区别？

**【标准答案】**
> 用 child_process 的 exec、spawn 或 fork 开启子进程；exec 缓冲完整输出适合短命令，spawn 以流通信适合长输出。

① **三个入口**：child_process 模块提供 exec、spawn、fork 等方法。日常用得最多的是 exec 与 spawn，exec 接收一条 shell 命令，spawn 接收命令与参数数组，fork 用于派生运行 Node 模块的子进程。

② **入参差异**：exec 传的是一整条 shell 命令字符串，由 shell 解析；spawn 的第一个参数是命令本身，参数通过第二个参数指定的数组传入。这个差别决定了参数要不要转义、有没有注入风险。

③ **输出差异**：exec 通过回调一次拿到 error、stdout 与 stderr，输出全部缓冲在内存里；spawn 通过 stdout 与 stderr 两个流逐段吐出数据，可以监听 data 事件实时处理，内存占用与输出总量无关。Node 文档之所以推荐 spawn，就是因为它基于流式通信，而 exec 只是简单执行。

④ **选型取舍**：命令短、输出小、只要最终结果的场景用 exec，代码最少；输出大、需要实时处理、要做管道转发的场景必须用 spawn。把 exec 用来跑长输出任务是典型误用，风险是内存暴涨与输出截断。

**【机制串联】**
调用 exec 或 spawn → 操作系统创建子进程 → exec 缓冲输出后回调 → spawn 通过 stdout 与 stderr 流逐块推送 → 父进程处理结果。

**【场景延伸】**
- 面试官问要不要用 exec 跑一个会输出上兆日志的构建命令。答：不要，改用 spawn 监听 stdout 的 data 事件逐块处理，避免把完整输出缓存在内存。
- 面试官问参数来自用户输入怎么处理。答：用 spawn 的命令加参数数组形式，参数不经过 shell 解析，避免注入风险。

**【追问】**
- spawn 的 stdout 与 stderr 都监听吗？答：都要监听，只听 stdout 会漏掉错误信息，两个流各有各的用途。
- exec 的回调有几个主要参数？答：error、stdout 与 stderr 三个，先判断 error 再读输出。

**【易错】** 把 exec 与 spawn 记成只是写法不同的两个函数，忽略一个是缓冲输出、一个是流式输出，答不出内存与实时性差异。

### 题目2：fork 和 worker_threads 分别适合什么场景？

**【标准答案】**
> fork 派生独立进程、靠消息通信、隔离性强，适合跑 Node 模块并需要容错；worker_threads 是同进程线程、共享内存、通信更轻，适合 CPU 密集计算。

① **执行单元不同**：fork 属于 child_process，派生出来的是独立进程，有自己的内存空间和事件循环；worker_threads 是独立的线程模块，派生的是同一进程内的线程，共享进程资源。把 fork 派生子进程类比为前端创建 Web Worker，有助于理解执行单元的概念。

② **通信成本不同**：子进程之间要走进程间消息通道，数据需要序列化；线程共享内存，可以通过共享结构交换数据，通信成本更低。数据量大、交换频繁时，这个差异会直接反映在延迟上。

③ **隔离性不同**：子进程崩溃不直接带走主进程，父进程能捕获退出事件并做重启或降级；线程共享地址空间，严重错误可能影响整个进程。要容错隔离就选进程，要低开销就选线程，两者不可兼得。

④ **选型一句话**：执行外部命令或需要强隔离用 child_process 家族，纯 CPU 密集计算且追求低通信开销用 worker_threads。线程相关处理相对复杂，常与 C++ 或 WebAssembly 结合，说明它不是默认选项。

**【机制串联】**
判断任务类型 → 外部命令或强隔离走 fork 或 spawn → 计算密集且低通信开销走 worker_threads → 按隔离性与通信成本做取舍。

**【场景延伸】**
- 跑一段不稳定的第三方计算，崩了不能影响服务。答：用 fork 子进程，主进程监听 exit 事件做重启或降级。
- 对一个大数组做加密计算，数据在主线程里现成。答：用 worker_threads，避免把大数组跨进程序列化。

**【追问】**
- fork 传的是什么？答：一个 Node 模块的 JS 文件路径，派生出的进程运行它并通过消息通信。
- worker_threads 隔离性比 fork 强吗？答：不，正好相反，线程共享进程内存，隔离性弱于进程。

**【易错】** 因为两个方法都用了 fork 这个词就当成同一套机制，忽略一个在 child_process 下派生进程、一个用 worker_threads 派生线程，隔离性与通信成本完全不同。

### 题目3：为什么要用 spawn 的流式通信，而不是让命令跑完再一次性拿结果？

**【标准答案】**
> 流式通信让内存占用与输出总量解耦，还能实时处理数据并串成管道，exec 的缓冲模式在长输出场景会内存暴涨。

① **内存模型**：exec 把子进程的完整 stdout 缓冲在内存里，等进程结束才通过回调交出结果；spawn 用 stdout 与 stderr 两个流逐段推送，应用只在当前数据块上工作，内存占用不随输出总量增长。这也是 Node 文档推荐 spawn 的核心理由。

② **实时性**：监听 stdout 的 data 事件可以在数据到达时立刻处理，日志跟随、进度解析、异常提前发现都能做到；一次性回调模式必须等进程结束，长任务期间拿不到任何中间信息。

③ **管道能力**：spawn 的 stdout 与 stdin 可以串起来做转发，这正是流式模型的自然结果。exec 拿到的是最终字符串，无法在流中途接入另一个进程。

④ **边界要说清**：命令短、输出小、只要最终结果的场景，exec 一行回调更省事，流式模型反而多写监听代码。选型依据是输出规模与实时性需求，不是「流一定比缓冲好」。

**【机制串联】**
spawn 启动子进程 → stdout 与 stderr 各自触发 data 事件 → 父进程逐块处理 → close 事件里做收尾 → 需转发时把 stdout 串到另一个进程的 stdin。

**【场景延伸】**
- 需要边跑构建边把日志推给前端。答：用 spawn 监听 stdout 的 data 事件，收到就推送，不必等构建结束。
- 需要把一个命令的输出接到另一个命令的输入。答：用 spawn 把第一个进程的 stdout 串到第二个进程的 stdin，形成管道。

**【追问】**
- spawn 怎么知道子进程结束了？答：监听 close 事件，回调里拿到退出码做收尾。
- exec 的输出为什么会有截断风险？答：它把输出整体缓存在内存，输出过大时可能触发内存问题，也可能受缓冲上限影响。

**【易错】** 答成「spawn 比 exec 快」，忽略真正差异是内存模型与实时性，快不是本质，长输出下的稳定性才是。

## 参考文档

- https://nodejs.org/api/child_process.html
- https://nodejs.org/api/child_process.html#child_processexeccommand-callback
- https://nodejs.org/api/child_process.html#child_processspawncommand-args-options
- https://nodejs.org/api/child_process.html#child_processforkmodulepath-args-options
- https://nodejs.org/api/worker_threads.html
- https://nodejs.org/api/process.html
- https://developer.mozilla.org/en-US/docs/Web/API/Worker

## 总结

Node 的进程与线程选型先按任务类型分叉。执行外部命令走 child_process：输出短小用 exec，它接收 shell 命令字符串、缓冲完整输出后一次回调；输出大或要实时处理用 spawn，它接收命令与参数数组、通过 stdout 与 stderr 两个流逐段推送，既省内存又能串成管道；要派生一个运行 Node 模块的子进程并建立通信用 fork，隔离性强、适合容错场景。纯 CPU 密集计算且追求低通信开销时用 worker_threads，它共享内存、切换更轻，但隔离性弱于进程。三个高频坑分别是拿 exec 跑长输出、把外部参数拼进 shell 字符串、把线程当成隔离手段，对应的解法依次是换 spawn、用参数数组、按隔离需求选进程。把这三层分清，进程线程题就从背 API 变成了有判据的工程选择。
