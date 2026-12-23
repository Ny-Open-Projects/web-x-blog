---
title: [NODE-912] 笔试题——实现接口级灰度数据回填（灰度期数据规范化）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-912：手写数据回填

**需求与边界**：
- 需求：灰度数据回填（OPS-331）——① 灰度期数据识别（灰度标记关联——NODE-670）；② 规范化回填（新格式 → 统一格式——OPS-331 expand）；③ 回填幂等（idemKey——NODE-655）；④ 回填的完成度对账（OPS-331）。
- 边界：① 回填的批量限速（OPS-331 小事务）；② 回填失败的重试（NODE-733）；③ 回填的审计（OPS-220）。

**答**：
```javascript
async function backfillGrayData(grayTag, { retries = 1 } = {}) {
  const rows = await db.query(`SELECT * FROM t WHERE gray_tag = $1 AND normalized = false`, [grayTag]);   // 灰度标记（NODE-670）
  const failedBatches = []; let processed = 0, error = null;
  try {
    for (const batch of chunk(rows, 500)) {
      const run = () => db.transaction(async (tx) => {   // 小事务（OPS-331）
        for (const r of batch)
          // 幂等条件更新（NODE-655）：只改还没规范化的行，重跑不会重复写
          await tx.query(`UPDATE t SET normalized_data = $1, normalized = true
            WHERE id = $2 AND normalized = false`, [normalize(r), r.id]);
      });
      try { await run(); processed += batch.length; }
      catch (e) {                                     // 整批事务回滚：重试一次，还不行就记下来，接着跑后面的批（NODE-733）
        try { await run(); processed += batch.length; }
        catch (e2) { failedBatches.push({ firstId: batch[0]?.id, size: batch.length, error: String(e2) }); }
      }
      await sleep(100);                                // 限速（OPS-331）
    }
  } catch (e) { error = String(e); throw e; }
  finally {                                            // 完成度对账 + 审计（OPS-331/OPS-220）：中途出错也要留痕
    const remaining = await countUnnormalized(grayTag);
    audit({ tag: grayTag, total: rows.length, processed, remaining, failedBatches, error });
  }
  const remaining = await countUnnormalized(grayTag);
  return { processed, remaining, failedBatches };
}
```

**评分点**:
- 灰度标记识别（NODE-670）。
- 幂等条件更新（normalized=false 守卫——NODE-655）。
- 分批限速（OPS-331）。
- 完成度对账 + 审计（OPS-331/OPS-220）。
