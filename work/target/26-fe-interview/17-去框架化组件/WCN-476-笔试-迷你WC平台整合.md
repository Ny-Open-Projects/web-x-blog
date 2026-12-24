---
title: [WCN-476] 笔试：整合题：迷你元素平台核心（注册/版本/token/审计），这一点展开说。
date: 2026-11-20
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-476：笔试：整合题：迷你元素平台核心（注册/版本/token/审计）。
**答**：整合：defineOnce（版本协商）+ token 注入（主题类切换）+ registry（版本盘点）+ audit（泄漏/裸值）。接口 `platform.register(tag, Impl, version)`、`platform.theme('dark')`、`platform.audit()`。

```javascript
function cmpVer(a, b) {                       // 语义化版本比较：a > b 返回正数
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}
function auditLeaksAll() {                   // 平台聚合实现（可由真实扫描器替换）
  return (globalThis.__auditLeaksAll || (() => []))();
}
function lintTokensAll() {                   // 平台聚合实现（可由真实扫描器替换）
  return (globalThis.__lintTokensAll || (() => []))();
}
const platform = {
  registry: new Map(),
  register(tag, Impl, version = '1.0.0') {
    const cur = this.registry.get(tag);
    if (cur && cmpVer(cur.version, version) > 0)
      console.warn(`[${tag}] 已有 ${cur.version}，复用`);
    else if (customElements.get(tag)) {       // 同名标签不可重复 define，仅更新版本登记
      console.warn(`[${tag}] 已定义，仅更新版本登记：${version}`);
      this.registry.set(tag, { version });
    }
    else {
      // 版本号写入 data-version，作为盘点数据源（评分点）
      class Versioned extends Impl {
        connectedCallback() {
          this.setAttribute('data-version', version);
          super.connectedCallback?.();
        }
      }
      customElements.define(tag, Versioned);
      this.registry.set(tag, { version });
    }
  },
  theme(name) { document.documentElement.className = name; },   // 变量继承零 JS 参与
  audit() {
    return { versions: [...this.registry].map(([t, r]) => ({ tag: t, v: r.version })),
      leaks: auditLeaksAll(), bareValues: lintTokensAll() };
  },
};

```

**评分点**：
- 四模块职责清晰（注册协商/主题/盘点/审计数据流贯通）。
- 注册写 data-version（盘点数据源）。
- 主题切换 = root 类切换（元素零参与）。
- audit 汇总三源（版本分布/泄漏/裸值扫描）。
