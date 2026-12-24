---
disableNunjucks: true
title: "开发邮件 MCP 工具 - 配置邮箱：starter-mail、授权密码与 465 端口 SSL"
date: 2026-11-23 10:42:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 开发邮件 MCP 工具 - 配置邮箱：starter-mail、授权密码与 465 端口 SSL

时间工具之后，MCP Server 要长出第二类真本事：**发邮件**。设想最终效果：你在对话里说「把刚才查到的内容发到我的邮箱」，模型自动填好收件人、主题、正文并调用邮件工具。本节是这个三连课（配置邮箱 → 工具开发 → Markdown 转 HTML）的第一讲：把邮件能力装进 mcp-server 模块。内容分两侧：代码侧引入 `spring-boot-starter-mail` 并写好 `spring.mail` 配置；邮箱侧在 163 邮箱后台开启 SMTP 服务、生成**授权密码**。按课程配置逐项拆解，并实测发信链路：用一个自写的 mock SMTP 服务器（显式标注）接收 JavaMailSender 发出的真实 SMTP 会话，报文逐行留痕。

## 一、引入 starter：一个依赖换整套 JavaMail

在 mcp-server 模块的 pom 中加入（来源：仓库 `mcp-server/pom.xml`）：

```xml
<!-- 邮件依赖 -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-mail</artifactId>
</dependency>
```

starter 的价值照例是「引一个、送一串」：它带进了 Jakarta Mail（JavaMail）与 Spring 的封装 `JavaMailSender`，后者会根据 `spring.mail` 配置自动装配，包括连接池、编码、SSL 等，我们只管发信。

## 二、邮箱侧准备：SMTP 服务开关与「授权密码」

以课程使用的 163 邮箱为例（QQ、Gmail 等同理），网页端要做两件事：

**开启 SMTP 服务。** 路径是 邮箱设置 → **POP3/SMTP/IMAP** → 开启 SMTP 服务，这一步通常需要短信验证码确认。不开这个开关，后面的程序无论配置多正确都会被服务器拒之门外；同时这个设置页里就写着 **host 地址**（163 是 `smtp.163.com`），yml 里的 host 直接抄它。

**新增授权密码。** 开启服务后，点击**新增授权密码**（给设备起个名，比如「MCP」），系统生成一串随机密码。课程在这里特别强调了一个最容易踩的坑：

> 这个密码**不是你邮箱的登录密码**，是刚才生成的授权密码，yml 的 `password` 里填的是它。

邮箱厂商这样设计的意图很清楚：第三方程序不该持有你的登录密码，授权密码可以随时单独吊销，泄露了也不伤主账号。

## 三、application.yml：逐项拆解

邮件配置挂在 `spring` 节点下，与 `spring.ai` 平级（来源：仓库 `application.yml`，密码已脱敏）：

```yaml
spring:
  mail:
    host: smtp.163.com               # 邮箱host，来自邮箱设置页的 SMTP 服务器地址
    port: 465                        # SMTPS 固定端口
    username: 你的邮箱地址@163.com     # 发件邮箱，即登录账号
    password: 你的授权密码             # 注意：是授权密码，不是登录密码
    protocol: smtp                   # 邮箱协议
    default-encoding: UTF-8          # 默认编码
    properties:
      mail:
        smtp:
          socketFactory:
            port: 465
            class: javax.net.ssl.SSLSocketFactory
          ssl:
            enable: true
```

逐项说透：`username` 填的是**完整邮箱地址**（它同时是发件时的 From）；`port` 用 **465**：这是 SMTPS 的隐式 TLS 端口，连接一建立就要走加密握手，与 25（明文）、587（STARTTLS 显式加密）区分开；正因 465 是隐式 TLS，`properties` 里要指定 `socketFactory.class` 为 `javax.net.ssl.SSLSocketFactory` 并 `ssl.enable: true`，让 JavaMail 在 TCP 连上后立刻用 SSL 包一层；`default-encoding: UTF-8` 保证中文标题与正文不乱码。课程还给出了安全建议的延伸：这类密码不要明文提交，结合 5-5 的 .env 方案放进环境变量（`${MAIL_AUTH_CODE}`）是更好的工程姿势。

## 三点五、三个 SMTP 端口：为什么偏偏是 465

邮箱文档里常见三个端口，分工完全不同，选错就会「连接正常却发不出去」：

| 端口 | 名称 | 加密方式 | 典型用途 |
|---|---|---|---|
| 25 | SMTP | 无加密（或 STARTTLS） | 服务器之间的邮件转发，客户端基本不用 |
| 587 | Submission | STARTTLS：先明文握手再升级加密 | 客户端提交邮件的推荐端口 |
| 465 | SMTPS | 隐式 TLS：TCP 连上立刻 SSL 握手 | 各大邮箱客户端默认端口 |

课程选 465 正是因为它是「隐式 TLS」——这就是配置里必须挂 `SSLSocketFactory` 的原因：普通 socket 连上去第一件事就是 TLS 握手，不加密则服务器直接断开。587 的 STARTTLS 则相反，先以明文对话、再协商加密，JavaMail 里对应的是另一个开关（`mail.smtp.starttls.enable`），与 465 的写法互不通用。

## 四、实测：mock SMTP 服务器收信留痕

真实 163 邮箱的 SMTP 在本沙箱环境不可达，按验证规范改用**自写的 mock SMTP 服务器**（Python 原始套接字实现、监听 1025 端口、显式标注非真实邮箱服务），验证工程（Spring Boot 3.5.0 + starter-mail，maven 容器构建成功）把 `spring.mail.host/port` 指向它，并暴露一个验证用发信接口。一条真实 SMTP 会话被完整捕获：

```text
S> 220 mock-smtp ESMTP ready (mksz948-10 mock)
C> EHLO 954e66fa08ed
S> 250-mock-smtp greets you / 250 OK
C> MAIL FROM:<sender@163-demo.com>
S> 250 OK
C> RCPT TO:<receiver@example.com>
S> 250 OK
C> DATA
S> 354 End data with <CR><LF>.<CR><LF>
--- DATA payload ---
D> Date: Sat, 21 Nov 2026 04:12:27 +0000 (UTC)
D> From: sender@163-demo.com
D> To: receiver@example.com
D> Subject: =?UTF-8?B?TUNQIOmCruS7tuW3peWFt+mFjee9rumqjOivgQ==?=
D> MIME-Version: 1.0
D> Content-Type: text/plain; charset=UTF-8
D> Content-Transfer-Encoding: base64
D>
D> 5L2g5aW977yM6L+Z5bCB6YKu5Lu255SxIFNwcmluZyBCb290IOeahCBKYXZhTWFpbFNlbmRlciDp...
--- end of DATA ---
S> 250 OK queued as mock001
C> QUIT
S> 221 Bye
```

（S> 为服务器应答，C> 为 JavaMailSender 发出的命令，D> 为邮件正文。）三件事得到了报文级证明：**配置的语法与结构正确**：完整走完 EHLO → MAIL FROM → RCPT TO → DATA → QUIT 标准会话，`From` 正是 yml 的 `username`；**`default-encoding: UTF-8` 生效**：中文主题被 MIME 编码为 `=?UTF-8?B?...?=`,正文以 base64 UTF-8 传输（解码后即「你好，这封邮件由 Spring Boot 的 JavaMailSender 通过 mock SMTP 服务器发出……」），没有任何乱码；**发件人的调用姿势正确**：一行 `mailSender.send(message)` 背后是这条标准协议对话。真实场景里把 host/port/授权密码换回 163 的配置，这条会话就会原样发生在 `smtp.163.com:465` 上（外面多一层 TLS）。

## 五、读懂报文：中文是怎么被「装进」邮件的

实测报文里有两个细节值得展开，它们解释了 `default-encoding: UTF-8` 的真实作用。**主题行**写作 `=?UTF-8?B?TUNQ...?=`,这是 MIME 的编码单词（encoded-word）格式：SMTP 协议年代久远，头部只可靠传输 ASCII，中文必须先用 UTF-8 编码成字节、再用 Base64 压成 ASCII，并标注 `=?字符集?编码?数据?=` 让收件端还原，`TUNQ` 解开正是「邮件工具配置验证」的开头。**正文**则是 `Content-Transfer-Encoding: base64` + `Content-Type: text/plain; charset=UTF-8`：内容整体 base64 化，避免中文字节在传输链路上被网关改写。发件端只需声明 UTF-8，这些封装 JavaMail 全部自动完成。

另外，本节验证用的 `SimpleMailMessage` 是纯文本邮件的最小形态；下一节开发真正的 MCP 工具时会换用 `MimeMessage` + `MimeMessageHelper`，它能携带 HTML 正文、内嵌图片与附件，那才是「让大模型写一封漂亮的邮件」的载体。

## 小结

- 邮件能力 = `spring-boot-starter-mail` 一个依赖 + `spring.mail` 一段配置，`JavaMailSender` 自动装配。
- 163 邮箱侧三件事：设置页抄 host（smtp.163.com）、开启 SMTP 服务（短信验证）、新增**授权密码**：它是 yml 里的 password，不是登录密码，泄露可单独吊销。
- 端口 465 是 SMTPS 隐式 TLS：必须配 `socketFactory.class=javax.net.ssl.SSLSocketFactory` 与 `ssl.enable: true`；与 587 的 STARTTLS 机制不同，不可混用写法；`default-encoding: UTF-8` 保中文不乱码。
- 实测（mock SMTP，显式标注）：完整 SMTP 会话逐行留痕，From 取自 username，中文主题/正文以 UTF-8 MIME/base64 正确编码。
- 密码安全：配置中的授权密码建议放环境变量，避免明文入库。
- 下一节：把发信逻辑封装成 `@Tool`，让大模型替人写邮件、发邮件。
