# fix-R7 修复记录

> 修复工程师：general-purpose-37。输入 g019（13 条）、g020（11 条）。逐条先读卡片确认问题成立再改；被改 `js/javascript` 代码块全部过 `node --check` 并实跑自测（JSX/TS 豁免）。

## g019（13 条）

### 已修

| # | 卡片 | 改动要点 |
|---|---|---|
| 1 | RBL-718 | 「豁免已过期」分支永不触发（`ex` 已被 `exemptOf` 过滤掉过期项）：改为另取原始豁免 `const raw = exemptions.find(e => e.pkg === v.name)` 再判 `isExpired(raw.expires, now)`；自测 3 由 false 变 true |
| 2 | RBL-721 | 自测注释与断言算错：`'你好世界你好，前端构建！你好'` 去重为 10 字符（非 7），`sliceSize=4` 得 3 片；断言改 `slices.length === 3`，注释改「10 个去重字符 / 4 = 3 片」 |
| 3 | RBL-725 | core-vendor 判定在 `if (rf === null \|\| rt === null) continue;` 之后，`to` 为 `node_modules/axios`（未分层）时被跳过。拆成：`from` 未分层才 continue → 先做 core-vendor 判定 → 再对 `rt === null` continue → 判 layer-violation |
| 4 | RBL-731 | 嵌套路径 `config.db.host` 因含点被判非法、落入 `__fields`，`ident()` 定义未用。改为按 `.` 切成段逐段验标识符合法（点视为路径分隔符），具名导出名用 `ident(p)`；**未采纳**报告「直接对 `ident(p)` 判定」的写法——那样 `db-host`→`db_host` 也会变合法，与同段断言 `"db-host"` 进 `__fields` 冲突。另修同块 `!r.includes('"1.2", "pg://x"'.slice(0,5))` 这一残留调试写法（`slice(0,5)` 得 `"1.2"` 恒命中），改为 `!r.includes('export default')` |
| 5 | RBL-736 | ① `workspace:1.0.0`（显式版本）在 release 下因 `app` 不在 `resolvedVersions` 而抛错、中断后续自测：在取 `target` 前先 `if (/^\d/.test(op)) { out[name] = op; continue; }`；② dev 自测注释 `utils` 版本写成 `^1.2.3`，实际 `utils` 为 0.4.0，改为 `^0.4.0` |
| 6 | RBL-748 | TLA 正则 `/(^|[;}\n])\s*await\s+/` 漏判 `const c = await cfg();`（`await` 前是 `=`），致 asyncClosure 空、syncRoots 与期望不符。放宽为 `/\bawait\s+(?!\s*function|async)/`；正文括注「行首或分号后」同步改为「正则只做近似，函数内 await 需 AST 再排除」 |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 暂无 |

---

## g019 补修（接续，第 7~13 条）

### 新修

| # | 卡片 | 改动要点 |
|---|---|---|
| 7 | RBL-778 | 报告指出的 `bgK` 配对已在本卡修正（`t.replace(/^color\.text/, 'bg.primary')`，正文/代码已一致，对比度分支可达）。**但卡片仍崩**：`half` 主题因 `color.text`/`bg.primary` 都与 base 不同，`unchanged` 里没有 `half` 键，`r.unchanged.half.includes(...)` 抛 `TypeError`。改为 `(r.unchanged.half ?? []).includes('radius.md') === false`（语义不变：非颜色变量不进 unchanged）。node 实测 6 条全 true |
| 11 | RBL-784 | 建议文案漏拼 PR 号：`等待 PR 合并后删除补丁: ${p.file}` → `等待 PR 合并后删除补丁(${p.upstreamPR}): ${p.file}`。node 实测 8 条全 true |
| 12 | RBL-786 | 自测 4 断言与规则冲突：`'const a = stats.outputs.bytes;'` 无 `schemaVersion`、无废弃字段，应为 0 条；原断言 `findings.length === 1 && ...'version-aware'` 实测 false。改为 `r.findings.length === 0`，注释同步改「无 schemaVersion、无废弃/实验字段 → 0 条」。node 实测 7 条全 true |
| 13 | RBL-788 | 裸 side-effect 导入 `import 'node:zlib';` 无 `from`/`require(`，`API_RE` 不匹配 → `problems` 为空，`r.problems[0].api` 抛 TypeError。正则补裸导入分支：`/(?:from\s*\|require\(\|import\s*)\s*['"]node:([\w/-]+)['"]/g`；正文「API 提取正则」括注同步补「与裸导入 `import ['"]node:...['"]`」。node 实测 5 条全 true |

### 已存在

| # | 卡片 | 现状 |
|---|---|---|
| 7 | RBL-755 | 自测 2 已是 `r.urls.join(',') === '/hero.png'`、注释「提升项先占预算，entry 100KB 放不下」，与规则 2「提升优先」自洽；node 实测 6 条全 true（`/entry.js,/hero.png,/vendor.js`、380、`/lazy.js` 均符合） |
| 8 | RBL-763 | 自测首行已改为 `'const t = "token-" + Math.random()...'`，上下文正则命中，不再 TypeError；node 实测 5 条全 true |
| 9 | RBL-770 | `idle()` 已是 `if (active.size >= inflight) break;`，无空体死循环；同步 mock 下 `idle(['detail','list'])` 正常返回，node 实测 8 条全 true |

### 驳回

| # | 卡片 | 理由 |
|---|---|---|
| — | — | 暂无 |

