---
title: [NODE-177] 设计一个配置中心简化版（推拉/版本/回滚）？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-177：设计一个配置中心简化版（推拉/版本/回滚）？
**答**：
- 与 NODE-150（协议与服务端核心）互补，本题补**客户端收敛与防呆**：本地 last-good 快照兜底、变更过 schema 校验才热更、配置本身支持灰度推送。
- 版本化：每次发布不可变快照 + 指针；回滚秒级（指回旧版本），全程审计留痕。
- 客户端姿态：启动拉全量 → 长轮询监听变更 → 内存热更 + 发本地事件（业务模块订阅）；配置中心不可用时用本地快照继续跑。
- 安全：敏感配置加密存储、客户端凭据鉴权、按环境物理隔离。

```javascript
// 客户端收敛实现
class ConfigClient {
  #listeners = new Map();
  version = null;                                   // 已生效快照的版本号：长轮询带上它，中心才知道有没有变更
  async start() {
    const pulled = await this.#pull().catch(() => null);
    if (pulled) { this.snapshot = pulled.configs; this.version = pulled.version; }
    else this.snapshot = loadLocalSnapshot();       // 中心挂了用 last-good
    this.#watchLoop();                              // 长轮询监听（NODE-150）
  }
  get(key) { return this.snapshot[key]; }
  onChange(key, fn) { this.#listeners.set(key, fn); }
  #pull() {                                         // 拉全量：返回版本与配置内容，先不生效
    return fetch(`${CENTER}/configs/all`).then((r) => r.json());   // { version, configs }
  }
  async #watchLoop() {
    while (true) {
      const changed = await fetch(`${CENTER}/watch?version=${this.version}`)
        .then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const pulled = changed ? await this.#pull().catch(() => null) : null;
      let applied = false;
      if (pulled) {
        let valid = true;
        try { EnvShape.parse(pulled.configs); }     // schema 校验（NODE-155）防呆：不过就不应用
        catch (e) { valid = false; }                // 校验不过：保留旧快照，退避后重新拉
        if (valid) {
          const prev = this.snapshot;
          this.snapshot = pulled.configs; this.version = pulled.version;   // 版本号跟着已生效的快照走
          saveLocalSnapshot(pulled.configs);
          this.#listeners.forEach((fn, k) => pulled.configs[k] !== prev[k] && fn(pulled.configs[k]));
          applied = true;
        }
      }
      if (!applied) {                               // 没拿到可用的变更（出错 / 非 2xx / 校验不过）：退避后再问，别空转打爆中心
        await new Promise((res) => setTimeout(res, 1000));
      }
    }
  }
}
```
