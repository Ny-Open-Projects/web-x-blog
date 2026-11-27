---
title: [V3-208] Vue 3.5 watch 的 pause/resume 与 deep 数组增强是什么？
date: 2026-11-17
categories: [Vue3]
tags: [前端面试, 面试题, 06]
type: 面试题
---

## V3-208：Vue 3.5 watch 的 pause/resume 与 deep 数字档位是什么？
**答**：
- `pause()/resume()`：实例级暂停/恢复 watcher，暂停期间依赖照常记录但不触发回调，恢复时若有脏变更会补触发一次。
- 场景：批量导入数据时暂停所有表单校验 watcher，导入完统一 resume，避免每行导入触发 N 次校验。
- deep 数字档位：Vue 3.5 为 deep 选项新增**数字**形式（PR #9572）——`{ deep: 2 }` 控制遍历深度（每层对象/数组向下探几层），替代以前只能 `deep: true` 全量深遍历。
- 语义区分：`deep: true` 对整个 source 无限深遍历；`deep: n` 只向下探 n 层，粒度可控性能更好。
- 追问钩子：pause 恢复后触发几次？——只按最新状态触发一次（类似 debounce 的合并语义），不会把暂停期间每次变更都重放。

```javascript
import { watch, reactive } from 'vue';
const form = reactive({ a: { deep: 1 }, b: { deep: 2 } });
// 3.5：deep: 1 只对一层属性做深监听，粒度可控
watch(() => form.a, (v) => save(v), {
  deep: 1,
});
const { pause, resume } = watch(() => form.a.deep, sync);
// 批量导入期间静默
pause();
bulkImport(bigData); // 期间 sync 不执行
resume();            // 恢复且只触发一次，用最新值
```
