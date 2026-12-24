---
title: [WCN-722] 笔试：手写从组件元数据生成 React wrapper 的代码生成器
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-722：笔试：手写从组件元数据生成 React wrapper 的代码生成器

**答**：
- 需求：输入 `{ tag, props: string[], events: string[] }`，输出一个 React 函数组件源码字符串：把 props 以属性传给自定义元素，并在 useEffect 里为每个 event 绑定 addEventListener，卸载时解绑。
- 要点：组件名由 tag 转帕斯卡命名；事件名 ds-change → onDsChange；边界：无 props/events 时生成合法代码，字符串转义。

```javascript
function pascal(tag) {
  return tag.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
}
function toHandler(ev) {                      // ds-change -> onDsChange
  return 'on' + ev.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
}
function genWrapper(meta) {
  const name = pascal(meta.tag);
  const props = meta.props || [], events = meta.events || [];
  const destruct = props.length ? `{ ${props.join(', ')}, ...rest }` : '{ ...rest }';
  const propSpread = props.length ? `${props.join(', ')}, ` : '';      // 空 props 不能留多余逗号
  // 用 ref 保存最新 rest：监听器只绑一次也总能调到最新回调；cleanup 移除同一函数引用
  const listeners = events.map((ev, i) => {
    const h = JSON.stringify(toHandler(ev));
    return `const on${i} = (e) => latest.current[${h}]?.(e);\n    el.addEventListener('${ev}', on${i});`;
  }).join('\n    ');
  const cleanups = events.map((ev, i) => `el.removeEventListener('${ev}', on${i});`).join('\n      ');
  return `function ${name}(${destruct}) {
  const ref = React.useRef(null);
  const latest = React.useRef(rest);
  latest.current = rest;                 // 每次渲染同步最新回调，避免闭包捕获首帧 rest
  React.useEffect(() => {
    const el = ref.current;
    ${listeners}
    return () => { ${cleanups} };
  }, []);
  return React.createElement('${meta.tag}', { ref, ${propSpread}...rest });
}`;
}
console.log(genWrapper({ tag: 'ds-switch', props: ['checked'], events: ['ds-change'] }));
```

**评分点**：
- tag→帕斯卡、事件名→onXxx 命名转换正确。
- useEffect 中既绑定也在 cleanup 解绑，无事件监听泄漏。
- props 以 property 透传并保留 rest，扩展性好。
- 空 props/events 时仍生成合法可运行代码。
