---
title: "AI Agent全面进阶: EleventLabs音频工具的使用与tts的接入"
date: 2026-11-17 10:36:00
categories: [AI Agent全栈开发, 构建口语学习助手-低成本拥有全天候助教]
tags: [ElevenLabs, TTS 语音合成, 流式输出, voice_id, model_id, Gemini Live, 音频队列, asyncio]
---

# AI Agent全面进阶: EleventLabs音频工具的使用与tts的接入

上一讲把口语学习助手的整体编排思路拆开了：麦克风采集走 Gemini Live 的实时多模态会话，大模型只负责理解与回复，语音输出这一段留空。

本讲补上最后一块拼图，ElevenLabs 的语音合成接入。具体要做三件事：搞清这个平台到底提供哪几类能力、拿到 API 密钥并看清额度规则、把流式文本转语音接进音频输出通道。

一句话结论：本项目只用到 ElevenLabs 的 TTS 与流式输出两件事，输入端继续交给 Gemini Live，输出端交给 ElevenLabs，两条通道在文本这一层汇合。

## 纲要

- ElevenLabs 的能力边界：文本转语音、音色切换、文本转音效、声音克隆各自解决什么问题
- 账号与密钥：免费额度、Create API Key 的流程、额度为什么必须从环境变量读
- SDK 接入：`elevenlabs` 包怎么装、`convert_as_stream` 的三个必填参数
- TypeScript 侧的等价写法，以及它和 Python 版在参数顺序上的差别
- 直连 HTTP 端点：基础地址、鉴权头、`voice_id` 与 `model_id` 从哪两个列表接口取
- 接入位置：为什么上行音频给 Gemini Live、下行文本给 ElevenLabs
- 完整实现逐段拆解：初始化、采集、发送、接收、播放五条链路
- 音频参数与延迟预算：采样率、位深、缓冲块大小与首字节延迟的关系
- 状态机与并发编排：`running_step`、`paused` 两个标志量如何把三个协程串起来
- 易错点清单：鉴权、参数、线程模型、异常吞噬四类高频问题

## 平台定位与能力边界

ElevenLabs 是一家专门用深度学习做语音合成的软件公司，官网首页给出的定位是「免费的文本转语音以及 AI 语音生成器」。这句话把两件事说清楚了：一是它的主业是 TTS，二是它有面向普通用户的免费额度，所以不需要先付费就能把链路跑通。

它的产品面比 TTS 宽，但宽出来的部分大多与本项目无关。理解哪些能力要用、哪些可以彻底忘掉，比记住每个功能的按钮位置更重要。

| 能力 | 输入 | 输出 | 典型用途 | 本项目是否用到 |
|---|---|---|---|---|
| 文本转语音 TTS | 一段文本 | 音频流或音频文件 | 把模型回复读出来 | 用到，唯一的核心依赖 |
| 音色与语言切换 | 同一个音色加不同语言文本 | 音频 | 同一段内容多语种播报 | 不直接用，通过换 `voice_id` 间接体现 |
| 文本转音效 | 一段描述性提示词 | 音效片段 | 海浪、脚步、门响等环境音 | 不用 |
| 声音克隆 | 一段本人录音样本 | 可复用的新音色 | 让助手用学习者本人的声音讲课 | 不用 |
| 字幕与配音对齐 | 视频加目标语言文本 | 带时间轴的配音 | 视频本地化 | 不用 |

底本里演示过音效生成：选一个海浪预设，或者手写一段提示词，平台就生成对应的声音；也演示过声音克隆：上传一段自己的语音，平台据此克隆出一个新音色，后续就能用这个音色代替本人发音。这些能力在官网体验里很直观，但一次也没有出现在本项目的代码里，原因很简单：口语学习助手要的是「把老师的点评念出来」，这只需要 TTS。

音色质量是选型时最该关注的点。底本在官网上对比过：ElevenLabs 生成的语音比 Gemini 自带的语音合成更自然，而且带有语气，生成速度也更快。对口语学习这个场景来说，这两点直接决定产品体感，因为学习者听到的是模型的点评，如果声音机械、语速平、情绪死板，再准的评分也没人愿意听下去。

需要提醒的是「自然」是主观评价，不构成技术指标。真正可验证的是三件事：首字节延迟够不够低、同一段文本多次合成的音色是否稳定、中文标点与英文混排时断句是否自然。这三点后面都会在参数层面展开。

另一个容易被忽略的判断是：不要因为选了 ElevenLabs 就把语音能力全放进去。声音克隆是本项目最有潜力的扩展方向，但要克隆必须先拿到学习者的授权录音，这涉及隐私同意与素材管理，属于产品设计决策而不是技术接入决策，本讲不做。

## 账号密钥与额度

接入的第一步不是写代码，是拿密钥。路径是：官网首页点 Get Started，用 Google 账号登录，登录后每个账号会赠送一份免费额度，底本在控制台看到的是一万积分。积分是 ElevenLabs 的计费单位，文本转语音按字符扣减，不同模型每字符消耗不同，所以「一次对话大概花多少积分」取决于模型回复有多长。

拿到账号之后去设置里找 API Key 区域，点 Create API Key，输入一个项目名，密钥就生成了。密钥本身是一串不透明的字符串，只能整串复制，不能从平台侧反查。

密钥的存放位置是本项目工程上最该守住的纪律。底本给的完整实现里，构造函数直接接收 `eleven_labs_api_key` 参数，调用处写的是一个空字符串占位。这样写代码库里能跑通，坏处是任何人复制这段代码都会以为自己已经配置好了，真跑起来收到的是鉴权失败而不是明确的提示。生产写法应该是从环境变量读，缺失时在启动阶段就抛异常。

额度与订阅的规则底本也讲了：免费额度用完之后可以在控制台升级套餐，升级后每个月都会赠送积分，底本看到的套餐是每月赠送三万积分。换算下来，免费的一万积分只够跑很短一段对话，课程演示时如果反复重放录音很容易触发额度告警，所以调试阶段要养成「截断长文本、只合成关键句」的习惯。

国内替代方案也要提前想好。底本给了三个方向：腾讯云和阿里云都提供云端文本转语音服务；用开源模型自部署也是完全可行的做法。这条退路决定了这个第三方依赖在架构上不是不可替换的，代价是音色质量与延迟会比商业 API 差一些。

| 环节 | 商业 API 方案 | 国内云 TTS | 开源自部署 |
|---|---|---|---|
| 音色质量 | 最高，接近真人 | 中等，偏播音腔 | 取决于模型与显卡 |
| 首字节延迟 | 最低，跨境还要看网络 | 低，同区域部署 | 取决于机器负载 |
| 计费方式 | 按字符扣积分 | 按字符或并发计费 | 一次性硬件成本加电费 |
| 接入改动 | 需要改密钥与端点 | 需要改 SDK 与鉴权方式 | 需要自己维护推理服务 |
| 音色替换 | 换 `voice_id` 即可 | 换音色 id | 换模型或换说话人 |

对本项目而言，最现实的做法是先把 ElevenLabs 这条链路跑通，因为它的流式接口最省事，同时把音色 id 与模型 id 抽成配置项，不要散落在代码里。这样真要换供应商时，改动面收敛在一处。

## SDK 接入与流式输出

ElevenLabs 官方 SDK 的安装方式是使用 pip 安装 `elevenlabs` 这个包。安装之后有两种导入路径，一种导入客户端类，一种导入播放辅助函数。

`from elevenlabs.client import ElevenLabs` 导入的是客户端类，`from elevenlabs import stream` 导入的是把音频流直接播放出去的辅助函数。客户端负责发请求，辅助函数负责消费返回的流，两者职责不同，混用会让代码看起来很像但行为对不上。

客户端用默认参数构造时，会从环境变量里找密钥；显式传 `api_key` 则用传入的值。构造完成后，调用 `text_to_speech.convert_as_stream` 方法，同时传递要转换的文本、声音的 `voice_id` 和模型的 `model_id`，拿到的就是一个音频流。

这三个参数里，`voice_id` 决定音色，`model_id` 决定合成引擎与音质档位，`text` 是内容本身。三者缺一不可，SDK 的函数签名没有默认值。

最小可运行示例在「代码」一节的第一块。它的骨架是三步：导入客户端类、构造客户端、调用 `convert_as_stream` 并把返回的流拿在手里，最后一步才决定是直接播还是自己消费。骨架本身不超过十行，但把这三步的顺序记牢就能自己写出其余所有变体。

选流式而不是一次性返回，理由是延迟。一次性返回意味着必须等服务端把整段文本合成为完整音频才返回，用户要先等一个明显的空窗期；流式返回则是一边合成一边吐字节，客户端拿到第一个音频块就能开始播放，等待时间被压缩到只剩首字节延迟。对于口语学习这种「问一句、答一句」的场景，回应速度直接决定产品是否可用。

三个参数里，`voice_id` 决定音色，`model_id` 决定合成引擎与音质档位，`text` 是内容本身。三者缺一不可，SDK 的函数签名没有默认值。

这里有三个高频错误值得提前知道。第一，密钥错误会返回鉴权失败，HTTP 状态码是 401，此时还没走到合成逻辑，所以报错的语义是「你没被授权」，不是「你的参数错了」。第二，`voice_id` 写错或者属于别的账号，会得到 404 类的错误，因为这个 id 在当前账号下不存在。第三，`model_id` 写了平台不存在的模型名，错误信息里会带模型名，有些版本还会返回可用模型的列表。

还有一个顺序上的坑值得强调：音色 id 和模型 id 都是不透明字符串，肉眼看不出任何含义，唯一的办法是从平台的列表接口取。所以工程上要做的第一件事不是写死这两个 id，而是把它们变成配置项。

## TypeScript 侧的等价写法

同一个平台在 Node 侧的 SDK 写法与 Python 侧几乎一一对应，但有一个非常容易踩的差别。对照代码见「代码」一节的第二块。

Python 版用关键字传参，参数名写清楚即可，顺序无所谓；JavaScript 版用的是位置参数，顺序固定为音色 id、文本、模型 id。传错顺序不会抛异常，SDK 照样返回音频，只是合成出来的是完全错误的内容。这类错误在联调时最难查，因为接口返回 200，控制台也没报错，只有听到音频才发现不对。

流消费方式两边也不同。Python 侧拿到的是异步迭代器，用 `async for` 逐块取；JavaScript 侧拿到的是异步可迭代对象，既可以交给 `Readable.from` 包成 Node 流直接播放，也可以自己 `for await` 循环逐块处理，自己处理时就能在拿到每一块时做音量统计、落盘或者转发给前端。

`stream` 辅助函数的意义是把「读流」和「播流」这两件事缝在一起：内部一边读一边写入系统音频输出。对于需要把音频送到浏览器或者写入文件的场景，这个辅助函数没有用，必须自己消费流。

两种语言的另一个差别是播放后端。Python 的 `play` 函数在不同平台上有不同的依赖，Linux 下通常依赖 `ffplay` 或 `aplay`，macOS 下依赖 `afplay`，Windows 下依赖系统自带播放能力。容器环境里如果没有装这些，播放这一步会直接抛异常，所以部署时要把播放依赖一起打进镜像。

## 直连 HTTP 端点与参数来源

不想引入 SDK，或者需要在非 Python 语言里复用同一套逻辑时，可以直接调 HTTP 接口。底本演示的就是这条路径：找到端点页面，定位到 text to speech 下的 stream 接口，可以看到需要传的参数以及基础地址。

| 项 | 值或来源 |
|---|---|
| 基础地址 | `https://api.elevenlabs.io` |
| 鉴权方式 | 请求头 `xi-api-key`，值为 API 密钥 |
| 合成端点 | `POST /v1/text-to-speech/{voice_id}/stream` |
| 音色列表 | `GET /v1/voices` |
| 模型列表 | `GET /v1/models` |
| 音效生成 | `POST /v1/sound-generation` |

合成端点里，音色 id 放在路径中，文本放在请求体的 `text` 字段，输出格式与音质通过查询参数控制。流式与非流式的区别在于路径结尾有没有 `/stream`。

参数来源要单独说，因为这是接入时最容易卡住的一步。`voice_id` 和 `model_id` 都不能凭空写，要从两个列表接口取。

`GET /v1/voices` 返回全部可用音色，每一项里有音色 id、名字、分类标签，以及一个试听链接。底本演示时把这个请求直接贴到浏览器地址栏里，返回的列表相当长，滚了好几屏都没有看完。底本的结论是：不需要把所有音色都了解一遍，按业务需要挑一个即可，记住它的 id 就够了。试听链接的作用是在选型阶段快速比对音色质量，选定之后就不再需要。

`GET /v1/models` 返回可用模型列表，项里有模型 id、名称、描述、支持的语言与字符数上限。这两个列表接口都不消耗合成积分，可以放心地在本地缓存或者定期刷新。

工程上的建议是：启动时拉一次列表存进配置，之后一直用配置里的 id。这样做有三个好处，一是避免每次请求前多一次网络往返，二是列表接口有分页与限流，三是万一某个音色被下架，用旧配置调用会在合成时立刻报错，比静默失败好定位。

## 接入位置与通道划分

上一讲把口语助手的编排定成「模型只出文本，语音单独合成」，这一讲把这个结论落到具体链路上。

```mermaid
flowchart LR
    MIC["麦克风 PyAudio 16kHz 单声道"] --> Q["asyncio.Queue 音频块"]
    Q --> SEND["_asend_audio base64 编码"]
    SEND --> LIVE["Gemini Live WebSocket 会话"]
    LIVE --> RECV["_areceive_audio 累积文本分片"]
    RECV --> TTS["ElevenLabs convert_as_stream"]
    TTS --> PLAY["play 播放音频流"]
    PLAY --> SPK["扬声器"]
    SPK --> MIC
```

整条链路是一个环：麦克风把 PCM 数据交给采集协程，采集协程把数据塞进队列，发送协程从队列取块并上行给 Gemini Live，模型返回文本分片，接收协程把分片拼成完整回复，再交给 ElevenLabs 合成语音并播放。

通道划分是这张图最值得看的地方。上行是音频对音频，下行是文本对文本，中间通过 Gemini Live 的会话串起来。

| 方向 | 通道 | 编码 | 承载的语义 |
|---|---|---|---|
| 上行，用户说话 | 麦克风到 Gemini Live | 16 位 PCM 单声道 16 kHz，base64 封装 | 语音输入，模型需要波形才能做发音评估 |
| 下行，助手说话 | Gemini 到 ElevenLabs | 纯文本 | 评分、纠错、下一句练习 |
| 下行，播放 | ElevenLabs 到扬声器 | 合成音频流 | 给人听的自然语音 |

为什么不直接用 Gemini 的音频输出？因为口语学习助手的回复里混着评分、理由和练习句，读出来必须稳定、可控、可中断。模型直出音频时音色与语气由模型决定，换不了；走 ElevenLabs 则可以在不改模型输出的前提下换音色、换语速，甚至按场景给不同段落配不同音色，代价只是多一次网络请求。

另一个现实原因是延迟可预期。文本先落地，再走独立的合成服务，合成失败时的降级路径清晰：文字已经在屏幕上显示了，用户至少能读到内容。音频直出的话，一失败就是彻底没有输出。

## 完整实现的关键细节

底本给出的完整实现是一份独立脚本，类名 `GeminiSpokenAssistant`，两百多行，把上一讲设计的编排全部落到了代码，全文见「代码」一节的第三块。本讲不改它的业务逻辑，只讲清楚每一段在解决什么问题，以及哪些地方是坑。

### 构造阶段：把依赖和状态一次性摆好

构造函数接收两个密钥，一个是 Gemini 的，一个是 ElevenLabs 的，类型标注都允许传空。Gemini 客户端创建时指定了 `api_version` 为 `v1alpha`，因为实时多模态会话还在 v1alpha 版本上。ElevenLabs 客户端则直接把密钥传进去。

除了两个客户端，构造函数还准备了四样东西：`rich` 的控制台实例负责打印带样式的进度提示，PyAudio 实例负责设备管理，一个 `asyncio.Queue` 充当采集与发送之间的缓冲，以及两个状态标志。

`chunk_size` 是采集缓冲块大小，设为 512，单位是采样帧。`paused` 是暂停标志，初值为假。`running_step` 是当前运行阶段，取值 0 表示空闲，1 表示正在录音，2 表示正在播放。这两个标志量是整个脚本的并发控制核心，后面单独展开。

### 初始化阶段：用一次确认握手代替盲发

`_ainit` 做的事是把一段预设提示词发给模型，然后等模型回一个 OK，用来确认「会话通了，提示词生效了」。

发送时用 `input` 直接传字符串，并且带 `end_of_turn=True`，意思是这句话我说完了，请开始回答。随后进入 `async for response in self.session.receive()` 的接收循环。

循环里做两件事。第一件是从 `response.server_content.model_turn.parts` 里把带文本的部分取出来，追加到 `current_response` 列表。第二件是检查 `response.server_content.turn_complete`，这个标记表示本回合结束；一旦为真，就把累积的文本拼起来、去掉首尾空白，判断是否以 OK 开头，是则打印初始化完成并返回。

这里有两处必须注意的写法。第一，文本累积用列表加拼接，而不是直接对一个字符串做 `+=`，因为每轮返回的文本很短，反复拼接会产生大量中间对象。第二，两段解析都包在 `try` 里面，捕获之后直接跳过。这是为了容忍某些响应里没有 `model_turn` 或者没有 `turn_complete` 的情况，因为实时会话里会推送心跳与音频分片，它们没有文本内容。

### 采集阶段：把阻塞的设备读取挪出事件循环

`_alisten_audio` 先取默认输入设备的信息，再打开输入流。打开时的四个参数决定音频格式：采样格式是 16 位整型，声道数是 1，采样率是 16000，每缓冲帧数是 `chunk_size`。

打开流之后进入死循环。每一轮先判断暂停标志，暂停就睡眠 0.1 秒跳过；然后用 `await asyncio.to_thread(stream.read, self.chunk_size)` 读取一块数据。这一行是整个采集环节的关键：`stream.read` 是阻塞调用，直接在协程里调会卡住事件循环，导致发送协程和接收协程全部停摆。用 `to_thread` 把它丢到线程池执行，协程在这一行让出控制权。

读到数据后判断 `running_step`，如果大于 1 说明当前正在处理上一轮，不把这一块放进队列，直接丢弃。紧接着做实时音量检测：每两个字节取一个小端有符号整数，转成绝对值收集起来，求平均得到音量值，超过阈值 200 就打印一个星号模拟录音进度条，并把 `running_step` 从 0 推进到 1。

最后把音频块放进队列。

### 发送阶段：封装成实时多模态的媒体块

`_asend_audio` 从队列取出一块数据，封装成 `media_chunks` 结构：数据部分先做 base64 编码再转字符串，媒体类型写成 `audio/pcm`，然后通过会话发送出去。发送完成后睡眠 0.1 秒。

base64 编码之后体积会膨胀约三分之一，这是实时接口用 JSON 传输二进制数据的代价，换来的是不用处理二进制分帧。`audio/pcm` 这个媒体类型很关键，它告诉对端这是裸 PCM，不是 WAV 容器，对端才会按 16 kHz、单声道、16 位来解释。

### 接收与播放阶段：文本累积到回合结束再合成

`_areceive_audio` 也是一个死循环，内层是对会话的异步接收。

每收到一个响应，如果当前阶段是 1，说明刚从录音切到处理，先打印一行提示并把阶段推进到 2。然后从 `parts` 里取文本，追加到 `current_response`，同时打印一个短横线表示正在处理。

拿到 `turn_complete` 且 `current_response` 非空时，这一轮的文本才算完整。代码先用 `"".join(current_response).strip()` 拼出完整文本，再做两件事。

第一件是控制指令识别。文本里包含 `can i have a break` 就把 `paused` 置真并提示已暂停；包含 `ok let's continue` 且当前处于暂停状态，就清掉暂停标志并提示继续。这套判断用的是子串匹配加小写化，所以对大小写不敏感，但它也意味着模型只要在正常教学回复里提到这两句话，就可能被误判成控制指令。这是一个可以接受但必须知道的粗糙点。

第二件是播放。条件是语音客户端存在且当前没有暂停。播放逻辑被包在一个内嵌函数里，函数内部调 `convert_as_stream`，传音色 id、模型 id 和刚才拼出来的文本，拿到流之后调 `play` 播放。整个播放过程通过 `asyncio.to_thread` 执行，因为 `play` 是阻塞的，同采样阶段的原因：播放期间事件循环不能停，否则麦克风采集和上行发送都会停摆，用户说话会丢帧。

播放前打印提示，播放后打印结束提示，整段包在 `try` 里，出错时打印错误信息而不是让协程崩溃。

### 启动阶段：一次连接，三个协程

`ainvoke` 用异步上下文管理器打开实时会话，指定模型为 `gemini-2.0-flash-exp`，响应模态只配置 TEXT，语音部分交给外部模块完成。拿到会话对象后赋给实例属性，再调用 `_ainit` 完成握手。

最后创建三个任务，分别跑采集、发送、接收，然后用 `asyncio.gather` 等它们一起结束。因为三个都是死循环，`gather` 实际上永远不会返回，脚本会一直运行到手动中断。

## 音频参数与延迟预算

口语助手对延迟极其敏感。用户说完一句到听到回应，中间有模型思考、文本合成、首字节播放三段。这三段里只有第三段是本讲能优化的，所以要把参数算清楚。

音频链路里有几个量是可以算的。设采集块大小为 `C` 帧，采样率为 `f` 赫兹，则一块数据的时长是：

$T_{buffer} = \frac{C}{f}$

代码里 `C` 是 512，`f` 是 16000，所以一块是 32 毫秒。32 毫秒是这一版实现的下界：即使合成服务零延迟，也要等满一块数据才发出去。

音量检测用的是绝对值的平均：

$volume = \frac{1}{N}\sum_{i=1}^{N} |x_i|$

**符号基础**：`C` 是每次从麦克风读取的采样帧数，一个采样点对应一个数值；`f` 是采样率，单位是赫兹，表示每秒采集多少个采样点；`T` 是时长，单位是秒；`N` 是参与计算的采样点数，也就是一块数据里的采样点个数；`x_i` 是第 `i` 个采样点的幅值，16 位有符号整型下取值范围是负 32768 到正 32767；`volume` 是本块的平均绝对幅值，量纲和采样点相同，没有做归一化。

**为什么这样算**：采样率就是「一秒采多少个点」，点数除以每秒点数就是秒数，这一步只用到除法。`C` 取 512、`f` 取 16000，相除等于 0.032 秒，也就是 32 毫秒。音量那一步先把每个采样点的正负号去掉，得到「这个点离静音有多远」，再求平均，意思就是「这一块整体上有多响」。取绝对值是因为声音有正负振荡，直接求平均会正负相消算出接近零；先取绝对值再平均，得到的是响度的直觉值。代码里的阈值 200 除以满量程 32768 大约是千分之六，这个量级落在常见麦克风底噪附近，具体数值要按自己的设备标定，标定方法在「Demo 示例」一节。

| 参数 | 本实现取值 | 含义 | 调整的影响 |
|---|---|---|---|
| 采样格式 | `paInt16` | 每点 16 位有符号整型 | 改成 32 位浮点会提升精度，但音频数据翻倍 |
| 声道数 | 1 | 单声道 | 立体声对语音识别没有收益，还会翻倍上行流量 |
| 采样率 | 16000 | 每秒 16000 点 | 降到 8000 省一半带宽，但辅音细节损失会影响发音评分 |
| 缓冲块大小 | 512 帧 | 每次读 512 点 | 调小降低等待，调大减少上行次数 |
| 块时长 | 32 毫秒 | 512 除以 16000 | 这是采集侧的延迟下界 |
| 音量阈值 | 200 | 平均绝对幅值 | 调低更灵敏但容易误触发，调高会漏掉轻声说话 |
| TTS 模型 | `eleven_flash_v2_5` | 低延迟档位 | 换成更高音质档位会牺牲首字节速度 |
| TTS 音色 | 固定一个音色 id | 决定发音人 | 换成克隆音色需要额外授权流程 |

从这套参数能推出一个结论：这一版实现是「延迟优先」的取舍。16 kHz 单声道是语音模型推荐的输入格式，块大小 32 毫秒接近实时语音的常规取值，TTS 用的是 flash 档位。代价是发音细节被压到最低，而这恰好会影响这个项目最核心的评分能力，属于已知取舍。

## 状态机与并发编排

三个协程并发跑，靠两个标志量保持一致：`running_step` 与 `paused`。

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Recording: 音量超过阈值
    Recording --> Processing: 收到首个文本分片
    Processing --> Idle: 回合结束且没有暂停
    Processing --> Paused: 命中暂停指令
    Paused --> Idle: 命中继续指令
    Paused --> Paused: 采集与发送协程空转
```

阶段 0 是空闲，阶段 1 是录音中，阶段 2 是处理中。录音进度条只在第一次越线时打印，判据是阶段等于 0，所以一轮对话里只打印一次前缀，后续每个超过阈值的块只追加一个星号。

采集协程用阶段做背压：阶段大于 1 时直接丢弃新读到的块。这实现的是最简单的优先级策略，用户在上轮还没说完时又开口，音频被丢掉而不是排队堆积。堆积的代价是队列无限增长、延迟越滚越大。

接收协程用阶段做门控：阶段等于 1 时才打印处理提示并推进到 2。回合结束时，阶段被重置为 0，如果处于暂停状态则置为 2。暂停时把阶段保持在 2 的原因是，采集协程的背压判据是「大于 1 就丢弃」，暂停期间必须让采集继续丢弃数据，否则队列会一直涨。

暂停标志则是另一层语义。它同时控制三处：采集协程跳过本轮、发送协程跳过本轮、播放协程跳过播放。三处共用一个布尔值，所以暂停状态一定是一致的，不会出现「不录音但还在上传」的半暂停。

| 协程 | 职责 | 主要阻塞点 | 退出方式 |
|---|---|---|---|
| `_alisten_audio` | 读麦克风、算音量、入队 | `stream.read` 阻塞 | `to_thread` 让出事件循环 |
| `_asend_audio` | 出队、base64、上行 | 会话发送 | `to_thread` 之外仍是协程等待 |
| `_areceive_audio` | 收文本、判指令、合成语音 | `play` 播放阻塞 | `to_thread` 让出事件循环 |

把采集和发送用队列隔开，是这一版设计里最值得保留的一点。直接采集直接发送的写法看起来更简单，但上行发送的耗时会被加到采集周期里，网络抖动时就会出现读麦克风的节奏被网络拖慢，丢帧。队列加上丢弃策略，把网络抖动挡在了采集之外。

代价是队列默认无界，一旦发送协程卡住而采集还在放，内存会持续增长。课程规模下不会成为问题，生产环境应该给队列设上限并在满时丢弃最旧的数据。

## 易错点清单

下面这些是接入 ElevenLabs 与实时语音链路时的高频问题，按现象归类。

| 现象 | 原因 | 处理方式 |
|---|---|---|
| 401 鉴权失败 | 密钥没读到、过期或复制时带了空格 | 从环境变量读，读到先做非空与去空格校验 |
| 404 找不到音色 | 音色 id 写错，或属于别的账号 | 从 `GET /v1/voices` 取 id，配置化存储 |
| 音频内容完全不对但状态码正常 | JavaScript 版把位置参数顺序写错 | 对照 SDK 文档核对参数顺序，改成传对象 |
| 播放时整个程序卡住 | 在协程里直接调了阻塞的 `play` | 用 `asyncio.to_thread` 包起来 |
| 麦克风采集节奏变慢 | 在协程里直接调了阻塞的 `stream.read` | 同样用 `to_thread` |
| 用户说话被吃掉一半 | 上行发送阻塞，采集被拖慢 | 采集与发送之间加队列 |
| 录音时正常但一直检测不到音量 | 阈值 200 相对环境底噪太高，或采样格式不是 `paInt16` | 打印几块原始幅值看实际量级，再定阈值 |
| 回复内容重复播放 | `current_response` 没有在回合结束时清空 | 每轮结束重置累积列表 |
| 模型说到一半被当成暂停 | 用子串匹配判断控制指令 | 改成结构化指令或加前缀限定 |
| 额度莫名其妙消耗 | 每次调用都重新查列表接口，或合成了不需要朗读的中间文本 | 列表结果缓存，只合成最终文本 |
| 容器里没有声音 | 缺少 `ffplay`、`aplay` 或 `afplay` | 镜像里装好播放依赖，或改用服务端合成后推流 |
| 脚本启动就崩 | 没有麦克风设备，`get_default_input_device_info` 抛异常 | 加设备探测与降级，采集失败时只跑文本链路 |

其中「回复内容重复播放」和「模型说到一半被当成暂停」这两个 bug 在底本的代码里真实存在，值得单独强调。前者的表现是同一段话被念两遍，原因是累积列表只在分支里重置，一旦中途走了异常分支就会残留。后者的表现是助手忽然安静下来，因为评分理由里出现了 `can i have a break` 这类字样。

## 代码

本讲从账本里搬了四块代码，顺序是按阅读顺序排的：先看最小接入，再看另一种语言的等价写法，然后是完整的助手实现，最后是把它跑起来的命令。

| 块 | 语言 | 解决的问题 | 关键实现细节 | 易错点 | 对应正文小节 |
|---|---|---|---|---|---|
| 第一块 | Python | 一段文本怎么变成可边生成边播的音频流 | 导入客户端类、构造客户端、调用 `convert_as_stream` 并同时给 `text`、`voice_id`、`model_id` | 密钥缺失是 401，音色 id 写错是 404，两者语义完全不同 | SDK 接入与流式输出 |
| 第二块 | JavaScript | 同一套能力在 Node 侧怎么写 | 三个参数按位置传，消费流有播与逐块处理两条路 | 位置参数顺序错了不报错，只是合成结果全错 | TypeScript 侧的等价写法 |
| 第三块 | Python | ElevenLabs 怎么接进实时语音助手 | 三协程加队列，阻塞调用全部用 `to_thread` 让出事件循环 | 阻塞调用卡死事件循环，队列无界，子串匹配误判控制指令 | 完整实现的关键细节 |
| 第四块 | Bash | 怎么把这套脚本装起来跑起来 | 用锁定版本的依赖清单安装，再直接运行脚本 | 依赖里的 `pyaudio` 需要系统级音频库才能编译 | 完整实现的关键细节 |

第一块是最小骨架，它演示的是 SDK 的调用形状：客户端是同步构造的，合成是流式返回的，剩下的事情全部交给调用方决定。

```python
from elevenlabs import stream
from elevenlabs.client import ElevenLabs
client = ElevenLabs()
audio_stream = client.text_to_speech.convert_as_stream(
    text="This is a test",
    voice_id="3BFqCbsd6RPhJVDfZzb",
    model_id="eleven_multilingual_v2",
)
```

第二块是同一套能力的 Node 写法，用来对照两种语言在参数传递上的差别。

```javascript
import { ElevenlabsClient, stream } from 'elevenlabs';
import { Readable } from 'stream';
const client = new ElevenlabsClient();
async function main() {
    const audioStream = await client.textToSpeech.convertAsStream(
        "3BFqCbsd6RPhJVDfZzb",
        "This is a test",
        "eleven_multilingual_v2",
    );
    // option 1: play the streamed audio locally
    await stream(Readable.from(audioStream));
    // option 2: process the audio manually
    for await (const chunk of audioStream) {
        console.log(chunk);
    }
}
```

第三块是完整实现，也是本讲的主体。它把采集、发送、接收三条链路放进同一个事件循环，用队列解耦，用两个标志量做并发控制，ElevenLabs 只出现在最后的播放环节。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import asyncio
import base64

import pyaudio
from elevenlabs import ElevenLabs, play
from google.genai import Client
from google.genai.live import AsyncSession
from pyaudio import PyAudio
from rich.console import Console
from rich.markdown import Markdown


class GeminiSpokenAssistant:
    """基于Gemini的英语口语学习助手"""
    client: Client  # genai客户端
    session: AsyncSession  # websocket会话
    console: Console  # 控制台实例
    pya: PyAudio  # Python音频实例
    voice_client: ElevenLabs  # 语音客户端实例
    audio_queue: asyncio.Queue  # 音频队列
    chunk_size: int  # 缓存冲大小
    paused: bool  # 暂停标识
    running_step: int  # 当前运行步骤，0为空闲，1为录音中，2为播放中

    def __init__(
            self,
            gemini_api_key: str = None,
            eleven_labs_api_key: str = None,
    ) -> None:
        """构造函数，完成口语学习助手的初始化"""
        self.client = Client(
            api_key=gemini_api_key,
            http_options={"api_version": "v1alpha"}
        )
        self.console = Console()
        self.pya = pyaudio.PyAudio()
        self.running_step = 0
        self.voice_client = ElevenLabs(api_key=eleven_labs_api_key)
        self.audio_queue = asyncio.Queue()
        self.chunk_size = 512
        self.paused = False
        self.running_step = 0

    async def _ainit(self) -> None:
        """口语助手会话初始化，完成预设prompt的填充"""
        # 1.传递预设的prompt消息
        init_prompt = """你是一名专业的英语口语指导老师, 请使用中文回复学生, 并帮助用户提升口语能力, 回复尽可能简洁.

你的职责是：
1. 帮助用户纠正语法和发音
2. 给出发音评分和详细反馈
3. 理解并响应用户控制指令:
    - 当用户说"Can I have a break"时暂停
    - 当用户说"OK let's continue"时继续
4. 根据用户发送的句子选择的主题和场景提供练习句子

每当用户说完一个句子后, 你需要:
1. 识别用户说的内容(中英文对照)
2. 给出发音评分(0-100分), 并给出评分理由
3. 详细说明发音和语法中的问题(中英文对照)
5. 提供下一个场景相关的练习句子(中英文对照)

如果您能理解需求，请回复"OK"."""
        await self.session.send(
            input=init_prompt,
            end_of_turn=True,
        )

        # 2.等待AI回复OK代表助手初始化完成
        current_response = []
        async for response in self.session.receive():
            try:
                # 3.提取输出内容并循环遍历将数据添加到current_response
                parts = response.server_content.model_turn.parts
                current_response.extend([part.text for part in parts if part.text])
            except Exception:
                pass

            try:
                # 4.获取websocket中流式输出的结束标记
                turn_complete = response.server_content.turn_complete
                if turn_complete:
                    # 5.拼接输出内容并检查是否包含OK
                    if "".join(current_response).strip().startswith("OK"):
                        self.console.print("✅初始化完成", style="green")
                        return
            except Exception:
                pass

    async def _alisten_audio(self):
        """异步监听麦克风的语音输入信息"""
        # 1.获取默认麦克风的相关信息
        mic_info = self.pya.get_default_input_device_info()

        # 2.创建音频输入流
        stream = self.pya.open(
            format=pyaudio.paInt16,  # 16位音频格式
            channels=1,  # 单声道
            rate=16000,  # 输入采样率
            input=True,
            input_device_index=mic_info["index"],
            frames_per_buffer=self.chunk_size,
        )
        self.console.print("🎤请说英语", style="yellow")

        # 3.执行死循环监听语音输入
        while True:
            # 4.如果暂停则休眠0.1s并跳过当前处理
            if self.paused:
                await asyncio.sleep(0.1)
                continue

            # 5.异步读取音频输入，如果正在录音or处理中则跳过
            data = await asyncio.to_thread(stream.read, self.chunk_size)
            if self.running_step > 1:
                continue

            # 6.实时音量检测，根据音量触发交互显示
            audio_data = []
            for i in range(0, len(data), 2):
                sample = int.from_bytes(data[i:i + 2], byteorder="little", signed=True)
                audio_data.append(abs(sample))
            volume = sum(audio_data) / len(audio_data)
            if volume > 200:
                # 7.检测是否处于空闲状态，是则更新状态并输出*模拟录音进度条
                if self.running_step == 0:
                    self.console.print("🎤:", style="yellow", end="")
                    self.running_step += 1
                self.console.print("*", style="green", end="")

            # 8.将音频数据添加到队列中
            await self.audio_queue.put(data)

    async def _asend_audio(self):
        """发送语音输入处理器"""
        # 1.创建死循环发送音频数据给LLM
        while True:
            # 2.如果当前处于暂停状态则休眠0.1s后继续
            if self.paused:
                await asyncio.sleep(0.1)
                continue

            # 3.从异步队列中获取数据
            chunk = await self.audio_queue.get()

            # 4.组装gemini消息格式并发送
            #   参考链接: https://ai.google.dev/gemini-api/docs/multimodal-live#bidigeneratecontentrealtimeinput
            await self.session.send(
                input={
                    "media_chunks": {
                        "data": base64.b64encode(chunk).decode(),
                        "mime_type": "audio/pcm",
                    }
                }
            )

            # 5.休眠0.1s
            await asyncio.sleep(0.1)

    async def _areceive_audio(self) -> None:
        """接口Gemini返回的文本并生成音频进行播放"""
        while True:
            # 1.定义变量存储websocket推送的内容
            current_response = []

            # 2.循环遍历所有内容信息
            async for response in self.session.receive():
                # 3.判断当前运行步骤
                if self.running_step == 1:
                    self.console.print("\n👨🏻‍💻处理中:", end="")
                    self.running_step += 1

                try:
                    # 4.提取parts内容
                    parts = response.server_content.model_turn.parts

                    # 5.循环遍历parts并提取内容
                    for part in parts:
                        if part.text:
                            # 6.如果输出存在文本则提取打印-代表正在处理
                            current_response.append(part.text)
                            self.console.print("-", style="blue", end="")
                except Exception:
                    pass

                try:
                    # 7.提取结束标识，并判断是否结束
                    turn_complete = response.server_content.turn_complete
                    if turn_complete and current_response:
                        text = "".join(current_response).strip()

                        # 8.检查是否是控制命令
                        if "can i have a break" in text.lower():
                            self.paused = True
                            self.console.print("\n⏸️会话已暂停。说 'OK let's continue' 继续", style="yellow")
                        elif "ok let's continue" in text.lower() and self.paused:
                            self.paused = False
                            self.console.print("\n▶️会话继续", style="green")

                        # 9.显示gemini返回的文本信息
                        self.console.print("\n👴🏼=============================================", style="yellow")
                        self.console.print(Markdown(text))

                        # 10.播放语音
                        if self.voice_client and not self.paused:
                            try:
                                def play_audio():
                                    play_text = "".join(current_response).strip()
                                    if len(text) > 0:
                                        voice_stream = self.voice_client.text_to_speech.convert_as_stream(
                                            voice_id="nPczCjzI2devNBz1zQrb",
                                            text=play_text,
                                            model_id="eleven_flash_v2_5",
                                        )
                                        play(voice_stream)

                                self.console.print("📞声音播放中...", style="yellow")
                                await asyncio.to_thread(play_audio)
                                self.console.print("📞播放完毕", style="green")
                            except Exception as e:
                                self.console.print(f"❌语音播放错误: {e}")

                        # 11.清空response
                        current_response = []
                        self.running_step = 0 if not self.paused else 2
                except Exception:
                    pass
            await asyncio.sleep(0.1)

    async def ainvoke(self) -> None:
        # 1.创建一个websocket连接会话
        async with self.client.aio.live.connect(
                model="gemini-2.0-flash-exp",  # 配置模型为gemini-2.0-flash-exp
                config={"response_modalities": ["TEXT"]},  # 配置响应格式为TEXT，语音生成部分使用其他模块完成
        ) as session:
            # 2.将当前会话赋值给session并存储
            self.session = session
            self.console.print("慕课英语口语学习助手", style="green", highlight=True)
            self.console.print("============================================", style="yellow")

            # 3.调用初始化处理器启动服务并预设内容
            await self._ainit()

            # 4.创建异步任务列表
            tasks = [
                asyncio.create_task(self._alisten_audio()),
                asyncio.create_task(self._asend_audio()),
                asyncio.create_task(self._areceive_audio()),
            ]

            await asyncio.gather(*tasks)


if __name__ == "__main__":
    spoken_assistant = GeminiSpokenAssistant(
        gemini_api_key="",
        eleven_labs_api_key="",
    )
    asyncio.run(spoken_assistant.ainvoke())
```

第四块是运行这两份代码需要的两步命令。

```bash
pip install -r requirements.txt
python "gemini_spoken_assistant.py"
```

代码在工程中的位置大致如下，这是一份可以独立运行的脚本：

```text
口语助手 Demo 项目根目录/
├── gemini_spoken_assistant.py   # 助手主类与入口
├── requirements.in               # 直接依赖清单
└── requirements.txt              # 锁定版本的依赖清单
```

`requirements.in` 里至少需要 `elevenlabs`、`google-genai`、`pyaudio` 与 `rich` 四个直接依赖。`pyaudio` 在部分系统上需要先装 PortAudio 开发库才能编译，这是安装阶段最常见的卡点。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `elevenlabs` | `ElevenLabs(api_key=...)` | 不传密钥时从环境变量读 | 客户端实例 |
| `elevenlabs.client` | `client.text_to_speech.convert_as_stream(...)` | 关键字传参，需给 `text`、`voice_id`、`model_id` | 音频流对象 |
| `elevenlabs` | `play(audio_stream)` | 阻塞调用，底层依赖系统播放器 | 播放结束返回 |
| `elevenlabs` | `stream(audio_stream)` | 把流直接播掉 | 异步完成 |
| `elevenlabs` | `save(audio_stream, path)` | 落盘为音频文件 | 文件路径 |
| ElevenLabs HTTP | `POST /v1/text-to-speech/{voice_id}/stream` | 头带 `xi-api-key`，请求体给 `text` | 音频分块流 |
| ElevenLabs HTTP | `GET /v1/voices` | 头带 `xi-api-key` | 音色列表，含 `voice_id` 与试听链接 |
| ElevenLabs HTTP | `GET /v1/models` | 头带 `xi-api-key` | 模型列表，含 `model_id` 与能力描述 |
| `google.genai` | `Client(api_key=...)` | 实时会话需要 `api_version` 为 `v1alpha` | 客户端实例 |
| `google.genai.live` | `client.aio.live.connect(...)` | 指定模型与响应模态 | 异步会话上下文 |
| `google.genai.live` | `session.send(input=..., end_of_turn=...)` | 文本直接传 `input`，媒体走 `media_chunks` | 异步无返回 |
| `google.genai.live` | `session.receive()` | 异步迭代，元素含 `server_content` | 响应迭代器 |
| `pyaudio` | `pya.open(...)` | 需给格式、声道、采样率与设备索引 | 音频流对象 |
| `asyncio` | `asyncio.to_thread(func, *args)` | 把阻塞调用放到线程池 | 协程 |
| `asyncio` | `asyncio.Queue()` | 队列默认无界 | 队列实例 |

## Demo 示例

整条链路的验证分两段：先单独验 ElevenLabs，再验完整助手。前者不需要麦克风，后者需要。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 在控制台创建 API Key 并复制 | 得到一串密钥字符 |
| 二 | 把密钥写进环境变量 | 脚本能读到非空值 |
| 三 | 用最小示例跑一次合成 | 听到一句英文测试语音 |
| 四 | 换一个音色 id 再跑 | 音色明显不同 |
| 五 | 换一个模型 id 再跑 | 音质或语速有差别 |
| 六 | 调低环境音量到阈值以下 | 录音进度条不再出现 |
| 七 | 运行完整助手脚本 | 控制台先出现初始化完成提示 |
| 八 | 说一句英语 | 屏幕先出现模型回复的 Markdown 文本 |
| 九 | 等文本输出结束 | 随后听到语音播出 |
| 十 | 说 `Can I have a break` | 提示会话已暂停，不再录音也不再播放 |
| 十一 | 说 `OK let's continue` | 提示会话继续，恢复正常流程 |

第三步到第五步是验证音色与模型是否真的生效的关键。做法很直接：只改一个 id 重跑，听觉差异必须能分辨。如果改完没变化，通常是代码里写死了 id，或者改的是配置文件但进程没重启。

第六步验证音量阈值。做法是把音量降下来看进度条是否停止。如果在安静环境下进度条依然在跳，说明阈值相对你的硬件底噪太低，需要重新标定：先打印几块原始幅值，看底噪的量级，再把阈值定在底噪的两到三倍。

第十步与第十一步验证控制指令。注意这里有个已知风险，如果模型在正常评分理由里提到 `can i have a break` 这类短语，会被误判成暂停指令。测试时如果发现莫名其妙停了，先看屏幕上的文本是不是真的包含那句话。

跑起来需要装依赖并启动脚本，这两步在下面的代码块里。执行前先把两个密钥填好，底本给的是空字符串占位，直接跑会得到鉴权失败。

## 面试可能被问到的问题

**为什么用流式合成而不是一次性拿到完整音频？**

一次性返回要求服务端合成完整段音频才响应，用户要先等一个明显空窗期；流式返回可以边合成边下发，客户端拿到第一个块就播。口语助手是问答节奏，等 1 秒和等 5 秒的体感差别很大，流式把等待压到只剩首字节延迟。

**`voice_id` 和 `model_id` 有什么区别？**

`voice_id` 决定谁在说话，也就是音色与语言；`model_id` 决定用什么引擎合成，影响音质、速度与支持的字符集。两者都来自平台的列表接口，音色列表来自 voices 接口，模型列表来自 models 接口。

**这两个 id 为什么不能直接写死在代码里？**

它们是不透明字符串，没有可读含义，写死就等于赌平台不改 id。同时不同账号能看到的音色集合可能不同，写死别的账号的 id 在自己账号下会 404。正确做法是从列表接口取，落到配置里，启动时校验。

**为什么不用 Gemini 直接输出语音，要多走一层 ElevenLabs？**

可控性与降级两点。音色可以换、语速可以调、同一段内容可以按段落配不同音色，这些模型直出做不到。降级上，文本先落地，合成失败时用户至少还能读到内容；音频直出失败就是彻底没有输出。

**JavaScript 版的 `convertAsStream` 参数顺序为什么容易错？**

它用位置参数，顺序是音色 id、文本、模型 id，Python 版是关键字传参顺序无所谓。JS 版传错顺序不报错，返回 200 并合成出完全错误的内容，只能靠听发现。

**`elevenlabs` 包里 `ElevenLabs` 与 `stream` 分别是什么？**

`ElevenLabs` 是客户端类，负责构造请求、发送、维护连接；`stream` 是消费流的辅助函数，负责把返回的音频块播出去。一个负责发，一个负责收，混用会让代码看着像但行为对不上。

**配额不足时会发生什么？**

合成请求会被平台拒绝，通常返回配额相关的错误码。防御做法是在启动时读取账户额度，或者捕获错误后提示用户升级，而不是让请求异常一路抛到协程里。

**上传给 Gemini 的音频为什么要 base64？**

实时多模态接口走的是 JSON 消息体，媒体内容用字符串字段承载，所以二进制要先做 base64 编码再放进 `media_chunks` 的 `data` 字段。代价是体积膨胀约三分之一，换来的是不需要处理二进制分帧与边界。

**`mime_type` 写成 `audio/pcm` 而不是 `audio/wav` 会怎样？**

对端会按裸 PCM 解释数据，即没有文件头的裸采样点。如果误写成 `audio/wav`，对端会去找 RIFF 头，找不到就会解析失败或者解出噪声。这两者只差一个文件头，填错的表现是乱码或者完全没反应。

**采集和发送之间为什么要加队列，队列满了怎么办？**

直接采集直接发送看起来更简单，但上行发送耗时会加进采集周期。网络抖动时读麦克风的节奏被拖慢，直接丢帧。加队列之后，采集只管往队列里放，发送只管从队列里取，网络抖动被挡在采集之外。至于队列满了怎么办，这一版没做处理，队列默认无界；生产环境应该设上限并在满时丢弃最旧的块，因为堆积的代价是延迟越滚越大，实时交互里堆积比丢帧更糟。

**为什么采集和播放都要用 `asyncio.to_thread`？**

`stream.read` 与 `play` 都是阻塞调用。直接在协程里调会卡住事件循环，导致另外两个协程全部停摆，表现是用户说话丢帧、回复延迟。`to_thread` 把阻塞部分丢到线程池，协程在那一步让出控制权。

**音量阈值 200 是怎么来的？**

它是 16 位有符号整型下的平均绝对幅值，满量程是 32768，200 大约是千分之六。它是一个经验值，依赖具体的麦克风与底噪，正式使用前应该先采集一段环境静音看实际幅值量级再定。

**`running_step` 的 0、1、2 分别表示什么，为什么大于 1 就丢弃数据？**

0 空闲，1 录音中，2 处理中。大于 1 表示上一轮还没处理完，这时候采集到的是用户抢话或环境噪声，丢弃比排队更好，因为排队会让延迟越滚越大。代价是用户连续快速说话会丢句。

**暂停是怎么实现的，为什么暂停期间采集不停止？**

暂停靠一个布尔标志，同时控制采集、发送与播放三处，保证状态一致。采集协程不能停止，因为停止后麦克风不再读取，缓冲区会累积陈旧数据，恢复时会把暂停期间的噪声一次性送上去。正确做法是继续读取但丢弃。

**这段代码里最危险的一个写法是什么？**

多处 `except Exception: pass` 把异常全部吞掉。它保证了实时会话里的心跳消息不会打断流程，但也让真正的错误消失了，排查时只能靠打印。至少要保留关键路径的异常并打印出来。

**脚本能直接跑起来吗？**

不能。构造函数里的两个密钥是空字符串占位，运行时一定鉴权失败；还需要装 `ffplay` 或 `afplay` 之类的播放依赖，以及可用的麦克风设备。填好密钥、装好依赖、在有录音设备的机器上才能跑通。

**除了 ElevenLabs 还有哪些可选方案？**

腾讯云和阿里云的文本转语音服务，以及开源自部署。选型时主要看三点：音色自然度、首字节延迟、计费方式。这个架构里音色与模型 id 已经抽成配置项，换供应商的改动面可以收敛在一处。

## 参考文档

- [ElevenLabs 快速开始](https://docs.elevenlabs.io/docs/quickstart)：SDK 安装、客户端初始化与密钥配置的官方写法，对应「SDK 接入与流式输出」与「账号密钥与额度」两节
- [ElevenLabs 文本转语音接口](https://docs.elevenlabs.io/api-reference/text-to-speech/convert)：流式端点、请求参数与输出格式，对应「直连 HTTP 端点与参数来源」一节
- [Gemini 实时多模态会话](https://ai.google.dev/gemini-api/docs/multimodal-live)：音频上行与回合结束标记的规范说明，对应「接入位置与通道划分」与「完整实现的关键细节」两节

## 总结

本讲把口语学习助手缺失的语音输出链路补齐，要点如下。

- **平台能力要看清边界**：本项目只用 TTS 与流式输出，音效生成与声音克隆都不在链路里；音色自然度与语气是选型时真正要看的指标。
- **密钥与额度是工程纪律**：密钥从环境变量读，缺失就在启动阶段报错；免费额度有限，合成前只念最终文本。
- **流式是延迟的关键**：选 `convert_as_stream` 而不是一次性返回，把等待压缩到首字节延迟；`voice_id` 与 `model_id` 都来自列表接口，必须配置化。
- **通道划分要清晰**：上行是 PCM 到 Gemini Live 做发音评估，下行是文本到 ElevenLabs 做语音输出，中间靠文本层解耦。
- **完整实现里最该记住的三点**：设备读取与播放都是阻塞调用，必须用 `to_thread` 让出事件循环；采集与发送之间要用队列隔开；`running_step` 与 `paused` 两个标志量承担了全部并发控制。
- **音频参数可以算出来**：512 帧除以 16000 赫兹等于 32 毫秒，这是采集侧的延迟下界；音量阈值 200 是满量程的千分之六，依赖硬件底噪。
- **已知缺陷要提前知道**：子串匹配的控制指令会误判，`except Exception: pass` 会吞掉真正的错误，队列无界在长时间运行下有内存风险。

相关度：100%。是否需要继续：否。代码是否可运行：否。
