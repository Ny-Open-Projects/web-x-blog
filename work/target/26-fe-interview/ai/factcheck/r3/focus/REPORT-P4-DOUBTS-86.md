# REPORT-P4-DOUBTS-86：P4 存疑逐条裁决 第八十六批（g163）

日期：2026-12-24

## 1. 范围与口径

- 台账 `closure/doubts-triage.tsv` 中 g163 共 **10 条**存疑（TS-131/132/175 未改部分、TS-141、TS-144、TS-103、TS-155、TS-120、TS-145、TS-134、TS-129/159、本组题面），均位于 `01-语言与基础/`；组文件共 45 张卡。
- 逐条读卡裁决：**修复 8 张**（TS-141、TS-144、TS-103、TS-155、TS-120、TS-145、TS-134、TS-159），并顺手清理组内悬空跨卡引用 4 处（TS-101、TS-105、TS-131、TS-190）与 5 张卡的尾部章节残留（TS-118、TS-136、TS-149、TS-175、TS-181）；**不改 1 条**（TS-131/132/175 的 Vue 宏 / worker `self` 部分，属环境限制）；**台账滞后 1 条**（TS-129 实际无 `type Range`，`Range` 仅出现在 TS-159，已改名 `RangeTuple`）。
- 修复后局部 esbuild 校验（只跑 `scoped_check.js`）：`touched 17 blocks 17 fails 0`。
- 冒烟验证从卡片实抽代码块执行（`/tmp/tg163.mjs`，TS/TSX 块用 esbuild 转译后 AsyncFunction 注入 stub），覆盖 8 张改动卡 + 悬空引用 + 尾部章节残留，`ALL OK`。

## 2. 修复清单（8 张 + 组内清理）

| 卡片 | 修复点 |
|---|---|
| TS-141 | 答的第一条末尾编辑残留「……这一点展开说。」是没写完的句子 → 改为完整句「……都要显式标注（见下例）」 |
| TS-144 | 答称基础版会把 Function/Date/RegExp 都展开成 `{}?`，但 TS-059 基础版已对函数短路 → 改为「已对函数短路（函数保持原样），但 Date/RegExp 等内置类型仍会被展开成 `{}?`」 |
| TS-103 | 答称「D 为 number 上限时等价于无限递归」不准确 → 改为「传 number（不传具体深度）时 `Prev[D]` 取到各深度的联合，结果是多种深度 Partial 的联合类型（不是无限递归）」 |
| TS-155 | 答称「必须用 `[T] extends [U]` 锁住再判断」，但外层已分发过、单靠包元组锁不住 boolean → 改为「必须先把 boolean 整份拎出来单独判断（见代码）」，与代码中 `boolean extends T ? …` 分支一致 |
| TS-120 | `z.string().email()` 缺版本口径 → 答文补「示例为 zod 3 写法，zod 4 起 z.string().email() 已弃用，改用 z.email()」 |
| TS-145 | 注释称「与 JSON.parse(JSON.stringify(model)) 后的真实形状一致」对 bigint 不成立 → 答文改为「bigint 在运行时会让 JSON.stringify 直接抛错（类型层保守映射成 never）」；代码注释改为「bigint 属性会让 JSON.stringify 直接抛 TypeError；这里映射成 never 只是类型层的保守表达，不是运行时可往返的形状」 |
| TS-134 | 「Vue 3.5 引入 UnwrapRefSimple」版本沿革未核对 → 答文与注释均收敛为「按 vue 3.5.48 类型现状，版本沿革未逐一核对」 |
| TS-159 | 注释里 `type Range` 与 DOM 全局 `Range` 重名 → 改名 `RangeTuple`（注释说明避免重名），并去掉悬空引用「见 TS-160」 |
| TS-101 / 105 / 131 / 190（悬空引用） | 去掉指向不存在卡号的引用：TS-101 去 TS-100、TS-105 去「（TS-080 写法二）」、TS-131 去「（TS-133）」、TS-190 去「/TS-072」，语义保留 |
| TS-118 / 136 / 149 / 175 / 181（尾部章节残留） | 删除代码块后残留的下一章标题行（第二十七 / 三十 / 三十二 / 三十六 / 三十七章） |

## 3. 不改 / 台账滞后（2 条）

| 卡片 | 裁决 |
|---|---|
| TS-131 / TS-132 / TS-175（未改部分） | **环境限制，不改**：`defineProps` / `defineEmits` 是 Vue 编译宏、worker 全局 `self` 在 Node 里不存在，实跑器报 ERR；类型检查与运行时逻辑已靠替身核对无误，属工具限制而非卡片缺陷 |
| TS-129 / TS-159（Range 重名） | **台账滞后**：实查 TS-129 全文无 `Range`；`type Range` 仅出现在 TS-159，已改名 `RangeTuple` 消除 DOM 全局重名 |
| 本组题面 | 组内 10 处悬空跨卡引用中，TS-101/105/131/136/149/159/175/181/190 相关 4+5 处已在本次清理（TS-136 的 TS-137/142 属章节标题行，随尾部残留一并删除）；题面破折号 0 张，无需处理 |

## 4. 验证

- 局部 esbuild 校验：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_g163.txt` → `touched 17 blocks 17 fails 0`。
- 从卡片实抽代码执行冒烟（`/tmp/tg163.mjs`）：
  - TS-141：编辑残留句已清且完整句存在，tsx 块（useState/useReducer stub）转译执行无报错。
  - TS-144 / TS-103 / TS-155 / TS-145 / TS-159：口径替换命中且旧表述已消失，代码块 esbuild 转译执行无报错；TS-145 额外断言 `JSON.stringify({ id: 1n })` 确实抛 `TypeError`。
  - TS-120：zod 4 版本口径存在，代码块以 zod 链式 stub 执行无报错。
  - TS-134：版本口径收敛句存在，代码块以 vue stub（ref/reactive/shallowRef）执行无报错。
  - 悬空引用：TS-101/105/131/190 不再含 TS-100/080/133/072，替换句存在。
  - 尾部章节：TS-118/136/149/175/181 残留标题已删且正文非空，代码块转译通过。
- 结果：`ALL OK (10 groups: TS-141, TS-144, TS-103, TS-155, TS-120, TS-145, TS-134, TS-159, refs, tail-headings)`。
- 本批只改上述 17 张卡与本报告；未执行任何 git 写操作，未跑全库扫描。
