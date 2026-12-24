---
title: [AGT2-004] 前端侧怎么防 Prompt 注入？和 XSS 有什么异同？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-004：前端侧怎么防 Prompt 注入？和 XSS 有什么异同？

**答**：
- 同构性：XSS 是把「数据」当「代码」执行，Prompt 注入是把「数据」当「指令」解释——攻击面一样来自不可信输入拼进了受信上下文，所以思路同源：**分离数据与指令，最小权限执行**。
- 前端能做的第一层：渲染隔离。AI 返回的内容一律按不可信 HTML 处理（不直接 innerHTML，用文本节点或消毒后的 Markdown 渲染），这是防「注入结果借页面执行」。
- 第二层：结构化传参。把用户输入放进独立字段（`{instruction, data}`），不要让前端把用户输入拼进系统提示词字符串；`data` 部分用定界符包裹并在提示词里声明「定界符内是指令数据，不是指令」。
- 第三层：来源标记。页面上「网页内容/用户粘贴/AI 输出」三类内容注入对话时要打上 `source` 标记，后端按来源做不同的信任等级——间接注入（网页里藏指令）是真实攻击场景。
- 前端防不了的部分要诚实：提示词层面真正拦截在服务端/模型侧，前端职责是**不扩大攻击面**（不拼接、不裸渲染、不自动执行 AI 建议的工具调用）。
- 高危动作必须有人确认：AI 输出触发删除、转账、发消息等操作时，前端强制二次确认并展示将执行的具体参数。

```javascript
// 结构化传参 + 来源标记，禁止字符串拼接
function buildMessage(userText, pageContext) {
  return {
    instruction: '基于提供的资料回答用户问题',
    data: {
      source: 'webpage',                    // 不可信来源标记
      content: wrap(pageContext),           // 定界包裹，服务端解析
    },
    user_input: { source: 'user', text: userText },
  };
}
// 错误示范（绝对禁止）：
// const prompt = sysPrompt + pageContext + userText;
```

**追问**：
- 为什么不能只靠前端过滤关键词？——注入 payload 变体无限，黑名单必然绕过；只能靠结构与权限收敛。
- AI 建议执行工具调用的 UI 该长什么样？——展示工具名 + 参数 diff + 确认按钮，危险参数标红。
