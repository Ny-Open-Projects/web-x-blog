---
title: [NODE-925] 笔试题——实现灰度发布数据面板的完整性校验（可复核）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-925：手写数据可复核

**需求与边界**：
- 需求：灰度数据可复核（OPS-284）——① 灰度面板的预注册（判定口径锁定——OPS-284）；② 数据完整性校验（样本占比 100%）；③ 可复核包（配置快照+数据引用——OPS-284）；④ 探索性发现标注（OPS-284）。
- 边界：① 预注册的时机（灰度开始前——OPS-284）；② 探索性发现的分级（OPS-284）；③ 可复核包的消费（第三方重算——OPS-284）。

**答**：
```javascript
async function grayPanelIntegrity(release, prereg, { analysisVersion } = {}) {
  const share = await versionTrafficShare();           // 占比
  const srm = await chiSquareSF(share.counts, prereg.expectedPcts);   // SRM（OPS-293）
  const coverage = await sampleCoverage(release);      // 采集覆盖
  // 预注册的时机（OPS-284）：必须在灰度开始之前锁定口径，事后补的预注册不算数
  const preregOnTime = !release.grayStartAt || !prereg.ts || prereg.ts < release.grayStartAt;
  const reasons = [
    !srm.ok && 'SRM', coverage < 0.999 && 'COVERAGE_INCOMPLETE', !preregOnTime && 'PREREG_LATE',
  ].filter(Boolean);
  return {
    integrity: reasons.length === 0, reasons,          // 数据完整性：带容差比较，不用 === 1
    prereg: { metrics: prereg.metrics, hash: prereg.hash, onTime: preregOnTime },   // 灰度面板的预注册（OPS-284）
    replicationPack: { config: prereg.config, dataRef: release.dataRef, code: analysisVersion },   // 可复核包：第三方可重算（OPS-284）
    exploratory: exploratoryFindings(release).map(f => ({ ...f, note: '未预注册，仅假设' })),   // 探索性发现标注
  };
}
```

**评分点**:
- 预注册 + 可复核包（OPS-284）。
- SRM + 覆盖完整性（OPS-293）。
- 探索性分级（OPS-284）。
