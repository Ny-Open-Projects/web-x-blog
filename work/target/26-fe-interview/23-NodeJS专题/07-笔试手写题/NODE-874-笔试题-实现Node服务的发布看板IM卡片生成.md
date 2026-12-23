---
title: [NODE-874] 笔试题——实现发布看板 IM 卡片生成（发布/灰度状态）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-874：手写发布卡片

**需求与边界**：
- 需求：发布 IM 卡片（OPS-325/OPS-207）——① 发布状态卡片（阶段/指标/决策记录——OPS-207 看板数据）；② 灰度日报卡片（OPS-325）；③ 可交互按钮（放量/回滚确认——OPS-253 权限校验）；④ 卡片刷新（状态回写——SCN-634 卡片状态流转）。
- 边界：① 按钮权限（点击者校验——OPS-253）；② 卡片降噪（合并）；③ 状态回写幂等（NODE-655）。

**答**：
```javascript
// 卡片数据聚合（哨兵 / 决策 / 阶段——OPS-207/OPS-325）；按钮按看卡片的人过滤（OPS-253）
function releaseCard(release, viewer) {
  return {
    title: `发布 ${release.app} v${release.version}`,
    stage: release.gray.stage + '%',
    verdicts: release.sentinel.verdicts,               // NODE-798 哨兵
    decisions: release.fsm.log.slice(-3),              // 决策记录（OPS-292）
    buttons: release.allowedOps.filter(op => hasReleasePermission(viewer, op)).map(op => ({   // 权限过滤按钮（OPS-253）
      action: op, confirm: op === 'rollback' })),
    links: { board: releaseBoardUrl(release.id) },
  };
}
// 卡片刷新降噪：同一张卡片短时间内的多次回写合成一次，内容没变就不刷
const cardBox = new Map();                              // releaseId → { timer, last }
function scheduleCardUpdate(releaseId, delayMs = 1000) {
  const box = cardBox.get(releaseId) ?? { timer: null, last: null };
  cardBox.set(releaseId, box);
  clearTimeout(box.timer);
  box.timer = setTimeout(async () => {
    const summary = await stateSummary(releaseId);
    const text = JSON.stringify(summary);
    if (text === box.last) return;                      // 内容没变：不打扰
    box.last = text;
    await updateCard(releaseId, summary);
  }, delayMs);
}
// 状态回写（SCN-634）：卡片 token + 动作做幂等键——连点两下只执行一次
const usedActions = new Map();                          // `token:action` → 上次的执行结果
async function onCardAction(releaseId, action, user, cardToken, { cardDelayMs } = {}) {
  if (!hasReleasePermission(user, action)) throw new AppError('PERM_DENIED');   // 权限（OPS-253）
  const idemKey = `${cardToken}:${action}`;
  if (usedActions.has(idemKey)) return usedActions.get(idemKey);   // 幂等（NODE-655）
  const run = execute(action, releaseId, { by: user });
  usedActions.set(idemKey, run);
  run.catch(() => usedActions.delete(idemKey));         // 执行失败不占幂等键：允许重试
  const r = await run;
  scheduleCardUpdate(releaseId, cardDelayMs);           // 卡片刷新
  return r;
}
```

**评分点**:
- 卡片数据聚合（哨兵/决策/阶段——OPS-207/OPS-325）。
- 按钮权限校验（OPS-253）。
- 状态回写幂等 + 卡片刷新（NODE-655/联想-634）。
- 降噪。
