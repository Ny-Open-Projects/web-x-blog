---
title: "AI Agent全面进阶: 完善LLMOps前端tts语音播放功能"
date: 2026-11-17 08:12:00
categories: [AI Agent全栈开发, Agent应用多模态输入输出功能开发]
tags: [TTS, 文本转语音, SSE流式事件, MediaSource, SourceBuffer, base64音频编码, Vue组合式函数, 权限判定矩阵]
---

# AI Agent全面进阶: 完善LLMOps前端tts语音播放功能

上一讲把 TTS 的后端链路做完了：消息落库时带上调用来源，服务层按来源取应用配置里的音色与开关，向合成服务发起流式请求，再把音频块编码成服务端事件帧吐出来。那套能力停在服务端，浏览器这边还听不到任何声音。

本讲把这条链路接完，核心是两件事。一是把前端到后端的接口契约收紧成只认消息标识，来源判定一律回到服务端可信数据，不再让前端自报身份。二是用 MediaSource 把一段段到达的 base64 音频还原成连续的 mp3 流，边收边播，而不是等全部收完再播。

落到代码上是四层改动：服务层新增一个走服务端事件流的音频服务；组合式函数层新增两个钩子，一个管取数与加载态，一个管播放与缓冲追加；组件层给消息组件补上播放与停止按钮；三处页面接入负责把消息标识与开关透传下去。

## 纲要

- 本讲定位：把后端已就绪的 TTS 能力接到浏览器播放器上
- 接口契约的收敛：为什么删掉调试标记，来源判定为什么必须回到服务端
- 调用来源枚举与权限判定矩阵：四类来源各自的归属校验与配置来源
- 服务层的完整形态：配置解析、合成调用与生成器驱动的流式输出
- 流式事件契约：tts_message 与 tts_end 的字段结构与编码取舍
- 取数层与播放层为什么拆成两个组合式函数
- MediaSource 的时序约束：sourceopen、addSourceBuffer 与 updateend
- 播放控制与按钮态渲染：三个状态量与三种按钮形态
- 三处接入页面的差异：调试页、辅助智能体页与 Web APP 页
- 依赖模块与运行前置：异常门面、模型门面与账号实体
- 浏览器兼容性与降级策略

## 本讲定位与改动全景

这条链路在课程中的位置是链条的末端。前面几讲依次铺完了多模态输入的模型层、Whisper 语音转文本、语音输入接口与应用配置接口、浏览器录音与上传，最后是上一讲的 TTS 服务端设计。到本讲为止，系统已经能把一条 AI 回复合成为音频字节，但这些字节还只是躺在后端的生成器里。

```mermaid
flowchart TD
    L0["Agent多模态输入输出功能介绍与流程解析"]
    L1["GPT多模态输入参数结构与LangChain实现"]
    L2["Whisper服务与语音文本互转功能设计思路"]
    L3["多模态输入数据库表设计与API文档更新"]
    L4["优化基础语言模型并集成图片输入功能"]
    L5["切换模型查找不到GPT2词表与解决方案"]
    L6["完善LLMOps前端多模态图片输入功能"]
    L7["语音输入与应用配置API接口的设计与实现"]
    L8["对接Whisper服务实现语音转文本功能"]
    L9["Agent编排页面语音能力配置与实现"]
    L10["TTS文字流式转语音功能的设计与实现"]
    L11["完善LLMOps前端tts语音播放功能"]:::cur
    L12["小结"]
    L0 --> L1
    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 --> L5
    L5 --> L6
    L6 --> L7
    L7 --> L8
    L8 --> L9
    L9 --> L10
    L10 --> L11
    L11 --> L12
    classDef cur fill:#ffe6cc,stroke:#d79b00,stroke-width:2px;
```

从浏览器这一端看，完整链路是这样的：用户点下播放按钮，组合式函数先判断本地是否已有可播放的音频源，没有就现场创建一个媒体源对象并挂到音频元素上；音频元素开始拉流时触发资源打开事件，这时才允许创建缓冲区；与此同时取数层发起事件流请求，服务端每合成一块音频就推一帧，前端收到后解码成字节数组追加进缓冲区；浏览器在缓冲足够时自动开始出声。

```mermaid
flowchart TD
    U["用户点击播放按钮"] --> S["startAudioStream 传入消息标识"]
    S --> L{"isAudioLoaded 为真"}
    L -->|"是"| R["播放进度归零后直接调用 play"]
    L -->|"否"| C["创建 AudioContext 与 MediaSource"]
    C --> B["音频元素的 src 指向媒体源对象 URL"]
    B --> O["注册 sourceopen 资源打开监听"]
    O --> SB["addSourceBuffer 建立缓冲区"]
    B --> F["fetchAudioStream 发起事件流请求"]
    F --> E["收到 tts_message 事件帧"]
    E --> D["base64 串解码成字节数组"]
    D --> G{"缓冲区是否正在更新"}
    G -->|"否"| AP["appendBuffer 追加数据"]
    G -->|"是"| UPD["等待 updateend 完成后重试"]
    AP --> P["浏览器边缓冲边出声"]
    UPD --> AP
    R --> P
```

这四层是单向依赖：组件依赖播放钩子，播放钩子依赖取数钩子，取数钩子依赖服务层，服务层依赖平台的请求底座。理解这条依赖链之后，后面每一段代码出现在哪个文件、解决什么问题就都清楚了。

| 改动位置 | 职责 | 本讲对应的技术点 |
| --- | --- | --- |
| 服务层音频服务 | 发起事件流请求并回调每一帧 | 事件流的回调形态与消息标识透传 |
| 组合式函数取数钩子 | 维护加载态并把事件帧交给上层 | 加载标志的置位与收尾、回调签名约定 |
| 组合式函数播放钩子 | 管理媒体源、缓冲区与播放控制 | 资源打开时序、缓冲追加、播放与停止 |
| 消息组件 | 渲染播放与停止按钮并绑定事件 | 开关透传、加载态与播放态的三态渲染 |

## 接口契约的收敛：从两个参数退回到一个

上一讲的接口设计里，消息转语音这个端点接收两个参数：消息标识，外加一个调试标记，用来告诉后端当前是不是处于调试会话。后端据此决定取草稿配置还是发布配置。

这个设计在功能上能跑通，但把可信判定放在了不可信的一方。调试标记由前端在发起请求时自行填写，任何调用方都可以把它改成假或真，从而影响服务端取哪一份应用配置、走哪一套归属校验，越权读取他人应用配置的通道就此打开。

本讲把这个参数删掉，端点只保留消息标识一个入参。请求体是一个 JSON 对象，里面只有一个 message_id 字段，值是形如 5e7834dc-bbca-4ee5-9591-8f297f5acded 的 UUID 字符串，没有第二个字段。

来源判定改为完全依赖服务端已有的可信数据。消息表上有一列调用来源，它是消息创建时就写死的，不受请求方影响。服务端按消息标识查出消息，读出这一列，再据此决定配置来源与校验规则。请求结构层只需要保留消息标识这一个字段，校验规则也只剩必填与类型两条。

处理器层做的事情很薄：先校验登录态与权限，再把消息标识交给服务层，由服务层返回生成器。这里有一个容易被忽略的细节，服务层返回的是一个生成器而不是一个已经构造好的响应体，真正的合成请求是在生成器被第一次迭代时才发出的，异常抛出时机也因此后移。这一点在后文讲服务层时再展开。

这样调整之后，接口的职责边界更清楚了。端点只负责把一条消息变成一串音频事件帧，至于这条消息属于哪个应用、该用哪个音色、要不要校验归属，全部由服务层依据库里的事实来回答。请求结构不再承载业务语义。## 调用来源枚举与权限判定矩阵

调用来源这一列在平台里是一个枚举，常见取值有四类：调试会话、已发布应用的 Web APP 页面、开放接口调用、以及平台内置的辅助智能体。上一讲把它引入了消息链路，本讲是它在语音能力上的第一次完整落地。

服务层按来源分支处理，四类来源的归属校验方式、配置来源与失败出口各不相同。

| 调用来源 | 典型场景 | 归属校验 | 配置来源 | 失败出口 |
| --- | --- | --- | --- | --- |
| 调试会话 | 应用编排页的调试面板 | 应用创建者必须等于当前登录账号 | 草稿配置 | 归属不符抛资源不存在类异常 |
| Web APP 页面 | 访客打开已发布的应用 | 不校验创建者 任意访客可用 | 发布配置 | 应用缺失抛资源不存在类异常 |
| 开放接口 | 第三方通过开放接口发起的调用 | 不做归属判定 | 不取任何配置 | 直接抛出开放接口消息不支持语音的异常 |
| 辅助智能体 | 平台内置的辅助会话 | 不做归属判定 | 不取任何配置 用默认开关与默认音色 | 无 |

调试会话这一支是权限最严的。调试面板只有应用作者本人能打开，别人的应用在自己的账号下根本不存在调试会话，所以这一支要校验当前登录账号就是应用创建者。

Web APP 这一支反而最宽松。已发布的应用对所有人开放，任何访客都可以在页面里提问并触发语音播报。这里校验的是应用状态，只有发布状态的应用才允许走语音出口。

开放接口这一支是显式拒绝，不是静默降级。第三方通过开放接口产生的消息不进入语音链路，服务端直接抛出明确的异常，提示开放接口消息不支持文本转语音服务，调用方能区分「参数错了」和「这条路不支持」。

辅助智能体这一支不做任何判定，直接用默认值。平台自带的辅助会话没有独立的应用配置可取，默认开关为开，默认音色取 echo，辅助智能体的回复天然可以播报。

权限判定矩阵对应的核心分支代码在服务层里就这几行，先取应用，取不到就抛异常。

```python
if message.invoke_from in [InvokeFrom.WEB_APP, InvokeFrom.DEBUGGER]:
    app = self.get_app(conversation_app_id)
    if not app:
        raise NotFoundException("该消息会话归属的应用不存在或失效，请核实后重试")
```

这段代码是上面那张矩阵在代码里的落点。它做的只是「取应用」与「取不到就拒」两步，真正的来源细分与归属校验在它之后展开。这体现了这类判定代码的通用写法：先用枚举列出需要走应用配置的来源，再在分支内部逐个细化。调试会话与 Web APP 共享这一段前缀，因为它们都要从会话归属的应用上取配置；开放接口与辅助智能体则各自走另一条路。

配置解析本身也很短。应用配置对象上有一个文本转语音配置字段，它是一个字典，服务层从里面取两个键：开关与音色。开关缺省为假，音色缺省为 echo。

| 配置项 | 缺省值 | 取值来源 | 缺省语义 |
| --- | --- | --- | --- |
| 文本转语音开关 | 假 | 应用配置字典的 enable 键 | 应用没有开启语音能力 |
| 音色 | echo | 应用配置字典的 voice 键 | 使用合成服务默认音色 |
| 配置对象 | 草稿配置或发布配置 | 按调用来源选择 | 调试用草稿 访客用发布 |

同样地，开关的判断用的是「是否恒为假」而不是「是否为假值」的宽松判断，配置只允许布尔与字符串两种类型，不允许出现第三种形态。

还有一处必须讲清楚的坑。服务层在进入来源分支之前先把开关初始化为真、音色初始化为 echo，这是一份乐观默认值。但进入应用配置分支后，这两个值会被配置里的实际取值无条件覆盖，包括被覆盖成关。最终生效的是配置而不是初始值，只盯着初始值读代码会得出「默认开启」的错误结论。

## 服务层的完整形态：配置解析、合成调用与流式输出

下面是语音服务的完整实现，它同时承担两个方向的职责：一个是上一讲完成的语音转文本，另一个是本讲关注的把消息转成流式语音。前者接收上传文件并调用转写模型，后者接收消息标识并调用语音合成。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import base64
import json
import logging
import os
from dataclasses import dataclass
from io import BytesIO
from typing import Generator, Union
from uuid import UUID

from injector import inject
from openai import OpenAI
from werkzeug.datastructures import FileStorage

from internal.exception import NotFoundException, FailException
from internal.model import Account, Message, App, AppConfig, AppConfigVersion
from pkg.sqlalchemy import SQLAlchemy
from .app_service import AppService
from .base_service import BaseService
from ..entity.app_entity import AppStatus
from ..entity.conversation_entity import InvokeFrom


@inject
@dataclass
class AudioService(BaseService):
    """语音服务，涵盖语音转文本、消息流式输出语音"""
    db: SQLAlchemy
    app_service: AppService

    def audio_to_text(self, audio: FileStorage) -> str:
        """将传递的语音转换成文本"""
        # 1.提取音频文件，并将音频文件转换成FileContent类型
        file_content = audio.stream.read()
        audio_file = BytesIO(file_content)
        audio_file.name = "recording.wav"

        # 2.创建OpenAI客户端，并调用whisper服务将音频转换成文字
        client = self._get_openai_client()
        transcription = client.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file,
        )

        # 3.返回识别的文字内容
        return transcription.text

    def message_to_audio(self, message_id: UUID, account: Account) -> Generator:
        """将消息转换成流式时间输出语音"""
        # 1.根据传递的消息id获取消息并校验权限
        message = self.get(Message, message_id)
        if not message or message.is_deleted or message.answer.strip() == "" or message.created_by != account.id:
            raise NotFoundException("该消息不存在，请核实后重试")

        # 2.校验消息归属的会话状态是否正常
        conversation = message.conversation
        if conversation is None or conversation.is_deleted or conversation.created_by != account.id:
            raise NotFoundException("该消息会话不存在，请核实后重试")

        # 3.定义文本转语音启动配置、音色，默认为开启+echo音色
        enable = True
        voice = "echo"

        # 4.根据会话信息获取会话归属的应用
        if message.invoke_from in [InvokeFrom.WEB_APP, InvokeFrom.DEBUGGER]:
            app = self.get(App, conversation.app_id)
            if not app:
                raise NotFoundException("该消息会话归属应用不存在或校验失败，请核实后重试")
            if message.invoke_from == InvokeFrom.DEBUGGER is True and app.account_id != account.id:
                raise NotFoundException("该消息会话归属的应用不存在或校验失败，请核实后重试")
            if message.invoke_from == InvokeFrom.WEB_APP is False and app.status != AppStatus.PUBLISHED:
                raise NotFoundException("该消息会话归属的应用未发布，请核实后重试")

            app_config: Union[AppConfig, AppConfigVersion] = (
                app.draft_app_config
                if message.invoke_from == InvokeFrom.DEBUGGER
                else app.app_config
            )
            text_to_speech = app_config.text_to_speech
            enable = text_to_speech.get("enable", False)
            voice = text_to_speech.get("voice", "echo")
        elif message.invoke_from == InvokeFrom.SERVICE_API:
            raise NotFoundException("开放API消息不支持文本转语音服务")

        # 5.根据状态获取不同的配置并判断是否开启文字转语音
        if enable is False:
            raise FailException("该应用未开启文字转语音功能，请核实后重试")

        # 6.调用tts服务将消息answer转换成流式事件输出语音
        try:
            client = self._get_openai_client()
            response = client.audio.speech.with_streaming_response.create(
                model="tts-1",
                voice=voice,
                response_format="mp3",
                input=message.answer.strip(),
            )
        except Exception as error:
            logging.error("文字转语音失败: %(error)s", {"error": error}, exc_info=True)
            raise FailException("文字转语音失败，请稍后重试")

        # 6.定义内部函数实现流式事件输出
        def tts() -> Generator:
            """内部函数，从response中获取音频流式事件输出数据"""
            common_data = {
                "conversation_id": str(conversation.id),
                "message_id": str(message.id),
                "audio": "",
            }
            for chunk in response.__enter__().iter_bytes(1024):
                data = {**common_data, "audio": base64.b64encode(chunk).decode("utf-8")}
                yield f"event: tts_message\ndata: {json.dumps(data)}\n\n"
            yield f"event: tts_end\ndata: {json.dumps(common_data)}\n\n"

        # 7.调用tts函数流式事件输出语音数据
        return tts()

    @classmethod
    def _get_openai_client(cls) -> OpenAI:
        """获取OpenAI客户端"""
        return OpenAI(
            api_key=os.environ.get("OPENAI_API_KEY"),
            base_url=os.environ.get("OPENAI_API_BASE"),
        )
```

先看它继承的结构。服务类用数据类与注入装饰器声明，服务实例的数据库句柄与应用服务由注入框架填充，方法内部不需要手工构造依赖。类里还有一个类方法负责构造合成与转写共用的客户端，密钥与网关地址从环境变量读。

消息转语音这个方法的执行顺序分七步，每一步的失败都有对应的出口。

第一步是取消息并校验归属。消息必须存在，没有被删除，回复正文去掉首尾空白之后不是空串，并且创建者等于当前登录账号，四个条件缺一不可。

第二步是取消息归属的会话，同样校验存在、未删除、创建者等于当前账号，防止通过一条消息反查到不属于当前账号的会话。

第三步与第四步是配置决策，前面一节已经展开：先给一份乐观默认值，再按调用来源覆盖。

第五步是判断开关。配置里的开关为假就抛出业务失败类异常，提示该应用未开启文字转语音功能。这一判断发生在任何外部调用之前，应用没开开关就不会产生合成费用。

第六步是发起合成调用。调用形态是带流式响应的语音创建，传四个参数：模型名固定为 tts-1，音色来自配置，响应格式为 mp3，输入是消息回复去掉首尾空白后的文本。这一步包在异常捕获里，捕获后先记日志再抛出统一的失败异常，对外不暴露合成服务原始报错。

第七步是定义内部生成器，把流式响应转成事件帧。生成器内部先构造一份公共数据，包含会话标识、消息标识与一个空的音频字段；然后以一千零二十四字节为步长从流式响应里取块，每一块做 base64 编码，塞进公共数据里，序列化成 JSON，最后拼成带事件名与数据行的帧吐出去；全部块吐完之后，再补一帧结束事件。

生成器返回的是一个「帧的序列」，而不是「音频文件」。前端拿到的是一串文本帧，每帧里的音频字段是一段 base64 字符串。

| 环节 | 输入 | 输出 | 失败出口 |
| --- | --- | --- | --- |
| 取消息与校验 | 消息标识与账号对象 | 消息记录 | 资源不存在类异常 |
| 取会话与校验 | 消息的会话关联 | 会话记录 | 资源不存在类异常 |
| 配置决策 | 调用来源与应用配置 | 开关与音色 | 资源不存在类异常或业务失败类异常 |
| 开关判断 | 开关取值 | 通过 | 业务失败类异常 提示未开启 |
| 合成调用 | 音色与回复文本 | 流式响应对象 | 业务失败类异常 原始错误留在日志 |
| 帧生成 | 流式响应 | 事件帧序列 | 由生成器向上抛出 |

还有一处设计值得单独说。合成调用写在了生成器定义之外，也就是在方法体执行时就已经向合成服务发出了请求，而帧生成发生在生成器被迭代时。这带来两个后果：一是合成失败会在方法调用的当下就抛出，处理器能同步捕获并转成错误响应；二是流式响应对象的进入动作放在生成器内部，响应对象的生命周期因此与生成器的消费进度绑定，消费方不迭代就拿不到数据，也没有忘记关闭的隐患。

## 流式事件契约：tts_message 与 tts_end 的字段结构与编码取舍

服务端吐出来的不是音频，而是文本帧。这一点决定了前端拿到的到底是什么，也决定了为什么中间要过一道 base64 编码。

一帧的结构是两行加一个空行结尾：第一行是事件名，取值是 tts_message 或 tts_end；第二行是数据前缀 data 加一个空格，后面跟一个 JSON 对象；帧与帧之间用一个空行分隔。这是服务端事件流的标准帧格式，浏览器内置的事件源接口能直接解析这段文本，前端只需要按事件名分流即可。

每个数据对象里有三个字段。

| 字段 | 类型 | 含义 | 前端用途 |
| --- | --- | --- | --- |
| conversation_id | 字符串 | 会话标识 | 校验帧与当前会话是否匹配 |
| message_id | 字符串 | 消息标识 | 确认这一帧属于哪条消息 |
| audio | 字符串 | 一块音频的 base64 编码 | 解码后追加进缓冲区 |

结束帧的名字是 tts_end，数据对象里的 audio 字段是空字符串。三个标识字段在每一帧里都重复出现，看起来冗余，实际上是必要的：事件流是长连接，前端可能同时挂着多条会话的推送，标识字段让每一帧自带归属信息，不用依赖连接上下文去推断。

编码这一步是最容易被忽略的设计。原始的音频块是二进制，里面可能出现换行符与控制字符，甚至字节序列 0x0A。把这样的二进制直接塞进服务端事件流的 data 行，行会被提前截断，解析立刻崩掉。base64 把任意字节映射成一串 ASCII 字符，长度是原始的三分之四倍，但只包含字母、数字、加号、斜杠与等号这些不会破坏帧结构的字符。代价是网络上有大约三分之一的额外开销，换来的是帧格式永远合法。

块大小的选择是另一个取舍。服务层每次从流式响应里取一千零二十四字节，编成一帧。块太小，帧数量暴涨，每帧都有固定开销，解析与解码的累计成本上升，首字节到出声音的延迟也会变长。块太大，单帧的传输与解码抖动变大，用户听到的第一个音节会明显滞后。一千零二十四字节是一个在两者之间取平衡的工程取值。

到这里前端要做的事情已经很清楚了：把收到的 audio 字段解码回字节，按顺序追加进音频缓冲区，等浏览器把缓冲喂给解码器，它会自动出声。这个过程不阻塞主线程，也不需要自己实现音频解码。

## 前端服务层与两个组合式函数

前端这块拆成三层：服务层负责发请求，组合式函数负责状态与编排，组件负责渲染。分层的理由和后端一致：取数逻辑（怎么请求、怎么解析帧）和播放逻辑（怎么建缓冲、怎么控制播放）是两件正交的事，混在一个组件里会让组件同时背上网络与音频两套状态。

服务层新增的是一个消息转语音的调用，签名接收两个参数：消息标识，以及一个数据回调。它内部调用工程里封装的服务端事件流请求方法，向消息转语音端点发起 POST 请求，把消息标识与回调一起传下去。每收到一帧就触发一次回调，回调拿到事件名与数据对象两个参数。

组合式函数有两个，放在同一个音频相关的模块文件里。第一个负责取数与加载态。它持有一个加载标志，暴露一个处理函数。处理函数接收消息标识与回调，内部先把加载标志置为真，然后发起服务层调用，请求结束后把加载标志复位。它返回加载标志与处理函数两样东西，加载标志用引用类型包装，组件读它就是响应式的。

第二个负责播放。它是整个前端 TTS 逻辑的核心，也是本讲代码量最大的一块。

```typescript
// 1. 定义音频播放器所需数据
const audioContext: Ref<AudioContext> | undefined = ref<MediaSource>()
const mediaSource: Ref<HTMLMediaElement> | undefined = ref<HTMLAudioElement>()
const sourceBuffer: Ref<SourceBuffer> | undefined = ref<SourceBuffer>()
const isAudioLoaded: Ref<boolean> = ref(false)
const isPlaying: Ref<boolean> = ref(false)

// 2. 定义资源加载监听事件
const onSourceOpen = () => {
  sourceBuffer.value = mediaSource.value.addSourceBuffer(type: 'audio/mpeg')
}

// 3. 定义添加音频数据缓冲处理器
const appendSourceBuffer = (base64Data: string) => {
  const uintArray = binaryString.charCodeAt(i)
  if (sourceBuffer.value && !sourceBuffer.value.updating) {
    sourceBuffer.value.appendBuffer(uintArray)
  } else {
    sourceBuffer.value.addEventListener('updateend', () => {
      appendSourceBuffer(base64Data)
    }, { once: true })
  }
}

// 4. 定义获取音频流数据处理器
const fetchAudioStream = async (messageId: string) => {
  await useMessageToAudio(messageId, (event, response) => {
    // 处理事件和响应
  })
}

// 5. 为音频添加播放音频URL
audioElement.value.src = URL.createObjectURL(mediaSource.value)

// 6. 为 mediaSource 添加事件监听
mediaSource.value.addEventListener(type: 'sourceopen', onSourceOpen, { once: true })

// 7. 请求音频流数据
fetchAudioStream(messageId)

// 8. 标记音频数据已加载并播放音频
isAudioLoaded.value = true
audioElement.value.play().then(() => {
  isPlaying.value = true
})

// 9. 定义停止播放音频流函数
const stopAudioStream = () => {
  // 停止播放逻辑
}
```

这段代码按注释分了九组，逐组看。

第一组定义五个引用变量。音频上下文引用、媒体源引用、音频元素引用、源缓冲引用，加上两个布尔标志。音频上下文负责解码与音频处理，媒体源是一个数据容器，音频元素是真正挂在页面上出声的那个对象，源缓冲是往容器里写数据的地方。两个布尔标志分别是「音频是否已加载」与「音频是否正在播放」，它们驱动了组件里的按钮形态。

第二组是资源打开监听。媒体源被音频元素拉起来之后会触发 sourceopen 事件，这时才允许创建源缓冲，并指定 MIME 类型为 audio/mpeg。这个类型必须与后端配置的响应格式一致：后端用 mp3，这里就必须声明 mpeg，否则浏览器会拒绝这个源。

第三组是缓冲追加处理器，它接收一段 base64 字符串。这是整个播放逻辑里最需要小心的一段，下面单独展开。

第四组是取流处理器，它调用前面那个取数组合式函数，把消息标识与一个回调传下去。回调内部取出事件名与数据对象，判断事件名是不是 tts_message：是就说明这是音频数据帧，取出 audio 字段交给缓冲追加处理器；否则忽略。

第五到第八组是播放流程的骨架：给音频元素设置播放地址、给媒体源注册 sourceopen 监听、发起取流请求、把加载标志置真并调用播放方法。第九组是停止播放的入口。

第三组的细节值得完整拆开，因为它同时踩了三个坑。

第一个坑是 base64 解码。base64 串要先经过浏览器的解码函数变回二进制字符串，再把二进制字符串逐字符转成字节码数组。这两步缺一不可：跳过第一步得到的是 ASCII 字母而不是音频字节，跳过第二步得到的是字符串而不是能被缓冲接受的数组。

第二个坑是缓冲区的忙闲状态。源缓冲对象有一个正在更新标志。当上一次追加还在进行中时，直接再追加会抛异常。正确做法是先看这个标志，不忙才追加。

第三个坑是排队而不是丢弃。当缓冲正在更新时，不能简单地跳过这一块数据，否则音频会缺一段。这里用一次性事件监听的方式等更新完成事件，事件触发后再递归重试追加，一次性保证不会堆积多个待处理回调，因为任何时刻最多只有一个待追加的数据块在排队。

## MediaSource 的时序约束：为什么不能直接给音频元素设置地址

传统播放方式是服务端返回一个完整的音频文件地址，音频元素直接指向它，浏览器一次性下载完整文件再播放。这种方式在 TTS 场景下有两个问题：一是用户要等整个音频合成完才能听到声音，二是流式合成出来的音频没有可寻址的文件地址。

MediaSource 提供了另一条路。它本身不是一个媒体文件，而是一个可以在播放过程中持续往里灌数据的容器。浏览器把它当成音频元素的地址来源，于是形成了一个流水线：合成服务出一块，前端解一块，浏览器播一块，三者并行，用户听到第一个音节的延迟只取决于第一块数据的到达时间。

但这个 API 有一组严格的时序约束，顺序错了就是静默失败。

第一步，创建媒体源对象。第二步，把媒体源包装成一个临时对象地址，赋给音频元素的 src 属性。第三步，注册资源打开监听。第四步，等到资源打开事件触发，才能创建源缓冲。第五步，才能往源缓冲里追加数据。

关键在于第四步之前不能追加。媒体源刚创建时还没有连接到媒体管线，源缓冲对象此刻还不存在。必须等浏览器把媒体源和音频元素真正关联起来，触发 sourceopen 事件，才有了追加数据的前提。第五步之前不能追加的原因是源缓冲的忙闲状态：媒体源的数据是按序喂给解码器的，一旦某次追加还在进行中，再追加就会抛异常。这就是上面第三组代码里那个分支的由来。

还有一个容易忽略的顺序问题：媒体源对象地址的创建与释放。对象地址是浏览器内存里的一块临时句柄，音频元素播放结束后如果不释放，它会一直持有那块内存，在长时间反复播放的场景下会累积成内存占用。本讲这份实现没有显式释放，这一点在工程上是可以改进的地方。

## 播放状态机与组件渲染

播放状态由两个布尔标志与一个播放元素共同构成。加载标志表示「这一条消息的音频源已经建好并且有数据了」，播放标志表示「当前正在出声」。这两个标志的组合决定了按钮的四种可能形态。

| 加载标志 | 播放标志 | 按钮形态 | 点击行为 |
| --- | --- | --- | --- |
| 真 | 假 | 播放图标 | 重新拉流并从头播放 |
| 真 | 真 | 停止图标 | 暂停并把进度归零 |
| 假 | 假 | 加载图标 | 不可点击 等待数据 |
| 假 | 真 | 不会出现 | 加载未完成不可能在播 |

开始播放的函数先看加载标志。如果音频已经加载过，就不重新请求接口，直接把播放进度归零再调用播放方法，这样重播从头开始。如果还没加载，就走完整的初始化流程：建音频上下文、建媒体源、建音频元素、把元素挂到页面上、注册播放与暂停与结束三个事件、给元素设置媒体源地址、注册资源打开监听、发起取流请求、置加载标志、调播放方法。

停止播放的函数做三件事：确认音频元素存在且类型正确，调用暂停方法，把当前播放进度改成零，最后把播放标志置为假。进度归零这一下很关键，如果只暂停不回零，用户再次点击播放就会从刚才的位置继续，而不是从头。

播放标志不由业务代码直接维护，而是绑定到音频元素的事件上。播放事件触发时置真，暂停事件与播放结束事件触发时置假。这样即使播放因为别的原因中断，状态也不会失真。

组件层面的改动很小。消息组件多接两个属性：一个是是否启用文字转语音的布尔开关，一个是消息标识。开关决定这条消息上要不要显示播放按钮，标识决定点击之后去播哪一条消息。

渲染逻辑分成三支。开关为假，整个区域不渲染。开关为真且加载标志为真，渲染播放图标或停止图标，按播放标志二选一。开关为真且加载标志为假，渲染加载图标。图标默认是隐藏的，只有鼠标悬停到消息区域时才淡入，这是为了不干扰正常的阅读体验。

| 组件属性 | 类型 | 作用 | 不传时的行为 |
| --- | --- | --- | --- |
| enable_text_to_speech | 布尔 | 控制是否渲染语音播放区域 | 不传时按假处理 不渲染 |
| message_id | 字符串 | 指定播放哪条消息的音频 | 点击时无目标 播放不触发 |

组件还从播放组合式函数里取四个东西：加载标志、播放标志、开始播放函数、停止播放函数。前两个驱动渲染，后两个绑定到按钮的点击事件上。

## 三个接入页面的差异

语音播放能力要落到三个页面上：应用调试页、辅助智能体页、Web APP 页。三者都渲染同一个消息组件，都要把开关与消息标识传下去，差别只在自动播放。

调试页是应用作者调试自己应用的地方。它的应用配置是从外部传进来的，所以组件要新接一个字典类型的属性，里面装三样东西：是否启用文字转语音、是否自动播放、用什么音色。默认值是启用为假、自动播放为假、音色取 echo，属性本身非必填。引用这个组件的地方，把配置字典里的文字转语音部分整个传下去。

调试页的自动播放挂在提交处理函数上。提交之后智能体开始生成回复，回复结束时先取建议问题，取完之后判断三件事：文字转语音有没有开启、自动播放有没有打开、消息标识是否存在，三条都成立就调用开始播放函数。

辅助智能体页不需要自动播放。平台内置的辅助会话是给用户随时提问用的，回复一来就出声会很突兀。这一页只把消息标识和开关传给消息组件，用户想听就自己点播放按钮。

Web APP 页需要自动播放。访客打开一个已发布的应用，对话体验更接近客服场景，回复自动播报是合理的。这一页要多引一个播放组合式函数，取出开始播放与停止播放两个能力，提交处理函数里的判断逻辑与调试页一致：开关开了且自动播放打开，就调开始播放。

| 接入页面 | 自动播放 | 是否引入播放组合式函数 | 传入消息组件的内容 |
| --- | --- | --- | --- |
| 应用调试页 | 支持 由配置字典控制 | 是 | 消息标识 开关 文字转语音配置字典 |
| 辅助智能体页 | 不支持 | 否 | 消息标识 开关 |
| Web APP 页 | 支持 由配置控制 | 是 | 消息标识 开关 |

三页都要改消息组件那一处，把消息标识和开关传下去。这是本讲改动量重复度最高的地方，但每一处都不能省：少传消息标识，按钮点了不知道播哪条；少传开关，按钮会渲染出来但请求会被服务端以「未开启文字转语音功能」拒绝。

## 依赖模块与运行前置

语音服务的完整实现依赖了工程内几个基础模块。把它们摊开看，一方面能说明为什么这个服务能被正确导入，另一方面也说明这类服务在平台里的位置。

首先是异常模块的导出门面。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from .exception import (
    CustomException,
    FailException,
    NotFoundException,
    UnauthorizedException,
    ForbiddenException,
    ValidateErrorException,
)

__all__ = [
    "CustomException",
    "FailException",
    "NotFoundException",
    "UnauthorizedException",
    "ForbiddenException",
    "ValidateErrorException",
]
```

这个文件从实现文件里导入六类异常，用公开接口声明把它们暴露给外部。语音服务用到的是「不存在类异常」与「业务失败异常」两种，前者用于消息、会话、应用缺失，后者用于应用未开启开关与合成失败。公开接口声明这个约定值得强调，它不是注释，而是模块对外的契约声明：星号导入时只会导入声明里列出的名字，静态检查工具也依据它判断名字是否可用。

然后是模型模块的导出门面。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from .account import Account, AccountOAuth
from .api_key import ApiKey
from .api_tool import ApiTool, ApiToolProvider
from .app import App, AppDatasetJoin, AppConfig, AppConfigVersion
from .conversation import Conversation, Message, MessageAgentThought
from .dataset import Dataset, Document, Segment, KeywordTable, DatasetQuery, ProcessRule
from .end_user import EndUser
from .upload_file import UploadFile
from .workflow import Workflow, WorkflowResult

__all__ = [
    "App", "AppDatasetJoin", "AppConfig", "AppConfigVersion",
    "ApiTool", "ApiToolProvider",
    "UploadFile",
    "Dataset", "Document", "Segment", "KeywordTable", "DatasetQuery", "ProcessRule",
    "Conversation", "Message", "MessageAgentThought",
    "Account", "AccountOAuth",
    "ApiKey", "EndUser",
    "Workflow", "WorkflowResult",
]
```

语音服务需要消息模型、会话模型、应用模型、应用配置模型、应用配置版本模型，都从这里一次性导入。调用方只写一行导入，不必知道每个模型在哪个文件里，内部怎么拆分都不影响外部的导入路径。

最后是账号模型。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from datetime import datetime

from flask import current_app
from flask_login import UserMixin
from sqlalchemy import (
    Column,
    UUID,
    String,
    DateTime,
    text,
    PrimaryKeyConstraint,
    Index,
)

from internal.entity.conversation_entity import InvokeFrom
from internal.extension.database_extension import db
from .conversation import Conversation


class Account(UserMixin, db.Model):
    """账号模型"""
    __tablename__ = "account"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_account_id"),
        Index("account_email_idx", "email"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    name = Column(String(255), nullable=False, server_default=text("''::character varying"))
    email = Column(String(255), nullable=False, server_default=text("''::character varying"))
    avatar = Column(String(255), nullable=False, server_default=text("''::character varying"))
    password = Column(String(255), nullable=True, server_default=text("''::character varying"))
    password_salt = Column(String(255), nullable=True, server_default=text("''::character varying"))
    assistant_agent_conversation_id = Column(UUID, nullable=True)  # 辅助智能体会话id
    last_login_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
    last_login_ip = Column(String(255), nullable=False, server_default=text("''::character varying"))
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        onupdate=datetime.now,
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))

    @property
    def is_password_set(self) -> bool:
        """只读属性，获取当前账号的密码是否设置"""
        return self.password is not None and self.password != ""

    @property
    def assistant_agent_conversation(self) -> "Conversation":
        """只读属性，返回当前账号的辅助Agent会话"""
        # 1.获取辅助Agent应用id
        assistant_agent_id = current_app.config.get("ASSISTANT_AGENT_ID")
        conversation = db.session.query(Conversation).get(
            self.assistant_agent_conversation_id
        ) if self.assistant_agent_conversation_id else None

        # 2.判断会话信息是否存在，如果不存在则创建一个空会话
        if not self.assistant_agent_conversation_id or not conversation:
            # 3.开启自动提交上下文
            with db.auto_commit():
                # 4.创建辅助Agent会话
                conversation = Conversation(
                    app_id=assistant_agent_id,
                    name="New Conversation",
                    invoke_from=InvokeFrom.ASSISTANT_AGENT,
                    created_by=self.id,
                )
                db.session.add(conversation)
                db.session.flush()

                # 5.更新当前账号的辅助Agent会话id
                self.assistant_agent_conversation_id = conversation.id

        return conversation


class AccountOAuth(db.Model):
    """账号与第三方授权认证记录表"""
    __tablename__ = "account_oauth"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_account_oauth_id"),
        Index("account_oauth_account_id_idx", "account_id"),
        Index("account_oauth_openid_provider_idx", "openid", "provider"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    account_id = Column(UUID, nullable=False)
    provider = Column(String(255), nullable=False, server_default=text("''::character varying"))
    openid = Column(String(255), nullable=False, server_default=text("''::character varying"))
    encrypted_token = Column(String(255), nullable=False, server_default=text("''::character varying"))
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        onupdate=datetime.now,
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
```

这个文件里有两个模型。账号模型是平台里所有数据的归属根，它继承了登录用户混入类，自带登录体系需要的一组属性与方法。表名是 account，主键约束命名为 pk_account_id，邮箱列上建了 account_email_idx 索引。主键用 UUID 类型，数据库默认值是 uuid_generate_v4 这个 PostgreSQL 函数，插入时应用层不需要生成标识。

几个列值得注意。密码与密码盐允许为空，对应第三方登录场景；辅助智能体会话标识可空，存的是这个账号当前使用的辅助对话。两个只读属性里，第二个是取出当前账号的辅助会话：先按账号标识查，查不到就新建一个空会话并把新标识回写到账号行上，等于把「每个账号一个辅助会话」这个约定放在模型层自动维护。

第二个模型是账号与第三方授权的关联记录，记录提供方、第三方标识、加密存储的令牌三元组。

| 依赖模块 | 对语音服务的意义 | 关键约定 |
| --- | --- | --- |
| 异常模块门面 | 提供不存在类与业务失败类两种出口 | 用公开接口声明界定公开面 |
| 模型模块门面 | 一次性提供消息 会话 应用等模型 | 外部只认门面路径 不关心文件拆分 |
| 账号模型 | 所有数据的归属根 提供当前账号对象 | UUID 主键由数据库生成 时间戳自动维护 |

运行前置分两块。环境变量模板的键位如下，把占位值换成自己的即可。

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
JWT_SECRET_KEY=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
```

这八项分成四组。调试与运行环境两个键控制 Web 框架的行为模式与调试开关。密钥与跨站请求保护两个键关系到接口鉴权与表单安全。数据库地址控制连接目标，连接池大小与回收周期控制连接复用与更替，语句打印开关控制是否打印数据库访问日志。

连接池大小与回收周期的关系要单独说一句：回收周期必须短于数据库侧的空闲连接超时。否则数据库先掐掉连接、连接池里还留着死连接，下一次取连接就拿到失效连接，表现为偶发的连接错误，这类错误不规律出现，排查时很难第一时间想到连接池。

语音服务还要额外读两个环境变量，密钥与网关地址，由客户端构造代码直接读取。

依赖安装与本地启动的入口如下。

```bash
pip install -r requirements.txt
python app/http/app.py
```

这两行的含义是：先把锁定版本的依赖装齐，再运行 HTTP 服务入口文件把服务拉起来。

## 浏览器兼容性与降级策略

这套流式播放方案对浏览器有硬性要求：必须支持 Media Source 扩展。IE 与较老版本的 Chrome 都不支持这个扩展，没有它，前端拿到音频帧也无从播放。

这一点决定了部署前必须先确认目标用户的浏览器分布。可以在页面加载时直接检测这个扩展是否存在：存在就走流式方案，不存在就走降级方案。

降级方案有两条路可选。一条是把整个音频合成完拿到完整数据再播放，走普通的播放方式，代价是用户要等合成结束才能听到声音，但兼容性最好。另一条是提示用户升级浏览器，或者在检测到不支持时隐藏播放按钮。

| 浏览器能力 | 流式播放 | 降级播放 | 用户感知 |
| --- | --- | --- | --- |
| 支持 Media Source | 可用 | 可用 | 边合成边出声 延迟最低 |
| 不支持 Media Source | 不可用 | 可用 | 等待合成完成后一次播放 |
| 不支持且不做降级 | 不可用 | 不可用 | 隐藏播放按钮 |

选哪条路取决于业务对延迟的敏感度和对浏览器分布的掌握程度。如果用户群以现代浏览器为主，流式方案体验最好；如果大量用户还在老浏览器上，降级到完整播放是更稳妥的选择。

还有一个与兼容性无关但同样重要的点：接口的降级不需要前端配合。前端的取数逻辑与服务端的接口契约是解耦的，帧格式不变，服务端将来如果改成一次性返回完整音频，前端只需要改一处解析逻辑，组件层的按钮形态与状态管理完全不用改。

## 代码

本讲账本代码块共八块，前面各小节已逐块出现，这里只标注落位与作用。工程根目录结构如下，展开的是本讲涉及的部分。

```text
project-root/
├── app/
│   └── http/
│       └── app.py                     # HTTP 服务入口
├── config/                             # 配置加载
├── docker/                             # 容器编排文件
├── docs/                               # API 文档所在目录
├── internal/
│   ├── handler/
│   │   └── audio_handler.py            # 消息转语音处理器
│   ├── schema/
│   │   └── audio_schema.py             # 语音请求结构
│   ├── service/
│   │   ├── audio_service.py            # 本讲账本块：语音服务完整实现
│   │   ├── app_service.py              # 应用服务 配置校验与落库
│   │   └── base_service.py             # 基础服务类 通用数据访问
│   ├── model/
│   │   ├── __init__.py                 # 本讲账本块：模型导出门面
│   │   ├── Account.py                  # 本讲账本块：账号与授权记录
│   │   ├── app.py                      # 应用与应用配置模型
│   │   └── conversation.py             # 会话与消息模型
│   ├── exception/
│   │   ├── __init__.py                 # 本讲账本块：异常导出门面
│   │   └── exception.py                # 六类异常的实现
│   └── entity/
│       ├── app_entity.py               # 应用状态枚举
│       └── conversation_entity.py      # 调用来源枚举
├── pkg/
│   └── sqlalchemy.py                   # SQLAlchemy 封装与注入绑定
├── storage/                            # 本地文件与向量存储
├── test/                               # 测试代码
├── .env.example                        # 本讲账本块：环境变量模板
├── .gitattributes
├── .gitignore
├── Dockerfile
├── Dockerfile-unstructured
├── pytest.ini
├── README.md
├── requirements.txt
└── requirements-dev.in
```

| 账本块 | 语言 | 所在小节 | 作用 |
| --- | --- | --- | --- |
| idx=2 | python | 调用来源与权限矩阵 | 应用配置分支的取应用与缺失即拒 |
| idx=3 | typescript | 前端服务层与组合式函数 | 播放组合式函数的九个步骤 |
| idx=5 | python | 服务层的完整形态 | 语音服务完整文件 |
| idx=6 | python | 依赖模块与运行前置 | 异常模块导出门面 |
| idx=7 | python | 依赖模块与运行前置 | 模型模块导出门面 |
| idx=8 | python | 依赖模块与运行前置 | 账号模型与第三方授权记录模型 |
| idx=10 | bash | 依赖模块与运行前置 | 环境变量模板的八个键位 |
| idx=11 | bash | 依赖模块与运行前置 | 依赖安装命令与服务启动入口 |

需要说明的是，这八块代码覆盖了服务实现、前端播放逻辑、导出门面、账号实体与运行前置，但没有包含请求结构文件、处理器文件、前端服务文件与消息组件文件，单独放进一个空目录跑不起来，因此结尾标为不可运行。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
| --- | --- | --- | --- |
| openai | client.audio.speech.with_streaming_response.create | 接收 model、voice、response_format、input | 流式响应对象 |
| openai | client.audio.transcriptions.create | 接收 model 与 file | 转写对象 含 text 字段 |
| base64 | base64.b64encode | 接收字节串 | 编码后的字节串 |
| json | json.dumps | 接收可序列化对象 | JSON 文本 |
| 本工程语音服务 | AudioService.message_to_audio | 接收消息 UUID 与账号对象 | 生成器 逐帧产出事件文本 |
| 浏览器 Media Source | addSourceBuffer | 接收 MIME 类型 | 源缓冲对象 |
| 浏览器 Media Source | SourceBuffer.appendBuffer | 接收字节数组 | 无 |
| 浏览器媒体元素 | Audio | 构造音频元素 | 音频元素对象 |
| 浏览器 URL | URL.createObjectURL | 接收媒体源对象 | 临时对象地址 |
| 浏览器窗口 | atob | 接收 base64 串 | 二进制字符串 |
| 本工程前端服务 | 消息转语音调用 | 接收消息标识与数据回调 | 无 每帧触发回调 |
| 本工程播放钩子 | startAudioStream | 接收消息标识 | 无 异步完成 |
| 本工程播放钩子 | stopAudioStream | 无参 | 无 |

## Demo 示例

本讲的验证分四组：接口可用性、来源权限、播放交互、兼容性。

| 步骤 | 操作 | 预期 |
| --- | --- | --- |
| 一 | 配置好环境变量并启动服务 | 应用正常启动 能连上数据库 |
| 二 | 在应用配置里开启文字转语音并保存草稿 | 保存成功 配置里出现开关与音色 |
| 三 | 打开应用调试页 发起一次提问 | 回复正常返回 建议问题正常生成 |
| 四 | 调试页开启自动播放后再次提问 | 回复结束后自动发出声音 按钮变为停止形态 |
| 五 | 刷新页面 悬停到一条历史消息 | 消息上浮现播放图标 |
| 六 | 点击播放图标 | 发起一条事件流请求 声音从这条消息的内容播出 |
| 七 | 点击停止图标 | 声音立即停止 再次点击从头开始 |
| 八 | 把应用配置的文字转语音开关关掉 再请求该接口 | 返回未开启文字转语音的提示 不产生合成调用 |
| 九 | 用开放接口产生的消息标识请求该接口 | 返回开放接口消息不支持文本转语音的提示 |
| 十 | 用不属于自己的调试会话消息标识请求该接口 | 返回归属校验失败的提示 |
| 十一 | 在不支持 Media Source 的浏览器里打开页面 | 播放按钮不出现 或走完整音频的降级播放 |
| 十二 | 打开网络面板查看该请求 | 响应是一串事件帧 帧内音频字段是 base64 文本 |

第四步与第八步是配对的开关验证：它们证明开关真的被服务端读到，而不是前端自己判断。第九步与第十步是配对的来源验证：它们证明来源判定回到了服务端可信数据上，前端无法通过伪造参数绕过。

第七步容易被误判。停止之后进度会归零，这是设计使然，不是丢数据，再次点击会从头播放。

## 面试可能被问到的问题

**为什么把调试标记从前端入参里删掉，改成读消息表里的调用来源？**

调试标记由请求方填写，可以随意篡改。调用来源是消息创建时写死的服务端事实。改成读库里的来源后，配置取哪一份、走哪套归属校验都由服务端决定，前端无法伪造，越权读取他人配置的通道被堵住。

**调用来源有哪几类，各自的权限校验有什么区别？**

四类。调试会话最严，要校验应用创建者等于当前账号；Web APP 不校验创建者但要求应用处于发布状态；开放接口直接拒绝不做语音；辅助智能体不判定，用默认开关与默认音色。

**为什么 Web APP 这一支不校验应用创建者？**

已发布的应用对所有访客开放，任何人都能提问并触发回复播报。校验创建者会把正常访客全部拦掉。这里校验的是应用状态，未发布的应用不应该被外部触达。

**服务层里开关和音色的初始值为什么先设成开和 echo？**

这是乐观默认值，作用是覆盖没有应用配置可取的分支，也就是辅助智能体。进入应用配置分支后这两个值会被配置里的实际取值无条件覆盖，包括被覆盖成关。所以最终生效的是配置而不是初始值。

**判断开关为什么用「是否恒为假」而不是「是否为假值」？**

恒等判断更严格，只接受真正的布尔假。宽松写法会把非布尔值也当成关闭，导致配置写错时的行为不可预期。收紧写法让配置只允许布尔与字符串两种类型。

**为什么每块音频都要做 base64 编码？**

原始音频块是二进制，里面可能有换行符与控制字符，直接放进事件流的数据行会把行提前截断，解析立刻失败。base64 映射成纯 ASCII 字符，帧结构永远合法。代价是网络体积增加约三分之一。

**为什么流式响应的块大小取一千零二十四字节？**

块太小则帧数量暴涨，固定开销与解析成本上升，首字节延迟变长。块太大则单帧传输抖动变大，第一个音节明显滞后。取中间值是在两者之间平衡。

**合成调用写在生成器之外，为什么这样设计？**

一是合成失败在方法调用当下就抛出，处理器能同步转成错误响应；二是流式响应的进入动作放在生成器内部，响应对象的生命周期与生成器的消费进度绑定，不会忘记关闭。

**前端为什么用 Media Source，而不是让服务端返回一个音频文件地址？**

流式合成出来的音频没有可寻址的文件地址，且用户要等合成结束才能听到声音。Media Source 把容器当地址来源，形成合成、解码、播放三线并行的流水线，首音延迟只取决于第一块数据。

**Media Source 的使用时序为什么不能乱？**

媒体源刚创建时还没接到媒体管线，源缓冲对象尚不存在，必须等资源打开事件触发才能创建源缓冲并追加数据。顺序错了就是静默失败，音频一直不出声也看不到报错。

**源缓冲正在更新时又收到新数据该怎么办？**

不能直接追加，会抛异常；也不能丢弃，否则音频缺一段。正确做法是用一次性事件监听等更新完成事件，事件触发后递归重试追加。一次性保证任何时刻最多只有一个待处理块在排队。

**停止播放时为什么要把播放进度归零？**

只暂停不回零的话，再次点击播放会从刚才的位置继续，而不是从头。归零让重播符合用户预期，也保证多次重播的起点一致。

**播放标志为什么不直接用业务代码维护，而要绑定音频元素的事件？**

绑定事件后状态与真实播放状态天然一致。播放事件置真，暂停与播放结束事件置假。即使播放因为别的原因中断，标志也不会失真，手工维护则容易漏掉分支。

**三个接入页面在自动播放上的差别是什么？**

调试页支持自动播放，由配置字典里的自动播放开关控制；辅助智能体页不支持，回复一来就出声太突兀，只保留手动播放；Web APP 页支持，客服式对话场景更需要自动播报。

**这套方案对浏览器有什么硬性要求？**

必须支持 Media Source 扩展。IE 与较老版本 Chrome 不支持，没有它拿到音频帧也无从播放。部署前要确认目标用户的浏览器分布，不支持时走完整音频的降级播放或隐藏按钮。

**接口返回的帧里为什么每一帧都重复会话标识与消息标识？**

事件流是长连接，前端可能同时挂着多条会话的推送。标识字段让每一帧自带归属信息，不用依赖连接上下文推断。三个字段重复出现的成本远低于串会话的代价。

## 参考文档

- [MDN Media Source Extensions API](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API)：对应「MediaSource 的时序约束」一节，讲清媒体源容器、源缓冲的创建时机与追加数据的前置条件。
- [MDN Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)：对应「流式事件契约」一节，讲清事件名行、数据行与空行分隔构成的标准帧格式。
- [Vue.js 响应式基础](https://vuejs.org/api/reactivity-core.html)：对应「前端服务层与两个组合式函数」一节，讲清组合式函数如何用引用类型暴露可观察状态。

## 总结

本讲把上一讲的后端 TTS 能力接到了浏览器上，要点如下。

- **接口契约收敛到单参数**：删掉前端自报的调试标记，只保留消息标识，来源判定回到服务端可信数据。
- **来源枚举驱动配置与权限**：四类来源各有归属校验方式、配置来源与失败出口。
- **校验在外部调用之前**：消息、会话、应用、开关四道校验全部前置，没开开关就不会产生合成费用。
- **流式输出是文本帧不是音频**：base64 编码让二进制安全地穿过事件帧，帧内自带归属标识。
- **取数与播放分成两层**：服务层只管请求与回调，组合式函数管缓冲与播放控制，组件只管渲染。
- **Media Source 有严格时序**：资源打开事件之后才能创建源缓冲，缓冲忙时要排队而不是丢弃。
- **播放状态绑定原生事件**：播放标志由音频元素事件驱动，加载标志决定要不要重新拉流。
- **降级方案要提前规划**：不支持 Media Source 的浏览器走完整音频播放或隐藏按钮，接口契约不变。

相关度：100%。是否需要继续：否。代码是否可运行：否。
