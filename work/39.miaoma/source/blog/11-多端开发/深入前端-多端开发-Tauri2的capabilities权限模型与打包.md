# 深入前端：多端开发 Tauri 2 的 capabilities 权限模型与打包配置

## 纲要

已有文章讲过桌面端的进程模型与通用打包签名，本文不重述 Electron 与 Tauri 的对比，也不讲证书怎么申请。这里只看一个具体工程：文档仓的桌面壳是怎么用 Tauri 2 的 capabilities 文件约束前端权限的，权限声明与 Rust 侧插件初始化是否对得上，打包配置指向的产物在仓库里是否真的存在。

源码是 A 类素材：tauri.conf.json、capabilities/default.json、lib.rs、Cargo.toml 与桌面包的 package.json 都逐项核对。容器里用 Node 解析这些 JSON 与文本，输出一张静态取证表。因为环境没有 Rust 工具链、图形界面与签名材料，本文不产出真实安装包体积或冷启动耗时，所有结论按静态取证口径写明。

## 桌面壳的真实形态

仓库里的 apps/frontend/desktop 目录非常薄：package.json、src-tauri 目录，没有前端 src 目录。src-tauri 下有 Cargo.toml、Cargo.lock、build.rs、tauri.conf.json、capabilities 目录、icons 目录和 src 目录。Rust 源码只有两个文件，main.rs 是入口，lib.rs 里注册了一个 greet 命令并初始化 shell 插件。

```rust
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application")
}
```

前端包只声明了三个依赖相关字段：dependencies 里有 @tauri-apps/api 与 @tauri-apps/plugin-shell，devDependencies 里有 @tauri-apps/cli。脚本只有一个 tauri，指向 cli 提供的命令。没有前端源码，也没有任何 invoke 调用点。这意味着当前快照里的桌面壳是一个可编译的骨架，业务页面来自另一个 web 包的构建产物，而不是这个目录里的代码。

配置里 frontendDist 指向 ../../web/dist。容器检查这个路径在快照中不存在，因为构建产物没有入库。这是很常见但必须说清的状态：静态取证只能确认路径写法，不能确认打包时前端资源是否就绪。真机打包时，如果 beforeBuildCommand 没有先把 web 构建出来，tauri build 会在收集前端资源那一步失败。

当前 beforeDevCommand 与 beforeBuildCommand 都是 echo 占位命令，没有真正启动或构建前端。这与缺少前端 src 目录互相印证：仓库给的是权限与打包的骨架，不是一条已经打通的开发链路。

## capabilities 文件怎么工作

Tauri 2 把前端能调用的 API 拆成一条条 permission，再用 capability 把若干 permission 授予某些窗口或 webview。capabilities 目录下的文件默认全部启用；一旦在 tauri.conf.json 的 app.security.capabilities 里显式列出标识符，就只启用列出来的那些。当前配置没有这个字段，因此目录里的 default.json 自动生效。

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": ["core:default", "shell:allow-open"]
}
```

四个字段的含义很直接。identifier 是能力标识，供配置里引用；windows 是窗口标签数组；permissions 是授予的权限标识数组；schema 指向构建时生成的权限清单，用于编辑器补全。当前文件没有 scope、platforms 与 remote，因此没有额外作用域限制、没有平台筛选、没有远程页面访问授权。

关键点是 windows 写的是标签，不是标题。配置里窗口标题是中文界面文字，但 capability 写的是 main。Tauri 2 在不显式指定 label 时给第一个窗口默认标签 main，所以二者能对上。若后来新增窗口并指定自定义 label，却没有把它加进 capability，那个窗口拿不到任何授予的权限，invoke 会失败。

| 字段 | 当前值 | 作用 |
|---|---|---|
| identifier | default | 能力标识 |
| windows | main | 按窗口标签授权 |
| permissions | core:default、shell:allow-open | 两条权限入口 |
| scope | 不存在 | 没有细化到 URL 或路径 |
| platforms | 不存在 | 应用于全部平台 |
| remote | 不存在 | 只允许打包在应用内的代码调用 |

还有一个容易忽略的规则：自定义 Rust 命令默认对所有窗口开放。官方文档说明，通过 invoke_handler 注册的命令默认允许所有窗口和 webview 调用，若要限制，需要在 build.rs 里用 AppManifest 的 commands 字段声明。当前 build.rs 只有一行 tauri_build::build()，没有这层约束，所以 greet 对所有窗口可用。capability 管的是内置 API 与插件命令，不自动管业务命令。

## core:default 到底给了什么

core:default 不是一条权限，而是一组默认权限的入口。官方文档列出它自动包含九个分组：app、event、image、menu、path、resources、tray、webview、window。每个分组再包含若干 allow 项，例如 event 分组的默认值含 listen、unlisten、emit、emit-to；path 分组含 resolve、join、normalize、dirname、basename 等纯路径计算命令。

这意味着一行 core:default 的覆盖面比直觉大。它没有直接给文件系统读写，也没有给对话框，但它给了窗口信息、事件总线、菜单、托盘与路径解析等一整套基础能力。容器静态核对确认：capabilities 里没有 fs 前缀、没有 dialog 前缀的权限。因此当前声明的最小权限面是「基础核心能力加一条打开外部链接」，而不是「只给 greet 用」。

第二条权限 shell:allow-open 与 Rust 侧相互印证。lib.rs 里确实调用了 tauri_plugin_shell::init()，Cargo.toml 里 tauri-plugin-shell 的版本是 2，前端也声明了 plugin-shell 的 api 包。容器检查项为 true，说明插件初始化与权限声明成对出现。若只写权限不初始化插件，或者只初始化插件不写权限，前端调用 open 时会在不同层失败，排错方向完全不同。

当前 capability 没有 scope 字段。对 shell:allow-open 来说，作用域决定了允许打开哪些 URL 或路径；没有细粒度 scope 时，应按插件默认行为理解，不要误以为它只允许某一类白名单链接。产品若要收紧，应显式给出 scope，并在前端只传受控的 URL，而不是把用户输入直接交给 open。

```mermaid
flowchart TD
    A[前端页面 invoke 或插件 API] --> B{窗口标签是否在 capability 的 windows 中}
    B -->|否| C[拒绝调用]
    B -->|是| D[合并该窗口所有 capability 权限]
    D --> E{core:default 组是否覆盖}
    E -->|是| F[允许核心 API]
    D --> G{shell:allow-open 是否授予}
    G -->|是且插件已初始化| H[允许打开外部链接]
    G -->|插件未初始化| I[插件调用失败]
    D --> J[自定义命令默认对所有窗口开放]
```

## 打包配置的静态取证

容器解析 tauri.conf.json 与相关文件，得到下面这张表。所有数值来自仓库快照，产品名与包名已在输出中脱敏。

| 检查项 | 取值 | 说明 |
|---|---|---|
| 配置 schema | https://schema.tauri.app/config/2 | Tauri 2 配置 |
| 窗口数量 | 1 | 只有一个窗口 |
| 显式 label | 否 | 默认标签 main |
| 窗口尺寸 | 1500 乘 900 | 配置直接给出 |
| 主题 | Light | 界面主题 |
| csp | null | 未设置内容安全策略 |
| capabilities 字段 | 不存在 | 目录下能力自动启用 |
| frontendDist | ../../web/dist | 快照中不存在 |
| bundle.active | true | 启用打包 |
| bundle.targets | all | 全部平台产物 |
| 图标数量 | 5 | 含 Windows 与 macOS 图标 |
| beforeDevCommand | echo 1 | 占位 |
| beforeBuildCommand | echo 2 | 占位 |

这张表里有三处值得单独说。第一，csp 是 null，意味着没有用 Tauri 的 CSP 配置收紧 WebView 能加载的资源。对于要嵌入外部内容的应用，这是明显的安全缺口；对于纯本地页面，风险小一些，但仍应结合远程访问能力一起评估。第二，bundle.targets 是 all，会在支持的平台上尝试产出所有格式，真实打包时通常需要按平台裁剪并配置签名材料。第三，图标列表包含 ico、icns 与多尺寸 png，形态齐全，但仓库没有 dist 产物，因此无法验证这些图标是否被正确读取。

容器没有安装 Rust 工具链，也没有图形界面与签名材料，因此没有跑 tauri build。本文的打包部分只做配置取证，不提供安装包体积、构建耗时或冷启动数字。把它和通用打包签名篇放在一起读时，不要混用两篇的指标口径。

## 权限与调用面的错配

一个有意思的现象是：权限面比实际调用面宽。capability 给了 core:default 与 shell:allow-open，Rust 侧却只有一个 greet 命令，前端目录里没有任何 invoke 或 open 的调用点。也就是说，快照里能看到的业务需要几乎为零，但授予的权限已经覆盖事件、窗口、菜单、托盘与外部链接。

这种错配在脚手架阶段很常见：先按模板把默认能力拷进来，等业务代码补全后再回头收窄。问题在于回头那一步经常被忘掉。更稳的做法是先在 capability 里只留必需项，调用点出现时再逐条加，同时给每条权限写清用途。对 shell:allow-open 这类能触及系统外部程序的权限，尤其应该按需开启。

另一个错配是自定义命令的可见性。greet 默认所有窗口可调用，但 capability 的 windows 只写了 main。如果未来新增设置窗口，它依然能调用 greet，因为自定义命令不走 capability 的授权链。要限制它，得改 build.rs 的 AppManifest。理解这条分界线，才能解释为什么改 capability 没挡住某个业务命令。

在容器里核对的四个布尔判据是：窗口标签与 capability 对得上、shell 插件与权限成对出现、没有 fs 权限、没有 dialog 权限。四项均为 true。它们只是静态一致性，不等于运行时安全；前端若被攻破，能调用的仍包括 core:default 覆盖的全部基础 API。

## API 速览

| 符号 | 位置 | 作用 |
|---|---|---|
| tauri.conf.json | src-tauri 根 | 窗口、构建、打包与安全配置 |
| app.security.capabilities | 配置文件字段 | 显式启用能力列表 |
| capabilities/default.json | capabilities 目录 | 默认能力定义 |
| identifier | capability 字段 | 能力标识 |
| windows | capability 字段 | 按窗口标签授权 |
| permissions | capability 字段 | 权限标识数组 |
| scope | capability 字段 | 细化到 URL 或路径的作用域 |
| core:default | 权限入口 | 九组核心默认权限 |
| shell:allow-open | 插件权限 | 允许打开外部链接 |
| tauri_plugin_shell::init | lib.rs | 初始化 shell 插件 |
| generate_handler | lib.rs | 注册自定义命令 |
| AppManifest.commands | build.rs 可选项 | 限制自定义命令可见窗口 |
| frontendDist | build 字段 | 前端构建产物路径 |

## Demo 简单示例

下面是一段静态核对脚本，完全在容器本地盘运行，不启动 Rust 构建。包名与产品名做了脱敏。

```javascript
import fs from 'node:fs'
import path from 'node:path'

const root = '/src/apps/frontend/desktop'
const conf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8'))
const cap = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/capabilities/default.json'), 'utf8'))
const lib = fs.readFileSync(path.join(root, 'src-tauri/src/lib.rs'), 'utf8')

const label = conf.app.windows[0].label ?? 'main'
const commands = [...lib.matchAll(/#\[tauri::command\][\s\S]*?fn\s+(\w+)/g)].map(m => m[1])
const plugins = [...lib.matchAll(/\.plugin\((tauri_plugin_\w+)/g)].map(m => m[1])

console.log({
  windowLabel: label,
  capabilityMatches: cap.windows.includes(label),
  permissions: cap.permissions,
  commands,
  plugins,
  frontendDistExists: fs.existsSync(path.resolve(root, conf.build.frontendDist)),
  hasFsPermission: cap.permissions.some(p => p.startsWith('fs:')),
})
```

输出会确认 capability 与默认窗口标签匹配、权限只有两条、命令只有 greet、插件只有 shell、frontendDist 不存在、没有 fs 权限。把 hasFsPermission 改成检查 shell 权限与插件初始化是否成对，就能再得到一条一致性判据。

## 项目难点与解决方案

难点一，权限名是入口不是清单。解决方式是记住 core:default 展开成九组默认权限，审计时要按展开后的覆盖面评估，不能只看字符串数量。

难点二，窗口标签与标题容易混。解决方式是把 label 当成唯一标识，配置里不写 label 时按默认的 main 理解；新增窗口必须同步更新 capability 的 windows 数组。

难点三，自定义命令不走 capability。解决方式是理解 generate_handler 的默认开放语义，需要限制时用 build.rs 的 AppManifest.commands，而不是在 capability 里加权限。

难点四，静态快照缺少前端产物。解决方式是把 frontendDist 存在性与 beforeBuildCommand 是否真实列成检查项，打包前先确认 web 包已构建；本文不把缺失状态伪装成已验证的打包结果。

## 面试考点精讲

### 题目1：Tauri 2 的 capability 到底管什么，为什么自定义命令改 capability 管不到？

【标准答案】

① capability 管的是前端能调用的 API 面。它把若干 permission 按窗口标签授予，字段包括 identifier、windows、permissions，可选 scope、platforms 与 remote。示例里授予 core:default 与 shell:allow-open，所以主窗口能调用核心默认 API 与打开外部链接。

② 窗口匹配看 label 不看 title。配置里窗口标题是界面文字，capability 写的是 main，靠的是默认标签。若新增窗口并指定别的 label，却没有加进 windows，那个窗口不会拿到这些权限，调用会失败。

③ 自定义命令是另一条路径。官方文档说明，通过 invoke_handler 注册的命令默认对所有窗口开放，要限制得在 build.rs 里用 AppManifest.commands 声明。因此改 capability 里的 permissions 不会挡住 greet 这类业务命令，这是权限模型里最容易踩的边界。

【场景延伸】

- 如果应用有多个敏感窗口，应该给每个窗口单独写 capability，而不是用通配符一次授予全部。
- 如果业务命令涉及文件写操作，除了限制窗口，还要在 Rust 侧校验参数，不能把安全完全交给前端配置。

【追问】

- capability 文件放多个会怎样？答：默认全部启用，窗口属于多个 capability 时会合并权限面；若在配置里显式列 capabilities 字段，则只启用列出的那些。
- core:default 包含文件系统写权限吗？答：不包含，它展开为 app、event、image、menu、path、resources、tray、webview、window 九组默认项，path 组主要是路径计算，实际读写要另外授予 fs 权限。

【易错】

把窗口标题当成授权键是最常见误解。title 是给人看的文字，label 才是机器标识。

### 题目2：配置里只有两条权限，为什么说权限面并不小？

【标准答案】

① core:default 是权限入口的聚合。官方文档明确列出它自动包含九组默认权限，覆盖应用信息、事件、图像、菜单、路径计算、资源、托盘、webview 与窗口。每一行核心 API 的 allow 项都算在里头，因此两条声明的实际覆盖面远超表面。

② shell:allow-open 是与系统交互的能力。lib.rs 里初始化了 shell 插件，Cargo.toml 版本是 2，前端也装了对应 api 包，容器静态核对确认插件与权限成对。若没有 scope 限制，应按插件默认行为理解，不要凭空认为只允许某些白名单地址。

③ 当前没有 fs 与 dialog 权限，这是好事。容器检查确认 capabilities 里没有这两类前缀，说明文件读写与系统对话框未被默认打开。评估权限面要按「已授予的默认组展开后再看有没有高危项」的顺序，而不是只数权限数组的长度。

【场景延伸】

- 若应用只需要展示本地页面，可以把 core:default 拆成更细的几组，只保留实际用到的能力。
- 若明确要打开外部链接，应给 shell:allow-open 配 scope，并在前端只传受控 URL，避免把用户输入直接交给系统。

【追问】

- 没有 scope 字段意味着什么？答：意味着没有在该 capability 里进一步限定作用对象，按插件默认行为执行；安全审计时应视为需要确认的开放项。
- 插件初始化缺失会怎样？答：权限写了但插件没 init，前端调用对应 API 会在插件层失败；反过来插件 init 了但没权限，会在授权层失败，两者排错方向不同。

【易错】

把 core:default 当成只给应用版本号一类只读能力，会低估前端被攻破后的影响面。

### 题目3：这份桌面壳配置离真正打包还差什么，为什么本文不给体积数字？

【标准答案】

① 前端产物不在快照里。frontendDist 指向 ../../web/dist，容器检查路径不存在；beforeDevCommand 与 beforeBuildCommand 都是 echo 占位，没有真实启动或构建前端。真机打包前必须先构建 web 包，否则资源收集阶段就会失败。

② 没有前端源码与调用点。desktop 目录没有 src，前端包只声明 api、plugin-shell 与 cli 三个依赖，容器扫描到的脚本文件数为零。也就是说，当前快照是权限与打包骨架，不是一个已经接通业务页面的应用。

③ 没有 Rust 工具链与签名材料。容器只做 JSON 与文本解析，没有跑 tauri build，也没有图形界面、证书或平台 SDK。安装包体积、构建耗时与冷启动数字都依赖具体平台与签名配置，硬给数字就是编造。本文所有打包结论按静态取证口径标注。

【场景延伸】

- 如果是脚手架验收，静态核对这些字段已经足够；如果是发布前检查，还必须补齐产物存在性、签名配置与目标平台矩阵。
- bundle.targets 配成 all 在快照阶段没问题，真正发布时通常按平台分别构建，避免为不需要的平台准备签名材料。

【追问】

- csp 为 null 一定不安全吗？答：不一定，要看页面是否加载外部资源；但若应用要嵌入第三方内容，就应显式配置 CSP 并重新评估 remote 能力。
- 图标数量齐全是否代表打包没问题？答：不代表，它只说明列表里有五种形态文件；能否被正确读取要在真实构建中验证。

【易错】

把静态取证当成运行验证。本文没有启动应用，也没有产出安装包，任何关于体积与启动速度的结论都不属于本文。

## 参考文档

- https://v2.tauri.app/security/capabilities/
- https://v2.tauri.app/security/permissions/
- https://v2.tauri.app/reference/acl/core-permissions/
- https://v2.tauri.app/develop/configuration-files/
- https://v2.tauri.app/plugin/shell/
- https://v2.tauri.app/distribute/
- https://schema.tauri.app/config/2

## 总结

这份桌面壳的 capabilities 只有两条权限：core:default 与 shell:allow-open，窗口按默认标签 main 匹配，Rust 侧确实初始化了 shell 插件并注册了 greet。看起来很简洁，但 core:default 展开后有九组核心能力，自定义命令又默认对所有窗口开放，因此真实权限面比数组长度大。

打包侧是骨架状态：frontendDist 指向的产物不在快照里，构建前后命令都是占位，没有前端源码，也没有 Rust 构建与签名材料。容器只能做静态一致性取证，不能给体积与启动数字。把权限展开规则、窗口标签语义和自定义命令可见性记牢，比背配置字段更有用。
