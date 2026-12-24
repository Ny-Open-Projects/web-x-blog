---
title: [ARC-091] 渲染器如何设计（schema → 组件树递归渲染与性能）？
date: 2026-11-17
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-091：渲染器如何设计（schema → 组件树递归渲染与性能）？
**答**：
- 递归渲染 schema 节点：查物料注册表 → 解析 props（含表达式绑定）→ 递归渲染 children。
- 性能要点：大节点树用 memo + 稳定 key；表达式求值结果缓存；虚拟滚动接入容器类物料；避免每次渲染重建组件（物料查表结果缓存）。
- 安全要点：表达式沙箱执行（受限求值器，不用 new Function 直接暴露全局），props 白名单透传。

```tsx
// 补桩：schema 渲染器（ComponentType/Fragment/useMemo/ErrorBoundary 等）
import { Fragment, useMemo } from 'react';
const ComponentType = null;
const materials = [['Button', 'ButtonMat']];
const dev = true;
const MissingNode = ({ name }) => name, RenderCrash = 'RenderCrash';
const ErrorBoundary = ({ children }) => children;
const evaluateProps = (p) => p, createScope = (s) => s;
const registry = new Map(materials);
function renderNode(node, scope) {
  const Material = registry.get(node.componentName);
  if (!Material) return dev ? <MissingNode name={node.componentName} /> : null;
  const props = evaluateProps(node.props, scope);
  const children = node.children?.map((c, i) =>
    <Fragment key={c.id ?? i}>{renderNode(c, scope)}</Fragment>) ?? node.text;
  return <Material {...props}>{children}</Material>;
}
function Renderer({ schema, state }) {
  const scope = useMemo(() => createScope(state), [state]);
  return <ErrorBoundary fallback={<RenderCrash />}>{renderNode(schema, scope)}</ErrorBoundary>;
}
```
