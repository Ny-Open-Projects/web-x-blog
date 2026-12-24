---
title: [H5-217] WebGPU 和 WebGL 的区别，要不要现在学
date: 2026-11-19
categories: [HTML5]
tags: [前端面试, 面试题, WebGL]
type: 面试题
---

## H5-217：WebGPU 和 WebGL 的区别，要不要现在学

**答**：
- 架构差异：WebGL 映射 OpenGL ES（为嵌入式设计的老 API），WebGPU 直接对齐 Vulkan/Metal/DX12，开销更低、控制更细
- 编程模型：WebGPU 用管线对象（pipeline）一次性固化状态，避免 WebGL 状态机的隐性切换；计算着色器（compute shader）让通用 GPU 计算成为可能（物理/AI 推理）
- 显式内存管理：buffer/texture 需显式 map/unmap，性能可预测
- 现状（2026）：Chrome/Edge 全量、Safari/Firefox 就绪，仍建议「学 WebGL 概念迁移到 WebGPU」，原生 WebGL 项目短期不必重写
- 学习建议：three.js/WebGPU.js 等库先行，关注 compute shader 与 AI 推理场景

```javascript
async function initWebGPU() {
  if (!navigator.gpu) return null;                       // 无 WebGPU API → 走 WebGL 降级
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;                             // 有 API 但拿不到适配器（驱动屏蔽等）→ 同样降级
  const device = await adapter.requestDevice();
  // WebGPU：显式 pipeline + command encoder
  const pipeline = device.createRenderPipeline({ /* 一次性描述全部状态 */ });
  return { device, pipeline };
}
// 顶层 await 只能在 ES 模块里用，包成 async 函数后由调用方 await initWebGPU() 并判空降级
```
