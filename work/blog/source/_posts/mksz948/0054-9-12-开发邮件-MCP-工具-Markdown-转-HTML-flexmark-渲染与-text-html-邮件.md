---
disableNunjucks: true
title: "开发邮件 MCP 工具 - Markdown 转 HTML：flexmark 渲染与 text/html 邮件"
date: 2026-11-23 10:46:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 开发邮件 MCP 工具 - Markdown 转 HTML：flexmark 渲染与 text/html 邮件

邮件链路打通后暴露了一个「体面问题」：让模型「写一份无锡一日游攻略发到邮箱」，它交出的攻略是 **Markdown 原文**：`##` 井号、`**` 星号原样躺在邮件里。自己看还行，发给领导就是灾难现场。这一节做最后的优化：**在工具层把 Markdown 渲染成 HTML，再以 `text/html` 邮件发出**。课程引入 flexmark 渲染库、写一个三行套路的 `convertToHtml` 静态方法，并借 `MimeMessageHelper.setText` 的重载开关完成形态切换。本节实测发送了一份含标题、加粗、列表的 Markdown 攻略，SMTP 报文里的 HTML 逐元素核验通过。

## 一、问题与开关：setText 的第二个参数

先明确优化点在哪。模型生成攻略天然倾向于 Markdown（标题 `##`、强调 `**`、列表 `-`），而 9-11 的发信代码用的是 `helper.setText(纯文本)`，邮件因此成了 `text/plain`，Markdown 语法符号全部裸奔。解法分两半：

**发送侧**，`MimeMessageHelper.setText` 有一个重载：`setText(html内容, true)`，第二个参数声明正文是 HTML，邮件的 `Content-Type` 随之变为 `text/html`，收件端（网页邮箱、Foxmail 等客户端）会按 HTML 渲染，标题、列表、加粗全部生效。

**内容侧**，模型给的是 Markdown 字符串，得先把它**渲染成 HTML** 再交给 setText。Java 生态的成熟选择是 flexmark（IntelliJ 的 Markdown 渲染同款内核），课程文档给了坐标（来源：仓库 `mcp-server/pom.xml`）：

```xml
<!-- MarkDown 格式转 HTML 格式工具 -->
<dependency>
    <groupId>com.vladsch.flexmark</groupId>
    <artifactId>flexmark-all</artifactId>
    <version>0.64.8</version>
</dependency>
```

## 二、convertToHtml：三行套路的通用渲染器

转换方法是课程明确建议「直接复制、放进静态方法复用」的通用工具（来源：仓库 `EmailTool.java`）：

```java
/**
 * markdown 转 html
 * @param markdownStr
 * @return
 */
public static String convertToHtml(String markdownStr) {

    MutableDataSet dataSet = new MutableDataSet();
    Parser parser = Parser.builder(dataSet).build();
    HtmlRenderer renderer = HtmlRenderer.builder(dataSet).build();

    return renderer.render(parser.parse(markdownStr));
}
```

flexmark 的用法是固定的三步：`MutableDataSet` 承载渲染配置（默认即可，后续可加表格、任务列表等扩展模块）；`Parser` 把 Markdown 字符串解析成文档树；`HtmlRenderer` 把树渲染成 HTML 字符串。`static` + 无状态让它天然适合放工具类里复用。

接入业务的方式是**分支分发**：上一节预告的 `contentType` 参数在这里兑现（来源：仓库 `EmailTool.java` 的 setText 分支）：

```java
if (contentType == 1) {
    helper.setText(convertToHtml(emailRequest.getMessage()), true);
} else if (contentType == 2) {
    helper.setText(emailRequest.getMessage(), true);
} else {
    helper.setText(emailRequest.getMessage());
}
```

`contentType` 的 `@ToolParam` 描述写着「markdown 格式为 1；html 格式为 2」，模型按用户意图填 1 或 2：用户说「写攻略」模型产出 Markdown 走分支 1；用户明确给了 HTML 内容则走分支 2；都不满足时回落到纯文本。一个小提醒来自 9-11 的实测踩坑：`contentType` 是 `Integer`，与字面量比较时若为 null 会自动拆箱炸出 NPE，生产代码应写成 `Integer.valueOf(1).equals(contentType)` 这类防御式判断。

## 二点五、为什么必须在服务端渲染

先回答一个根源性问题：模型为什么总输出 Markdown？因为它的训练语料里大量存在 README、技术文档、论坛帖子——Markdown 就是它的「母语」，哪怕你要求「写得正式一点」，标题列表加粗仍会自然涌出。所以转换层不是可选项，而是「模型输出 → 人类阅读」之间的标配桥梁。

那这一步渲染放在哪一侧？第 6-8 节的聊天页面用的是 **marked.js 在前端实时渲染**：网页有自己的脚本环境，拿到 Markdown 再渲染来得及。邮件不行：**邮件客户端不执行 JavaScript**，收到的必须是「已经渲染好的 HTML」。这就是邮件场景必须在服务端渲染的根本原因：`convertToHtml` 静态方法跑在 mcp-server 里，邮件发出前内容就已经是成品 HTML。顺带一提，flexmark 的 `MutableDataSet` 还支持挂载扩展模块（表格、删除线、任务列表等），Markdown 方言越丰富，这里挂的模块越多，渲染管线的可成长性是它胜过手写正则替换的根本原因。

## 三、实测：Markdown 攻略进 SMTP 报文，逐元素核验

实测复现课程场景：「请写一份无锡一日游的旅游攻略，发送到邮箱」。验证环境同前（mcp-server + Spring AI 客户端 + 显式标注的 mock 大模型 + mock SMTP 服务器），mock 让模型产出一份含 `##` 标题、`**` 加粗、`-` 列表的 Markdown 攻略，并以 `contentType=1` 调用 `sendMailMessage`。mock SMTP 捕获的真实报文：

```text
D> From: sender@163-demo.com
D> To: receiver@example.com
D> Subject: =?UTF-8?B?5peg6ZSh5LiA5pel5ri45peF5ri45pS755Wl?=
D> Content-Type: text/html;charset=UTF-8
D> Content-Transfer-Encoding: base64
D>
D> PGgyPuaXoOmUoeS4gOaXpea4uOaUu+eVpTwvaDI+CjxwPjxzdHJvbmc+5LiK5Y2IPC9zdHJvbmc+...
```

两个立即可见的信号：`Content-Type` 从 9-11 的 `text/plain` 变成了 **`text/html;charset=UTF-8`**；中文主题仍以 MIME encoded-word 正确编码。把 base64 正文解码，得到 flexmark 的渲染结果：

```html
<h2>无锡一日游攻略</h2>
<p><strong>上午</strong>：游览鼋头渚风景区，欣赏太湖风光。
<strong>中午</strong>：品尝无锡小笼包与酱排骨。</p>
<ul>
<li>下午：南长街历史街区漫步</li>
<li>傍晚：清名桥古运河夜景
祝你玩得愉快！</li>
</ul>
```

逐元素核验全部通过：`## 无锡一日游攻略` → `<h2>`、`**上午**` → `<strong>上午</strong>`、`- 下午：…` → `<ul><li>`，段落被 `<p>` 包裹，**Markdown 的每个语法元素都被 flexmark 正确映射**。对照 9-11 的 `text/plain` 版本：同样的内容，一边是裸符号，一边是浏览器/邮箱客户端直接渲染出的漂亮攻略页，这就是「发出去的邮件体面与否」的全部差别。渲染管线一张图：

```mermaid
flowchart LR
    A[模型生成 Markdown 攻略] --> B[contentType=1]
    B --> C[flexmark Parser 解析文档树]
    C --> D[HtmlRenderer 渲染 HTML]
    D --> E[setText html true]
    E --> F[text/html 邮件发出]
    F --> G[邮箱客户端按 HTML 渲染]
```

课程还有一个运维细节：改完 server 代码后，**client 必须一并重启**：客户端对 SSE 连接有类似心跳的保活检测，server 重启会断链，client 不重连就会报错；顺序依旧是先 server 后 client。

## 小结

- 模型产出天然偏 Markdown，`text/plain` 邮件会把 `##`、`**` 原样示人，内容形态与展示形态需要一个转换层。
- 发送侧开关：`setText(html, true)` 让邮件升级为 `text/html`；内容侧用 flexmark 三步渲染（MutableDataSet → Parser → HtmlRenderer）。
- `contentType` 分支分发（1=Markdown 转 HTML、2=HTML 直发、其他纯文本）由 `@ToolParam` 描述驱动模型选择；Integer 比较记得防 null 拆箱。
- 实测逐元素核验：`##→<h2>`、`**→<strong>`、`-→<ul><li>`、段落 `<p>` 全部正确，邮件 Content-Type 实测变为 `text/html;charset=UTF-8`。
- 至此邮件 MCP 工具三连课完成：配置（starter-mail + 授权密码）→ 工具（EmailTool + 编排）→ 优化（Markdown 渲染）——「让大模型写一份体面的攻略并发进邮箱」完整落地。
