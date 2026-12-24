---
disableNunjucks: true
title: "MD 转 HTML：finish 事件里的 marked 渲染闭环实测"
date: 2026-11-23 09:54:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# MD 转 HTML：finish 事件里的 marked 渲染闭环实测

链路已经通了，但问一句「请用 Java 编写一个九九乘法表」，浏览器气泡里蹦出来的却是一堆 `##`、`**` 和反引号包裹的原始文本，因为**大模型的默认输出格式就是 Markdown**。这一节做前端渲染优化：流式阶段照旧追加原文（打字机效果），`finish` 事件一到，用 marked.js 把全文 Markdown 一次性转成 HTML，按 botMsgId 替换气泡内容。实测会展示两样东西：finish 帧里真实的 Markdown 载荷，以及 marked 转出来的干净 HTML，连代码里的 `<=` 都被正确转义成 `&lt;=`。

## 一、为什么大模型爱说 Markdown

大模型的训练语料里，技术内容大量以 Markdown 形态存在（README、文档、问答社区），所以它回答编程问题时几乎必然带标题、代码围栏和列表。输出格式其实可以通过提示词指定（JSON、纯列表、HTML 都可以，只要在提示词里告诉模型「请以 XX 格式输出」即可），但对通用聊天来说，Markdown 是信息密度和可读性最好的默认选择，问题只出在「谁来把它变成浏览器能直接渲染的东西」。原样显示的毛病一目了然：星号、井号、反引号裸奔在页面上，代码块没有容器和样式，一整段「程序说明」挤成一坨。

渲染还有个两难：流式阶段分片到达，收到的常常是「半个代码块」：Markdown 语法讲究配对（围栏、加粗、列表缩进），碎片无法可靠解析。课程采用**两阶段渲染**：流式阶段原样追加（用户先看到毛坯，打字机效果不打折），finish 事件一到，拿全文做一次完整的 Markdown 解析，整体替换成精装 HTML：

```mermaid
flowchart LR
    A[add 事件 逐片] -->|追加原文| B[气泡 毛坯状态]
    B -->|finish 事件到达| C[JSON.parse 取全文]
    C --> D[marked.parse 转 HTML]
    D --> E[按 botMsgId 整体替换气泡 精装状态]
```

## 二、后端早已备好：finish 帧就是渲染契约

前端要做的三步，依赖的是 6-7 已经埋好的 finish 帧。回看 `doChat` 的收尾段：分片收进 `List` 后 `Collectors.joining()` 拼成全文，装进 `ChatResponseEntity(fullContent, botMsgId)`，经 `JSONUtil.toJsonStr` 序列化后以 `FINISH` 事件推给前端（来源：课程源码 `ChatServiceImpl.java`）。所以 finish 帧的数据结构是一个明确的前后端契约：

```json
{
  "message": "## Java 九九乘法表\n\n```java ... ```\n\n**程序说明**：...",
  "botMsgId": "bot-md-77"
}
```

`message` 是完整的 Markdown 全文，`botMsgId` 是前端预分配、后端原样带回的气泡编号，至此形成完整闭环：**前端预分配 → 后端携带 → 前端按编号替换**。这里还有个课程提到的拓展点：拼好的 `fullContent` 正是入库保存聊天记录的最佳时机，需要「历史会话」功能的产品可以在此落库。

## 三、前端：finish 事件里的三步

前端的 finish 监听器只做三件事（来源：课程前端工程 `sse-client.html` 的 finish 处理逻辑，等价整理）：

```javascript
source.addEventListener('finish', function (e) {
    const data = JSON.parse(e.data);            // 1. 解析 finish 帧的 JSON
    const html = marked.parse(data.message);    // 2. Markdown 转 HTML
    document.getElementById(data.botMsgId).innerHTML = html;  // 3. 按 botMsgId 替换气泡
});
```

`marked` 是专门做 Markdown 到 HTML 转换的 JS 库（引入 `marked.min.js` 即可，CDN 或本地文件均可；漏引或断网时 finish 回调会因 marked 未定义而静默失效），`marked.parse()` 一行完成转换，连换行符这类非标准 Markdown 内容也能正确解析。之所以不在流式阶段边收边解析，原因就是第一节说的配对问题：等 finish 拿全文一次解析，是最稳妥的实现；流式期间用户看到的原始 Markdown 只是一个短暂的过渡状态。

## 四、实测：从 Markdown 载荷到干净 HTML

验证环境：与 6-7 完全一致的工程（Spring Boot 3.5.0 + Spring AI 1.0.0，temurin:21 容器），mock 大模型改为返回**带完整 Markdown 的九九乘法表答案**（真实 DeepSeek 调用需 API Key，没有做真机验证）。实测分两步。

**第一步，抓真实 finish 帧。** 前端行为用 socket 模拟：守在 `/sse/connect?userId=userMD` 上，POST 触发 `doChat`。去 chunk 重组字节流后，收到 38 条 `add` 分片和 1 条 `finish`，finish 帧里的 JSON 解析结果：

```text
fullContent 长度 446 字符
包含 ```java 代码围栏: True | 包含 ## 标题: True | 包含 **程序说明**: True
与 mock 原文逐字一致: True
```

载荷里是货真价实的 Markdown：`## Java 九九乘法表` 标题、```` ```java ```` 围栏包着的完整程序、`**程序说明**` 加粗和有序列表，一样不少。

**第二步，用真实的 marked 转换这份载荷。** 浏览器里的 `marked.parse()` 是纯 JS 计算，行为只取决于输入；为了拿到逐字节的输出证据，我在 node:20-alpine 容器里 npm 安装 marked，对**同一份 finish 帧载荷**执行同样的转换：

```html
<h2>Java 九九乘法表</h2>
<p>下面是用 Java 编写的九九乘法表程序：</p>
<pre><code class="language-java">public class MultiplicationTable {
    public static void main(String[] args) {
        for (int i = 1; i &lt;= 9; i++) {
        ...
</pre>
<ol>
<li>使用双重循环结构；</li>
...
</ol>
```

四项断言全部命中：`<h2>` 标题、`<pre><code class="language-java">` 代码容器、`<ol>` 有序列表、`<strong>` 加粗都在，原始的 ``` 围栏标记已消失。特别注意 `i &lt;= 9`：源码里的 `<=` 被正确转义成 HTML 实体，这是库的内置防注入行为，保证代码内容不会被浏览器当成标签执行。替换气泡后，用户看到的就是带样式的标题、代码块和编号列表，与课程演示「程序说明、变体解释全部有了、比一大段文字好看」完全对应。

一个安全提示顺手补上：marked 默认**不做 XSS 消毒**，如果渲染的内容可能来自其他用户（比如社区场景），需要配合 DOMPurify 之类的库过滤脚本标签；本项目渲染的是自家 AI 的回答，风险低，但养成习惯没坏处。

## 五、第 6 章收束

至此 SSE 基础设施全部就绪：连接建立与生命周期（6-2/6-3）、单发与广播（6-4/6-6）、事件类型契约（6-1/6-6）、跨域放行（6-5）、大模型流式接入（6-7）、Markdown 渲染（本节）。页面上「联网搜索」和「知识库」两个按钮对应的分支，分别在下一章（RAG 知识库）和第 8 章（SearXNG 联网搜索）点亮。

## 小结

- 大模型默认输出 Markdown；展示层的职责是把 Markdown 变 HTML，而不是要求模型改口。
- 渲染采用两阶段：add 逐片追加原文保证打字机效果，finish 后用 `marked.parse(全文)` 一次性替换，碎片化的 Markdown 没法边收边解析，全文解析最稳。
- finish 帧是前后端渲染契约：`{message: Markdown 全文, botMsgId: 气泡编号}`；botMsgId 的「预分配 → 携带 → 回传 → 替换」闭环让全文精准落到正确的气泡。
- 实测闭环：finish 载荷 446 字符与模型输出逐字一致，marked 转出 `<h2>`/`<pre><code>`/`<ol>`/`<strong>`，`<=` 被转义为 `&lt;=`。
- 拓展：fullContent 是聊天记录入库的天然落点；marked 不消毒，多用户内容渲染应配合 DOMPurify。
