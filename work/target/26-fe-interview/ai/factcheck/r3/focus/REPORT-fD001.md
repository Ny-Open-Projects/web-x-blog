# fD001 精读报告（文档工程 · 4 张）

- 时间：2026-12-22
- 组：`focus/groups/fD001.txt`（4 张）
- 实跑初态：ERR 3、OK 1

## 修复（2 张，3 处）

| 卡 | 问题 | 修复 |
|---|---|---|
| AGT-925 | `simhash(text, bits=64, hashFn = fnv)` 引用的 `fnv` 未定义（ERR）；且 `(h >> i) & 1` 对 `number` hash 使用 JS 位移，移位量 mod 32，`bits=64` 时高 32 位回绕到低位。若换成 BigInt 会与 `i` 混算报 TypeError，与评分点「BigInt 处理不溢出」矛盾 | 补 64 位 FNV-1a（返回 BigInt，按 64 位掩码截断）；位投票改为 `(h >> BigInt(i)) & 1n` |
| AGT-925（第二层） | 修好 fnv 后暴露：分词正则只切半角标点，`重要！` 不会切成 `重要`，示例 `near('... 重要', '... 重要！') // true` 实测距离 7 → false | 分词正则补全角标点 `！？：、`，示例距离 0 → true，与注释一致 |
| AIC-384 | 代码块末尾多出孤立 `r`，加载即 `ReferenceError: r is not defined` | 删除残留字符 |

## 校验

- 断言 `ai/scripts/fe26/tests/gfD001a.js`（2 段 / 10 条）：修前 **通过 1、失败 6**；首轮 splice 后 9/10（`near` 示例暴露出分词问题），再修 tokens 后 **10/10 通过**。
- 修后实跑 2 张：`OK 2`（`fD001-verify`）。
- 未修改其余 2 张：NODE-399 缺 `zod`（`z` 未定义）属外部依赖/示意；AGT-701 读码自洽。

## 存疑（未改卡）

| 卡 | 存疑点 |
|---|---|
| NODE-399 | `z`/`GoodsList`/`appRegistry` 均未在块内声明（zod 外部依赖），示意代码，未改 |
