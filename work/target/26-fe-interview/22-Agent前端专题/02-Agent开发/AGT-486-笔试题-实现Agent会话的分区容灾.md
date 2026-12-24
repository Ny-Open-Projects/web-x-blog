---
title: [AGT-486] 笔试题——实现会话服务容灾（主备切换+降级链+数据不丢）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-486：手写容灾：会话双写、主备切换、降级只读模式、数据核对

**需求与边界**：
- 输入：主备存储、健康探测；输出：容灾管理器。
- 边界要求：① 会话双写（主成功才算写成功，备异步追）；② 主故障自动切备（切换事件告警）；③ 双写不一致核对任务（定期 diff 修复）；④ 极端降级：只读模式（保数据不保写入）。

**答**：
```javascript
class SessionHA {
  constructor({ primary, replica, probe, diff, alert = () => {} }) {
    this.primary = primary; this.replica = replica;
    this.probe = probe;
    this.diff = diff;      // diff(权威库, 跟随库) → 让跟随库对齐权威库的差异操作 [{action, ...}]
    this.alert = alert;
    this.state = 'primary'; this.queue = [];   // 只读期间积压的写
    this.replLog = [];                         // 备写失败的补偿日志
    probe.onDown('primary', () => this.failover()
      .catch(e => alert('FAILOVER_FAILED', { e })));
    probe.onUp?.('primary', () => this.failback()
      .catch(e => alert('FAILBACK_FAILED', { e })));
  }
  async append(convId, msg) {
    if (this.state === 'readonly') {
      this.queue.push([convId, msg]);          // 暂存：退出只读后补写，不丢消息
      return { degraded: true, queued: true,
        note: '系统维护中，您的消息已暂存' };    // 极端降级：暂存
    }
    if (this.state === 'replica')              // 已切备：主不可用，直接写备
      return this.replica.append(convId, msg);
    const r = await this.primary.append(convId, msg);
    // 备异步追（不阻塞主写）
    this.replica.append(convId, msg)
      .catch(e => this.replLog.push({ convId, msg, e }));
    return r;
  }
  async failover() {
    this.state = 'replica';                    // 主→备
    this.alert('FAILOVER', { to: 'replica' });
    await this.flushPending();                 // 积压写追到备
    // 切换后以备为准：等主恢复再做反向同步（failback），不做「以主为准」的正向核对
  }
  async failback() {                           // 主恢复：备 → 主 反向同步，再切回
    await this.flushPending();                 // 只读期间暂存的写先追到备
    const diffs = await this.diff(this.replica, this.primary);
    for (const d of diffs) await this.primary[d.action](d);   // 以备为准补主
    this.state = 'primary';
    this.alert('FAILBACK', { to: 'primary', fixed: diffs.length });
  }
  async reconcile() {                          // 主备 diff 核对修复（主在用时才做，以主为准修备）
    if (this.state !== 'primary') return { skipped: true };
    for (const { convId, msg } of this.replLog.splice(0))
      await this.replica.append(convId, msg);  // 先补发备写失败的记录
    const diffs = await this.diff(this.primary, this.replica);
    for (const d of diffs)
      await this.replica[d.action](d);         // 以主为准修复备
    return { fixed: diffs.length };
  }
  scheduleReconcile(intervalMs = 60e3) {       // 定时核对任务
    return setInterval(() => this.reconcile()
      .catch(e => this.alert('RECONCILE_FAILED', { e })), intervalMs);
  }
  async enterReadonly() {                      // 极端降级：只读（保数据不保写入）
    this.state = 'readonly';
    this.alert('READONLY', {});
  }
  async resume() {                             // 退出只读：先回到备并把暂存写补上
    this.state = 'replica';
    await this.flushPending();
  }
  async flushPending() {
    while (this.queue.length)
      await this.replica.append(...this.queue.shift());
  }
}
```

**评分点**:
- 主写成功才算写成功、备异步追（延迟与一致性平衡）。
- 故障切换事件告警+积压写 flush。
- 主备 diff 核对修复任务（最终一致性保障）。
- 极端降级只读暂存模式（数据不丢优先于写入可用）。
