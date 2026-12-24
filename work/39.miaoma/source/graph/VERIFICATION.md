# Code 项目运行验证报告（取证凭据）

> 生成时间：2026-12-01
> 目的：用 Docker 真实运行 code 项目，验证架构/API/设计思路判断，**防止 blog 编造**。
> 原则：没验证的不写、空壳的不吹、源码缺失的如实标注。

## 验证环境

| 项 | 值 |
|---|---|
| Docker | Docker Desktop 4.21.1 / Engine 24.0.2 / Linux amd64 |
| 基座容器 | `monitor-verify`（node:20-alpine，源码 `--mount readonly` 挂 `/src`，复制可写层 `/workspace`） |
| F 盘源码 | **只读挂载，未写入任何字节**（exFAT 128KB 簇保护） |
| 依赖安装 | 容器内 `/workspace/*`，pnpm 9.11.0（用项目自带 lockfile） |
| 数据库 | `monitor-verify-pg`（postgres:16，`--network container:monitor-verify` 共享网络栈） |
| 适配说明 | 源码内写死的作者内网 IP（PG `192.168.31.94`、Kafka `192.168.3.58`）在**容器可写层临时改为 localhost**，不动 F 盘原件 |

---

## 1. monitor-platform（对应 12.1 监控平台）

### ✅ 已验证成立

| 验证项 | 方法 | 结果 |
|---|---|---|
| 代码可编译 | `pnpm --filter @monitor/server build`（nest build） | **通过**，0 类型错误 |
| 服务可启动 | `node dist/main.js` + PG 依赖 | **Nest application successfully started** |
| TypeORM 连库 | TypeOrmCoreModule 初始化 | +138ms 成功 |
| Swagger API 文档 | `GET /doc-json` | **返回真实 OpenAPI 3.0 文档** |
| 业务端点 | `GET /api/version` | **返回 `1.0.0`** |

**实测挂载路由清单（来自启动日志）：**
```
POST /api/auth/login      POST /api/auth/logout     GET  /api/currentUser
GET  /api/me              POST /api/admin/register  GET  /api/version
GET  /api/tracking        GET  /api/span            POST /api/application
PUT  /api/application     GET  /api/application     DELETE /api/application
```

### ⚠️ 关键发现：链路空壳 → 已按业务必要性补写并 Docker 验证

| 发现 | 证据 | 业务必要性评估 | 处理 / blog 写作约束 |
|---|---|---|---|
| **`writeToClickHouse()` 原为空实现** | `KafkaComsumerService.ts:47`，方法体只有 `Logger.log(...)`，无 `client.insert()` | **必需**：监控平台不落库等于没用 | ✅ **已补写**（注入 `CLICKHOUSE_CLIENT`，照 `VersionService.tracking()` 的 insert 模板实现）+ **Docker 真实跑通**（见下方补写验证）。blog 可写「原为空壳→补写→验证」完整过程 |
| `consumeMessages` 误用 `send('tracking', {})` | 生产端请求语义，消费端应为订阅 | **必需**：消费链路错误的根因 | ✅ 补为 `@EventPattern('tracking')` 标准 NestJS 消费；编译验证时发现 `ClientKafka.on()` 不存在（TS2339），已改用装饰器方案 |
| **空壳 `rectIntersection.ts`** | 全库仅 `algorithms/index.ts` re-export，无任何实际调用；真正生效的是 `pointerWithin` | **非必需**：预留接口，业务不依赖 → **不补写** | blog 如实标注「预留算法空壳，未接入」，禁止吹成已实现的碰撞算法 |
| **空壳 `TrailingNode.state.init`** | 源码自带 `(maybe fix)` 注释；`apply()` 在文档变化时兜底 | **非必需**：仅影响首屏，plugin 层有兜底 → **不补写** | blog 如实标注「初始化时机缺陷」，禁止声称首屏必然一致 |
| ClickHouse client 只在 version 模块注入 | 全库 grep `CLICKHOUSE_CLIENT` 仅命中 `clickhouse.module.ts` 与 `version.service.ts` | — | 可写「ClickHouseModule 的 forRoot 动态模块设计」；补写后 consumer 也注入同一 client |
| 作者内网 IP 写死 | database.ts `192.168.31.94`、app.module.ts ClickHouse `localhost:8123`、compose Kafka `192.168.3.58` | — | 可写「本地开发 vs 生产环境配置差异」，属真实工程坑位 |

### ✅ 空壳补写 Docker 验证（2026-12-01，业务必需项）

| 验证项 | 方法 | 结果 |
|---|---|---|
| 补写代码类型正确 | `tsc --noEmit --project apps/backend/monitor/tsconfig.json`，筛补写文件 | **零类型错误**（第一轮 `ClientKafka.on()` TS2339 已修正为 `@EventPattern`） |
| ClickHouse 服务 | `clickhouse/clickhouse-server:24.3` + `--network container:monitor-fix-verify` | `SELECT 1` → 1，`SELECT version()` 正常 |
| 落库闭环 | `verify_clickhouse_insert.mjs`：建表 → insert → query → 内容断言 | **ALL PASS**：`written_rows=1`，query 回读 `event_type=cls / {metric:CLS,value:0.12}` 一致 |

> 补写代码存 `logs/Platform/KafkaComsumerService.fixed.ts`，验证脚本 `logs/Platform/verify_clickhouse_insert.mjs`，可复跑。**仅在容器可写层执行，F 盘课程源码未改一字。** blog 写作依据：监控落库链路「原为空壳，经业务评估补写并在 Docker 验证通过」，禁止写成「课程源码自带完整落库」。

### 📌 可安全展开的技术点（已验证有代码支撑）

- NestJS 分层：ConfigModule / TypeOrmModule.forRootAsync / 全局 Filter / Swagger / 全局前缀 `api`
- ClickhouseModule 的 `forRoot(options)` 动态模块 + `@Global()` + `CLICKHOUSE_CLIENT` 注入 Token 设计
- AuthModule / ApplicationModule / VersionModule 的模块边界
- TypeORM entity 自动同步（`synchronize: true`）的开发期便利与生产风险

---

## 2. lowcode-platform（对应 12.3 低代码）

### ⚠️ 关键发现：服务端沙箱执行不在此代码库

| 发现 | 证据 | blog 写作约束 |
|---|---|---|
| 后端无 docker/沙箱调用 | 全库 grep `docker\|spawn\|exec\|sandbox\|vm2` 于 `apps/backend`（排除 dist/node_modules）**零命中** | **禁止写「服务端 Docker 沙箱执行用户代码的实现」**——那部分不在交付代码里 |
| `runner` 目录为空 | `apps/backend/runner/` 无任何源码文件 | 同上 |
| 后端只有 builder | `apps/backend/builder/src/` 仅 `data-source`（CRUD）+ `application`（CRUD）+ config | 可写「低代码元数据存储与应用的 CRUD 后端」 |
| 前端 Proxy 沙箱真实存在 | `packages/variable-editor/src/codeSandbox.ts`：`createBlackHole()` / `createMockWindow()` / `proxySandbox()` / `with(this)` + `new Function` 黑名单机制 | **可深度展开**：这是真实代码，可写变量作用域隔离、黑名单绕过、Proxy `has` 陷阱等 |
| **依赖腐化：`nest-postgres@0.0.16` 404** | `pnpm install` 报 `ERR_PNPM_FETCH_404 GET https://registry.npmjs.org/nest-postgres/-/nest-postgres-0.0.16.tgz: Not Found` | 工程层可写「依赖下架导致项目不可复现」，禁止声称"项目可直接 npm install 运行" |

### ✅ 前端 Proxy 沙箱运行时验证（实测，非静态推断）

用 esbuild 编译 `codeSandbox.ts` 后在 node 真跑（注入最小 DOM stub），6/7 用例通过：

| 用例 | 实测结果 | 判定 |
|---|---|---|
| 数据树注入 `name + count` | `"hello42"` | ✅ PASS |
| `typeof window`（黑名单） | `"object"`（黑洞代理） | ✅ PASS |
| 修改受保护变量 `name = "hacked"` | `"BLOCKED:name can't be modified"` | ✅ PASS |
| `Object.setPrototypeOf` | `"BLOCKED"` | ✅ PASS |
| 对象冻结 `user.role = "guest"` | 抛 `Cannot assign to read only property` | ✅ PASS（数据树未被污染） |
| **`typeof fetch`（黑名单）** | **`"function"`** | ✅ 实为黑洞（见下方更正） |
| 数据树完整性 | 原始值未变 | ✅ PASS |

> **⚠️ 更正（2026-12-01 16:5x，博客动笔前复核）**：此前把 `typeof fetch === "function"` 误判为「黑名单失效」——**这是错误结论**。黑洞 `createBlackHole()` 返回的是 `new Proxy(function(){}, ...)`，本身即函数类型，typeof 必然是 `function`。用黑洞特征重新精确验证（node 22 原生 strip-types）：
> ```
> fetch.toString()    = ""        ← 黑洞特征（真实 fetch.toString() 是源码字符串）
> fetch === realFetch = false     ← 已被黑洞替换
> fetch().then        = "THEN"    ← 黑洞调用后仍返回黑洞，链式调用可继续，不触发真实网络
> window.toString()   = "[object Object]"  ← window 走 globalVarNames 分支，返回 mockWindow 代理
> document.toString() = ""        ← document 走黑名单分支，返回黑洞
> ```
> **正确结论**：黑名单拦截**生效**。存在两条不同路径——`globalVarNames`（window/self/global/globalThis）→ 返回 mockWindow 代理；`blacklistSet`（fetch/document/XMLHttpRequest/top 等）→ 返回黑洞。**blog 写作依据此更正版，禁止沿用「fetch 黑名单失效」的旧结论。** 沙箱的真实边界不在 fetch 本身，而在于「只防属性访问、不防原型逃逸 / Proxy 递归」等更深层问题，写作时按源码实际机制陈述，不臆造漏洞。

### 📌 可安全展开的技术点（已验证有代码支撑）

- 前端沙箱：`blacklistSet`（top/window/self/fetch/XMLHttpRequest/document…）+ `createBlackHole()` 黑洞代理 + `createMockWindow()` 的 `has/get/set` 陷阱
- `with(this) { return (function(){ 'use strict'; return (${code}) }).call(this) }` 的求值包装
- builder 的 NestJS 模块结构与 TypeORM 配置

---

## 3. doc-editor（对应 12.2 飞书文档）

### ✅ 架构判断已验证（源码静态确认）

| 验证项 | 证据 | 结论 |
|---|---|---|
| 编辑器核心 | `packages/core`、`packages/react`、`packages/shadcn` 的 package.json 含 `@tiptap`/`prosemirror` | Tiptap/ProseMirror 技术栈成立 |
| 服务端 | `apps/backend/server/package.json` | NestJS + TypeORM + pg + `@nestjs/websockets` + `y-postgresql` |
| 协同编辑 | `y-websocket-server-demo` + `y-postgresql` | Yjs 协同链路有代码支撑 |
| **项目无 lockfile** | `pnpm install --frozen-lockfile` 报 `ERR_PNPM_NO_LOCKFILE`，目录确无 `pnpm-lock.yaml` | 工程层可写「无锁文件导致的依赖不可复现风险」，属真实坑位 |
| **✅ 跨平台编译 bug（运行才发现）** | `pnpm --filter @doc-editor/server build` 失败：`TS2307 Cannot find module '../../utils/yjsXmlMentionCollect'`。实际文件 `yjsXMLMentionCollect.ts`（大写 XML），import 写成小写 xml；且导出名是 `yjsXmlMentionCollect`（小写 xml）——**文件名与导出名大小写双重不一致** | **高价值 blog 素材**：Windows 大小写不敏感能跑，Linux/Docker/CI 大小写敏感直接失败。可写「文件名大小写引发的跨平台血案」。禁止声称"服务端开箱即编译通过" |
| **✅ 修正后编译通过** | 容器可写层把 import 路径改为 `yjsXMLMentionCollect`（保留导出名小写）后 `nest build` 成功 | 确认大小写是唯一编译障碍，源码逻辑本身无误 |

### ✅ 运行时验证（已完成）

| 验证项 | 方法 | 结果 |
|---|---|---|
| 服务启动 | 修正大小写 + PG host 改 localhost 后 `node dist/main.js` | **Nest application successfully started** |
| Yjs 协同网关 | 启动日志 | `DocYjsGateway subscribed to "ping" / "doc-update"` ✅ 真实挂载 |
| Swagger 文档 | `GET /doc-json`（端口 8082） | **返回 OpenAPI 3.0** |
| 鉴权守卫 | `GET /api/page` 无 token | **HTTP 401 Unauthorized**（AuthGuard 生效） |

**实测路由清单：**
```
POST/GET /api/auth/*    POST /api/user/register    POST/PUT/GET/DELETE /api/application
GET /api/page/graph     POST/PUT/GET/DELETE /api/page    GET /api/me /api/currentUser
WS: DocYjsGateway { ping, doc-update }
```

> 启动参数同样需把作者 IP `192.168.31.251` / `172.28.49.109` 临时改为 localhost（两处：database.ts + yjs-postgresql.module.ts）。

---

## 4. dev-cli / ui-kit

### dev-cli ✅ 完整验证

| 验证项 | 结果 |
|---|---|
| `pnpm build`（tsup） | **成功**，CJS dist 966.72 KB |
| `node bin/platform --help` | **成功**，注册 5 命令：`info` / `build` / `preview` / `create <project-name>` / `serve` |
| `node bin/platform info` | 返回 `Product: platform CLI v0.0.1 / Author: Heyi / Website: https://www.example.edu` |

### ui-kit ✅ 编译验证

| 验证项 | 结果 |
|---|---|
| `pnpm build`（turbo，3 tasks） | **全部成功**，dumi 文档站完整生成（button / input / segmented-control 组件页 + demos） |

---

## 验证总览

| 项目 | 编译 | 运行 | 关键发现 |
|---|---|---|---|
| monitor | ✅ | ✅ NestJS + PG + Swagger 全通 | ⚠️ writeToClickHouse 原空壳→**已补写并 Docker 验证**、IP 写死 |
| docs | ✅（修大小写后） | ✅ Yjs 网关 + Swagger + 401 鉴权 | ⚠️ 文件名大小写 bug、无 lockfile |
| lowcode | ❌ 依赖 404 | 沙箱单测 ✅ | ⚠️ nest-postgres 下架、服务端无沙箱、fetch 黑名单漏洞 |
| cli | ✅ | ✅ 5 命令可用 | — |
| ui | ✅ | —（文档站编译已够） | — |

---

## 汇总：blog 写作红线

1. **CH02「前端原理知识进阶」**：源材料缺失（无视频、无 code），**不编造任何内容**，只在 ASSOCIATIONS.md 保留缺口标注。
2. **monitor 的 Kafka→ClickHouse 落库**：课程源码原为空壳；业务评估为**必需**，已补写注入 `CLICKHOUSE_CLIENT` + 真实 insert，并在 Docker 验证通过（written_rows=1，回读一致）。blog 必须写清「原空壳→补写→验证」全过程，**禁止写成课程源码自带完整落库**。补写代码见 `logs/Platform/KafkaComsumerService.fixed.ts`。
3. **lowcode 服务端 Docker 沙箱**：不在代码库，**禁止展开**；前端 Proxy 沙箱可深度写。
4. **空壳 `rectIntersection.ts` / `TrailingNode.state.init`**：业务评估为**非必需**（预留接口 / 有 plugin 兜底），**不补写**，blog 如实标注为空壳，禁止吹成已实现。
5. 所有写死 IP（192.168.3.58 / 192.168.31.94）如实标注为"课程源码原样"，可在工程层讲适配方法，但不虚构生产部署。

## 暂停点

blog 正文生成**已解封**（用户 2026-12-01 给提示词 +「开工吧」授权）。按大纲 14 章顺序生产，品牌词已替换为业务域命名。
