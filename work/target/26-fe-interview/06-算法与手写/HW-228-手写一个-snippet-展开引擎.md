---
title: [HW-228] 手写一个 snippet 展开引擎：占位符与 tab stop 跳转
date: 2026-11-21
categories: [手写代码]
tags: [前端面试, 笔试题, 24]
type: 笔试题
---

## HW-228：手写一个 snippet 展开引擎：占位符与 tab stop 跳转

**答**：
- 需求：实现 SnippetEngine：expand(template) 解析模板（$1/$2 占位符、${1:default} 默认值、$0 终点），生成插入文本与 tabstop 列表；tab() 按序跳到下一个占位符并选中其内容；全部跳过后 tab 到 $0 退出。
- 边界：同名占位符（$1 出现两次）联动编辑（一处改全部同步）；嵌套占位符按平铺处理；模板中转义 \$ 输出字面 $。
- 评分点：占位符解析；联动占位符；$0 终点。

```javascript
function parseSnippet(tpl) {
  const stops = new Map();                                     // id -> { id, ranges }，Map 无洞
  const addStop = (k, start, end) => {
    if (!stops.has(k)) stops.set(k, { id: k, ranges: [] });
    stops.get(k).ranges.push({ start, end });                  // 同号占位符共用 id，多段 ranges 联动
  };
  let text = '', i = 0;
  while (i < tpl.length) {
    if (tpl[i] === '\\' && tpl[i + 1] === '$') { text += '$'; i += 2; continue; }   // 转义
    if (tpl[i] === '$') {
      const m = /^\$(?:\{(\d+)(?::([^}]*))?\}|(\d+))/.exec(tpl.slice(i));
      if (m) {
        const k = +(m[1] ?? m[3]), def = m[2] ?? '';
        const start = [...text].length;
        text += def;                                           // ${1:默认值} 把默认文本写进结果
        addStop(k, start, start + [...def].length);
        i += m[0].length; continue;
      }
    }
    text += tpl[i++];
  }
  // 遍历顺序：正序号升序，$0 最后
  const ordered = [...stops.values()].filter(s => s.id !== 0).sort((a, b) => a.id - b.id)
    .concat(stops.has(0) ? [stops.get(0)] : []);
  return { text, stops: ordered };
}
class SnippetEngine {
  expand(tpl) {
    const { text, stops } = parseSnippet(tpl);
    editor.insert(text);
    this.stops = stops; this.idx = -1;
    return this.next();
  }
  select(stop) { stop && editor.selectRange(stop.ranges[0]); }  // 同号多段由编辑器按占位符 id 同步编辑
  next() {
    const next = this.stops[++this.idx];
    if (!next) { this.exit(); return 'done'; }
    this.select(next); return 'move';
  }
  tab() { return this.next(); }                                // 下一占位符
  exit() { editor.clearStops(); }
}
```
