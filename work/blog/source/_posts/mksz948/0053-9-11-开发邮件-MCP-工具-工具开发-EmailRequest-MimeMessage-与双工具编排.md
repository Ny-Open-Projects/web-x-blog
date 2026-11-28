---
disableNunjucks: true
title: "开发邮件 MCP 工具 - 工具开发：EmailRequest、MimeMessage 与双工具编排"
date: 2026-11-23 10:44:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 开发邮件 MCP 工具 - 工具开发：EmailRequest、MimeMessage 与双工具编排

上一节把邮箱「接上了线」（starter-mail + SMTP 配置），这一节写真正的工具：`EmailTool`。它包含三层新知识：**用内部 Bean 类做复杂参数**（`EmailRequest` + `@ToolParam` 描述）、**用 `MimeMessage`/`MimeMessageHelper` 组装邮件**（发件人、收件人、主题、正文）、以及最精彩的**双工具自动编排**：对话里一句「查伦敦时间并发邮件给我」，模型自己先调时间工具、再把结果填进邮件工具，两连 `tool_calls` 串成一条链。本节按课程代码实现并全链路实测，SMTP 报文逐行留痕。

## 一、EmailTool：注入与内部参数类

工具类仍是「Spring Bean + @Tool 方法」的套路，但多了两样东西，注入 `JavaMailSender` 和发件人地址（来源：仓库 `mcp/tool/EmailTool.java`）：

```java
@Component
@Slf4j
public class EmailTool {

    private final JavaMailSender mailSender;
    private final String from;

    @Autowired
    public EmailTool(JavaMailSender mailSender, @Value("${spring.mail.username}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }
```

`JavaMailSender` 是 9-10 配置自动装配的发送器；发件人 `from` 直接从 `spring.mail.username` 取：**发件人就是配置里的那个邮箱**，用户对话里只说收件人。参数设计上，课程没有用三个散参，而是定义了一个**静态内部 Bean 类**：

```java
    @Data
    @ToString
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EmailRequest {
        @ToolParam(description = "收件人邮箱")
        private String email;
        @ToolParam(description = "发送邮件的标题/主题")
        private String subject;
        @ToolParam(description = "发送邮件的消息/正文内容")
        private String message;

        @ToolParam(description = "邮件的内容是否为html还是markdown格式，如果是markdown格式，则为1；如果是html格式，则为2")
        private Integer contentType;
    }
```

`@ToolParam(description = "...")` 是比 `@Tool.description` 更细一层的注解：**它给每个参数写说明**，模型的「填参质量」直接取决于这些描述：收件人、主题、正文的语义边界全靠它们划清。用 Bean 类收参的好处是参数可组合、可复用、可扩展（仓库最终版多了一个 `contentType` 字段，为 9-12 的 Markdown 转 HTML 铺路）。

## 二、sendMailMessage：MimeMessage 与助手类

发信本体（来源：仓库 `EmailTool.java`，try/catch 保留了课程写法）：

```java
    @Tool(description = "给指定邮箱发送邮件信息，email 为收件人邮箱，subject 为邮件标题，message 为邮件的内容")
    public void sendMailMessage(EmailRequest emailRequest) {

        log.info("========== 调用MCP工具：sendMailMessage() ==========");
        log.info(String.format("========== 参数 emailRequest：%s ==========", emailRequest.toString()));

        Integer contentType = emailRequest.getContentType();

        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage);

            helper.setFrom(from);
            helper.setTo(emailRequest.getEmail());
            helper.setSubject(emailRequest.getSubject());

            if (contentType == 1) {
                helper.setText(convertToHtml(emailRequest.getMessage()), true);
            } else if (contentType == 2) {
                helper.setText(emailRequest.getMessage(), true);
            } else {
                helper.setText(emailRequest.getMessage());
            }

            mailSender.send(mimeMessage);
        } catch (MessagingException e) {
            log.error("========== 发送邮件失败，报错信息：{} ==========", e.getMessage());
        }
    }
```

套路是「两件套」：`mailSender.createMimeMessage()` 造一封 MIME 邮件，`MimeMessageHelper` 当助手逐项填写：`setFrom(发件人)`、`setTo(收件人)`、`setSubject(主题)`、`setText(正文)`，最后 `mailSender.send` 发出。`MimeMessageHelper` 的构造器还有一个布尔参数（multipart）：要带附件时传 `true`（正式用法是 `new MimeMessageHelper(mimeMessage, true, "UTF-8")`，第三个参数显式指定编码），课程演示没带附件所以省略；真要带附件时，调一下 `helper.addAttachment(文件名, 文件对象)` 即可，multipart 开着附件就能挂上去。异常处理用 try/catch 包住整个发送块，失败只记 `log.error` 不抛出，工具层失败要转化为模型可读的信息，而不是炸掉对话。注册照旧在启动类的 `toolObjects(dateTool, emailTool)` 里追加一个 Bean 即可。

## 三、模型看到的「接口文档」：schema 从哪来

值得点透的是模型到底看见了什么。`MethodToolCallbackProvider` 注册工具时，Spring AI 会把方法签名反射成一份 **JSON Schema**：工具名（`sendMailMessage`）、描述（`@Tool` 的 description）、参数表（`EmailRequest` 的每个字段名 + `@ToolParam` 的 description + 类型）。这份 schema 随每次对话发给大模型，它就是模型的「接口文档」。所以写工具的真实工作量在**文档质量**上：description 写「发邮件」不如写「给指定邮箱发送邮件信息，email 为收件人，subject 为标题」，`@ToolParam` 再把每个参数钉牢，模型填参的准确率完全由这些文字决定。实测里模型能把时间结果填进 message、把收件地址填进 email，靠的就是这套描述。

`EmailRequest` 这样的 Bean 参数还能整体复用：它是静态内部类，也可以拎出去当公共 DTO：多个工具共用同一份参数结构时（比如第 10 章的商品增删改查），一套 Bean + 描述就能养活一批工具。老师在这里特意点了一句：这套「描述驱动的参数映射」值得吃透，下一章的数据库工具会把它扩展到枚举映射与近似语义映射，套路一脉相承。

## 四、实测：一句复合指令，两个工具自动接力

课程的验收指令是复合任务：「查询伦敦现在的时间，然后把你的回答发送邮件到指定邮箱，主题你来决定」。这条指令模型要做三件事：**先挑时间工具拿数据 → 再挑邮件工具发结果 → 自己决定邮件主题**。本节实测（三方容器拓扑：升级后的 mcp-server + 9-7 的 Spring AI 客户端 + 显式标注的 mock 大模型，SMTP 用 mock 服务器接收），编排时序如下：

```mermaid
sequenceDiagram
    participant U as 用户
    participant CL as SpringAI 客户端
    participant M as mock 大模型
    participant S as mcp-server
    participant SMTP as mock SMTP服务器

    U->>CL: 查伦敦时间并发邮件
    CL->>M: prompt + 6个工具定义
    M-->>CL: tool_calls: getCurrentTimeByZoneId(London, Europe/London)
    CL->>S: tools/call (SSE)
    S-->>CL: 当前的时间是 2026-11-21 04:20:32
    CL->>M: 工具结果回传
    M-->>CL: tool_calls: sendMailMessage(EmailRequest)
    CL->>S: tools/call (SSE)
    S->>SMTP: EHLO/MAIL FROM/RCPT TO/DATA
    SMTP-->>S: 250 OK queued
    S-->>CL: 发送完成
    CL->>M: 工具结果回传
    M-->>CL: 最终回答
    CL-->>U: 已完成邮件发送
```

真实的服务端日志还原了这条编排链：

```text
========== 调用MCP工具：getCurrentTimeByZoneId() ==========
========== 调用MCP工具：sendMailMessage() ==========
========== 参数 emailRequest：EmailTool.EmailRequest(email=receiver@example.com,
    subject=London current time,
    message=[{"text":"\"当前的时间是 2026-11-21 04:20:32\""}], contentType=1) ==========
```

两次调用无缝接力：时间工具返回的伦敦时间被模型填进了邮件的 message 参数，主题由模型自拟为 「London current time」。`emailRequest` 的 toString 日志是排障利器——一行就能看清模型到底填了什么。SMTP mock 捕获的最终报文（节选）：

```text
C> MAIL FROM:<sender@163-demo.com>        -> 250 OK
C> RCPT TO:<receiver@example.com>         -> 250 OK
C> DATA
D> From: sender@163-demo.com
D> To: receiver@example.com
D> Subject: London current time
D> Content-Type: text/html;charset=UTF-8
D> <p>...当前的时间是 2026-11-21 04:20:32...</p>
S> 250 OK queued as mock001
```

报文里藏着一个容易混淆的双身份：**SMTP 信封（MAIL FROM/RCPT TO）与邮件头（From/To）是两回事**：前者是传输层的收发路由（JavaMail 从会话配置与 helper 参数自动填写），后者是收件人在邮件客户端里看到的展示信息。两处都正确，邮件才算真正送达。`contentType=1` 走了 Markdown 转 HTML 的分支，正文以 `text/html` 发出（这也是 9-12 的伏笔）。客户端最终回答：「已完成：伦敦当前时间已通过邮件发送至 receiver@example.com，主题为 London current time。」

实测过程还抓到一个真实的边界 bug，值得单独记录：第一轮验证时 mock 没填 `contentType`，结果服务端炸出 `Cannot invoke "java.lang.Integer.intValue()" because "contentType" is null`，`contentType == 1` 的比较对 null Integer 自动拆箱直接 NPE，错误经 MCP 传回客户端变成 500。**教训有二**：其一，工具方法内的参数判空要防御（写成 `Integer.valueOf(1).equals(contentType)`）；其二，工具层的异常会被 MCP 协议包装回传，客户端必须接住。这个 bug 也侧面印证了 `@ToolParam` 描述的重要性——真实模型会按 schema 尽量填参，但 schema 没说「必填」的字段永远可能缺席。

## 小结

- 复杂参数用内部 Bean 类 + `@ToolParam(description)`：参数的语义描述是模型填参的依据，Bean 类便于扩展（contentType 就是后来追加的）。
- 发信两件套：`MimeMessage` + `MimeMessageHelper`（setFrom/setTo/setSubject/setText），要附件时构造器传 true；`from` 取自 `spring.mail.username`。
- 异常处理：工具层 try/catch 记日志不抛出；实测证明 MCP 会把工具异常包装回传到客户端。
- 双工具自动编排实测通过：getCurrentTimeByZoneId → sendMailMessage 两连调用，时间结果自动填入邮件正文，主题由模型自拟。
- SMTP 报文逐行留痕（mock 服务器，显式标注）：From/To/Subject/Content-Type 与编排完全一致，`text/html` 分支验证了 Markdown 转 HTML 的效果。
