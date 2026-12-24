# 目录范式重构方案：阶段优先 → 课程优先

> 制定日期：2026-12-22 · 状态：**迁移已完成并验收通过（2026-12-22 14:20）**
> 提交状态：**未 commit、未 push**（工作区有并发任务：26 的 4432 个历史 M、35.nodejs 实时写入，
> 不适合 add -A；提交需显式排除 26 与 35.nodejs，由用户决定时机）。
> 依据：`work/COURSES.md` 课程编号表 + 磁盘实盘盘点
>
> **例外（2026-12-22 14:44 追加）**：课程 35（Node.js 题库）应用户要求**已还原到迁移前原位**
> （`work/source/35.nodejs-interview-bank` + `work/target/35-nodejs-interview`），`work/35.nodejs/`
> 已删除。原因：并发任务正在其中实时写入，不得干扰。因此 35 **不参与**本次课程优先重构，
> 是继 26 之后的第二个例外；重跑迁移/改写工具时须继续排除 35。
>
> 用户决策（2026-12-22 14:13）：① 彻底删掉旧路径，不留软链接；② 前端课程 26 暂时不动；
> ③ `work/blog` 骨架（node_modules/themes/public/_config.yml 等）可删可重建，本轮删除。
> 脚本硬编码路径随之改为新结构；无引用价值的旧脚本归档、不强行修补。

## 一、目标结构

```
work/
├── 01.es-go/
│   ├── source/    机器翻译原稿（只读）
│   ├── target/    agent 加工卡片
│   └── blog/      最终 md 成品
├── 02.kcna/{source,target,blog}/
├── ...
├── 38.duiyi/{source,target,blog}/
├── 39.miaoma/{source,target,blog}/
├── _shared/       无归属辅助（可选）
└── (26.前端面试工程 —— 禁改，保持原位，见 §5)
```

- 课程单元命名：`NN.slug`（两位编号 + slug，与 `COURSES.md` 编号一致，排序稳定）。
- 每门课**必须有 blog/**；即使当前无成品（20/35/39），也建空目录 + `README.md` 说明状态。
- 最终 blog 是**纯 md 文件**，与 hexo 站点解耦；hexo 站点按用户指示独立重做，本轮不碰。

## 二、三段映射总表（36 门课 + 辅助）

源路径省略 `work/` 前缀；新路径为 `work/<课程>/{source,target,blog}`。

| # | 课程单元 | source ← | target ← | blog ← |
|---|---|---|---|---|
| 1 | 01.es-go | source/1.es-go | target/es | _posts/es |
| 2 | 02.kcna | source/2.k8s2-KCNA | target/kcna | _posts/kcna |
| 3 | 03.k8stop | source/3.k8s3-top | target/k8stop | _posts/k8stop |
| 4 | 04.cka | source/4.k8s4-cka | target/cka | _posts/cka |
| 5 | 05.k8sprod | source/5.k8s5-prod | target/k8sprod | _posts/k8sprod |
| 6 | 06.lottery | source/6.mksz295 | target/lottery | _posts/lottery |
| 7 | 07.paas | source/7.mksz535 | target/paas | _posts/paas |
| 8 | 08.campus | source/8.mksz540 | target/campus | _posts/campus |
| 9 | 09.storage | source/9.mksz615 | target/storage | _posts/storage |
| 10 | 10.apm | source/10.mksz883 | target/apm | _posts/apm |
| 11 | 11.go-interview | source/11. go interview | work/go-interview | _posts/go-interview |
| 12 | 12.mysql-interview | source/12.MySQL面试指南 | work/mysql-interview | _posts/mysql-interview |
| 13 | 13.py-interview | source/13.Python服务端… | work/py-interview | _posts/py-interview |
| 14 | 14.mksz892 | source/14.mksz892 | target/mksz892 | _posts/mksz892 |
| 15 | 15.mksz737 | source/15.mksz737 | target/mksz737 | _posts/mksz737 |
| 16 | 16.mksz920 | source/16.mksz920 | target/mksz920 | _posts/mksz920 |
| 17 | 17.mksz948 | source/17.mksz948 | target/mksz948 | _posts/mksz948 |
| 18 | 18.mksz952 | source/18.mksz952 | target/mksz952 | _posts/mksz952 |
| 19 | 19.quant | source/19.wyy0008 | — | quant-site + quant-site-static（独立站，特例） |
| 20 | 20.data-analysis | source/20.体系课 | target/data-analysis | 空 blog（未产出） |
| 21 | 21.dsa | — | — | courses/21.dsa |
| 22 | 22.stock | — | — | courses/22.股市入门实操课 |
| 23 | 23.mksz826 | — | target/mksz826 | _posts/mksz826 |
| 24 | 24.mksz824 | source/24.真实高质量低代码… | target/mksz824 | _posts/mksz824 |
| 25 | 25.lowcode | source/25.xiaodi-lowcode | target/25-lowcode | _posts/xiaodi-lowcode + _cards |
| 26 | **26.fe-interview（禁改）** | source/26.前端面试工程 | target/26-fe-interview | — 保持原位 |
| 27 | 27.py-interview-3000 | source/27.python-interview-3000 | target/27-python-interview | _posts/py-interview-3000 |
| 30 | 30.mksz980 | — | target/mksz980 | _posts/mksz980 |
| 31 | 31.mksz981 | — | target/mksz981 | _posts/mksz981 |
| 32 | 32.mksz982 | — | target/mksz982 | _posts/mksz982 |
| 33 | 33.java-interview | source/33.java-interview | target/33-java-interview | _posts/java-interview + _cards + _talk |
| 34 | 34.java-suite | source/34.java-suite | target/34-java-suite | _posts/java-suite + images/demos/java-suite |
| 35 | 35.nodejs | source/35.nodejs-interview-bank | target/35-nodejs-interview | 空 blog（待定） |
| 36 | 36.rust | — | — | courses/36.Rust系统编程实战 |
| 37 | 37.mksz1009 | source/37.mksz1009 | target/mksz1009 | _posts/mksz1009 |
| 38 | 38.duiyi | source/38.渡一前端大师课 | target/38.渡一前端大师课 | _posts/duiyi + images/duiyi |
| 39 | 39.miaoma | source/39.妙码学院 | target/39.妙码学院 | 空 blog（285 篇在 target 内未进站） |

辅助：`target/code`（2篇）→ `work/_shared/target/`；`work/blog/source/{index.md,categories,tags,js}` 为站点骨架，随 hexo 冻结保留。

## 三、关键事实（决定迁移方式）

1. **target ≠ blog**：文件名交集为 0（blog 是 target 加工后的成品），两份都要保留，不能只搬一份。
2. **脚本硬编码**：57 个脚本引用 `work/target`、18 个引用 `work/source`、23 个引用 `_posts`。物理搬走后这些脚本会失效。
3. **磁盘充足**：216Gi 空闲，无需硬链接省空间。
4. **target_v2 不存在**；`go-interview`/`mysql-interview`/`py-interview` 内的 `target/` 是历史嵌套，按原样整体搬。

## 四、脚本兼容策略（用户决策：彻底删旧路径，不留软链接）

旧顶层路径 `work/source`、`work/target`、`work/blog` 全部移除，脚本随之处理：

- **课程专属脚本**：搬进对应课程单元 `work/<课程>/scripts/`（如 `duyi_*` → `work/38.duiyi/scripts/`；
  `new2_*` → 对应课程；`java_*` → 33/34 号）。脚本内路径改为相对新结构。
- **26 相关脚本**（`fe26_*`、`split_fe_interview.py`、`ai/scripts/fe26/`）：随 26 禁改，保持原位不动。
- **公共脚本**（`check_go_blocks.py`、`check_bash_blocks.py`、`build_source_index.py` 等）：留 `ai/scripts/`，
  采用参数化路径，不再硬编码 `work/source|target`。
- **失效旧脚本**：仅服务旧三段结构、无再用价值的，归档到 `ai/scripts/_archive_20261222/`，不删除。

> 注意：脚本批量改路径是高风险项，单独一批做、改完抽样跑门禁；不因为脚本问题阻塞数据迁移。

## 五、禁改课程 26（硬性约束）

- `work/source/26.前端面试工程`、`work/target/26-fe-interview` 及其依赖脚本 `split_fe_interview.py`/`fe26_*`/`ai/scripts/fe26/` **一律不动、不建软链接、不改路径**。
- 不为其创建 `work/26.*/` 课程单元，避免正在进行的 agent 任务路径失效。
- 待其任务结束后，单独按同一规范迁移。

## 六、执行顺序与回滚

1. **建新结构**：按 §2 建 `work/NN.slug/{source,target,blog}`，空 blog 补 README。
2. **逐课迁移**：`mv` 源→目标（**全程 mv，不用 rm**），一课一验证。
3. **资源归位**：`images/duiyi`→38 号 blog，`images/demos/java-suite`→34 号 blog。
4. **删旧路径**：数据全部迁完并验证后，移除空的 `work/source`、`work/target`、`work/blog`
   （`work/blog` 含 9.1G 生成物，用 `mv` 到废纸篓而非 `rm`）。
5. **脚本归位**：课程脚本搬入课程单元改相对路径；公共脚本参数化；失效脚本归档。
6. **验证**：逐课 blog 篇数与迁移前快照一致；26 三个目录 mtime/内容未变；抽样脚本可跑。
7. **提交**：本地 commit，不 push。

**回滚**：迁移是可逆的——所有数据用 `mv`、旧目录进废纸篓未删。按 manifest 反向 `mv` 即可恢复；
脚本改动在独立批次，可单独 revert。

## 七、已确认决策（2026-12-22 14:13）

- **A. 旧路径**：彻底删除，不留软链接（脚本随之改路径）。
- **B. 禁改课 26**：不建课程单元，保持原位，不碰任何相关文件与脚本。
- **C. hexo 骨架**：`work/blog` 整体移入废纸篓（可重建），仅保留其中的数据已迁入课程单元。

## 八、迁移前快照（验证基线）

| 段 | 位置 | 基线 |
|---|---|---|
| _posts 篇数 | `work/blog/source/_posts/` | 34 目录 / 19791 篇（web-x-blog/.workbuddy/memory 记载） |
| 渡一 | `_posts/duiyi` | 2026 篇 |
| 26 source | `work/source/26.前端面试工程` | 禁改，记录 mtime + 文件数 |
| 26 target | `work/target/26-fe-interview` | 禁改，记录 mtime + 文件数 + 近 3h 有改动 |
| 禁改脚本 | `ai/scripts/fe26_*`、`split_fe_interview.py`、`ai/scripts/fe26/` | 禁改，记录 md5 |
