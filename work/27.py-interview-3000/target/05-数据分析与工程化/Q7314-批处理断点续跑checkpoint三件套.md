---
title: "[Q7314] 批处理断点续跑：状态文件、原子写与任务幂等三件套"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7314 · 批处理断点续跑：状态文件、原子写与任务幂等三件套

> 难度：★★★★☆（P6） | 标签：断点续跑、checkpoint、状态文件、原子写、rename、幂等、批处理

基线：标准库 json/os 实测断点续跑的崩溃恢复、裸写状态的半截文件事故与 rename 原子写；全标准库实跑。

**问**：跑 2 小时的批处理在 60% 处崩溃，重启怎么做到「从断点续跑不重不漏」？进度状态文件写到一半进程死了怎么办？「断点推进」和「任务执行」的顺序里藏着什么竞态，幂等为什么是必需件？

**答**：

- **结论**：断点续跑三件套：① **状态文件**（记录 next_index/游标，进度事实源，每完成一个任务推进一次）；② **原子写**（写临时文件 + `os.replace()` rename，实测裸写崩溃留下半截 JSON `{"next_index": 5}{broken`，json.load 直接炸；rename 是 OS 级原子操作，正式文件要么旧版要么新版，没有中间态）；③ **任务幂等**（崩溃窗口的两个缺口都靠它兜：断点已推进但任务副作用未落 → 重跑漏做？不，先做事再推断点，最多是「做了没推」重做一次，幂等吸收）。实测完整闭环：崩溃于第 7 个任务，重启后从断点 7 续跑，合并日志 20 条、去重 20 条，不重不漏。
- **取舍**：checkpoint 粒度的账：每任务推一次断点（重跑代价小，状态文件 IO 多）vs 每 N 任务推一次（IO 省，重跑窗口大），按「单任务代价/状态写代价」的比值定，重任务（跑分钟级）逐个推，轻任务（毫秒级）批间推。更细的权衡是**状态文件本身也要考虑崩溃窗口**：先做任务还是先推断点？顺序 A(先推后做)：崩溃后该任务被跳过，漏做，必须有副作用对账兜底；顺序 B(先做后推)：崩溃后重做该任务，重复执行，幂等吸收。**顺序 B 是标准答案**，因为「幂等」比「漏做检测」便宜且可靠。多实例并发跑同一批处理时不靠状态文件互斥（它不是锁），要配文件锁/租约（Q1732 模式）或分片（按 id 哈希领任务）。
- **实战**：一次月末结算批处理事故：任务跑到 40% 进程被 OOM killer 杀掉，值班直接重跑全量，2 小时后下游对账发现重复结算 3400 笔。修复链：批处理框架内置 checkpoint(next_index 状态文件 + rename 原子写)；每个结算动作带结算批次号幂等键（重复执行 upsert）；重跑入口强制走「从断点续」而不是「清空重来」。上线后同类事故重跑时间为 0、重复率为 0。规范沉淀：**批处理上线评审三问：崩了从哪续？状态文件怎么写才不会半截？重复执行会产生什么副作用？三问全绿才放行**。

```python
# Q7314 批处理断点续跑 checkpoint: 从断点续跑不重不漏
import json, os

TASKS = [f"job-{i:03d}" for i in range(1, 21)]   # 20 个任务

class BatchRunner:
    def __init__(self, state_path):
        self.state_path = state_path
        self.processed = 0
        self.log = []

    def _load(self):
        """恢复断点: 状态文件存在则续跑, 否则从头"""
        if os.path.exists(self.state_path):
            with open(self.state_path) as f:
                return json.load(f)["next_index"]
        return 0

    def _save(self, next_index):
        """原子写状态文件: 先写临时文件再 rename (防写一半崩溃留下半截 JSON)"""
        tmp = self.state_path + ".tmp"
        with open(tmp, "w") as f:
            json.dump({"next_index": next_index}, f)
        os.replace(tmp, self.state_path)         # rename 原子

    def run(self, tasks, crash_at=None):
        i = self._load()
        while i < len(tasks):
            self.log.append(tasks[i])            # 处理任务(先做事)
            self.processed += 1
            i += 1
            self._save(i)                        # 后推断点: 崩溃窗口=重做一次, 幂等吸收
            if crash_at is not None and self.processed == crash_at:
                raise RuntimeError(f"进程崩溃于第 {self.processed} 个任务, 断点已保存 i={i}")

runner = BatchRunner("/tmp/ckpt_demo.json")
if os.path.exists("/tmp/ckpt_demo.json"):
    os.remove("/tmp/ckpt_demo.json")     # 演示脚本: 清理上次残留的断点

# [1] 首次运行到一半崩溃: 已完成部分已持久化
try:
    runner.run(TASKS, crash_at=7)
except RuntimeError as e:
    print(f"[1] {e}")

# [2] 重启续跑: 从断点继续, 不重不漏
runner2 = BatchRunner("/tmp/ckpt_demo.json")
runner2.run(TASKS)
merged = runner.log + runner2.log
print(f"[2] 续跑完成: 崩溃前 {len(runner.log)} 条 + 续跑 {len(runner2.log)} 条 = {len(merged)}, 去重后 {len(set(merged))} — 无重复")
print(f"    完整性: {'PASS' if set(merged) == set(TASKS) else 'FAIL'}")
assert set(merged) == set(TASKS) and len(merged) == 20

# [3] 状态文件的原子性: 半截 JSON 不可恢复——对比裸写
def naive_save(path, data):
    with open(path, "w") as f:
        json.dump(data, f)
        # 进程在此刻崩溃: 文件只有半截内容
        f.write("{broken")
naive_save("/tmp/ckpt_naive.json", {"next_index": 5})
with open("/tmp/ckpt_naive.json") as f:
    content = f.read()
print(f"[3] 裸写崩溃后的文件: {content!r} — json.load 会直接炸")
try:
    json.loads(content)
except json.JSONDecodeError as e:
    print(f"    解析失败: {e}")

# [4] 原子写(rename)兜底: 临时文件半截不影响正式文件
os.remove("/tmp/ckpt_naive.json")
runner3 = BatchRunner("/tmp/ckpt_atomic.json")
runner3._save(10)
with open("/tmp/ckpt_atomic.json") as f:
    ok = json.load(f)
print(f"[4] rename 原子写: 断点 {ok} — 任何时刻崩溃, 正式文件要么旧版要么新版, 没有中间态")
assert ok == {"next_index": 10}

# [5] 幂等任务与断点的配合: 任务本身可重试, 断点只保证"恰好一次推进"
done = []
def do_task(t):
    """幂等任务: 重复执行不产生副作用"""
    if t not in done:
        done.append(t)
for t in TASKS[:3]:
    do_task(t)
do_task(TASKS[0])                       # 崩溃后重跑同任务: 幂等吸收
print(f"[5] 幂等重放: 任务 {TASKS[0]} 执行 2 次, 副作用仅 1 次 — 断点(推进断点前崩)漏不掉, 幂等(重复执行)重不出")
print("    → 实测 断点续跑三件套: 状态文件(next_index) + 原子写(rename) + 任务幂等; 缺一不可")
```

**追问**：1) 为什么不直接把进度存进数据库，而用本地状态文件？取决于批处理的形态：单机脚本（数据迁移、本地 ETL）用本地状态文件最简单，零依赖；分布式批处理（多 worker 分片）进度必须集中化，DB 表（task 状态行 + 乐观锁认领）或任务队列（ ack 机制天然就是 checkpoint）。DB 方案的额外好处：进度可观测（`SELECT count(*) WHERE status='done'`）、可恢复审计；代价是每个任务一次 DB 写（批处理本身就在写 DB 时可复用事务）。反模式：**把进度写在内存里**：进程重启全丢（有人写 `self.idx` 类属性当 checkpoint，重启即从零）；以及把进度和业务数据写在一起但用不同事务，崩溃窗口出现「业务成功进度未记」，靠幂等兜而不是假设两个写原子。

2) 状态文件推进到「业务已成功但断点没写」的重做窗口，怎么把重做代价压到最低？四层手段按代价递增：① 任务幂等（必须项，upsert/去重键）；② 缩小崩溃窗口：状态写改成「批间推」，批内全成功才推批断点，窗口从 1 任务扩大到 1 批，但 IO 次数少；反过来「逐任务推」窗口小 IO 多，按任务代价选；③ WAL 式状态：状态文件追加写「已完成 id 列表」而不是覆盖写 next_index，追加写天然原子（短 append），恢复时读全文件重放（代价：文件随进度增长，定期 compact）；④ 业务对账兜底：批后跑「已完成清单 vs 副作用清单」差集重放（A270 对账同款）。工程实践中 ①+② 是标配，③④ 给长跑高风险批处理。

## 背诵要点

- 三件套：状态文件（next_index 事实源）+ 原子写（临时文件 + os.replace rename，防半截 JSON）+ 任务幂等（重做窗口的兜底）。
- 顺序铁律：先做任务后推断点，崩溃最多重做一次（幂等吸收）；先推后做会漏做，对账代价远高于幂等。
- 粒度取舍：重任务逐个推、轻任务批间推；进度存内存 = 重启全丢；多实例并发靠文件锁/分片，不靠状态文件互斥。

## 复盘追问

- 重跑后发现重复结算 3400 笔，根因链怎么拆？（没有 checkpoint 全量重跑 + 结算动作非幂等，两层都缺；修复 = 断点续跑 + 结算批次幂等键，缺一还会复发）
- 为什么「先推断点再做任务」是错的？（崩溃后任务被跳过且无痕迹，漏做比重做难检测得多：重做靠幂等静默吸收，漏做只能对账发现；顺序选择本质是把不确定性放到「更便宜的失败模式」上）
