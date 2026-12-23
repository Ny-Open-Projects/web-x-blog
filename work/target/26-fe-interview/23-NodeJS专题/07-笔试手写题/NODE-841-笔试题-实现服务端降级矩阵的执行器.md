---
title: [NODE-841] 笔试题——实现服务端降级矩阵执行器（L1-L4 联动熔断）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-841：手写降级矩阵

**需求与边界**：
- 需求：服务端降级矩阵（OPS-329 服务端版）——① 档位继承（L1-L4 动作累积——OPS-329）；② 熔断自动触发升档（NODE-669 联动）；③ 只升不降 + 显式 rollback（OPS-329）；④ 配置签名校验（OPS-229）。
- 边界：① 升档时熔断器的联动（自动触发降级——NODE-669 open 事件）；② 降档恢复（显式 rollback——OPS-329）；③ 档位与演练绑定（未演练档位告警——SCN-861）。

**答**：
```javascript
// matrix：{ L1: [动作], …, L4: [动作], autoRules: { [熔断 target]: { level } }, notDrilled: ['L4'] }
function degradeExecutor(matrix) {
  let level = 'L0';
  const rank = (l) => Number(l.slice(1));
  async function apply(next, { source, signature, rollback = false } = {}) {
    // 签名（OPS-229）只管人工下发的变更；熔断自动升档是系统自己触发的，没有签名可验
    if (source !== 'auto-breaker' && !verifySig(signature)) return { rejected: 'BAD_SIGNATURE' };
    if (!/^L[0-4]$/.test(next)) return { rejected: 'UNKNOWN_LEVEL' };   // L0 是底档（全恢复）
    if (rank(next) < rank(level) && !rollback)
      return { rejected: 'ONLY_EXPLICIT_ROLLBACK' };   // 只升不降（OPS-329）
    const prev = level;
    if (rank(next) > rank(prev))                        // 升档：中间档位的动作一起执行（档位继承——OPS-329）
      for (let r = rank(prev) + 1; r <= rank(next); r++) for (const a of matrix[`L${r}`] ?? []) execute(a);
    else if (rank(next) < rank(prev))                   // 显式 rollback：离开的档位从高到低逐个还原
      for (let r = rank(prev); r > rank(next); r--) for (const a of [...(matrix[`L${r}`] ?? [])].reverse()) revert(a);
    else return { applied: level, prev, unchanged: true };
    level = next;
    await audit({ next, prev, source });                // 审计（OPS-219）
    if ((matrix.notDrilled ?? []).includes(next)) warn(`${next} 未演练（SCN-861）`);   // 演练绑定
    return { applied: next, prev };
  }
  breaker.on('open', ({ target }) => {                  // 熔断自动升档（NODE-669 联动）
    const auto = matrix.autoRules?.[target];
    if (auto) return apply(auto.level, { source: 'auto-breaker' });
  });
  return { apply, rollback: (next, opts = {}) => apply(next, { ...opts, rollback: true }), getLevel: () => level };
}
```

**评分点**:
- 熔断自动升档（breaker open 事件联动——NODE-669）。
- 档位继承累积 + 只升不降 + 显式 rollback（OPS-329）。
- 签名校验 + 审计（OPS-229/OPS-219）。
- 未演练档位告警（SCN-861 演练绑定）。
