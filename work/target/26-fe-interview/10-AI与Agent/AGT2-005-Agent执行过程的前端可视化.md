---
title: [AGT2-005] Agent 的执行过程（工具调用、多步推理）在前端怎么可视化？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-005：Agent 的执行过程（工具调用、多步推理）在前端怎么可视化？

**答**：
- Agent 输出不是线性文本而是**事件流**：thought / tool_call / tool_result / retry / final_answer。前端第一步是把事件流归并成一棵**执行树**（一个任务节点下挂多个工具调用节点），树形结构支持折叠，默认只展开当前活动分支。
- 每个节点要有状态机：pending → running → success / failed / cancelled，UI 用时间线展示，工具调用节点显示「工具名 + 关键参数摘要 + 耗时」，参数详情点击展开。
- 大任务的可读性原则：**结论先行**——先渲染最终答案，过程作为可折叠的「查看思考过程」附录；不要让用户被迫看几百行日志。
- 失败与重试要显式画出（不是抹平）：用户需要知道「为什么答错」时能看到哪一步工具失败、Agent 是否自愈。
- 性能要点：长会话的事件流不能全量重渲染——按节点虚拟列表 + 只对活动节点做动画；事件持久化到本地（IndexedDB）支持回放。
- 交互设计：运行中允许「中断」（发 cancel 事件）与「追问重跑某一步」（从指定节点 fork），这是 Agent 产品和聊天机器人的本质区别。

```javascript
// 事件流归并成执行树
function buildTree(events) {
  const root = { id: 'root', children: [] };
  const stack = [root];
  for (const ev of events) {
    switch (ev.type) {
      case 'task_start':
        const task = { id: ev.id, type: 'task', state: 'running', children: [] };
        stack.at(-1).children.push(task);
        stack.push(task);
        break;
      case 'tool_call':
        stack.at(-1).children.push({
          id: ev.id, type: 'tool', name: ev.name,
          args: ev.args, state: 'running', startedAt: ev.ts,
        });
        break;
      case 'tool_result': {
        const node = findNode(root, ev.callId);
        node.state = ev.error ? 'failed' : 'success';
        node.result = ev.result; node.duration = ev.ts - node.startedAt;
        break;
      }
      case 'task_end':
        stack.at(-1).state = ev.ok ? 'success' : 'failed';
        stack.pop();
        break;
    }
  }
  return root;
}
```

**追问**：
- 思考过程要不要给用户看？——分产品：开发者工具全暴露，C 端只给一句话摘要，展开才看细节。
- 事件流怎么和 SSE 对接？——每个事件带 seq 与父 id，前端乱序到达时按 seq 重排，见 AGT2-009 的切帧层。
