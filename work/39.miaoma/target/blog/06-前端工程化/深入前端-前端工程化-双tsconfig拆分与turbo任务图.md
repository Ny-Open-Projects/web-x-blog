# 深入前端: 前端工程化-双tsconfig拆分与turbo任务图

## 纲要

- **为什么拆**：浏览器构建与服务端构建的目标、模块格式、类型严格度完全不同
- **三份配置**：根 `tsconfig.json` 管公共规则，`tsconfig.client.json` 与 `tsconfig.server.json` 是两套基座
- **继承链**：四类包各接一份基座，前端应用再多一层 `references`
- **差异项**：`module`、`target`、`moduleResolution`、`jsx`、`strictNullChecks`、`declaration` 六项决定了两边不能共用
- **turbo 任务图**：`dependsOn` 的 `^build` 决定拓扑顺序，`outputs` 决定缓存里装什么
- **实测**：空 `outputs` 命中缓存 26 ms 但 `dist` 消失，声明 `dist/**` 后命中 19 ms 且产物恢复
- **缓存口径**：冷构建约 1.3 s，命中后 19 ms，差两个数量级
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

一个仓库里同时有浏览器代码和服务端代码时，TypeScript 配置会迅速变成一团。浏览器要 DOM 类型、ES 模块、打包器解析；服务端要 CommonJS、装饰器元数据、声明文件。把这些塞进一份 `tsconfig.json`，只能靠一堆 `if` 式的覆盖，最后还是有一边将就。

仓库的做法是拆成两份基座，让每个包按运行环境继承。再往上，用 turbo 把构建任务串成图，靠缓存把重复构建压到几十毫秒。这套组合不复杂，但有几个点一旦写错，构建看起来成功，产物其实是空的。

## 两份基座的分工

根目录有两份配置文件，文件名直接标了适用面。

`tsconfig.client.json` 面向浏览器：

```json
{
    "compilerOptions": {
        "target": "ES2020",
        "lib": ["ES2020", "DOM", "DOM.Iterable"],
        "module": "ESNext",
        "moduleResolution": "bundler",
        "allowImportingTsExtensions": true,
        "isolatedModules": true,
        "noEmit": true,
        "jsx": "react-jsx",
        "strict": true
    }
}
```

`tsconfig.server.json` 面向 Node：

```json
{
    "compilerOptions": {
        "module": "commonjs",
        "declaration": true,
        "emitDecoratorMetadata": true,
        "experimentalDecorators": true,
        "target": "ES2021",
        "sourceMap": true,
        "incremental": true,
        "strictNullChecks": false,
        "noImplicitAny": false
    }
}
```

两份配置放在根目录，不放在某个包里，是为了让所有包都能用相同的相对路径继承。包自己的 `tsconfig.json` 只写四行：

```json
{
    "extends": "../../tsconfig.client.json",
    "include": ["src/**/*"]
}
```

这种写法把公共规则集中到两处，包级配置只负责声明范围。改一次基座，所有继承它的包同时生效，不会出现五个包五套 `target` 的情况。

## 根配置其实没人继承

仓库根目录还有一份 `tsconfig.json`，定义了 `strict`、`target: es2018`、`noUncheckedIndexedAccess`、`importHelpers` 等一堆规则。但全仓搜索 `extends` 会发现，没有任何一份配置继承它。

四类包继承的是 `tsconfig.client.json`，服务端继承的是 `tsconfig.server.json`，根配置成了一份孤儿。

这不是 bug，但会误导人。新人改根配置，发现构建行为没变，再花半小时找原因。工程上要么让两份基座 `extends` 根配置，把真正公共的部分收敛；要么删掉根配置，避免出现第三份事实源。

仓库选择了第三条路：保留但不用。这在示例仓库里可以接受，在生产仓库里应该修。

## 六项关键差异

把两份基座逐项对照，真正不能合并的只有六项。

| 配置项 | client | server | 影响 |
|---|---|---|---|
| `module` | `ESNext` | `commonjs` | 产物的模块格式，决定 `require` 还是 `import` |
| `target` | `ES2020` | `ES2021` | 语法降级程度，ES2021 多了逻辑赋值、数字分隔符、`replaceAll` 等 |
| `moduleResolution` | `bundler` | 默认 node | 是否允许无扩展名导入、是否读 `exports` |
| `declaration` | 未开（`noEmit` 不许共存） | `true` | 是否产出 `.d.ts`，跨包类型解析依赖它 |
| `jsx` | `react-jsx` | 未设置 | 是否编译 JSX，以及用哪套运行时 |
| `strictNullChecks` | 由 `strict` 打开 | 显式关闭 | `null` 能否赋给其他类型 |

`lib` 不进差异表：不写 `lib` 时默认库随 `target` 走，两侧其实都含 `DOM`，服务端也因此认识 `document`。这是隐患，不是差异，下面的易错点还会回到它。

前四项是硬的，必须分开。第五项只对前端有意义。第六项最能说明问题：同一段返回 `null` 的代码，在两份配置下的结果完全不同。

容器里做了这个对照：

```ts
export function pick(): string {
    return null
}
```

用 client 配置编译，报 `TS2322`，退出码 2；用 server 配置编译，通过，退出码 0。

这不是谁对谁错，而是两边的历史包袱不同。服务端代码大量来自装饰器与 ORM，严格空值检查一开就成百上千个错误，只能关掉；前端新代码没有这个包袱，应该开着。

一份配置无法同时满足这两种诉求，这就是拆分的根本原因。

## 第三种配置：应用层的 references

前端应用比包多一层。它的 `tsconfig.json` 不写编译选项，只做项目引用：

```json
{
    "files": [],
    "references": [
        { "path": "./tsconfig.app.json" },
        { "path": "./tsconfig.node.json" }
    ]
}
```

`tsconfig.app.json` 继承 client 基座，编译 `src`；`tsconfig.node.json` 单独一套，只编译 `vite.config.ts`，因为那份配置跑在 Node 里，需要 `ES2023` 的库与 Bundler 解析。

这一层拆分的目的是隔离。`vite.config.ts` 会 import Node 内置模块，如果和浏览器代码放一起编译，要么给浏览器代码塞进 Node 类型，要么让配置文件失去类型检查。分开之后，两边各自干净。

`references` 还带来增量构建能力。TypeScript 会为每个被引用的项目生成 `.tsbuildinfo`，下次只重编变化的项目。前提是 `composite` 打开，仓库里没有开，所以这层能力目前是闲置的。

## 服务端的两份配置

服务端目录下有两份：`tsconfig.json` 与 `tsconfig.build.json`。

前者继承 server 基座，加一个 `outDir`；后者继承前者，排除测试与产物：

```json
{
    "extends": "./tsconfig.json",
    "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

开发时用前者，类型检查覆盖测试文件；构建时用后者，把测试排除掉，避免 `dist` 里混进 `*.spec.js`。

这是很标准的双配置模式，和前端的两份基座是同一个思路：不同场景需要不同的文件集合，不要用一份配置加运行时判断。

## turbo 的任务图

根目录的 `turbo.json` 定义四类任务：

```json
{
    "tasks": {
        "build:watch": { "cache": false, "persistent": true },
        "build": { "dependsOn": ["^build"], "outputs": [] },
        "dev": { "cache": false, "persistent": true },
        "typecheck": { "cache": false, "persistent": true }
    },
    "cacheDir": ".turbo/cache"
}
```

`dependsOn: ["^build"]` 里的 `^` 表示上游依赖的同名任务。一个包依赖另一个包时，turbo 会先构建被依赖的包，再构建当前包。这就是任务图的拓扑排序。

`persistent: true` 标记常驻任务，`dev` 与 `build:watch` 都属于这一类。turbo 不会等它们结束，也不会把它们纳入缓存的完成判定。

`typecheck` 同时设了 `cache: false` 与 `persistent: true`，这个组合有点奇怪。类型检查是一次性任务，不是常驻进程；设成 persistent 会让 turbo 把它当成不会退出的进程，在某些版本里影响调度。更重要的是 `cache: false`，意味着每次都要全量跑一遍类型检查，哪怕源码没变。

```mermaid
flowchart TB
    subgraph 配置继承
        R[tsconfig.json 孤儿] -.未使用.-> C[tsconfig.client.json]
        R -.未使用.-> S[tsconfig.server.json]
        C --> P1[packages/core]
        C --> P2[packages/react]
        C --> P3[packages/shadcn]
        C --> W[apps/web]
        S --> B[apps/backend]
    end
    subgraph 任务图
        L[lib#build] --> A[web#build]
        L --> SV[server#build]
    end
```

上图左边是配置继承，右边是任务依赖。两张图叠在一起才是完整的构建模型：配置决定怎么编，任务图决定按什么顺序编。

## outputs 为空的陷阱

`build` 任务的 `outputs` 写的是空数组。这行配置的意思是：这个任务没有需要缓存的产物。

turbo 仍然会缓存，但缓存归档里只有任务日志，没有 `dist`。命中缓存时，turbo 跳过执行，把日志恢复出来，然后报告成功。产物呢？不会恢复，因为从来没存进去。

容器里复现了这个过程。准备一个两包的工作区，`packages/lib` 与 `apps/web` 各有一个 `tsc` 构建，`dist` 被 `.gitignore` 忽略。

第一组，`outputs: []`：

| 步骤 | 耗时 | 结果 |
|---|---|---|
| 冷构建 | 约 1.3 s | 生成 dist |
| 再构建一次 | 约 1.3 s | 写缓存 |
| 删除 dist 后构建 | 26 ms，FULL TURBO | 命中缓存，dist 不存在 |

第三行是灾难。CI 上清理了工作区，缓存还在，构建报成功，部署时找不到 `dist`。本地因为 `dist` 一直在，很难发现。

第二组，把 `outputs` 改成 `["dist/**"]`：

| 步骤 | 耗时 | 结果 |
|---|---|---|
| 冷构建 | 约 1.4 s | 生成 dist |
| 删除 dist 后构建 | 19 ms，FULL TURBO | 命中缓存，dist 恢复 |

差别只在一行配置，行为从错误变成正确。

这也解释了为什么很多人觉得 turbo 缓存不可靠：不是缓存不工作，是产物没被声明，缓存恢复了个寂寞。

## 缓存命中的量级

同一台容器、同一份代码，三种状态的耗时：

| 状态 | 耗时 | 说明 |
|---|---|---|
| 冷构建 | 1258 至 1444 ms | 无缓存，两个包各跑一次 tsc |
| 缓存写入 | 1324 至 1876 ms | 执行完再打包缓存，比冷构建还慢 |
| 缓存命中 | 19 至 26 ms | 跳过执行，只解压归档 |

命中比冷构建快五十倍左右。这个倍率会随着包数量增加而放大，因为命中是并行的，执行受 CPU 核数限制。

要注意第一次构建反而更慢，因为要额外写缓存。缓存的价值在第二次之后的重复构建，以及 CI 上跨机器的共享缓存。本地开发如果只构建一次，缓存是净亏。

## 类型检查该不该进缓存

仓库把 `typecheck` 设成 `cache: false`。这意味着每次 `turbo typecheck` 都会把所有包的类型检查重跑一遍。

类型检查是纯函数：输入是源码与配置，输出是诊断信息，没有副作用。这种任务最适合缓存。关掉缓存只有一种合理解释：类型检查的输出不被 turbo 识别为产物，命中了也没东西可恢复。

正确做法是把 `typecheck` 的 `outputs` 设为空、`cache` 设为 `true`，让 turbo 缓存退出码与日志。命中时直接返回上次的结果，几秒钟的检查变成几十毫秒。

代价是缓存失效的判断要准确。`tsconfig` 变更、依赖版本变更、源码变更都要让哈希变化，否则会拿到过期的通过结果。turbo 默认会把包内文件与锁文件纳入哈希，这几项通常够用。

## 一份可复用的最小配置

把上面的经验收成一个最小工作区，三份配置加一张任务图：

```json
{
    "tasks": {
        "build": {
            "dependsOn": ["^build"],
            "inputs": ["src/**/*.ts", "tsconfig.json"],
            "outputs": ["dist/**"]
        },
        "typecheck": {
            "dependsOn": ["^build"],
            "outputs": []
        }
    }
}
```

`inputs` 显式声明参与哈希的文件，避免把 `dist`、日志、临时文件算进去，减少无谓的缓存失效。`outputs` 声明产物，命中时才能恢复。`typecheck` 依赖上游构建，因为跨包类型解析需要上游的声明文件。

这三行看起来是细节，实际决定了缓存是帮手还是陷阱。

## 环境变量也会进哈希

构建产物经常依赖环境变量：接口地址、是否压缩、是否生成 sourcemap。这些变量不写进源码，只从进程环境读。如果缓存键不包含它们，同一份源码在测试环境与生产环境构建，会命中同一份缓存，产物张冠李戴。

turbo 的处理方式是在任务配置里显式声明 `env`：

```json
{
    "tasks": {
        "build": {
            "env": ["NODE_ENV", "VITE_API_BASE"],
            "outputs": ["dist/**"]
        }
    }
}
```

声明之后，这两个变量的值参与哈希，值变则缓存失效。没声明的变量不进哈希，改了也不会触发重建，这是最容易踩的坑。

有一个例外要记住：`NODE_ENV` 在 turbo 里有特殊处理，某些版本会自动纳入。不要依赖这种隐式行为，显式写出来更稳。

同理，`.env` 文件如果被读进构建，也要放进 `inputs`。文件内容变了但哈希没变，构建就会用旧值，排查时很难想到是缓存导致的。

还要注意密钥类变量不要进缓存键。把它们写进 `env` 会让哈希包含敏感值，虽然不会泄露明文，但会让缓存随密钥轮换全部失效。构建期不需要的变量，就不要声明。

## API 速览

| 配置项 | 取值 | 作用 |
|---|---|---|
| `extends` | 相对路径 | 继承另一份配置，后写的覆盖先写的 |
| `references` | 项目路径数组 | 声明项目引用，支持增量构建 |
| `composite` | `true` | 允许被引用，生成 `.tsbuildinfo` |
| `noEmit` | `true` | 只检查不产出，适合前端与类型检查 |
| `declaration` | `true` | 生成 `.d.ts`，跨包类型解析需要 |
| `moduleResolution` | `bundler` / `node` | 决定导入解析规则 |
| `dependsOn` | `["^build"]` | turbo 的上游任务依赖 |
| `outputs` |  glob 数组 | 声明缓存产物，命中时恢复 |
| `inputs` | glob 数组 | 声明哈希输入，控制缓存失效 |
| `persistent` | `true` | 标记常驻任务，不参与完成判定 |
| `cache` | `false` | 关闭该任务的缓存 |

## Demo 简单示例

一个两包工作区，验证配置拆分与缓存行为：

```json
{
    "name": "acme-mono",
    "private": true,
    "packageManager": "npm@10.8.2",
    "workspaces": ["packages/*", "apps/*"]
}
```

```json
{
    "name": "@acme/lib",
    "scripts": {
        "build": "tsc -p tsconfig.json"
    }
}
```

```json
{
    "extends": "../../tsconfig.client.json",
    "include": ["src/**/*"],
    "compilerOptions": {
        "noEmit": false,
        "allowImportingTsExtensions": false,
        "declaration": true,
        "outDir": "dist"
    }
}
```

`allowImportingTsExtensions` 只在 `noEmit` 或 `emitDeclarationOnly` 为真时被允许。client 基座靠 `noEmit` 打开了它，这里要真的产出 `.d.ts`，就得把 `noEmit` 关掉，所以必须同时把它覆盖成 `false`，否则 `tsc` 直接报 TS5096，构建根本跑不起来。想保留 `.ts` 后缀导入的包，则应改走 `emitDeclarationOnly`，把产物交给打包器。

跑两次 `turbo run build`，第二次应该看到 `FULL TURBO`。然后删掉 `dist` 再跑一次：如果 `outputs` 是空数组，命令成功但 `dist` 不在；改成 `["dist/**"]`，`dist` 会被恢复。

这个对照不需要真实项目，十分钟能搭完，值得每个新仓库初始化时做一遍。

## 项目难点与解决方案

### 难点一：三份配置的事实源

根配置、client 基座、server 基座各有一套规则，包级配置再覆盖。改一个 `target` 要判断它落在哪一层，新人很容易改错层。

解决方案是收敛成两层：根配置只放与运行环境无关的规则，两份基座继承它，包级配置只写 `include` 与 `outDir`。更进一步，用 `tsc --showConfig` 检查最终生效的配置，把它纳入 CI，任何非预期的覆盖都会被发现。

### 难点二：缓存命中但产物缺失

`outputs` 为空时，缓存只装日志。CI 报成功，部署找不到文件。这类问题在本地很难复现，因为本地产物一直在。

解决方案是把 `outputs` 当作必填项，构建任务必须声明产物 glob；再加一条 CI 检查，缓存命中后断言关键产物存在，不存在就失败。让错误在构建阶段暴露，而不是在部署阶段。

### 难点三：类型检查拖慢流水线

`typecheck` 关掉缓存后，每次全量跑。包一多，光类型检查就几分钟，开发者开始绕过它。

解决方案是开启缓存并把 `outputs` 设为空，让 turbo 缓存退出码；同时用 `inputs` 精确声明参与哈希的文件，避免日志与产物造成假失效。缓存命中时，类型检查从分钟级降到秒级。

### 难点四：常驻任务的边界

`dev` 与 `build:watch` 设了 `persistent`，turbo 不会等它们结束。如果误把 `build` 也设成常驻，任务图永远等不到完成，CI 会挂住。

解决方案是把常驻任务限制在本地开发，CI 只跑一次性任务；在 `turbo.json` 里用注释或文档写清哪些任务是常驻的，避免后来者照抄。

## 面试考点精讲

### 题目1：为什么前端与服务端要拆两份 tsconfig

【标准答案】

① 模块格式不同。浏览器代码最终交给打包器，用 `ESNext` 加 `bundler` 解析，允许无扩展名导入、允许读 `exports` 条件；服务端代码跑在 Node 里，用 `commonjs` 加 node 解析，产出的 `require` 才能被运行时直接加载。一份配置无法同时产出两种格式。

② 类型环境不同。浏览器需要 `DOM` 与 `DOM.Iterable`，否则 `document`、`window`、`fetch` 都不认识；服务端需要 Node 类型与装饰器元数据，`emitDecoratorMetadata` 只在服务端有意义。把两套类型塞进一份配置，会让前端代码意外拿到 Node 全局，掩盖真正的环境错误。

③ 严格程度不同。前端新代码可以开 `strict` 与 `strictNullChecks`，服务端受 ORM 与装饰器历史代码拖累，往往只能关掉空值检查。容器里用一段返回 `null` 的函数验证过：client 配置报 `TS2322`，server 配置通过。这不是谁更正确，而是两边的迁移成本不同，必须允许不同标准共存。

【场景延伸】

- 同构应用要三份配置：浏览器、Node、共享代码。共享代码的配置不能引用 DOM 或 Node 专有类型，否则两边都会污染。
- 组件库对外发布时用 client 配置，但要关掉 `noEmit`、打开 `declaration`，并同时把 `allowImportingTsExtensions` 关掉，否则 `tsc` 会报 TS5096；消费方拿到的 `.d.ts` 不能包含 DOM 之外的全局依赖。
- 测试代码通常单独一份配置，允许 `jest` 或 `vitest` 全局，不污染生产代码。

【追问】

- 问：能不能用一份配置加 `lib` 覆盖实现？答：可以覆盖库，但覆盖不了 `module` 与 `moduleResolution` 的组合，也覆盖不了 `noEmit` 与 `declaration` 的冲突。多环境项目最终还是要拆。
- 问：拆分配置后怎么保证公共规则一致？答：抽一份基础配置让两份都继承，公共规则只写一处；再用 `tsc --showConfig` 在 CI 里比对关键字段。

【易错】

把 `extends` 当成合并，以为子配置会自动带上父配置的 `include`。实际上 `include` 与 `exclude` 不被继承，子配置不写就会用默认值，编译范围可能与预期完全不同。另一个易错点是以为 `lib` 默认不含 DOM，实际上在不指定 `lib` 时，默认库会随 `target` 变化，服务端也可能认识 `document`。

### 题目2：turbo 的 outputs 为空会发生什么

【标准答案】

① 缓存照常工作，但只装日志。turbo 判断任务是否可缓存，看的是 `cache` 字段，不是 `outputs`。`outputs` 为空时，归档里只有 `.turbo/turbo-build.log`，没有构建产物。任务被标记为成功，缓存也写入了。

② 命中时产物不会恢复。第二次构建命中缓存，turbo 跳过执行，把日志解出来，报告 `FULL TURBO`。此时工作区里没有 `dist`，因为从来没被存进去。容器里复现过：空 `outputs` 命中耗时 26 ms，`dist` 不存在；声明 `dist/**` 后命中 19 ms，`dist` 恢复。

③ 危险在于成功是假的。CI 清理工作区后命中缓存，构建步骤绿了，部署步骤找不到文件。本地因为产物一直在，几乎发现不了。这个问题的排查成本很高，因为日志里没有任何错误。

【场景延伸】

- 产物在包外时，`outputs` 要写相对仓库根的路径，比如 `["../../dist/**"]`，写错位置同样不会恢复。
- Next.js 这类框架的产物包括 `.next` 与 `out`，要把两者都列上，漏一个就会出现半套产物。
- 缓存目录本身不要放进 `outputs`，否则会把缓存打包进缓存，形成递归。

【追问】

- 问：怎么验证 outputs 写对了？答：清空产物目录后跑一次命中构建，断言关键文件存在。这条检查应该进 CI，而不是靠人记得。
- 问：outputs 写多了有什么代价？答：归档变大，上传下载变慢，命中后的解压时间变长。只声明真正的产物，不要把整个工作区写进去。

【易错】

以为 `outputs` 只影响缓存上传，不影响命中恢复。实际上它是恢复清单，写什么恢复什么。另一个易错点是把 `outputs` 写成绝对路径，turbo 只接受相对路径，写绝对路径会静默不匹配。

### 题目3：monorepo 的构建缓存怎么设计才可靠

【标准答案】

① 输入要精确。缓存键由文件内容、依赖版本、环境变量、任务配置共同决定。`inputs` 写得太宽，日志与产物变化会让缓存频繁失效；写得太窄，源码改了却命中旧缓存，产出过期结果。合理做法是按源码扩展名与配置文件声明，把产物目录排除。

② 输出要完整。`outputs` 必须覆盖所有下游需要的文件，包括 JS、声明、样式、静态资源。少声明一个目录，命中后就会出现半套产物，错误往往在运行时才暴露。

③ 失效要可解释。缓存没命中时，开发者需要知道为什么。turbo 提供 `--dry=json` 输出每个任务的哈希与输入，配合 `--verbosity` 能看到哈希计算细节。把这套诊断写进文档，比让人猜要高效得多。

【场景延伸】

- 远程缓存要按分支或环境隔离，避免测试分支的产物被生产构建命中。
- 环境变量参与哈希时要显式声明，否则同一份代码在不同环境下会错误复用。
- 缓存体积要设上限并定期清理，否则本地磁盘会被历史归档占满。

【追问】

- 问：为什么第一次构建比不缓存还慢？答：因为要额外计算哈希、打包产物、写归档。缓存的价值在重复构建，单次构建是净亏。
- 问：类型检查能缓存吗？答：能。它没有副作用，输出是诊断信息，缓存退出码与日志即可。前提是输入声明准确。

【易错】

把所有任务都设成 `persistent`，导致 turbo 无法判断完成，CI 挂起。另一个易错点是改了 `turbo.json` 却不清缓存，旧的哈希规则继续生效，出现改了配置没反应的假象。

## 参考文档

- TypeScript 配置继承文档：https://www.typescriptlang.org/tsconfig#extends
- TypeScript 项目引用文档：https://www.typescriptlang.org/docs/handbook/project-references.html
- turbo 任务配置参考：https://turbo.build/repo/docs/reference/configuration
- turbo 缓存机制说明：https://turbo.build/repo/docs/core-concepts/caching
- pnpm workspace 协议：https://pnpm.io/workspaces
- Node 的模块解析算法：https://nodejs.org/api/modules.html

## 总结

双 tsconfig 的本质是按运行环境分叉：浏览器与服务端的模块格式、类型库、严格度都不同，一份配置只能让一边将就。拆成两份基座，包级配置只声明范围，是成本最低的做法。

turbo 任务图解决的是顺序与复用：`dependsOn` 决定谁先构建，`outputs` 决定缓存里装什么。前者写错会乱序，后者写错会得到一次成功的假构建。

仓库里的配置能跑，但有三处可以更好：根配置是孤儿、`outputs` 为空、`typecheck` 关了缓存。这三处不影响正确性，影响生产。判断一份工程配置是否成熟，不看它有多少行，看它有没有把失败模式想在前面。
