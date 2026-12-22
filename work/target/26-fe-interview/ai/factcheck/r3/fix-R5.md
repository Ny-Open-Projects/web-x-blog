# R5 修复记录

依据：`reports/g015.md`（13 条）、`reports/g016.md`（15 条）。

## 已修

| # | 组 | 卡片 | 改动要点 |
|---|---|---|---|
| 1 | g015 | RBL-180 | `.mjs` 内 `require` 未定义：顶部补 `import { accessSync } from 'node:fs'`，`existsSync` 改用 `accessSync(p)`（ESM 下 `require` 抛 ReferenceError 被 catch 吞掉 → 恒 false） |
| 2 | g015 | RBL-157 | 补版本前缀：正文与示例路由均改为 `/v8/artifacts/{hash}`，并注明 `POST /v8/artifacts` 批量查询、`GET /v8/artifacts/status` |
| 3 | g015 | RBL-187 | 三色 DFS：`color.get(d) === WHITE` → `(color.get(d) ?? WHITE) === WHITE`（未访问节点是 `undefined`，递归永不下探，多级环检测失效） |
| 4 | g015 | RBL-183 | 预算判断从 `groups.find` 里移出（find 只判容量）；超预算时先削独立包分片（分片最多者优先，同分片数削测试少的），小包组数由 budget 限、溢出入最小组。示例注释改为实算结果：web 3 片 + admin 2 片 + combined 1 = 6 job |
| 5 | g015 | RBL-407 | 抽样校验改按 Source Map v3 语义：累计 `genCol += f[0]`、`srcIdx += f[1]`、`srcLine += f[2]`，用 `sourcesContent[srcIdx]` 的行数判越界（原码把源码行号当 sources 下标，真实多文件 map 会全报 out of range） |
| 6 | g015 | RBL-407 | 每行重置的字段由上行的 `srcCol` 改为 `genCol`（注释与规范一致：genCol 每行归零，源索引/行/列跨行累计） |
| 7 | g015 | RBL-411 | `(ptr << 32) \| len` 改用 BigInt：`(BigInt(ptr) << 32n) \| BigInt(bytes.length)`，接收端 `>> 32n` / `& 0xffffffffn` 拆包（JS 位运算 32 位，`ptr << 32 === ptr`） |
| 8 | g015 | RBL-420 | `child.platform` → `process.platform`（`ChildProcess` 无 platform 属性，Linux 分支永不执行） |
| 9 | g015 | RBL-420 | `start()` 内记 `const t0 = Date.now()`，`durationMs` 用 `Date.now() - t0`（`child.startAt` 不存在，原为 NaN） |
| 10 | g015 | RBL-413 | 包路径解析分三种布局：`PNPM_RE`（`.pnpm/<pkg>@<ver>/`，`@scope+pkg` 还原成 `@scope/pkg`）、`VER_RE`（`<pkg>@<ver>/`）、`PKG_RE`（无版本），按序匹配；原正则把 `node_modules/lodash/clone.js` 解析成 ver=undefined，`versions` 恒空 |
| 11 | g015 | RBL-421 | `reporter.send` 无定义 → 改 `fetch(endpoint, { method:'POST', body, keepalive:true }).catch(() => {})`，无 endpoint 直接跳过（正文签名同步为 `createTelemetry({ endpoint, projectRoot })`） |
| 12 | g015 | RBL-423 | `validate(config, cur = schema, path, errors)`：取规则、did-you-mean 候选、必填扫描均基于 `cur`，递归传 `rule.children`（原码嵌套子字段全被判 unknown） |
| 13 | g015 | RBL-460 | 补 `import { readFileSync } from 'node:fs'` 并把 `fs.readFileSync` 改为 `readFileSync`；Node 版本判断改 `process.version.slice(1).startsWith(...)`（`v20.11.0` 与 `20` 永不匹配） |
| 14 | g016 | RBL-469 | 先判 `current === 'missing'` 再分级（`coerce('missing')=null`，`null && ...` 被 `?? 'aligned'` 兜底 → 缺失工具不进 rows）；另加 `cv` 守卫，非 semver 版本（`workspace:*`）不再让 `semver.diff(null,...)` 抛错 |
| 15 | g016 | RBL-480 | `correlation()` 改为与上一季度均值比较：`objImproved = 本季 devStartMs 均值 < 上季均值`，`npsImproved` 同样改为本季/上季 NPS 均值；无上季数据则跳过（原码两侧同一表达式恒 false） |
| 16 | g016 | RBL-496 | selector 断言改 `(await Promise.all(s.assertSelectors.map((sel) => page.$(sel)))).every((el) => el !== null)`（`page.$` 返回 Promise，恒不等于 null → 恒通过） |
| 17 | g016 | RBL-499 | `sizes`、`depCount` 补 `mask: (d) => d`（原码主循环统一 `cap.mask(cap.capture(...))`，默认调用即 `cap.mask is not a function`） |
| 18 | g016 | RBL-476 | `hashOf` 改 sha256(path + content)，补 `import crypto from 'node:crypto'`（原只拼文件名，改代码 hash 不变，审计失效） |
| 19 | g016 | RBL-483 | 负缓存写入补 `ttlMs: 30_000`（命中判断 `Date.now() - neg.at < neg.ttlMs` 与 undefined 比较恒 false） |
| 20 | g016 | RBL-505 | `encodeMappings` 每行开头 `prev[0] = 0`（仅 genCol 每行归零；原码跨行累计 → 第二行起列增量错位） |
| 21 | g016 | RBL-516 | `run()` 改 async 并在每模块后 `await setTimeout(1)` 让出事件循环；用例取消时机 `5ms` → `0ms`（下一 tick），取消才能真正落在检查点上（原码同步跑完，恒 `false/4`） |
| 22 | g016 | RBL-523 | `findBoundary` 内 `const importers = importers.get(...)`（TDZ 自引用）→ `const ups = ...`，循环用 `ups` |
| 23 | g016 | RBL-523 | `importers.set(d, new Set()).get(importers)` → `.get(d)`（用整个 Map 当 key，`.add` 抛 TypeError） |
| 24 | g016 | RBL-531 | `.finally` 不分成败 → 改 `then(onFulfilled, onRejected)`：成功才置 closed，半开探测失败则重新 `open` 并刷新 `openedAt`，再抛出原错误（保留 `p.catch` 清缓存） |
| 25 | g016 | RBL-554 | 断言 `fine.total > coarse.total * 10` → `fine.total > coarse.total`，注释改为「差额恰为 999 次调用开销」（实测 163670 vs 158675，拷贝成本主导，×10 不成立） |
| 26 | g016 | RBL-565 | `run()` 先 `if (total() === 0) return Promise.resolve(results)`（空任务时 `done` 永不 resolve）；`concurrency` 经 `Math.max(1, ...)` 转 `limit`，0 并发不再挂死 |
| 27 | g016 | RBL-574 | `total()` 去掉 `.filter(m => m.started)`，分母统计全部已登记模块（`addDiscovered` 写入 `started:false` 时分母才会变大）；评分点措辞同步为「全部已登记模块计入」 |
| 28 | g016 | RBL-575 | `merge` 改为依次归约：`next = over[0]` 合并后 `return merge(merged, ...over.slice(1))`（原码只读 `over[0]`，`userConfig` 被丢弃）；补 `!over.length` 与 `merged` 分支 |

## 附带修正（同一片段内的连带错误，报告中未列）

| 卡片 | 改动要点 | 理由 |
|---|---|---|
| RBL-516 | `withTransaction` 取消分支 `return { cancelled: true }` → 补 `processed: r.processed` | 用例断言 `r.processed < 4`，不透传则恒 undefined，注释 `true <4 0` 跑不出来 |
| RBL-531 | 用例 mock `createElement` 补 `remove() {}` | `s.onerror` 调 `s.remove()`，mock 无此方法 → 首个失败即 TypeError，整个用例跑不完 |
| RBL-531 | 用例补一次 `await loader.load('b')` 后再断言 `'open'` | 阈值 3，`a` 带 1 次重试只累计 2 次失败，原注释 `'open'` 与实跑 `'closed'` 不符 |

## 驳回

（无。28 条均经代码推演/`node` 实测确认为真问题）
