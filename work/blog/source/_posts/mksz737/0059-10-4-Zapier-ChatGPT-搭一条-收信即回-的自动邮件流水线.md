---
disableNunjucks: true
title: "Zapier + ChatGPT：搭一条「收信即回」的自动邮件流水线"
date: 2026-11-21 10:56:00
categories: [提示词工程与大模型实战]
tags: [提示词工程与大模型实战]
---

# Zapier + ChatGPT：搭一条「收信即回」的自动邮件流水线

大语言模型可以和自动化流程工具（如 Zapier）配合提供服务。下面用一个完整案例演示怎么落地：学员发来一封求助邮件，Zapier 监听到新邮件，把内容交给 ChatGPT 分析并模拟你的语气写好回复，再自动发回给对方。整个过程无人值守。先跑通流程，再精细化 Prompt，就是这条流水线的搭建心法。

## 先看效果，再拆步骤

演示的开局很有戏剧性：用 Gmail 模仿一名学生给自己的邮箱发信：「老师，我按照你的视频操作出现了如下的问题」。点选发送后回到 Zapier 刷新，自动化任务有定时轮询，稍等片刻，任务状态变为 Playing；跑完回到收件箱，一封署名 Brian 的回复已经躺在那里，写得还相当详细。当然，它并没有真正解答问题，只是按预置 Prompt 生成的模板回复，这一步的目的就是把流程跑通；后续你可以把 Prompt 定制得更精准、回复更具体。（正题之外补一句：实际课程里，同学们的问题发到问答区或 Q 群，老师都会一一作答。）

Zapier 近期火爆的原因，是它做了类似聊天式的自动化流程生成窗口：在 Create Zap 里描述你想要完成的任务，点 Generate 就能生成一条流水线。描述可以先用中文写好，比如「当我收到一封新邮件并打上标签时，请把内容发送到 ChatGPT，并把 ChatGPT 回复的内容作为新邮件回复给发件人」，再让大语言模型翻译成英文；描述越详细，生成的任务就越具体。不想用 AI 生成，点 Create 也可以手动一步步搭。

## 第一个坑：Gmail 政策

课程最初用的是 Gmail，原先生成的流水线支持「Gmail 收信 → 发给 ChatGPT → 回复发件人」，但现在 Gmail 只允许白名单内的应用发送邮件，不在名单里就违反邮件政策，Publish 之后也无法发出。折中方案是更换邮件服务商：在流水线第一步点 Change，搜索 Mail 会列出大量服务商（搜 Tencent 能看到腾讯邮箱的接入项，但当前不可用），课程选择的是微软 Outlook。

Outlook 的配置是傻瓜式的：Event 选 New Email（收到新邮件即触发）；选择账号时会弹出登录授权，接受即可；Trigger 里有个 Shared Inbox 选项，企业里几个人共用 hr@公司域名、sales@自有域名 这类公共邮箱时会用到，个人账号没有共享收件箱就留空。一路 Continue 后点 Test trigger，测试通过即完成第一步。

## 第二步：接上 ChatGPT

流水线第二步是 Compose prompt for ChatGPT，Event 选 Conversation。这里需要一个 API Key：登录 platform.openai.com，在 API keys 页点 Create New Secret Key，复制后填进 Zapier 的账号配置。

模型与参数有几个要点。选 Model 时，如果 API 开通了 GPT-4 就用它；没有的话选 **gpt-3.5-turbo-1106**：最新的 3.5 版本，价格便宜、速度快，做流程化工具再合适不过。它的上下文联想约 16K（1.6 万 token），回复长度上限 4K token；而 3.5 的接口按 OpenAI 官方限制，max tokens 最大只能设 4096。演示里 max tokens 被刻意调小（设为 250），因为写成 4096 时 conversation + ChatGPT 的流程可能跑不通。

Prompt 是这条流水线的灵魂。它可以通过 insert data 引用上一步 New Email 解析出的字段（发件人、发件人名称、发件人邮箱、正文 body content），动态拼进模板。课程的模板长这样：

```text
请生成这样的邮件草稿并保存，以便我可以审查并添加任何的
个性化信息后，再手动发送给学员。

下面是我的邮件模板：
您好({{from_emailAddress_name}})，我是 Brian，非常感谢您
成为我们课程的学员。您的来信已收到，我了解到您在课程中
遇到了<这些问题是>，我的回复是：<这里写问题的答案>

上面回复的内容如果是 markdown 的源码，尽可能使用 html
转换一下，使用比较好看的格式进行输出，并压缩成一行。
```

这个 Prompt 分两段工作：先从邮件内容中自动抓取学员名称和学员不清楚的问题，告诉学员「大概知道你遇到了什么问题」；再按模板把问题描述出来、把答案填充到「这里写问题的答案」的位置。最后一条要求把 Markdown 源码转成格式好看的 HTML，收件人看起来不紊乱、不再是一长段没有分行。Prompt 里还可以加一段扩展说明：如果上面的回复不清楚，建议使用免费的 Chrome 插件 Loom 录一段视频描述具体问题。不过要注意，现阶段的大模型没有完整的多模态能力，无法在视频里定位用户的问题，加不加自行权衡。

另外两项配置同样值得抄走：**instructions（内置上下文）**写「你是一个专业的邮件回复专家，考虑用户的情绪与交际用语，针对邮件中的问题进行一一回复；用户邮件是什么语言就使用什么语言，以中文为主」，这里可以注入你自己的背景（技术方向、面向的学员群体）；**temperature 与 top_p** 是回复的「温度」，本质是随机性：设 0 时模型完全聚焦用户内容，语料里没有 100% 相关的就不输出，显然过于死板；设 1（取值范围 0-2）回答中性、有随机性，又能贴合用户内容，想要更有创意可以往 2 靠，建议 1 或 0.8。两个参数作用类似，设成一样的值即可，且不要同时去调。

## 第三步：把回信发出去

发送环节同样不能用 Gmail（其政策不允许用非白名单应用的内容作为邮件主体），继续换 Outlook。这里要区分两种场景：**点对点**回复当前用户，用个人邮箱即可；**点对面**：营销场景里通过一个邮箱广撒网发通知类邮件，就需要邮件服务商（如 Mailgun）了。

配置很直接：Event 选 Send Mail；To emails 引用上一步的 From email address（回复给发件人）；Subject 建议以「RE:」打头并引用上封邮件的主题，这是回复类邮件的惯例；Body format 选 HTML；Body 选择 custom ChatGPT 步骤输出的 Reply 作为主体；Attachment 不用管。Test Step 通过后，流水线就齐了。

## 发布、报错与迭代

发布前先关掉旧的测试流程，避免影响新建的流水线；左侧 Zap Runs 面板记录所有运行历史。演示中还踩了一个典型的坑：任务触发后报错「This ChatGPT step hit an error. Required user message. User message is missing.」。排查发现 user message 字段留空了，把课程笔记里的 Prompt 模板粘贴进去、替换占位内容并引用 body content 与同学名字字段，保存后 skip test 再 Publish。命名建议小写英文加短横线（如 chatgpt-prompt-update）；发布后会得到 V2 版本，右上角显示 This version is in use，你填的名字并不是最终命名的名称。

再走一遍全链路验证：发一封「Brian 老师，请问这是怎么回事儿？我问了两个技术性的问题」，Outlook 收到后回到 Zapier 刷新，任务执行得非常快，收邮件、发给 ChatGPT、响应回来、回邮件一气呵成。回复质量也像模像样：「尊敬的学员，我是 Brian，非常感谢你成为我课程的学员……第一个问题可以这样解决；第二个问题可以这样解决」。小瑕疵是回复里残留了三个 Markdown 的省略号，转换 HTML 时没清理干净，后续调整 Prompt 即可。

最后还有两个进阶玩法。其一，给流水线加判断条件：点 Add 选择 Filter（过滤）或 Format（格式化）；Filter 里可设 body 的 text contains / text does not contain 条件并填写具体文本（比如必须包含「Brian」「老师」「问题」），多个条件可选 AND（都满足）或 OR（其一满足），这样就能过滤掉不需要回复、不需要让大模型处理的邮件。其二，Gmail 的「打标签触发回复」玩法在它更新政策后已经不能直接用了，谷歌目前只对 Facebook 一类的少数应用放行，换服务商折中是更稳的路。

```mermaid
sequenceDiagram
    participant S as 学员
    participant O as Outlook收件箱
    participant Z as Zapier流水线
    participant C as ChatGPT
    S->>O: 发送求助邮件
    O->>Z: New Email触发(可先过Filter条件)
    Z->>C: 发送Prompt+邮件正文(insert data)
    C->>Z: 返回Markdown转HTML的回复
    Z->>S: 以RE:主题自动回信(Mailgun/Outlook)
```

## 小结

- 流水线三步走：Outlook 新邮件触发 → ChatGPT 按模板生成回复（insert data 注入发件人与正文）→ 自动回信（RE: 主题、HTML 格式）。
- Gmail 政策收紧后，白名单外的应用不能代发邮件，换 Outlook，营销场景换 Mailgun 这类服务商。
- 参数三件套：模型选 gpt-3.5-turbo-1106（便宜快，适合流程化）；max tokens 调小防跑不通；temperature/top_p 设 1 或 0.8、二选一不兼调。
- Prompt 的关键设计：两段式（先抓学员名称与问题，再填模板答案）+ 末尾强制 Markdown 转 HTML 压缩成一行。
- 调试靠 Zap Runs 日志：User message missing 这类报错逐字段排查；Filter 条件（contains + AND/OR）能把流水线的处理范围收敛到真正需要回复的邮件。
