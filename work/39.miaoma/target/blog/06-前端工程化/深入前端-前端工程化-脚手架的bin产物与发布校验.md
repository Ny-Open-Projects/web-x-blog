# 深入前端-前端工程化-脚手架的 bin 产物与发布校验

## 纲要

一个脚手架在本地跑通，和在别人机器上装得上、跑得动、类型不丢，是两件事。本文只讲后者：从源码到 tarball 的这段路。

- 先拆开 `main`、`types`、`bin`、`files` 四个字段，说清各自管什么，混用会出什么事。
- 用真实构建数据对比两种依赖分组：全部塞进开发依赖，和把运行时依赖放回正确位置，产物差 175 倍。
- 讲 `bin` 脚本的三种写法与 shebang 约束，以及为什么它必须是独立文件。
- 讲模板这类非代码资产怎么随包走，`__dirname` 在 CJS 与 ESM 下的两种命运。
- 给一套发布前的四道校验，把「装上才知道坏了」提前到「提交前就知道」。
- 全部数据来自容器内实测，环境写在每张表下面。

本文不涉及交互式提问、命令注册、模板下载这些运行时逻辑，这些不在本文范围。

## 一、发布物的四个入口，各管一段路

`package.json` 里和「别人怎么用你」相关的字段有四个，很多人只填了 `main`，剩下三个靠默认值兜着，问题就从这里开始。

| 字段 | 回答的问题 | 谁在读 | 填错的后果 |
|---|---|---|---|
| `main` | `require('pkg')` 加载哪个文件 | Node 运行时、打包器 | 指向不存在的文件，运行时报 MODULE_NOT_FOUND |
| `types` | 类型声明在哪 | TypeScript 编译器 | 指向不存在的文件，严格模式下 TS7016 |
| `bin` | 命令名映射到哪个可执行文件 | npm 安装器、shell | 命令不存在，或没有执行位 |
| `files` | 发布时带哪些目录 | npm pack | 带多了泄漏源码，带少了运行缺文件 |

`exports` 是第五个，它一旦出现就会覆盖 `main` 的解析，且对子路径做白名单。脚手架这类只暴露一个入口的包，用 `main` 加 `types` 足够；一旦要暴露 `pkg/utils` 这种子路径，就必须上 `exports`，否则子路径在 ESM 下解析不到。

先看被测包的原始声明：

```json
{
    "main": "dist/index.js",
    "types": "dist/index.d.ts",
    "bin": {
        "acme": "bin/acme"
    },
    "files": ["dist", "bin", "templates"],
    "dependencies": {},
    "devDependencies": {
        "commander": "12.1.0",
        "prompts": "2.4.2",
        "picocolors": "1.0.1",
        "consola": "3.2.3",
        "giget": "1.2.3",
        "ora": "8.0.1",
        "fs-extra": "11.2.0",
        "tsup": "8.2.4"
    }
}
```

四个字段都填了，看起来齐整。但 `dependencies` 是空的，`types` 指向的文件还不存在。这两处会在后面各自引爆一次。

## 二、从源码到 tarball：这条链上有五个决策点

构建不是一条命令，是五处判断连起来的结果。

```mermaid
flowchart LR
    A[src/index.ts] --> B{tsup 配置}
    B -->|format| C[dist/index.js]
    B -->|dts| D[dist/index.d.ts]
    B -->|external| E[依赖是否内联]
    C --> F[files 白名单]
    D --> F
    F --> G[npm pack]
    G --> H[tarball]
    H --> I[install 到干净环境]
    I --> J{bin 可执行?}
    J -->|是| K[跑 --help]
    J -->|否| L[command not found]
```

五个决策点分别是格式、声明文件、外部化、白名单、可执行位。任何一个错了，`npm publish` 都会成功，因为 npm 不校验这些，它只负责把文件搬上去。

被测包的构建配置只有 16 行：

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
    entry: ['src/index.ts'],
    // dts: true,
    splitting: false,
    sourcemap: false,
    minify: true,
    clean: true,
    format: ['cjs'],
    outDir: 'dist',
    outExtension() {
        return {
            js: '.js'
        }
    }
})
```

`dts: true` 被注释掉了。这一行注释，直接导致 `types` 字段指向空气，后面第四节会实测它的后果。

容器内构建的真实输出：

```text
CLI Target: node16
CJS dist/index.js 981.47 KB
CJS Build success in 1544ms
```

981 KB。一个只有五条子命令的脚手架，产物接近 1 MB。原因不在源码，在依赖分组。

## 三、依赖分组决定产物大小：一次 175 倍的差距

tsup 基于 esbuild，它的外部化规则很简单：`dependencies` 和 `peerDependencies` 里的包不打进产物，`devDependencies` 里的包打进去。

被测包把 `commander`、`prompts`、`ora`、`giget`、`fs-extra` 全放在 `devDependencies`，`dependencies` 是空的。于是一个运行时依赖都没被外部化，全部内联进 `dist/index.js`。

这不是「配错了参数」，是「依赖被当成了开发工具」。构建能过，运行也能过，因为 bundle 是自包含的。代价藏在三个地方：

第一，产物体积。981 KB 的单文件，压缩后 tarball 316.9 KB。

第二，启动耗时。每次执行命令，Node 都要完整解析这 981 KB 的 CJS。实测 5 次取中位数 170.5 ms。

第三，依赖无法共享。宿主项目里已经装了 `commander`，你的包里还有一份，版本不同时两份共存，打补丁只能改你的 bundle。

做一次对照：把七个运行时依赖从 `devDependencies` 移到 `dependencies`，其余一个字不改，重新构建。

| 指标 | 依赖全在 devDependencies | 依赖归位到 dependencies | 倍率 |
|---|---|---|---|
| dist/index.js | 1,005,028 字节（981 KB） | 5,727 字节（5.6 KB） | 175 倍 |
| tarball | 316,891 字节 | 14,326 字节 | 22 倍 |
| 构建耗时 | 1544 ms | 127 ms | 12 倍 |
| 安装依赖数 | 1（自包含） | 69 | 反向 69 倍 |
| node_modules | 1.4 MB | 6.7 MB | 反向 4.8 倍 |
| `--help` 启动中位数 | 170.5 ms | 32.9 ms | 5.2 倍 |

环境：容器内 `node:20-alpine`，npm 10.8.2，每次 5 轮取中位数。

这张表要正着读，也要反着读。正着读，归位后产物小了 175 倍，启动快了 5.2 倍。反着读，归位后安装的包从 1 个变成 69 个，`node_modules` 从 1.4 MB 涨到 6.7 MB。

所以「全部打进 bundle」不是纯粹的错，它是一种交换：用体积和启动时间，换安装时的确定性。这个交换在两种场景下成立：产物要跑在没有包管理器的环境里；依赖有严重的版本冲突。除此之外，运行时依赖就该在 `dependencies` 里。

判断标准可以压成一句话：**这个包在运行时被 require，就必须在 dependencies；只在构建时被调用，才放 devDependencies。**

`tsup` 自己反而该留在 `devDependencies`，因为用户装你的包时不需要它。被测包这一点是对的。

## 四、声明文件缺失：`types` 指向了一个不存在的路径

`types` 写着 `dist/index.d.ts`，但 `dts: true` 被注释，产物目录里只有 `index.js`。

```text
=== dist ===
-rw-r--r-- 1 root root 1005028 index.js
```

在干净容器里安装 tarball，再用严格模式编译一个两行的消费文件：

```ts
import { runCLI } from '@acme/cli'
runCLI()
```

```text
consumer.ts(1,24): error TS7016: Could not find a declaration file for module '@acme/cli'.
'/c3/node_modules/@acme/cli/dist/index.js' implicitly has an 'any' type.
```

不报错的情况更危险。默认的 `tsconfig` 里 `noImplicitAny` 是 false，上面这段代码一行错误都没有，消费方拿到的是 `any`，参数写错、返回值用错，编译器全都不管。等到运行时才炸。

这就是「类型也是发布物」的意思。声明文件不是编译器缓存，是包的公开契约的一部分，和 `index.js` 同级。

修复只要两步：打开 `dts: true`，并把 `typescript` 装进 `devDependencies`。第二点容易漏，因为 `tsup` 把 `typescript` 当 peer，不装也能启动，但生成声明时会报 `Cannot find module 'typescript'`。实测第一次构建就撞上了这个错：

```text
Error: Cannot find module 'typescript'
Require stack:
- /work/pkg/node_modules/tsup/dist/index.js
```

装上 `typescript@5.6.3` 之后构建才继续。这类隐式 peer 是脚手架项目里最常见的「本地能跑、CI 挂掉」原因：本地全局装过 typescript，CI 是干净镜像。

## 五、bin 脚本：为什么它必须是一个独立文件

`bin` 字段的值指向 `bin/acme`，文件内容只有三行：

```js
#!/usr/bin/env node

const runCLI = require('../dist/index').runCLI
runCLI()
```

三个约束藏在这三行里。

**第一，shebang 必须是第一行第一个字符。** 前面有任何空行、BOM、注释，内核就认不出这是脚本，执行时报 `Exec format error`。Windows 上开发时尤其容易中招，编辑器保存时加了 BOM。

**第二，必须用 `#!/usr/bin/env node`，不能写死 `/usr/bin/node`。** 写死路径在 nvm、volta、asdf 管理的环境里全部失效，因为 node 根本不在那个位置。

**第三，必须是独立文件，不能把 `bin` 直接指向 `dist/index.js`。** 技术上可行，但那样每个被 bundle 的文件都要带 shebang，且一旦有人 `require` 这个入口，shebang 会变成一行无意义注释。更麻烦的是构建工具默认会在产物顶部插入 banner 或 license 头，shebang 首行的位置就被这些前置内容挤走了。

npm 安装时会做两件事：把 `bin/acme` 软链到 `node_modules/.bin/acme`，并给文件加执行位。所以仓库里的文件权限不重要，重要的是 shebang 和路径。

端到端验证：

```text
$ acme create my-app -f vue -t vue
Create project my-app with vue and vue
- Copy template loading...
Project named my-app created successfully!

$ ls my-app
README.md  _gitignore  index.html  package.json  public  src  vite.config.js

$ node -e "console.log(require('./my-app/package.json').name)"
my-app
```

模板被正确复制，`package.json` 的 `name` 被改写为项目名。这一步能过，说明 `bin` 的可执行位、`require` 的相对路径、`files` 白名单三处都对。

## 六、模板资产：`__dirname` 的一次赌博

模板不是代码，是一堆 `.vue`、`.ts`、`index.html`。它们必须随包发布，所以出现在 `files` 里。

读取模板的代码是这样的：

```ts
const templatePath = join(__dirname, `../templates/template-${template}`)
```

在 CJS 产物里，`__dirname` 是 `dist` 目录的绝对路径，`../templates` 回到包根，正好命中 `files` 里声明的 `templates`。这条路径能成立，依赖三个前提同时为真：

1. 产物是 CJS，`__dirname` 存在；
2. `dist` 就在包根下，层级是 `dist/../templates`；
3. `files` 包含 `templates`。

三个前提里任何一个变了，路径就断。最常见的变更是把构建格式改成 ESM。ESM 里没有 `__dirname`，运行时报 `__dirname is not defined`。替代写法是：

```ts
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const templatePath = join(here, '../templates', `template-${template}`)
```

如果同时要出 CJS 和 ESM 两份产物，这段代码得写成条件分支，或者干脆用打包器在构建时注入一个常量。三种方案各有代价：

| 方案 | CJS | ESM | 代价 |
|---|---|---|---|
| `__dirname` | 可用 | 报错 | 只能出 CJS |
| `import.meta.url` | 语法报错 | 可用 | 只能出 ESM |
| 构建时注入路径常量 | 可用 | 可用 | 多一层构建脚本 |

被测包选了第一条，只出 CJS。这是自洽的，但要写进注释，否则下一个人改 `format: ['cjs', 'esm']` 时会踩空。

还有一个更隐蔽的问题：`files` 白名单和 `__dirname` 的层级是耦合的。如果有人把 `outDir` 改成 `dist/cli`，`../templates` 就落到 `dist/templates`，包根下的模板目录反而读不到。这类 bug 本地开发时不会出现，因为源码目录结构没变，只有装上之后才暴露。

## 七、发布前的四道校验

`npm publish` 不做任何检查。它不看你 `types` 指向的文件在不在，不看你 `bin` 有没有执行位，不看你有没有把 `.env` 带上去。所以校验必须自己加。

**第一道：`npm pack --dry-run` 看清单。**

```bash
npm pack --dry-run
```

它会打印将要打包的每个文件与总大小。重点看三件事：有没有 `src`、有没有测试文件、有没有 `.env`。被测包的清单里有 40 多个模板文件，都是必要的，但 `_gitignore` 这种模板内的点文件被改名成下划线前缀，属于模板作者的处理，不影响发布。

**第二道：`publint` 校验字段一致性。**

```bash
npx publint
```

它专查 `main`、`module`、`types`、`exports`、`files` 之间的指向错误。`types` 指向不存在的文件，这一道就会报出来。

**第三道：`arethetypeswrong` 校验解析模式。**

```bash
npx @arethetypeswrong/cli --pack .
```

它模拟 node10、node16、bundler 三种解析模式，检查声明文件在每种模式下能否被找到。触发点不是「有没有区分 `.d.ts` 与 `.d.mts`」，而是「声明的模块格式和实现对不上」。只出 CJS、又没写 `"type": "module"` 的包，node16 会把 `main` 和 `types` 都按 CJS 解释，与 CJS 实现一致，一般不会报 problem；将来若再加 ESM 产物，只有一份 `.d.ts` 时会按包 `type` 解释，这时才需要 `.d.mts` 加 `exports` 条件类型，否则两种格式里总有一侧对不上。

**第四道：体积预算。**

在 CI 里加一条断言：

```bash
SIZE=$(stat -c%s dist/index.js)
[ "$SIZE" -lt 200000 ] || (echo "bundle too large: $SIZE" && exit 1)
```

被测包的 981 KB 会直接触发这条断言，从而在合并前暴露依赖分组问题。阈值按包的定位定，命令行工具通常控制在 200 KB 以内。

四道校验的成本大约是每次发布多 30 秒，收益是把「用户装上才发现」的问题提前到「提交时发现」。

还有一件容易被跳过的事：发布之后的回归。`npm publish` 成功不等于包可用，registry 同步有延迟，`npm view` 可能仍读到旧版本。稳妥做法是发布后新建一个干净目录，用 `npm i pkg@latest` 装一次，再跑 `--help`。这一步不能省，因为 workspace 里的软链会掩盖路径错误，只有真实安装才能暴露 `files` 白名单与 `bin` 的问题。

版本号也要和发布动作绑定。`npm version patch` 会改 `package.json` 并打 tag，如果 CI 用的是 `npm publish --tag next`，记得在验证通过后再把 `latest` 指过去。否则用户装到的是一个还没验证过的版本，而 `latest` 已经被人拉走了。

## API 速览

| 名称 | 作用 | 关键点 |
|---|---|---|
| `package.json` 的 `bin` | 命令名到可执行文件的映射 | 值是独立脚本，必须带 shebang |
| `package.json` 的 `files` | 发布白名单 | 未列出的目录不会进 tarball |
| `package.json` 的 `types` | 类型声明入口 | 必须指向真实存在的 `.d.ts` |
| `tsup` 的 `format` | 产物模块格式 | `cjs` 与 `esm` 决定 `__dirname` 是否可用 |
| `tsup` 的 `dts` | 是否生成声明 | 开启后需要 `typescript` 依赖 |
| `npm pack --dry-run` | 打印打包清单 | 发布前第一道闸 |
| `publint` | 校验入口字段一致性 | 能查出 `types` 指向空气 |
| `@arethetypeswrong/cli` | 校验三种解析模式 | 能查出 CJS 冒充 ESM |

## Demo 简单示例

一个最小可发布的命令行包，四步搭完。

第一步，目录结构：

```text
acme-cli/
├── bin/
│   └── acme
├── src/
│   └── index.ts
├── package.json
└── tsup.config.ts
```

第二步，`package.json` 只留必要字段：

```json
{
    "name": "@acme/cli",
    "version": "0.1.0",
    "bin": { "acme": "bin/acme" },
    "main": "dist/index.js",
    "types": "dist/index.d.ts",
    "files": ["dist", "bin"],
    "dependencies": { "commander": "12.1.0" },
    "devDependencies": { "tsup": "8.2.4", "typescript": "5.6.3" },
    "scripts": {
        "build": "tsup",
        "prepublishOnly": "npm run build && publint && npm pack --dry-run"
    }
}
```

第三步，可执行脚本：

```js
#!/usr/bin/env node
const { runCLI } = require('../dist/index')
runCLI()
```

第四步，构建配置：

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['cjs'],
    dts: true,
    clean: true,
    minify: true,
    outDir: 'dist'
})
```

跑一遍验收：

```bash
npm run build
npm pack
mkdir /tmp/try && cd /tmp/try
npm init -y
npm i /path/to/acme-cli-0.1.0.tgz
npx acme --help
```

`--help` 能打印出命令列表，且 `dist` 下同时有 `index.js` 与 `index.d.ts`，这个包才算发布合格。

## 项目难点与解决方案

**难点一：本地能跑，装上就报模块找不到。**

根因通常是 `files` 白名单漏了文件，或者运行时代码读的是 `process.cwd()` 下的相对路径。前者用 `npm pack --dry-run` 对比清单，后者把路径基准从 `process.cwd()` 换成 `__dirname`（或 `import.meta.url`）。被测包的模板加载用的是 `__dirname`，所以装到任何目录都能找到模板；但 `create` 的输出目录用的是 `process.cwd()`，这是对的，因为用户要在当前目录建项目。

**难点二：依赖装了但版本不对。**

把运行时依赖放进 `dependencies` 并写精确版本，不要用 `^`。命令行工具对依赖的小版本变化很敏感：`commander` 12 移除了 CJS 下的全局 `program` 默认导出，`const program = require('commander')` 拿到的是 undefined，必须改成 `const { program } = require('commander')`；`ora` 从 6 起即为纯 ESM，7、8 只是延续，`require('ora')` 在旧运行时上直接失败。被测包钉的是精确版本，这一点值得保留。

**难点三：产物太大，启动慢。**

先看是不是依赖没外部化。用 `npx tsup --metafile` 生成分析文件，或者直接看 `dist` 大小与 `node_modules` 大小的比例。被测包 981 KB 对 1.4 MB 的 node_modules，比例接近 1，说明全打进去了。归位后 5.6 KB 对 6.7 MB，比例 0.0008，才是正常的外部化。

**难点四：模板里的点文件丢失。**

npm 打包时会忽略 `.gitignore`，但模板里的 `.gitignore` 恰恰是需要的。惯例是把模板内的点文件改名成 `_gitignore`，复制时再改回来。这一步容易漏，漏了的表现是用户创建的项目没有 `.gitignore`，但本地测试时因为源目录还在，看不出问题。

## 面试考点精讲

### 题目1：一个 npm 包的 `dependencies` 和 `devDependencies` 应该怎么划分？分错了会有什么实际后果？

【标准答案】

划分标准只有一条：这个包在运行时是否被加载。

① 运行时要 `require` 或 `import` 的，放 `dependencies`；只在构建、测试、lint 阶段用到的，放 `devDependencies`。
② 把运行时依赖放进 `devDependencies`，打包器会把它内联进产物，包能跑，但体积暴涨、启动变慢、依赖无法被宿主共享。
③ 把构建工具放进 `dependencies`，用户安装你的包时会顺带装上几百 MB 的工具链，方向和上一条相反，同样是错。

我做过一次实测。一个五条子命令的脚手架，七个运行时依赖全在 `devDependencies`，`dependencies` 为空。构建出来的 `dist/index.js` 是 981 KB，`--help` 启动中位数 170.5 ms。把七个依赖移到 `dependencies` 后，产物降到 5.6 KB，启动降到 32.9 ms，差 175 倍和 5.2 倍。反向的代价是安装包数从 1 个变成 69 个。

所以正确的划分不只是「规范问题」，它直接决定产物体积和冷启动。判断口诀是：用户装完你的包，缺了它就跑不起来，那它必须进 `dependencies`。

【场景延伸】

- 场景一：内部工具包，只在公司内网用，且所有项目都装了同一套依赖。这时把依赖放 `peerDependencies` 更合适，避免多份副本，但要在文档里写清版本范围。
- 场景二：CLI 工具要支持离线安装。可以把依赖全部内联，做成单文件，代价是体积，收益是安装不依赖 registry 可用性。
- 场景三：库同时提供 CJS 和 ESM 两份产物。`dependencies` 不变，但要注意纯 ESM 的依赖（如 ora 8）：若它保持 external、不被打进 bundle，而目标运行时又低于 Node 20.19，CJS 产物里静态 `require` 它就会失败，只能走动态 `import()`；把依赖内联、由打包器转译成 CJS，或运行时升到 20.19 及以上，静态 `require` 才可用。

【追问】

- 问：`peerDependencies` 和 `dependencies` 在安装行为上有什么区别？ 答：`dependencies` 会被自动安装到包的 `node_modules` 下；`peerDependencies` 不会自动装，只声明宿主必须提供，npm 7 之后会在缺失时尝试安装并可能报冲突。
- 问：为什么 `tsup` 要放在 `devDependencies`，而 `commander` 要放在 `dependencies`？ 答：`tsup` 只在构建阶段被调用，用户不需要它；`commander` 在每次执行命令时被加载，属于运行时依赖。
- 问：如果依赖既在 `dependencies` 又在 `devDependencies` 会怎样？ 答：npm 以 `dependencies` 为准，重复声明没有意义，但会让 lockfile 和审计报告出现歧义，应当删掉重复项。

【易错】

- 把 `typescript` 当成纯开发依赖而忽略它也是 `tsup` 生成声明文件的 peer，漏装会导致构建期报 `Cannot find module 'typescript'`。
- 以为 `dependencies` 为空就代表零依赖，实际上打包器会把 `devDependencies` 内联，产物照样很大。
- 用 `^` 声明命令行工具的依赖版本，小版本升级改了参数解析行为，用户侧直接报错。

### 题目2：脚手架的 `bin` 字段为什么必须指向一个独立脚本？如果直接把 `bin` 指向 `dist/index.js` 会有什么问题？

【标准答案】

`bin` 的语义是「这个文件可以被操作系统当可执行程序启动」。npm 在安装时做两件事：在 `node_modules/.bin` 下建软链，给目标文件加执行位。操作系统启动它时，靠文件第一行的 shebang 决定用哪个解释器。

独立脚本的必要性来自三点。

① shebang 必须在文件第一个字节。`dist/index.js` 是被打包器生成的，顶部可能有 sourcemap 注释、banner、license 头，shebang 会被挤到第二行之后，内核认不出来，报 `Exec format error`。
② `dist` 里的入口同时承担被 `require` 的职责，`require` 一个带 shebang 的文件时，那一行会变成无意义注释，虽然不报错，但语义混乱。
③ 构建产物会被 `clean` 清空重建，如果 bin 直接指向产物，每次构建后执行位和文件内容都要重新对齐，而独立脚本是源码，不受构建影响。

正确写法是独立文件加三行：

```js
#!/usr/bin/env node
const { runCLI } = require('../dist/index')
runCLI()
```

shebang 用 `env node` 而不是绝对路径，是因为 nvm、volta 这类版本管理器会把 node 装在用户目录下，写死 `/usr/bin/node` 在那些环境里直接失效。

【场景延伸】

- 场景一：包要同时提供两个命令，比如 `acme` 和 `acme-dev`。`bin` 可以写成对象，两个键指向两个脚本，共用同一份 `dist`。
- 场景二：Windows 上没有 shebang 机制，npm 会生成 `.cmd` 和 `.ps1` 垫片，所以脚本内容必须是 Node 能直接执行的 JS，不能依赖 bash 语法。
- 场景三：用 `pnpm link` 调试时，软链指向源码目录，`../dist` 可能还没构建，表现为命令报模块找不到。先 `pnpm build` 再 link。

【追问】

- 问：为什么 shebang 里推荐 `#!/usr/bin/env node` 而不是 `#!/usr/bin/node`？ 答：`env` 会按 `PATH` 查找 node，能适配 nvm、volta 等版本管理器；写死绝对路径在 node 不在该位置时直接失败。
- 问：`bin` 指向的文件需要可执行权限吗，还是 npm 会自动加？ 答：npm 安装时会自动加执行位，仓库里不需要预先 `chmod +x`，但文件必须存在且在 `files` 白名单内。
- 问：如果 `bin` 指向的文件不在 `files` 里会怎样？ 答：tarball 里没有这个文件，安装后软链指向不存在的路径，执行时报 `command not found` 或 `No such file or directory`。

【易错】

- 在 shebang 前留了空行或 BOM，本地用 `node bin/acme` 能跑，直接执行就报格式错误。
- 把 `bin` 写成字符串而不是对象，只能注册一个命令名，且命令名默认取包名，作用域包会带上 `@scope/` 前缀，用户输入很别扭。
- 用 Windows 的 CRLF 保存脚本，shebang 行末尾多了 `\r`，Linux 上解释器路径变成 `/usr/bin/env node\r`，找不到。

### 题目3：怎么保证一个包发布后类型不丢？`types` 字段、`dts` 构建、解析模式三者是什么关系？

【标准答案】

类型不丢要三步都成立：构建时生成声明文件，`package.json` 指向它，解析模式能匹配上。

① 构建阶段生成声明。TypeScript 的声明文件不是运行时产物，必须显式生成。用 `tsup` 时打开 `dts: true`，用 `tsc` 时开 `declaration: true`。注意 `tsup` 把 `typescript` 当 peer，不装会在生成阶段报 `Cannot find module 'typescript'`，这个错在本地容易被全局安装的 typescript 掩盖。
② 入口字段指向真实文件。`types` 必须指向存在的文件。我实测过一个包，`types` 写 `dist/index.d.ts`，但 `dts` 被注释掉了，产物只有 `index.js`。在严格模式下编译消费方代码，报 `TS7016: Could not find a declaration file`。更危险的是默认配置下 `noImplicitAny` 为 false，这个错不报，消费方拿到 `any`，类型检查形同虚设。
③ 解析模式要匹配产物格式。同一份声明文件，在 node10、node16、bundler 三种模式下找法不同。只出 CJS 的包，`types` 指向 `.d.ts`，node16 会按 CJS 解释它，与实现一致，通常不会报错；一旦同一个包再出 ESM 产物而声明只有一份，其中一侧的格式声明就和实现对不上，`arethetypeswrong` 会报出对应的 problem。解决办法是按产物格式给出对应的声明扩展名：CJS 配 `.d.ts`，ESM 配 `.d.mts`，并在 `exports` 里按条件分别声明 `types`。

三步的关系是串联，不是并联。少任何一步，类型都会在某一类消费方那里丢掉，而且丢得很安静。

【场景延伸】

- 场景一：包只给内部用，消费方全是 `bundler` 模式（Vite、webpack）。这时 `types` 单字段足够，但仍建议跑一次 `arethetypeswrong`，因为总有人用 `ts-node`。
- 场景二：包要支持 `moduleResolution: node16`。必须在 `exports` 里写条件类型，形如 `{".": {"types": "./dist/index.d.ts", "require": "./dist/index.js"}}`。
- 场景三：包是纯 ESM。声明文件用 `.d.mts`，`package.json` 加 `"type": "module"`，否则 node16 下会被当成 CJS 声明。

【追问】

- 问：`types` 和 `typings` 有什么区别？ 答：完全等价，`typings` 是历史别名，现代包统一用 `types`，同时写两个容易不一致。
- 问：为什么 `dts: true` 会让构建变慢很多？ 答：它要在打包后额外跑一次 TypeScript 的类型推导与声明输出，复杂度接近一次完整的 `tsc --emitDeclarationOnly`，大型项目上通常占总构建时间的一半以上。
- 问：`skipLibCheck: true` 能不能绕过声明文件缺失的问题？ 答：不能。它只跳过对 `.d.ts` 文件内部的检查，不解决找不到声明文件这个解析问题。

【易错】

- 只检查 `dist` 里有没有 `index.js`，不检查有没有 `index.d.ts`，发布后消费方全是 `any`。
- 在 `tsconfig` 里开了 `declaration: true` 但 `noEmit: true`，以为会生成声明，实际什么都没输出。
- 出了 ESM 产物却仍用 `.d.ts` 后缀，`node16` 模式下类型解析失败，但 `bundler` 模式下正常，问题只在部分用户那里出现。

## 参考文档

- npm 官方文档，package.json 字段说明：https://docs.npmjs.com/cli/v10/configuring-npm/package-json
- npm 官方文档，npm-pack 的文件白名单规则：https://docs.npmjs.com/cli/v10/commands/npm-pack
- tsup 官方文档，构建配置与 dts 选项：https://tsup.egoist.dev/
- Node.js 官方文档，ESM 与 CommonJS 的互操作：https://nodejs.org/api/esm.html
- publint 仓库，入口字段一致性检查规则：https://github.com/bluwy/publint
- arethetypeswrong 仓库，三种解析模式的判定逻辑：https://github.com/arethetypeswrong/arethetypeswrong.github.io
- Commander.js 文档，命令与选项定义：https://commanderjs.org/

## 总结

脚手架的发布物由四段拼成：构建产物、声明文件、可执行脚本、随包资产。四段任何一段缺了，`npm publish` 都不会拦你，但用户装上就会遇到某一类失败。

本文的实测给出三个可复用的数字：依赖分组错了，产物差 175 倍、启动差 5.2 倍；`dts` 关掉后严格模式报 TS7016，默认模式静默变成 `any`；模板路径依赖 `dist/../templates` 这个层级，改 `outDir` 就会断。

发布前跑四道校验，把这些问题挡在提交阶段，比让用户帮你发现要便宜得多。
