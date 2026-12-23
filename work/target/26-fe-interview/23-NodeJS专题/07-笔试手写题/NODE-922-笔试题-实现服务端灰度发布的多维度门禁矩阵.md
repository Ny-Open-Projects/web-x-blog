---
title: [NODE-922] 笔试题——实现灰度多维门禁矩阵（配置/数据/依赖/流量）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-922：手写多维门禁

**需求与边界**：
- 需求：多维门禁矩阵（OPS-229）——① 四维门禁（配置/数据兼容/依赖/流量准入——全链）；② 各维的门禁项与分级（OPS-229）；③ 矩阵的并行执行（Promise.allSettled——NODE-729）；④ 总判定（全过才放行——OPS-229）。
- 边界：① 各维复用（编号引用）；② 豁免的统一入口（OPS-229）；③ 矩阵的报告（OPS-261）。

**答**：
```javascript
// 四维门禁各维复用前文实现（编号引用），由调用方传入；passOf 把各维不同的返回形状统一成「过 / 没过 + 明细」
const PASS_OF = {
  config: r => ({ pass: !r.blocked, detail: r.issues ?? r.blocked }),
  data: r => ({ pass: r.ok !== false && !r.blocked, detail: r.issues }),
  deps: r => ({ pass: !!r.ready, detail: r.unready }),
  traffic: r => ({ pass: !!r.ok, detail: r.note }),
};
async function multiDimGate(release, dimensions) {
  const dims = Object.keys(dimensions);
  const settled = await Promise.allSettled(dims.map(async (dim) => ({ dim, ...PASS_OF[dim](await dimensions[dim](release)) })));   // 并行（NODE-729）
  const failures = settled.flatMap((r, i) =>            // 门禁自己抛错也算没过：不能因为 rejected 就当它不存在
    r.status === 'rejected' ? [{ dim: dims[i], crashed: true, detail: String(r.reason) }]
      : r.value.pass ? [] : [{ dim: r.value.dim, detail: r.value.detail }]);
  const waived = failures.filter(f => !f.crashed && release.waivers?.[f.dim]);   // 豁免（OPS-229）：统一入口；崩了的门禁不能豁免
  return {
    pass: failures.every(f => waived.includes(f)),
    failures, waived,
    report: forReviewBoard(failures),                  // 矩阵报告（OPS-261）
  };
}
```

**评分点**:
- 四维门禁矩阵（配置/数据/依赖/流量——全链覆盖）。
- 并行执行 + 总判定（NODE-729/OPS-229）。
- 豁免统一入口（OPS-229）。
- 报告（OPS-261）。
