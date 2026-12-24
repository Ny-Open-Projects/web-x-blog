---
title: [DP-072] Provider 模式：Context 为什么是"依赖注入 + 中介"？
date: 2026-11-17
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-072：Provider 模式：Context 为什么是"依赖注入 + 中介"？
**答**：
- Provider 在组件树顶层"注入"依赖（主题、store、locale），深层组件直接消费，避免 props 被逐层透传（prop drilling）。
- 依赖注入视角：组件不自己创建依赖，由祖先注入（对照构造器注入）；可测试（测试时换 Provider 的 value）。
- 中介/观察者视角：value 变化由 React 调度系统通知所有 consumer，Provider 是变更的广播源。
- 注意：value 引用不稳定会导致全体 consumer 重渲染，需要 useMemo 或拆分 Context。

```jsx
// 补桩：React
import React from 'react';
const ThemeContext = React.createContext(null);
function ThemeProvider({ children }) {
  const [theme, setTheme] = React.useState('light');
  const value = React.useMemo(() => ({ theme, toggle: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')) }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
function ThemedButton() {
  const { theme, toggle } = React.useContext(ThemeContext);
  return <button className={`btn-${theme}`} onClick={toggle}>{theme} 主题</button>;
}
function App() { return <ThemeProvider><ThemedButton /></ThemeProvider>; }
```
