---
title: [DP-074] render props 模式是什么？
date: 2026-11-17
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-074：render props 模式是什么？
**答**：
- render props：组件把"渲染逻辑"作为 props（常叫 `render`/`children` 函数）接收，把内部状态/能力作为参数交给它调用。
- 本质：**渲染权移交** + 逻辑注入——数据提供方不关心 UI，UI 方不关心数据来源（控制反转的组件版）。
- 经典库：react-router 的 `<Route render>`、react-motion、Formik 的 `<Formik render>`。
- 与 HOC 对比：HOC 生成新组件（静态组合），render props 在 JSX 中动态组合、嵌套多层时产生"回调地狱"（hooks 出现后多为替代）。

```jsx
// 补桩：React
import React from 'react';
class MouseTracker extends React.Component {
  state = { x: 0, y: 0 };
  handleMove = (e) => this.setState({ x: e.clientX, y: e.clientY });
  render() {
    return (
      <div onMouseMove={this.handleMove} style={{ height: 200 }}>
        {this.props.render(this.state)}
      </div>
    );
  }
}
const Toggle = ({ children }) => {
  const [on, setOn] = React.useState(false);
  return children({ on, toggle: () => setOn((v) => !v) });
};
function Demo() { return <MouseTracker render={({ x, y }) => <h1>{x},{y}</h1>} />; }
```
