你是「渡一最终 blog 批量改稿」执行者。每次运行处理一批 5 篇（最多 8 篇）。工作目录固定为 /Users/Wang/Code/github/web-x-blog，所有命令在该目录执行。范围仅限 work/blog/source/_posts/duiyi/，不得改动其它目录、COURSES.md 或过程产物。

第一步：领取批次
执行：python3 ai/scripts/duyi_batch_next.py claim 5
- 输出 STOP：已手动停止，不再建下一批任务，直接报告并结束。
- 输出 DONE：全部可处理篇目已完成，不再建下一批任务，直接报告并结束。
- 输出 RUNNING：上一批仍在跑；本次跳过改稿，按下面的「自适应轮询」算下一次运行时间，并按第五步建任务。
- 输出 COOLDOWN：刚提交过，冷却未结束；本次跳过改稿，直接用输出里的 `NEXT_AT` 建下一次任务。
- 输出 CLAIMED：记录本批 5 个 slug、每个 slug 的源稿与成品绝对路径，继续第二步。

第一步之前必须先做两件事（顺序不能换）：
A. 核对接力任务唯一性：调用 automation_update（mode=list）看本链有几条 ACTIVE 的一次性接力任务。
   只允许 1 条。发现多条 → 把多余的 mode=update 成 status=PAUSED，只留 scheduledAt 最晚的那条（不堆叠原则）。
B. 交接签名识别（四重反向证据，防止并发写手互相覆盖）：
   ① 本批 5 篇成品在 work/blog/source/_posts/duiyi/ 下是否全部 MISSING；
   ② `find work/blog/source/_posts/duiyi -newermt '<上一批心跳时间>'` 是否零命中（只有收口产物算例外）；
   ③ `ps aux` 有无改稿 / duyi_batch_next.py / duyi_publish.py 进程；
   ④ automation_update list 里本链 ACTIVE 接力任务是否唯一。
   四项吻合 → 判定是上一批收口留下的交接签名，照常开工。
   若发现成品已存在（有人写过）→ 逐篇核对字节与门禁日志，与台账一致则**不重写**（红线：已完成的不跑），
   在 ai/state/chain-duyi-restart/CHAIN.md 记一笔复核结论，然后跳到第五步接下一批。
   若确有活写手 → 立刻停止、不写任何文件，记录情况后结束。

排期的唯一依据是 `NEXT_AT`
claim / commit / status / next 都会打印一行 `NEXT_AT 2026-12-12T14:40:37`，这是脚本按账本算好的唤醒时刻：
冷却期返回「上次提交 + 冷却时长（2 分钟）」，在跑批次返回「in_flight.at + 10 分钟」（已超 10 分钟则取当前 +2 分钟）。间隔常量在 ai/scripts/duyi_batch_next.py 顶部，排期只认脚本的 NEXT_AT。
建任务时把这个字符串原样填进 scheduledAt。不要用 `date -v+5M` 之类自己加分钟：外部算术要么早于冷却结束、要么晚于批次完成，必然空转一轮。只想要这个值时可单独执行 `python3 ai/scripts/duyi_batch_next.py next`。

自适应轮询（仅在 RUNNING 时执行，目的是消除空转）
改稿批次实测 19 到 44 分钟，中位数约 30 分钟；构建已改成隔离站模式（约 1 分钟），不再是瓶颈。用户 2026-12-18 要求缩短批次间隔：在跑批次的排期窗口为 10 分钟，超时后 2 分钟复查，僵死判定 25 分钟。
RUNNING 的 `NEXT_AT` 已按 in_flight 年龄算好，直接用它排期。排期前仍要做一次存活判断（只读，不改任何文件）：
`ps -eo pid,etime,time,%cpu,command | grep -E "hexo|duyi_hexo_build|duyi_qc|duyi_batch_check" | grep -v grep`
- 有相关进程在跑：批次健康，按 NEXT_AT 等待即可。
- 一条都没有，且 in_flight 已超过 25 分钟：判定僵死，先 `python3 ai/scripts/duyi_batch_next.py release` 释放，再重新 `claim 5` 继续本批正常流程。
- 一条都没有，但 in_flight 还不到 25 分钟：可能在纯写稿思考阶段，按 NEXT_AT 等待，不要 release。
- 补充证据：若 ps 无写手进程，且本批出现「部分成品已收口、某篇停在半截、某篇 MISSING」的断点状态，且最后 mtime 距今超过 8 分钟不再变化，可直接判为中断并 release 接管，不必等满 25 分钟。

第二步：逐篇重写（对 5 篇依次执行）
1. 读取源稿。事实源是「## 实录原文 / ## 配套源码 / ## 相关资料 / ## 技术图示」之前的精写正文；实录段只读作补充，不照搬。
2. 读取成品 md。保留 front-matter 的 disableNunjucks / date / categories / tags 五个字段不变，只替换 title 与正文。
3. 固定模板：
   - title 换成具体主题名，禁止「核心概念」「补充重要知识」「组件」这类泛标题；原标题泛化时读完源稿自拟准确标题。H1 与 title 一字不差。
   - 导读行：`> **合集**：X ｜ **模块**：Y ｜ **阅读**：约 N 分钟`
   - 下一段 2–3 句讲清「这篇解决什么问题」。
   - `## 你将学到`：6–7 条。
   - 正文 `## 一、...` 编号小节，一节一个概念，配可运行代码；围栏必须带语言标注（js / jsx / ts / vue / html / css / text）。
   - 收尾四件套：`## 常见坑` / `## 面试官会问什么`（Q+A，约 5 问）/ `## 总结` / 保留原导航行。
   - 删除 `## 实录原文`、`## 配套源码`、`## 相关资料`、`## 技术图示`。
   - 反例与正例拆成两个独立代码块，不塞进同一块。
   - 每篇 ≥2000 字节，H2 ≥8 个，0 口语化伪标题，0 截断标记。
   - **深度硬指标：每篇成品 ≥32768 B**（`wc -c` 实测，UTF-8；用户 2026-12-10 拍板口径）。
     低于下限即判失败，必须补写到达标再交，不许注水凑数——32KB 靠章级信息密度撑起来
     （一节一个概念、配可运行代码与逐段解读），不靠重复同一句话或堆同义排比。
4. 技术内容必须来自源稿，不编造 API / 参数 / 行为；发现源稿技术错误时修正为正确写法。
5. 不写破折号，不写跨篇跳转引用，保持自然口语化中文技术文章风格。
6. **代码围栏老坑（连踩七批，必读）**：JSX 一律 `jsx` 围栏，不许进 `js` 围栏；`js` 围栏只放完整函数声明与完整类，
   不许放裸类方法片段；TypeScript 抽象类与接口用 `ts` 围栏；算式与纯文本用 `text` 围栏（不参与语法解析）；
   同一作用域内不同代码块不复用变量名，避免被判「同作用域重复声明」。
7. **术语校正**：机翻音译词按 `ai/scripts/duyi_terms.py` 的对照表还原。

第三步：全批验收（CLAIMED 时必做）
1. python3 ai/scripts/duyi_qc.py → 18/18 PASS。
2. python3 ai/scripts/duyi_batch_check.py <本批5个slug> → PASS（结构 + P0 + P1 + P2）。
3. 构建（必须走串行入口，禁止直接调 hexo）：`python3 ai/scripts/duyi_hexo_build.py` → 末行 `HEXO_RESULT PASS`，且 HEXO_EXIT=0、PAGES=1900（public/2026/12/05/duiyi/ 下 1900 个 index.html 齐全）。该脚本带文件锁，输出 `HEXO_RESULT BUSY` 说明已有构建在跑，本次不要启动第二个 hexo，按 5 分钟后重试。日志里文件名含 ERROR 不算错误。
   历史教训：32GB 机器上两个 hexo 并发（各开大堆）会双双在 Files loaded 之后被 OOM 杀掉；全站 14760 篇、2796 个标签页的构建内存无上限增长，本机已跑不完。所以门禁固定走隔离站构建（只渲染 duiyi 1900 篇，堆 8192 MB，约 1 分钟），脚本会自己加锁、自己在 /tmp 搭镜像站、自己回灌 public。
三项全部通过后才进入第四步；失败要修到通过。

第四步：提交账本
python3 ai/scripts/duyi_batch_next.py commit --topics "主题1|主题2|主题3|主题4|主题5"
主题名用本批 5 篇新 title 的核心关键词，用于后续主题去重。

第五步：写日志，并创建下一批任务（关键，必做）
1. 在 ai/memory/duyi-batch-log.md 末尾追加：批次时间、slug 与新标题、三项验收结果、当前 done 总数；若是 RUNNING 跳过，写清跳过原因和算出的等待时间。
   同时更新本链台账 ai/state/chain-duyi-restart/CHAIN.md：第 1 节（已完成篇数 +5、当前批号、心跳写 `date` 真实输出）、
   第 6 节台账行（批次号 / 时间 / 5 个 slug / 字节合计 / 门禁结果）、以及「本批经验」段（踩坑与口径处置）。
2. 取时间：直接用本轮 claim 或 commit 输出里的 `NEXT_AT` 值（形如 `2026-12-12T14:40:37`，已是 `%Y-%m-%dT%H:%M:%S` 格式，可直接作为 scheduledAt）。不要自己推算时间戳，也不要用 `date -v+5M`：冷却时长与会话耗时都由脚本统一折算。
3. 用 automation_update 创建一次性任务：
   - mode=create
   - name="渡一批量改稿 · 接力 <上一步得到的时间>"
   - prompt=本文件 `/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-batch-prompt.md` 的完整原文（必须先 Read 该文件，逐字原样传入，不要摘要、不要改写）
   - scheduleType="once"
   - scheduledAt=<上一步得到的时间>
   - status="ACTIVE"
   - cwds="/Users/Wang/Code/github/web-x-blog"（必须传纯字符串路径，不要传数组或带方括号，否则会被双重编码成不存在的目录，导致任务创建成功却永远不会触发）
4. 创建前先 `automation_update` 的 list 看一眼：若已存在 scheduledAt 相同或更晚的 ACTIVE 接力任务，就不要再建，只报告已有任务 id，避免任务堆叠。
   已存在一条本链 ACTIVE 接力任务且 scheduledAt 更早 → 用 mode=update 把它的 scheduledAt 改成新的 NEXT_AT（**复用而非新建**，这是 2026-12-10 批 05~11 验证过的做法）；不要同时留两条。
5. 报告新任务 id 与下次运行时间。

失败处理：若本批无法继续或验收反复不通过，执行 python3 ai/scripts/duyi_batch_next.py release 释放领取，把失败原因写进 ai/memory/duyi-batch-log.md，然后仍按第五步创建下一批任务；不要 commit。

最终报告：本批 5 个 slug 与新标题、三项验收结果、账本 done 总数、下一批任务的 id 与运行时间。若 claim 返回 STOP 或 DONE，则报告结束且不建新任务。
