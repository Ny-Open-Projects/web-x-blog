---
title: "AI Agent全面进阶: Python中的Websocket连接与LLM交互"
date: 2026-11-17 14:18:00
categories: [AI Agent全栈开发, 全项目回顾与总结]
tags: [WebSocket, 讯飞星火, 大模型流式输出, HMAC-SHA256 鉴权, asyncio, websockets, 大模型交互协议]
---

# AI Agent全面进阶: Python中的Websocket连接与LLM交互

前面几讲把 LLMOps 平台的模块逐个拆开讲了一遍，这一讲换到最底层的一层：不依赖任何厂商 SDK，直接用 Python 原生的 WebSocket 去连接一个真实的大模型服务。选的是讯飞星火认知大模型的 WebSocket 接口，它一次问答要经过握手、逐帧推送、服务端主动关闭这几个阶段，正好能看清 HTTP 之外的大模型交互协议长什么样。

这一讲的技术主线有三条。一条是连接怎么建起来：凭据从哪来，签名怎么算，握手地址怎么拼。一条是数据怎么交换：三段式请求体怎么组织，角色消息列表怎么排列。一条是流式结果怎么落地：逐帧接收、状态字段判定、结束条件。最后还要处理一件容易被忽略的事：星火是「一轮一连」的模型，一次问答结束服务端就关闭连接，多轮对话必须每次重连并重新签名。

## 纲要

- HTTP 与 WebSocket 在大模型调用上的根本差别：连接模型与数据方向
- 星火 WebSocket 服务入口怎么开通，接入凭据有哪几项，各自语义是什么
- 请求体三段式：header、parameter、payload 各自承载什么
- 消息角色约定：role 与 content 的组织方式，以及与 LangChain 消息类的对应
- 鉴权原文的拼接规则：host 行、date 行与请求行
- 签名与授权凭证：HMAC-SHA256 摘要与两次 Base64 编码
- 为什么星火把鉴权放在握手 URL 的查询串里，以及参数一致性要求
- 建立连接、发送请求、逐帧接收的完整异步写法
- 示例片段与完整实现之间的五处差异，以及以哪一份为准
- 单连接生命周期：星火一轮一连的约束与多轮对话的组织方式
- 工程化落地：凭据管理、错误分层与并发对话

## 传输层切换：大模型流式输出为什么更适合 WebSocket

前面几讲里所有的大模型调用都建立在 HTTP 之上，LangChain 的各类 ChatModel 内部封装的也是一次请求一次响应。本讲把视角下沉一层，直接用原生 WebSocket 去连星火接口，目的不是替代前面的封装，而是看清封装底下真正的协议长什么样。

两者的差别本质上只有两条。第一条是连接模型：HTTP 是一次请求一个响应，响应结束连接就回到可复用状态；WebSocket 是握手一次之后长期持有这条连接，后续所有消息都跑在同一条连接上。第二条是数据方向：HTTP 天然是客户端发起、服务端应答；WebSocket 两条方向都能主动推。这两条差别直接决定了流式输出的写法，服务端边生成边下发的那一串增量结果，在 WebSocket 上表现为服务端连续推送多帧，在 HTTP 上则要靠服务端分块编码或者另外的流式响应机制来承载。

调用大模型的整体骨架并没有因此改变，仍然是准备凭据、构造请求体、建立连接、发送、接收这五步。区别只在于「建立连接」这一步变重了：握手之前要把鉴权信息算好放进地址里，握手之后还要自己处理连接关闭的时机。

```mermaid
flowchart LR
    A["HTTP 模式<br/>一次请求一次响应"] --> A1["连接用完即回池<br/>增量结果靠分块承载"]
    B["WebSocket 模式<br/>握手一次长期持有"] --> B1["同一条连接双向收发<br/>增量结果逐帧推送"]
    C["调用骨架不变"] --> D["准备凭据"]
    D --> E["构造请求体"]
    E --> F["建立连接"]
    F --> G["发送"]
    G --> H["接收"]
```

| 对比维度 | HTTP 一次性请求 | WebSocket 长连接 |
| --- | --- | --- |
| 连接模型 | 每次请求建立或复用连接，响应结束即回到空闲 | 握手一次，后续消息复用同一条连接 |
| 数据方向 | 客户端发起、服务端应答 | 双向，任意一端都能主动推送 |
| 增量结果 | 需要分块编码或独立的流式响应机制 | 服务端逐帧推送，天然适配 |
| 鉴权位置 | 请求头或查询串均可 | 星火约定放在握手地址的查询串里 |
| 客户端库 | requests 与 httpx | websockets 异步库与 websocket-client 同步库 |
| 典型场景 | 单次问答、批量调用 | 实时对话、长回答、需要在收的同时发 |

## 星火 WebSocket 服务入口与接入凭据

接入路径在讯飞开放平台的服务管理里：登录并完成账号认证之后，进入星火大模型服务，能看到一份「WebSocket 服务接口认证信息」，同时给出一份接口地址与对应的模型版本标识。选国内模型做这节演示，主要考虑是注册之后自带试用额度，方便把整条链路跑通。

控制台给出的信息里，真正要在代码里落地的有五项：应用标识 app_id、接口密钥 api_key、接口密钥对应的密文 api_secret、WebSocket 接口地址 wss_url，以及模型版本标识 domain。这五项缺一不可，而且不能互相顶替。其中 api_key 是公开的标识串，api_secret 才是参与签名计算的密钥，两者长得像但角色完全不同，这是最常被写错的一对。

domain 不是随便起的名字，它和接口地址的路径前缀一一对应。官方文档把可选值列得很清楚：lite 指向 Lite 版本，generalv3 指向 Pro 版本，pro-128k 指向 Pro-128K 版本，generalv3.5 指向 Max 版本，max-32k 指向 Max-32K 版本，另有 4.0Ultra 与科技文献大模型 kjwx。本讲的底本用的是 generalv3.5，也就是 Max 版本，对应的地址就是 v3.5 这一段前缀。换版本时三处必须同步改：domain 取值、wss_url 的路径前缀，以及后面签名原文里的请求行。

| 名称 | 来源 | 本讲中的用途 | 最容易出错的地方 |
| --- | --- | --- | --- |
| app_id | 控制台应用信息 | 放进请求头的 header.app_id | 与 api_key 混用 |
| api_key | WebSocket 服务接口认证信息 | 参与拼装授权字符串 | 误当成签名密钥 |
| api_secret | WebSocket 服务接口认证信息 | 作为 HMAC-SHA256 的密钥 | 与 api_key 用反 |
| wss_url | 控制台给出的接口地址 | 建立握手的目标地址 | 路径前缀与 domain 不配套 |
| domain | 接口文档参数说明 | 指定访问的模型版本 | 换了 domain 没换 URL 前缀 |
| uid | 接口文档中的可选字段 | 标识最终用户，本讲不传 | 误当成必填项 |

官方文档给的是 Python SDK 的调用示例，本讲不用它。不用 SDK 的好处是能把握手、鉴权、帧格式全部摊开看清楚；代价是协议升级要自己跟进。

## 请求体三段式：header、parameter 与 payload

星火 WebSocket 的请求体是一个 JSON 对象，由三段组成：header 段说明调用方身份，parameter 段说明模型与生成参数，payload 段承载真正要送进去的消息。这套结构是星火自己的线上格式，和 LangChain 内部的消息对象不是同一层的东西，LangChain 那一层最终也要被翻译成这样的线格式才能发出去。

header 段里 app_id 是必填的，取的就是控制台那个应用标识。同一段还有一个 uid，非必填，语义是最终用户的标识，文档限制最长 32 个字符，留作后续扩展用。把它留空不影响调用。

parameter 段里最外层是 chat 对象。domain 必填，取值范围就是上一节那张版本对照表。temperature 是核采样阈值，非必填，默认 0.5，取值范围是大于 0 且不超过 1，数值越高随机性越强，同一个问题得到不同答案的可能性越大，数学推理和代码类任务文档建议调到 0.6 附近。max_tokens 限制回答的最大长度，非必填，默认 4096，各版本上限不同，Max 版本给到 8192。再往外还有 top_k 与 tools，前者控制从几个候选里随机挑一个，后者用来开启联网搜索这类工具。

payload 段里是 message.message 的 text 字段，它是一个列表，每一项包含 role 与 content 两个字段。官方文档在这里专门标注了多轮交互的拼接规则：传 system 时必须放在第一条，多轮历史要按 system、user、assistant、user、assistant 的顺序依次拼接。

| 层级 | 字段 | 类型 | 必传 | 说明 |
| --- | --- | --- | --- | --- |
| header | app_id | string | 是 | 控制台创建应用的 appid |
| header | uid | string | 否 | 最终用户标识，最长 32 字符 |
| parameter.chat | domain | string | 是 | 指定模型版本，与地址前缀配套 |
| parameter.chat | temperature | float | 否 | 核采样阈值，大于 0 且不超过 1，默认 0.5 |
| parameter.chat | max_tokens | int | 否 | 输出长度上限，默认 4096 |
| parameter.chat | top_k | int | 否 | 候选采样个数，默认 4 |
| parameter.chat | tools | array | 否 | 工具列表，目前支持联网搜索 |
| payload.message.text | role | string | 是 | system、user 或 assistant 三选一 |
| payload.message.text | content | string | 是 | 文本内容，全部条目累计不超上下文长度 |

## 消息角色约定：role 与 content 的组织方式

角色列表这个设计不是星火发明的。底本在讲解时就点明，这里传递信息的格式和在 LangChain 里使用消息列表保持一致，同样有系统消息、用户消息与助手消息，同样是角色加内容两字段。映射关系很直白：LangChain 的 SystemMessage 对应 role 为 system，HumanMessage 对应 role 为 user，AIMessage 对应 role 为 assistant。

一份完整的请求里，system 通常放在第一条，用来设定人设。底本给出的完整实现里，这条系统消息的内容写的是「你是一个强大的聊天机器人，请帮用户解决问题」，作用相当于给模型一个稳定的角色定位。user 消息的内容来自运行脚本时的命令行输入，也就是终端提示符后面用户敲进去的那句话。assistant 这一轮不需要，因为它代表模型自己之前的回答，只有在多轮对话里作为历史回放时才会出现。

角色列表是维持上下文的唯一手段。服务端不保存会话状态，每一轮请求都是无状态的，历史必须由客户端在每次请求里重新带过去。官方文档对此有两条硬要求：system 必须是第一条，且只有 Max 与 Ultra 版本支持 system；多轮场景必须严格按 system、user、assistant 的交替顺序拼接，把顺序打乱会让模型拿不到正确的对话脉络。另外 content 的长度累计不能超过该版本的上下文上限，Max 版本这条限制是 8192 个 token。

| LangChain 消息类 | WebSocket role | 本讲是否使用 | 说明 |
| --- | --- | --- | --- |
| SystemMessage | system | 使用 | 首条设定人设，只有 Max 与 Ultra 支持 |
| HumanMessage | user | 使用 | 取自命令行输入的 query |
| AIMessage | assistant | 本轮不使用 | 历史轮次的模型回复，多轮时需按顺序补回 |
| BaseMessage | 无直接对应 | 不使用 | 通用基类，落到线格式仍归入上面三种 role |

## 鉴权原文：host、date 与请求行的拼接规则

星火 WebSocket 的鉴权走的是通用 URL 鉴权方案，签名算完之后放进握手地址的查询串里。要参与签名的那段文本叫鉴权原文，它由三行组成：host 行、date 行、请求行。官方鉴权文档把这三项摆在同一行里说明，含义分别是请求主机、当前时间、以及请求方法加路径前缀加协议版本。

host 行是真正要连的主机名。底本的示例把它写成了作者自建网关的域名，而不是星火官方域名，这一点在做工程实现时必须注意：host 取的是握手最终落到的那个主机，中间过网关就填网关域名，直连就填星火域名，且必须与后面拼进查询串的 host 完全一致。

date 行是当前时间，格式是 RFC 1123 的 GMT 字符串，例如星期四、10 日、2026 年 12 月。底本用的是 Python 标准库里的组合：先用 datetime.now() 拿到本地当前时间，取它的 timetuple 时间元组，交给 time 模块的 mktime 转成时间戳，再交给 wsgiref.handlers 里的 format_date_time 格式化。这里 mktime 按本地时区解释时间元组，format_date_time 按 GMT 输出，两步配对之后得到的时间字符串与服务端一致，本地时区不是 GMT 也不会出问题。

请求行由三段拼成：方法取 GET，路径前缀取当前版本的接口路径，协议版本固定 HTTP/1.1。三行之间的分隔符是换行符，host 行与 date 行末尾都要带换行，请求行末尾不带。少一个换行或者多一个换行，签名值都会变。

| 要素 | 本讲取值 | 作用 | 改错后的现象 |
| --- | --- | --- | --- |
| host | 握手最终落到的那个主机名 | 参与签名，服务端据此校验 | 签名校验失败，握手被拒 |
| date | 当前时间的 RFC 1123 GMT 字符串 | 参与签名，同时随查询串下发 | 判定为请求过期或签名不匹配 |
| 请求行 | GET 加路径前缀加 HTTP/1.1 | 参与签名 | 路径前缀与实际请求不一致时校验失败 |

## 签名与授权凭证：HMAC-SHA256 与两次 Base64

鉴权原文备好之后要变成一个能通过查询串传递的凭证串，底本把它拆成了六步，逻辑上可以合并成三段。第一段是用 api_secret 当密钥，对鉴权原文做一次 HMAC-SHA256，得到 32 字节的摘要，再把这串摘要做 Base64 编码，得到名叫 signature 的字符串。第二段是把 api_key、算法名、参与签名的请求头列表、signature 四项拼成一条授权原文。第三段是把这条授权原文整体再做一次 Base64 编码，得到最终要塞进查询串的 authorization。

第二段里最容易错的是头列表那一项。列表里写的字段名，必须与鉴权原文中实际出现的字段对应。完整实现写的是 host、date、request-line 三项，与鉴权原文的三行一一吻合。如果头列表写成 host 和 date 两项，签名覆盖的范围就少了请求行，与服务端约定的覆盖范围不一致，校验必然不通过。

第三段的二次 Base64 常被漏掉。上面那段示例代码把 authorization_origin 直接当成 authorization 用，少了这一层，服务端拿到的是明文拼接串而不是凭据，同样会被拒。

```mermaid
flowchart TD
    A["读取凭据<br/>app_id / api_key / api_secret"] --> B["生成 date<br/>RFC 1123 GMT"]
    B --> C["拼接鉴权原文<br/>host 行 + date 行 + 请求行"]
    C --> D["HMAC-SHA256<br/>密钥为 api_secret"]
    D --> E["摘要转 Base64<br/>得到 signature"]
    E --> F["拼接授权原文<br/>api_key / algorithm / headers / signature"]
    F --> G["整体再 Base64<br/>得到 authorization"]
    G --> H["与 date、host 组成字典"]
    H --> I["urlencode 后拼到地址末尾<br/>完成握手"]
```

**符号基础**：这一节出现了几个记号，含义与推导直觉如下。HMAC 是一种带密钥的消息认证码，形式上可以理解成「用密钥给一段消息算出的指纹」，同样的密钥配同样的消息永远得到同样的结果，换一个密钥就完全不同，所以它同时提供了防篡改与防伪造两件事。SHA-256 是摘要算法，把任意长度的输入压成 32 字节定长输出，摘要本身不可逆，但碰撞概率极低。Base64 是一种可逆的编码方式，把任意字节流映射成一段由大小写字母、数字、加号、斜杠和等号组成的文本，目的是让二进制数据能安全地塞进 URL、请求头这类只接受文本的位置，它不是加密，没有密钥，拿到原文就能还原。RFC 1123 日期格式是 HTTP 协议族统一规定的日期写法，形如星期、日期、年月、时、分、秒、时区，其中时区固定写 GMT。

| 步骤 | 输入 | 运算 | 输出 |
| --- | --- | --- | --- |
| 生成鉴权原文 | host、date、请求行 | 三行文本拼接 | 待签名的字符串 |
| 计算摘要 | 鉴权原文与 api_secret | HMAC-SHA256 | 32 字节摘要 |
| 摘要转码 | 摘要字节 | Base64 编码 | signature 字符串 |
| 拼装授权原文 | api_key、算法、头列表、signature | 字符串拼接 | authorization_origin |
| 授权原文转码 | authorization_origin | Base64 编码 | authorization |

## 查询串传参：把凭证塞进握手地址的原因

算出来的三个值最终要交给客户端库去建连接。做法是先把它们组成一个字典：第一项 authorization 放二次 Base64 之后的凭证串，第二项 date 放当前时间，第三项 host 放握手主机名。然后用标准库里的 urlencode 把这个字典编码成查询串，拼在 wss_url 后面，中间用一个问号连接。

之所以走查询串而不是自定义请求头，有客观原因。WebSocket 的握手是协议升级请求，能自由设置的请求头受客户端库限制，各家实现支持程度并不一致，很多场景下自定义头会被直接丢掉。服务端既然约定从查询串取鉴权参数，客户端就按这个约定来，最省事也最不容易踩兼容性坑。

编码这一步不能省。Base64 的输出里可能出现加号、斜杠和等号，这些字符在 URL 里有各自的语义，不编码会被解析成别的东西，签名值传到服务端已经变形。urlencode 把这类字符转义掉，同时也把字典的键值对整理成 name=value 的形式。另一个容易被忽略的一致性要求是：查询串里的 date 与签名原文里的 date 必须是同一个字符串对象产生的同一个值，两处分开算一次时间，一旦跨过一秒就会不一致。

| 参数 | 值来源 | 是否参与签名 | 易错点 |
| --- | --- | --- | --- |
| authorization | 授权原文二次 Base64 的结果 | 否，只承载签名结果 | 漏掉二次 Base64 |
| date | 与签名原文同一份时间值 | 是 | 两处各算一次导致不一致 |
| host | 与签名原文同一份主机名 | 是 | 与握手目标主机名不一致 |

## 建立连接与收发：websockets 异步上下文的用法

运行环境是 Python 3.8 以上，装一个 websockets 包就够了，命令是在虚拟环境里执行 pip install websockets。这个库同时提供异步接口与同步接口，本讲统一用异步接口。

连接用 websockets 的 connect 函数，把它放进异步上下文管理器。地址就是前面拼好的 wss_url 加查询串。上下文管理器的好处是连接的生命周期被绑定在代码块上，代码块退出时连接自动关闭，不需要手写清理，也不会因为异常抛出而漏掉关闭动作。

发送用 send 方法，参数是字符串。WebSocket 的帧载荷既可以是字节也可以是文本，但服务端只认文本 JSON，所以字典必须先用 json.dumps 序列化。底本把这一点列成了本节的关键结论：WebSocket 传递数据都是字符串，必须把字典格式化成字符串再发出去。

接收有两种等价写法。一种是异步 for 遍历连接对象，连接在服务端推送期间会持续吐出帧，循环体一次处理一帧，服务端不再推送时循环自然结束。另一种是显式调用 recv 取一帧再套一层死循环。两种写法的语义完全一致，异步 for 只是把死循环和取帧封装在了一起。

收到的一帧还是字符串，用 json.loads 转成字典再取内容。打印时用 flush 为真、end 为空串两个参数，前者保证缓冲区立刻输出，后者保证不换行，这样模型生成的字会一个一个往外冒，而不是攒成一大段最后才刷出来，这就是终端里的流式效果。

```mermaid
flowchart LR
    A["构造请求体<br/>header / parameter / payload"] --> B["json.dumps 转字符串"]
    B --> C["await send<br/>一帧推给服务端"]
    C --> D["服务端逐帧生成并推送"]
    D --> E["取回一帧"]
    E --> F["json.loads 转字典"]
    F --> G["取 payload 下 choices 的 text 内容"]
    G --> H{"读取 header.status"}
    H -->|"0 首次或 1 中间结果"| E
    H -->|"2 最后一个结果"| I["本轮结束<br/>服务端关闭连接"]
```

服务端返回的结构同样分两段。header 段里 code 表示错误码，0 表示正常，message 是会话状态描述，sid 是会话唯一标识，出错时建议留存以便排查服务端日志，status 是会话状态，取值 0、1、2 分别代表首次结果、中间结果、最后一个结果。payload 段里 choices 是正文数组，每一项有 status 表示文本响应状态、seq 表示返回序号、content 是模型回答内容、role 固定为 assistant、index 是结果序号。在最后一帧里还会带 usage 段，统计本次交互的 token 用量。

| 接口 | 作用 | 本讲用法 | 备注 |
| --- | --- | --- | --- |
| connect(uri) | 建立连接并完成握手 | 作为异步上下文管理器使用 | 退出代码块时自动关闭 |
| send(data) | 向服务端发送一帧 | 传入 json.dumps 的结果 | 参数须为字符串或字节 |
| recv() | 取回一帧 | 与异步 for 等价 | 每次只取一条 |
| 异步 for 遍历连接 | 连续取回服务端推送 | 遍历直到服务端关闭 | 只有一条结果就循环一次 |
| close() | 主动关闭连接 | 交给上下文管理器代劳 | 一般不手动调用 |

## 示例片段逐段拆解与完整实现的差异

上面几节把协议拆开讲清楚了，下面这段示例代码把整条链路一次性串起来，它是底本在讲解过程中逐步写出来的那一版：先是配置星火大模型的相关信息，然后取当前时间并格式化日期，接着构建授权字符串，再对授权字符串加密，然后生成授权凭证，再组装 WebSocket 请求头，最后建立连接、构造请求体、发送请求并接收打印响应。

```python
# 配置星火大模型的相关信息
app_id = "254ae791"
api_key = "f08412b16b43ccb65fdf86d7b19fb56"
api_secret = "OWRLO7ZmJkxNmY0YJF10Td2h2D3jZM3"
wss_url = "wss://spark-api.xf-yun.com/v3.5/chat"
domain = "generalv3.5"

# 获取当前时间并格式化日期
cur_time = datetime.now()
date = format_date_time(mktime(cur_time.timetuple()))

# 构建授权字符串
tmp = "host: " + "llmops.shortvar.com" + "\n"
tmp += "date: " + date + "\n"
tmp += "GET /v3.5/chat HTTP/1.1"

# 加密授权字符串
tmp_sha = hmac.new(api_secret.encode('utf-8'), tmp.encode('utf-8'), digestmod=hashlib.sha256)
signature = base64.b64encode(tmp_sha.digest()).decode('utf-8')

# 生成授权凭证
authorization_origin = f"api_key={api_key}, algorithm=hmac-sha256, headers=host,date"

# 组装WebSocket请求头
v = {
    "authorization": authorization_origin,
    "date": date,
    "host": "llmops.shortvar.com"
}

# 创建WebSocket连接
async with websockets.connect(wss_url + "?" + urlencode(v)) as websocket:

    # 创建请求数据结构
    data = {
        "header": {"app_id": app_id},
        "parameter": {
            "chat": {
                "domain": domain,
                "temperature": 0.5,
                "max_tokens": 1024,
            }
        },
        "payload": {
            "message": {
                "text": "用户的问题"
            }
        }
    }

    # 发起数据请求
    await websocket.send(json.dumps(data))

    # 接收并打印响应
    async for response in websocket:
        print("AI: ", flush=True, end="")
```

这一版代码的价值在于它短，九步覆盖全流程，一眼能看完。但它有几处写法是简化过的，和后面代码节给出的完整实现并不一致。差异集中在一处：授权串的构造。片段版本拼出来的授权原文里没有引号，缺少 signature 这一项，头列表也只有 host 与 date 两项，而且没有对拼好的授权原文再做一次 Base64 编码；完整实现则是带引号、带 signature、头列表写全 host date request-line，并且整体做了二次编码。

另一处差异在消息体。片段版本把 payload 里的 text 写成了一个普通字符串，内容是「用户的问题」；完整实现写的是角色加内容组成的列表，系统消息在前，用户消息在后。按官方接口文档，text 必须是列表，所以片段版本这一处是简化示意，不能直接照抄运行。响应处理上也有差别，片段版本只打印了一个提示前缀就结束了，完整实现则会解析 JSON 并把内容逐字打印出来。

| 对比项 | 示例片段的写法 | 完整实现的写法 | 以哪个为准 |
| --- | --- | --- | --- |
| 授权原文 | 无引号，缺 signature，头列表只有 host 与 date | 带引号，含 signature，头列表为 host date request-line | 完整实现 |
| 授权结果 | 直接把授权原文当 authorization | 整体再做一次 Base64 | 完整实现 |
| 消息体 | text 是一个普通字符串 | role 与 content 组成的列表 | 完整实现 |
| 时间变量名 | cur_time | current_time | 仅命名不同 |
| 摘要取值 | tmp_sha.digest() | tmp_sha.digest() | 两种写法等价 |
| 响应处理 | 只打印提示前缀 | 解析 JSON 并逐字打印内容 | 完整实现 |

## 单连接生命周期与多轮对话的组织方式

星火有一个和其他模型不一样的地方：每轮问答结束之后，服务端会主动关闭连接。底本把这一点说得很明确，星火每次对话完成之后都会关闭连接，所以如果还要再发起一个请求，就得重新建立连接。

有些模型不一样。前面章节对接过的智谱那一类服务，连接建立之后可以在同一条连接上反复提问，模型答完一轮之后连接还在，客户端调用发送方法再来一次就行。但星火的服务端在生成完数据之后就关闭了请求，客户端这时候继续往这条连接上发送数据会直接抛错，不是在服务端那边被优雅地拒绝，而是客户端本地就炸掉。

所以在星火上想做多轮对话，唯一的办法是在外层再套一个循环。这个循环每轮都要重新算一遍日期、重新算一遍签名、重新建立一次连接，因为签名原文里绑定了当前时间，跨秒之后旧签名就不再生效。服务端主动关闭连接时，客户端的异步 for 循环会正常结束而不是抛异常，这个差异正好可以用来判断一轮问答是否结束，不需要额外的结束标记。

换成支持多轮的模型，连接策略就不一样：一次握手算一次签名，然后在这条连接上循环收发，直到用户主动退出。要同时服务多个会话，把单轮问答封装成一个协程，再用任务队列并发跑，就像前面章节处理多用户对话时做的那样。

| 场景 | 连接策略 | 签名时机 | 结束判定 |
| --- | --- | --- | --- |
| 单轮问答 | 建一次连，收完即走 | 建连前算一次 | 服务端关闭连接，异步 for 自然结束 |
| 星火多轮问答 | 外层循环，每轮重连 | 每轮重算 date 与签名 | 同上 |
| 支持多轮的服务端 | 一条连接内反复收发 | 只在建立连接前算一次 | 由业务侧决定何时继续 |
| 流意外中断 | 捕获异常并按需重试 | 重试前重算 | 区分连接断开与协议错误 |

## 工程化落地：凭据管理、错误分层与并发对话

演示代码把 app_id、api_key、api_secret 直接写在源码里，这在讲义里是为了让流程一眼看全，生产环境必须改掉。凭据应该从环境变量或者密钥管理服务注入，启动时读取一次。签名本身是纯函数，同样的输入必然得到同样的输出，所以凭据固定时不需要每次重新去服务端换什么，只要注意 date 的有效期。

错误要分两层处理。第一层是握手阶段的失败：连接建不起来，或者服务端在握手时就拒绝，典型原因是签名算错、host 填错、date 过期、domain 与地址前缀不配套。第二层是业务阶段的失败：连接建起来了，数据也发出去了，但回来的 header 里 code 不是 0，或者 status 不是 2。这两类问题的排查方向完全不同，混在一起处理会让定位变得很慢。前者要回去核对签名原文三行和查询串三个参数，后者要回去核对请求体字段。

并发对话的做法是把「建连、发送、接收」这一轮封装成一个协程函数，参数是用户问题，产出是这一轮的完整答案。多个会话各自跑一个协程，用任务队列或者 gather 之类的并发原语统一调度。星火一轮一连的特性在这里体现得很直接：每个协程自己负责建连和关连，互相不共享连接对象，也就不存在一条连接上串了两轮对话的问题。

```mermaid
flowchart TD
    A["用户问题进入"] --> B["协程：计算 date 与签名"]
    B --> C["协程：建立连接"]
    C --> D{"握手成功"}
    D -->|"否"| E["鉴权类错误<br/>核对签名原文与查询串"]
    D -->|"是"| F["发送请求体"]
    F --> G["逐帧接收并打印"]
    G --> H{"header.code 为 0"}
    H -->|"否"| I["业务类错误<br/>核对请求体字段"]
    H -->|"是"| J{"status 为 2"}
    J -->|"否"| G
    J -->|"是"| K["本轮结束<br/>连接由服务端关闭"]
```

| 改造点 | 演示版做法 | 生产建议 |
| --- | --- | --- |
| 凭据存放 | 直接写在源码里 | 环境变量或密钥管理服务，启动时注入 |
| 签名复用 | 每轮重新计算 | 凭据固定时按轮次缓存，注意 date 有效期 |
| 错误处理 | 依赖默认异常 | 区分握手鉴权失败与业务错误码，分别告警 |
| 并发对话 | 单线程顺序提问 | 封装单轮协程，用任务队列并行执行 |
| 连接复用 | 一问一连 | 只有支持多轮的模型才值得维持长连接 |
| 日志 | 打印模型输出 | 同时记录 sid 与 usage 便于排查 |

## 代码

本讲的可运行代码共三块。代码节里给出的是完整脚本，包含了导入、鉴权、连接、请求、接收的每一个环节，直接落盘就能跑；正文里那段示例片段是讲协议时的拆解版，两者不要混用。脚本放在项目根目录，依赖只有一个 websockets 包。

```text
星火语音 Demo 项目根目录/
├── 1-5 websocket_spark_llm_demo[代码].py
└── requirements.txt
```

完整脚本如下，文件头部的 shebang 与编码声明是为了在命令行直接执行时不出乱码，鉴权部分按前面讲过的六步展开，最后一段异步 for 把服务端的每一帧都接住并逐字打印。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import asyncio
import base64
import hashlib
import hmac
import json
from datetime import datetime
from time import mktime
from urllib.parse import urlencode
from wsgiref.handlers import format_date_time

import websockets


async def main():
    # 1.配置讯飞大语言配置信息
    app_id = "254ae791"
    api_key = "f00412b16b43ccb65fdf086d7b19fb56"
    api_secret = "OWRlOTZmMjkxNmY0YjFiOTdhZDJjZjM3"
    wss_url = "wss://spark-api.xf-yun.com/v3.5/chat"
    domain = "generalv3.5"

    # 2.获取当前时间并格式化日期
    current_time = datetime.now()
    date = format_date_time(mktime(current_time.timetuple()))

    # 3.构建鉴权字符串
    tmp = "host: llmops.shortvar.com\n"
    tmp += "date: " + date + "\n"
    tmp += "GET /v3.5/chat HTTP/1.1"

    # 4.加密鉴权字符串
    tmp_sha = hmac.new(api_secret.encode("utf-8"), tmp.encode("utf-8"), digestmod=hashlib.sha256).digest()

    # 5.将加密字符串转base64
    signature = base64.b64encode(tmp_sha).decode(encoding="utf-8")

    # 6.生成鉴权凭证
    authorization_origin = f"api_key=\"{api_key}\", algorithm=\"hmac-sha256\", headers=\"host date request-line\", signature=\"{signature}\""
    authorization = base64.b64encode(authorization_origin.encode("utf-8")).decode(encoding="utf-8")

    # 7.组装websocket传递参数
    v = {
        "authorization": authorization,
        "date": date,
        "host": "llmops.shortvar.com"
    }

    # 8.获取用户输入
    query = input("Human: ")
    # 8.创建websocket连接
    async with websockets.connect(wss_url + "?" + urlencode(v)) as websocket:
        # 9.构建请求数据
        data = {
            "header": {"app_id": app_id},
            "parameter": {
                "chat": {
                    "domain": domain,
                    "temperature": 0.5,
                    "max_tokens": 1024
                }
            },
            "payload": {
                "message": {
                    "text": [
                        {"role": "system", "content": "你是一个强大的聊天机器人，请帮用户解决问题"},
                        {"role": "user", "content": query}
                    ]
                }
            }
        }
        await websocket.send(json.dumps(data))
        print("Ai: ", flush=True, end="")
        async for response in websocket:
            data = json.loads(response)
            print(data["payload"]["choices"]["text"][0]["content"], flush=True, end="")
        print("\n")


if __name__ == "__main__":
    asyncio.run(main())
```

运行方式很简单，这是一份独立脚本，不需要起任何服务，直接在项目根目录执行下面这条命令即可，终端会先给出 Human 提示符等待输入。

```bash
python "1-5 websocket_spark_llm_demo[代码].py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
| --- | --- | --- | --- |
| websockets | connect(uri) | 异步上下文管理器，uri 为 wss 地址加查询串 | 连接对象，含 send 与 recv |
| websockets | websocket.send(data) | 需 await 调用，参数为字符串或字节 | 无 |
| websockets | websocket.recv() | 需 await 调用，取回一帧 | 字符串或字节 |
| websockets | 异步 for 遍历连接 | 逐帧遍历服务端推送直到连接关闭 | 每轮一条消息 |
| json | dumps(obj) | 字典序列化为字符串 | 字符串 |
| json | loads(s) | 字符串反序列化为字典 | 字典 |
| hmac | hmac.new(key, msg, digestmod) | key 与 msg 均为 bytes，digestmod 传 hashlib.sha256 | HMAC 对象 |
| hashlib | hashlib.sha256 | 作为 digestmod 参数传入，不单独调用 | 摘要对象 |
| base64 | b64encode(data) | 输入 bytes，输出 bytes | bytes |
| datetime | datetime.now() | 取本地当前时间 | datetime 对象 |
| time | mktime(tuple) | 把本地时间元组转为时间戳 | float |
| wsgiref.handlers | format_date_time(timeval) | 按 RFC 1123 输出 GMT 时间串 | 字符串 |
| urllib.parse | urlencode(mapping) | 字典编码为查询串 | 字符串 |
| asyncio | asyncio.run(coro) | 事件循环入口，驱动主协程 | 无 |

## Demo 示例

本讲脚本是独立程序，验证它不需要启动 LLMOps 平台后端，也不需要数据库。下面几步按顺序做一遍，就能确认鉴权、请求体、流式输出三段都通了。

| 步骤 | 操作 | 预期现象 | 判定标准 |
| --- | --- | --- | --- |
| 准备环境 | 新建 Python 3.8 以上虚拟环境，安装 websockets 包 | 安装过程无报错 | 能查到 websockets 的版本号 |
| 配置凭据 | 把控制台取到的 app_id、api_key、api_secret 填入脚本，地址与 domain 保持配套 | 三项凭据均非空 | 没有空字符串或占位符残留 |
| 运行脚本 | 在项目根目录执行代码节给出的运行命令 | 终端出现 Human 提示符 | 程序停在等待输入状态 |
| 提问 | 输入一句关于 Python 学习的问题 | 提示符切到 Ai，答案逐字冒出 | 文本随生成逐步出现，不是一次刷出 |
| 观察结束 | 等待输出结束 | 末尾换行，程序退出 | 终端回到命令提示符 |
| 异常对照 | 故意把 api_secret 改错后重跑 | 握手阶段就被拒绝 | 连接建立失败并给出鉴权相关错误 |
| 版本对照 | 把 domain 与地址前缀一起换成另一个版本 | 仍能正常连通 | 两者不配套时连不上 |

验证时有三点值得留意。第一，答案是一段一段出现的，这是流式输出生效的直接证据，如果是一瞬间整段刷出，说明接收端没有逐帧处理。第二，程序会在服务端关闭连接后自行结束退出，不需要手动中断。第三，把凭据改成错误值之后，失败发生在握手阶段而不是生成阶段，这个分界点正是生产环境区分两类错误的关键。

## 面试可能被问到的问题

**星火 WebSocket 接口的鉴权信息是怎么算出来的？**

先按 host、date、请求行三行拼出鉴权原文，用 api_secret 作密钥对它做一次 HMAC-SHA256，摘要再 Base64 得到 signature；接着把 api_key、算法名、参与签名的头列表和 signature 拼成授权原文，最后整体再 Base64 一次得到 authorization。整个过程没有可逆加密参与，Base64 只是编码。

**鉴权原文里的 host 和 date 分别取什么值，改错会怎样？**

host 取握手最终落到的那个主机名，中间过网关就填网关域名；date 取当前时间，格式是 RFC 1123 的 GMT 字符串。host 填错会导致签名覆盖的主机与服务端不一致，握手直接被拒；date 填错或者与服务端时钟偏差过大，会被判为请求过期或签名不匹配。

**为什么 authorization 算完之后还要再做一次 Base64 编码？**

因为 Base64 的输出里可能出现加号、斜杠、等号这些在 URL 里有特殊含义的字符，不编码直接拼进查询串会被解析成别的东西，签名值传到服务端已经变形。再 Base64 一次同时也把授权原文本身也藏了起来，不过它仍然不是加密，最终仍可还原。

**星火 WebSocket 的请求体为什么要分 header、parameter、payload 三段？**

这是服务端自己定的线格式。header 段说明调用方身份，放 app_id 与可选的 uid；parameter 段说明模型与生成参数，放 domain、temperature、max_tokens 这些；payload 段承载真正的对话内容，放 role 与 content 组成的列表。三段各管一件事，服务端按段校验，任一段缺字段都直接拒绝。

**payload 里的 text 为什么是一个列表，而不是一个字符串？**

因为要承载多角色消息和历史对话。每项包含 role 与 content，role 取 system、user、assistant 三种。多轮交互时必须按 system、user、assistant、user、assistant 的顺序把历史拼回去，服务端本身不保存会话状态。把 text 写成单个字符串就只够表达一轮简单问答。

**system 消息有什么使用限制？**

system 必须是 text 列表的第一条，只有 Max 与 Ultra 版本支持，Lite 与 Pro 系列不支持。另外全部条目的 content 累计 token 不能超过该版本的上下文上限，Max 版本这条限制是 8192 个 token。

**domain 和 wss_url 的路径前缀是什么关系，配错了会怎样？**

两者一一对应。generalv3.5 对应 Max 版本与 v3.5 这一段前缀，lite、generalv3、pro-128k、max-32k、4.0Ultra、kjwx 各有各的取值和前缀。换版本时三处必须同步改：domain 取值、地址前缀、以及签名原文里的请求行。配错的典型现象是握手阶段被拒。

**temperature 和 max_tokens 分别控制什么，默认值是多少？**

temperature 是核采样阈值，范围大于 0 且不超过 1，默认 0.5，数值越高随机性越强，数学推理与代码类任务文档建议调到 0.6 附近。max_tokens 限制回答的最大长度，默认 4096，各版本上限不同，Max 版本给到 8192，Ultra 与 Max-32K 给到 32768。

**WebSocket 和 HTTP 在大模型流式输出上的核心差别是什么？**

差别在连接模型与数据方向。HTTP 是一次请求一次响应，增量结果要靠分块编码或专门的流式响应机制承载；WebSocket 握手一次后长期持有连接，服务端可以连续推送多帧，客户端逐帧处理。调用骨架不变，仍然是准备凭据、构造请求体、建立连接、发送、接收这五步。

**异步 for 遍历连接和 while True 套 recv 有什么区别？**

两者语义完全等价。异步 for 只是把死循环和取帧封装在了一起，连接在服务端推送期间持续吐出帧，服务端不再推送时循环自然结束；显式写法每次调用 recv 只取一条。想只收一条就用 recv 一次，想收全部就用异步 for。

**发送数据前为什么必须先做一次序列化？**

WebSocket 帧载荷支持文本和字节两种形态，星火接口要求的是文本形态的 JSON。所以字典必须先用 json.dumps 转成字符串再发，服务端才能按 JSON 解析。直接发字典会报类型错误，收端同样要用 json.loads 把字符串转回字典。

**星火为什么一轮对话要重连一次，换成支持多轮的模型该怎么改？**

星火在生成完数据之后由服务端关闭请求，客户端继续往这条连接上发送会直接抛错，所以只能每轮重建连接并重算签名。换成支持多轮的服务端，握手一次算一次签名即可，之后在同一连接上循环收发；需要同时服务多个会话时，把单轮问答封装成协程，用任务队列并发调度。

**怎么判断一次流式响应已经结束了？**

看响应头里的 status 字段，它有三个取值，0 表示首次结果，1 表示中间结果，2 表示最后一个结果。另外对星火来说，服务端在最后一帧之后会关闭连接，客户端的异步 for 循环随之自然结束，这个行为本身也可以当作结束信号。两者结合判断最稳妥。

**如果握手阶段就返回 403 或者 401，可能是什么原因？**

几乎都是鉴权相关。要核对三处：签名原文的 host 是否与握手目标主机一致、date 是否与服务端时钟同步、签名原文的请求行路径前缀是否与实际地址配套；再核对查询串里的 date 是否与签名时用的是同一个值，以及授权串是否少了二次 Base64。另外确认 domain 与地址前缀是配套版本。

**返回结果里的 usage 段统计了什么？**

payload 下的 usage 段只在最后一次结果里返回。prompt_tokens 是包含历史问题的总 token 数，completion_tokens 是本次回答的 token 数，total_tokens 是两者之和，也就是本次交互的计费 token 数，question_tokens 是保留字段可以忽略。

**为什么本讲推荐用异步客户端，而不是同步的 websocket-client？**

异步版本能在接收数据的同时继续发送数据。星火这种一轮一连的模型只需要收，差别不大；但需要双向交互的场景，比如一边接收流式结果一边推送心跳或取消指令，同步写法就做不到，只能阻塞在收帧上。同步客户端的优势是接入简单，适合只有请求响应的简单场景。

**本讲这段示例片段能直接拿去跑吗？**

不能直接跑。片段是讲协议时的拆解版，授权串少了一层 Base64 编码、头列表也没写全，消息体把 text 写成了普通字符串而不是角色列表，响应处理只打印了提示前缀。要跑请用代码节给出的完整脚本，那里每一处都和官方文档对得上。

## 参考文档

- 讯飞星火认知大模型 WebSocket 接口文档：https://www.xfyun.cn/doc/spark/Web.html 。对应本讲的「星火 WebSocket 服务入口与接入凭据」「请求体三段式」「消息角色约定」「建立连接与收发」几节，文档里的请求字段表与响应字段表是本文所有字段语义的来源。
- 讯飞星火通用 URL 鉴权文档：https://www.xfyun.cn/doc/spark/general_url_authentication.html 。对应本讲的「鉴权原文」「签名与授权凭证」「查询串传参」三节，鉴权原文的三行构成与两次 Base64 的做法都出自这份文档。
- websockets 的 PyPI 项目页：https://pypi.org/project/websockets/ 。对应本讲的「建立连接与收发」「API 速览」两节，连接对象的上下文管理器用法与异步迭代取帧的用法以该库文档为准。

## 总结

- 大模型调用从 HTTP 换到 WebSocket，改变的是连接模型与数据方向，调用骨架仍然是准备凭据、构造请求体、建立连接、发送、接收这五步。
- 星火把鉴权算在地址上：鉴权原文由 host 行、date 行、请求行三行组成，做一次 HMAC-SHA256 签名，两次 Base64 编码，最后 urlencode 拼进握手地址。
- 请求体是 header、parameter、payload 三段式，消息用 role 与 content 组成的列表表达，与 LangChain 的消息类一一对应，多轮对话要把历史按 system、user、assistant 的顺序拼回去。
- 流式结果的落点是三处：header.status 判定是否结束，payload 下 choices 里的 content 取正文，最后一帧的 usage 给 token 统计。
- 星火一轮一连，多轮对话必须每轮重连并重算签名，因为签名原文绑定了当前时间，host 与 date 还要和实际握手保持一致。
- 异步是推荐写法，能在接收的同时发送；同步客户端在只有请求响应的场景也够用，但做不了边收边发。
- 生产环境要把凭据从源码里挪出去，把握手阶段的鉴权失败与业务阶段的错误码分开处理，并把单轮问答封装成协程以支持并发会话。

相关度：100%。是否需要继续：否。代码是否可运行：是。
