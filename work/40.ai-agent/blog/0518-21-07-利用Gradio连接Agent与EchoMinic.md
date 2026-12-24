---
title: "AI Agent全面进阶: 利用Gradio连接Agent与EchoMinic"
date: 2026-11-17 12:42:00
categories: [AI Agent全栈开发, 建虚拟数字人-批量生成口播视频、直播推流]
tags: [Gradio, EchoMimic, LLMOps 开放 API, TTS, CUDA, diffusers, MTCNN, 数字人]
---

# AI Agent全面进阶: 利用Gradio连接Agent与EchoMinic

上一讲用 Gradio 独立交付了一个 Demo，把 LLMOps 开放 API 与 TTS 服务接成了「给主题出文案、给文案出声音」的两段链路，但数字人视频的合成仍然留在 EchoMimic 那一侧，两边各有一个页面，各有一套启动方式。

这一讲把两条链路整体搬进 EchoMimic 的原生 WebUI。文案主题、文案内容、转换为语音三个控件加在左侧列上，新加的音频直接回填到 EchoMimic 原有的音频组件里，原有的参考图与生成视频流程一行不动。

一句话结论：本讲交付的是一个把 Agent 能力与数字人生成能力缝在同一个页面里的单文件 Web 服务，验收标准是浏览器里输入主题能拿到文案，文案能变成语音，语音加参考图能生成口播视频，三段之间不需要任何手工复制粘贴。

## 纲要

- 本讲在九讲链条里的位置，以及为什么选「改 EchoMimic 的页面」而不是「给 EchoMimic 包一层服务」
- 工程骨架：requirements.txt 补两个依赖、.env 落位、storage/audio 目录为什么必须先建，以及导入清单的分层结构与路径差异
- 文案生成链路：请求头两个字段、请求体六个字段、响应取值路径
- 语音合成链路：TTS 参数、uuid 落盘、为什么必须走文件路径而不是字节流
- 界面改造：新增控件的契约、与原生音频组件的复用关系、两条数据流
- 模型初始化的六个阶段：权重来源、作用、装配顺序与显存开销
- 人脸定位器：掩码到条件张量的编码路径，零初始化最后一层的作用
- 音频特征：Whisper 的 50 FPS 与视频帧率的时间对齐换算
- 推理主流程：人脸检测、掩码膨胀、方形裁剪、管线调用与混音封装，以及网格拼帧与视频封装工具
- 部署清单、启动参数与算力成本：三十步、每步十八秒意味着什么量级

## 本讲在模块里的位置与迁移边界

这个模块一共九讲，链条是线性的，前一讲的产物就是后一讲的输入。前四讲把 Agent 侧的能力做完：流程拆解、平台编排、独立 Gradio Demo；第五第六讲处理工程侧的硬骨头：CUDA 环境与 EchoMimic 的部署安装；本讲是这两条线的汇合点。

```mermaid
flowchart TD
    L0["概述"] --> L1["虚拟数字人Agent智能体运行流程与拆解"]
    L1 --> L2["LLMOps文案生成器Agent基础信息编排"]
    L2 --> L3["利用Gradio对接LLMOps开放API与tts服务"]
    L3 --> L4["CUDA环境配置、安装与注意事项"]
    L4 --> L5["EchoMimic配置、部署安装与注意事项"]
    L5 --> L6["利用Gradio连接Agent与EchoMinic"]:::cur
    L6 --> L7["其他数字人SDK与数字人Agent应用扩展"]
    L7 --> L8["小结"]
    classDef cur fill:#ffe6cc,stroke:#d79b00,stroke-width:2px;
```

前一讲结束时，浏览器里有两个互不相干的入口：一个来自独立的 Gradio Demo，负责产出文案与音频；另一个来自 EchoMimic 的 webui.py，负责把参考图和一段音频合成口播视频。要拼出完整流程，用户得先在第一个页面拿到音频，下载到本地，再到第二个页面上传。

本讲消掉这个断点。做法是把上一讲的两个函数原样搬进 EchoMimic 的主脚本，把两个按钮加进它原有的左侧列，再让按钮的输出直接落到它原有的音频组件上。

| 本讲做 | 本讲不做 |
|---|---|
| 把开放 API 调用与 TTS 调用搬进 EchoMimic 主脚本 | 改动 EchoMimic 的模型结构与推理管线 |
| 在原生界面上加文案与语音两段链路 | 重写人脸检测、掩码与去噪逻辑 |
| 让新链路与原生音频组件共用同一个数据通路 | 引入账号体系、任务队列与持久化 |
| 给出服务器侧改动清单与启动参数 | 优化扩散采样速度与多卡并行 |

这里有一个方案选择要先说清楚。EchoMimic 没有对外提供 HTTP 接口，它对外暴露的是一个 Gradio 页面和一个可以直接跑的推理脚本。想把它接进 Agent 链路只有两条路：另起一个服务用 HTTP 调推理脚本，或者直接在它的页面上加控件。

本讲选第二条。第一条路要多写一个服务、多一套进程管理与端口分配，还要跨进程再加载一次模型，而推理本身已经把显存占满。第二条路复用同一个进程，音频不需要跨进程传递，页面上的中间产物可以直接被下一步用上。

代价是模型侧被冻结了。EchoMimic 的推理代码不是本讲的主题，一旦要改它，就得自己维护一条 upstream 分支。这个代价在本讲是可接受的，因为迁移的收益立竿见影。

## 工程骨架、依赖补齐与导入清单

迁移之前先补工程。EchoMimic 原有的 requirements.txt 里没有 python-dotenv，也没有 openai，这两个都要加上：前者负责读 .env 里的密钥与地址，后者提供 TTS 客户端。装完之后，项目根目录下多出一份 .env，内容就是上一讲那份配置原样搬过来。

依赖装好之后还要手工建一个目录：storage/audio。TTS 落盘的路径是相对主脚本位置的 storage 目录下的 audio 子目录，代码里没有创建目录的动作，目录不存在时写文件会直接抛异常。这个坑的特点是第一次点按钮才暴露，所以它属于必须在部署阶段一次性做完的事。

```python
from pathlib import Path
import cv2
import dotenv
import gradio as gr
import numpy as np
import requests
from PIL import Image
from diffusers import AutoencoderKL, DDIMScheduler
from facenet_pytorch import MTCNN
from moviepy.editor import VideoFileClip, AudioFileClip
from omegaconf import OmegaConf
from openai import OpenAI
from src.models.face_locator import FaceLocator
from src.models.unet_2d_condition import UNet2DConditionModel
from src.models.unet_3d_echo import EchoNet3DConditionModel
from src.pipelines.whisper.audio_echo_feature import load_audio_model
from src.pipelines.whisper.audio_echo_feature import AudioVideoPipeline
from src.utils.util import save_videos_grid, crop_and_pad
```

这份导入清单可以分三层看。第一层是标准库，pathlib 拼装路径，os 读环境变量，uuid 决定音频文件名，random 与 argparse 分别负责随机种子和启动参数。第二层是第三方库，dotenv 读配置，gradio 建界面，requests 发开放 API 请求，torch 与 diffusers 负责模型与调度器，facenet_pytorch 提供 MTCNN，moviepy 负责视频封装，omegaconf 读 YAML 配置，openai 提供 TTS 客户端。

第三层是项目内的模型与工具模块，face_locator 给出人脸定位器，unet_2d_condition 与 unet_3d_echo 给出两个 UNet，whisper 相关模块给出音频特征提取，pipelines 目录给出推理管线，utils 目录给出视频保存与裁剪。

| 导入分组 | 代表模块 | 承担职责 | 易错点 |
|---|---|---|---|
| 标准库 | pathlib, os, uuid, random, argparse | 路径、环境变量、命名、种子、启动参数 | 相对路径以进程工作目录为基准 |
| 通信与配置 | dotenv, requests, openai, omegaconf | 读环境变量、发开放 API 请求、调 TTS、读 YAML | dotenv 必须在任何读取之前加载 |
| 模型与推理 | torch, diffusers, facenet_pytorch | 去噪、VAE、人脸检测 | 权重加载顺序与显存峰值 |
| 媒体处理 | opencv, numpy, pillow, moviepy, av | 掩码、缩放、混音、视频封装 | 色彩通道 BGR 与 RGB 的转换 |
| 项目内模块 | src.models, src.pipelines, src.utils | 定位器、两个 UNet、音频特征、推理管线 | 导入路径随仓库版本变化 |

这里必须标出一处差异，它会直接决定这段导入能不能跑起来。本讲的两个代码块给出的导入路径并不完全一致：片段里写的是从 src.pipelines.whisper.audio_echo_feature 取 load_model 与 AudioVideoPipeline，类名是 EchoNet3DConditionModel；完整主脚本里写的是从 src.models.whisper.audio2feature 取 load_model，从 src.pipelines.pipeline_echo_mimic 取 Audio2VideoPipeline，类名是 EchoUNet3DConditionModel。

以账本里的完整主脚本为准。原因是它才是真正被启动的那份文件，片段是早一版按另一种目录组织方式写下的导入头。仓库里究竟是哪一种布局，用 ls 看一眼 src 目录就能确认，但无论哪种，完整主脚本的路径必须与仓库实际结构对上，否则服务在 import 阶段就起不来。

## 文案生成链路：开放 API 的请求构造与取值

搬进来的第一个函数是 fetch_data，它的职责是把一段主题变成一段可以直接朗读的口播文案。整体分三步：从环境变量取服务地址、凭证与应用标识；组装请求；解析响应。

```python
headers = {
    "Authorization": f"Bearer {api_key}",
    "Content-Type": "application/json",
}

request_body = {
    "app_id": app_id,
    "end_user_id": "",
    "conversation_id": "",
    "stream": False,
    "query": query,
    "image_urls": [],
}

try:
    response = requests.post(url, json=request_body, headers=headers)
    if response.status_code == 200:
        data = response.json()
        return data["data"]["answer"]
    else:
        return f"请求失败：{response.status_code}"
except Exception as e:
    return str(e)
```

请求头只有两个字段。Authorization 携带凭证，格式是固定的 Bearer 前缀加 API Key；Content-Type 声明请求体按 JSON 解析。这一段代码用的是 f 字符串前缀，括号里的 api_key 会被替换成真实值，这个细节必须保留，写成普通字符串的话花括号会原样发出去，服务端收到的是一段字面量文本，结果是每次调用都未授权。

请求体六个字段，各有明确职责。app_id 指明要调用哪个已发布的应用，也就是上一讲在 LLMOps 平台编排并发布出来的那个文案生成 Agent。query 是用户本次输入的主题原文，是唯一必填的业务字段。conversation_id 与 end_user_id 都传空字符串，前者表示每次都是一次全新的会话、不携带历史上下文，后者表示不区分终端用户。stream 设为 False 表示不要流式返回，image_urls 传空列表表示本次调用不带图片。

| 请求体字段 | 本讲取值 | 语义 | 改错的后果 |
|---|---|---|---|
| app_id | 环境变量取值 | 目标应用标识 | 定位不到 Agent，返回空结果 |
| query | 用户输入原文 | 本轮请求内容 | 生成内容与主题无关 |
| conversation_id | 空字符串 | 会话标识，空表示新会话 | 想续写时传空会丢掉上下文 |
| end_user_id | 空字符串 | 终端用户标识 | 多用户共用配额时无法区分 |
| stream | False | 是否流式返回 | 改成 True 后响应不再是单个 JSON |
| image_urls | 空列表 | 多模态图片输入 | 本讲用不上，传非空会被忽略 |

响应解析的路径是固定的：先判断状态码是不是 200，是则把响应体解成 JSON，再从 data 字段里取到答案那一层。取值的层级不能省，也不能多，直接把整个响应对象塞回文本框，界面上会出现一大段结构化内容，而不是一句能念的文案。

异常处理是整段代码里最值得留意的地方。两个 except 分支都把异常转成一句可读的中文提示返回，而不是重新抛出。这在 Gradio 里是常见又好用的做法，用户看到的是一句提示而不是一屏堆栈。但它有个副作用：正常文案、接口追问、错误提示三种内容共用同一个文本框，界面上无法区分。测试用例必须覆盖这三种返回形态，否则会把服务端的澄清追问误判成故障。

## 语音合成链路：TTS 调用与音频落盘

第二个搬进来的函数是 text_to_speech，它把上一讲产出的文案变成一个真实的音频文件。调用方式走官方客户端：构造客户端对象时传入密钥与接入地址，调用语音合成接口时给出模型名、音色名、响应格式和待合成文本，拿到响应对象之后再用它的流式写文件方法把音频落到本地。

参数选择上，模型名用 tts-1，音色用 alloy，响应格式用 mp3。这三个值是配套的：音色名拼错通常报找不到音色，格式与文件扩展名不一致会导致后续解码或封装出问题。

落盘这一步的细节比调用本身更值得写。目标路径由主脚本所在目录加 storage/audio 子目录再加一个 uuid 加 mp3 后缀拼成。uuid 是为了并发：固定文件名在两个人同时点转换时会互相覆盖，先点的那个窗口再刷新就播放不出来。代价是目录里会堆积文件，所以要配套定期清理。

| 环节 | 做法 | 落点 | 易错点 |
|---|---|---|---|
| 客户端构造 | 密钥与接入地址取自环境变量 | 每次调用新建一个客户端 | 地址写错会打到错误的服务商 |
| 合成参数 | 模型名、音色名、格式、文本 | 语音合成接口 | 音色名拼错直接报参数错误 |
| 落盘路径 | 主脚本目录下的 storage/audio 加 uuid | 本地文件系统 | 目录不存在会直接抛异常 |
| 写文件 | 响应对象的流式写文件方法 | mp3 文件 | 流式写入失败时文件会残留半截 |
| 返回值 | 文件路径对象 | 回填到原生音频组件 | 返回类型必须与组件的 type 一致 |

为什么一定要落盘再回填，而不能把音频字节流直接返回。原因是下游要用两遍这个音频：一遍喂给 Whisper 抽特征，一遍交给 moviepy 做混音封装。moviepy 的音频片段接口接受的是文件路径，Whisper 的转写接口同样接受路径。落盘之后这三方读的是同一个文件，既省掉一次解码，也避免了内存里同一份数据被重复搬运。

顺带说清 FFmpeg 的位置。脚本启动时会检查 FFMPEG 环境变量，没有就打印提示，有但不在这条进程的 PATH 里就把它拼进 PATH。这不是多余的代码：Whisper 解码音频依赖外部的 ffmpeg 可执行文件，moviepy 的音视频读写同样依赖它。链路上任意一环缺了 ffmpeg，症状都不是「合成失败」这么直白，而是表现为音频长度为零或视频封装报错。

## 界面改造：把两条链路接进原生组件

改代码的位置在 EchoMimic 主脚本的界面声明部分。原脚本的左侧列上依次是参考图上传、音频上传与配置折叠面板，右侧列是视频组件。本讲在左侧列的上方插入三个控件：一个文案主题输入框、一个获取文案按钮、一个可编辑的文案内容框，再加一个转换为语音按钮。

```python
gr.Markdown("# EchoMimic")
with gr.Blocks() as demo:
    with gr.Column():
        input_box = gr.Textbox(label="文案主题", placeholder="请输入数字人口播文案主题")
        fetch_button = gr.Button("获取文案")
        output_box = gr.Textbox(
            label="文案内容",
            placeholder="请输入数字人口播文案内容或通过AI生成",
            lines=5,
            interactive=True
        )
        tts_button = gr.Button("转换为语音")
        uploaded_audio = gr.Audio(type="filepath", label="Input Audio")
        uploaded_img = gr.Image(type="filepath", label="Reference Image")
        fetch_button.click(fetch_data, inputs=input_box, outputs=output_box)
        tts_button.click(text_to_speech, inputs=output_box, outputs=uploaded_audio)
        with gr.Blocks() as demo:
            output_video = gr.Video()
```

四条绑定构成本讲新增的全部交互。点击获取文案时，把主题框的内容交给 fetch_data，把返回值填进文案内容框。点击转换为语音时，把文案内容框的内容交给 text_to_speech，把返回的文件路径填进音频组件。后面两条绑定是 EchoMimic 原有的，音频组件的值与参考图的值一起进推理流程。

这里最关键的设计是复用而不是新增。上一讲的 Demo 有自己独立的音频组件，本讲没有再建一个，而是让 TTS 的产物直接落进 EchoMimic 原有的音频组件。理由是这个组件在页面上同时承担两个角色：它既是程序写入的播放目标，也是用户手动上传的入口。另建一个组件就会出现两条音频通路，而下游的推理函数只认其中一个。复用之后无论音频从哪来，推理拿到的都是同一个组件的值，用户也少一次上传动作。

| 控件 | 类型 | 数据流向 | 返回类型要求 | 备注 |
|---|---|---|---|---|
| 文案主题 | 文本框 | 输入到 fetch_data | 字符串 | 主题越具体，生成内容越可用 |
| 获取文案 | 按钮 | 触发开放 API 调用 | 无 | 输出填入文案内容框 |
| 文案内容 | 文本框 | 输入到 text_to_speech | 字符串 | 可编辑，便于人工改写 |
| 转换为语音 | 按钮 | 触发 TTS 调用 | 无 | 输出填入原生音频组件 |
| 原生音频组件 | 音频 | 输入到推理流程 | 文件路径 | type 为 filepath |
| 参考图组件 | 图片 | 输入到推理流程 | 文件路径 | 原生组件，未改动 |
| 视频组件 | 视频 | 推理产物输出 | 文件路径 | 原生组件，未改动 |

```mermaid
flowchart LR
    IN["文案主题输入框"] --> FB["获取文案按钮"]
    FB --> FD["fetch_data 调用开放 API"]
    FD --> ANS["口播文案"]
    ANS --> OB["文案内容框"]
    OB --> TB["转换为语音按钮"]
    TB --> TS["text_to_speech 调用 TTS"]
    TS --> MP3["storage/audio 下的 mp3"]
    MP3 --> AU["原生音频组件"]
    AU --> GV["Generate Video 按钮"]
    IMG["参考图上传组件"] --> GV
    GV --> PV["process_video 推理"]
    PV --> VID["视频组件"]
```

片段里的界面结构与完整主脚本还有一处不同：片段用嵌套的 Blocks 容器把视频组件单放，完整脚本用的是一行加左右两列的布局。以完整脚本为准，嵌套容器那版的视频位置会跑到表单下面，和「左边填、右边看」的预期不符。

## 模型初始化的六个阶段与管线装配

搬完 Agent 侧的两条链路，剩下的是模型侧。EchoMimic 的主脚本在模块顶层就把六个模型全部加载完，加载完成之后才创建 Gradio 界面并启动服务。这六个阶段是理解这份脚本的主干。

| 阶段 | 入口 | 权重来源 | 作用 |
|---|---|---|---|
| VAE 初始化 | AutoencoderKL 的预训练加载 | 配置里的 vae 权重路径 | 潜空间编解码，负责图像与潜变量互转 |
| 参考网络初始化 | UNet2DConditionModel 的预训练加载 | 基础模型目录加参考 UNet 权重 | 提取参考图的外观特征 |
| 去噪网络初始化 | EchoUNet3DConditionModel 的二维扩展加载 | 基础模型目录加去噪 UNet 权重 | 逐帧去噪，生成视频潜变量 |
| 人脸定位器初始化 | FaceLocator 实例化加权重加载 | 配置里的定位器权重路径 | 把掩码编码成条件张量 |
| 音频处理器加载 | 音频模型的工厂函数 | 配置里的音频模型路径 | 抽帧级音频特征并按时间切片 |
| 人脸检测器加载 | MTCNN 构造 | 随包权重 | 检测参考图中的人脸位置 |

六个阶段之前还有一段准备工作。脚本先加载环境变量，再从配置里读出默认参数集合，覆盖宽高、帧长、种子、掩码与裁剪膨胀比、上下文帧数与重叠、引导强度、采样步数、采样率、帧率与设备。接着检查 FFmpeg 是否在 PATH 里，再读两份 YAML 配置：主配置给出权重路径与精度，推理配置给出调度器参数与网络附加参数。

精度由主配置里的权重精度字段决定，取 fp16 时用半精度，否则用 fp32。设备则先探测 CUDA 是否可用，不可用就退回 CPU。调度器由推理配置里的噪声调度参数构造，最后把六个模块装配成一条推理管线，管线本身再整体搬到目标设备与精度上。

这一段有两条必须点出来的易错点。第一，VAE 初始化、人脸定位器初始化、管线的整体搬运这三处把 cuda 写死了，只有别处的设备变量做了 CPU 兜底。所以在纯 CPU 的机器上脚本会在模型加载阶段就报错，兜底逻辑根本没机会生效，换机器时要知道它卡在哪一步。

第二，加载权重时把张量先映射到 CPU 再交给模型，是为了避免一次性堆两份权重造成显存峰值；去噪网络的权重加载还放宽了严格匹配，允许权重与模型结构存在不匹配的键。代价是拼错路径时会静默加载出随机初始化的模型，输出看起来正常但质量极差。

## 人脸定位器：把掩码编码成条件张量

人脸定位器是六个模型里结构最简单、作用最专门的一个。它吃进去的是一张二值人脸掩码，吐出来的是一份与潜空间通道对齐的条件张量，作用是告诉去噪网络「脸应该出现在哪里、脸以外的地方应该保持原样」。

```python
from typing import Tuple

import torch.nn as nn
import torch.nn.functional as F
import torch.nn.init as init
from diffusers.models.modeling_utils import ModelMixin

from src.models.motion_module import zero_module
from src.models.resnet import InflatedConv3d


class FaceLocator(ModelMixin):
    def __init__(
        self,
        conditioning_embedding_channels: int,
        conditioning_channels: int = 1,
        block_out_channels: Tuple[int] = (16, 32, 64, 128),
    ):
        super().__init__()
        self.conv_in = InflatedConv3d(
            conditioning_channels, block_out_channels[0], kernel_size=3, padding=1
        )

        self.blocks = nn.ModuleList([])

        for i in range(len(block_out_channels) - 1):
            channel_in = block_out_channels[i]
            channel_out = block_out_channels[i + 1]
            self.blocks.append(
                InflatedConv3d(channel_in, channel_in, kernel_size=3, padding=1)
            )
            self.blocks.append(
                InflatedConv3d(
                    channel_in, channel_out, kernel_size=3, padding=1, stride=2
                )
            )

        self.conv_out = zero_module(
            InflatedConv3d(
                block_out_channels[-1],
                conditioning_embedding_channels,
                kernel_size=3,
                padding=1,
            )
        )

    def forward(self, conditioning):
        embedding = self.conv_in(conditioning)
        embedding = F.silu(embedding)

        for block in self.blocks:
            embedding = block(embedding)
            embedding = F.silu(embedding)

        embedding = self.conv_out(embedding)

        return embedding
```

结构上是典型的编码器加零初始化输出头。输入层把单通道掩码抬升到第一级通道数，随后是三组下采样块，每组先做一次同通道的三维卷积保持分辨率，再做一次步长为 2 的卷积把分辨率减半、通道数翻倍。最后的输出层把最高级通道数压回条件嵌入的通道数。

| 结构层 | 输入通道 | 输出通道 | 关键参数 | 作用 |
|---|---|---|---|---|
| 输入卷积 | 1 | 第一级通道数 | 三维卷积，核 3，填充 1 | 接收掩码并抬升通道 |
| 下采样组 | 第一级 | 逐级翻倍 | 同通道卷积接步长 2 卷积 | 扩大感受野并压缩分辨率 |
| 输出卷积 | 最高级 | 条件嵌入通道数 | 零初始化，三维卷积 | 产出条件张量 |

为什么用三维卷积而不是二维。掩码在时间维度上是被逐帧复用的，同一个掩码要套在整段视频的每一帧上，模型需要在时间轴上也具备卷积能力。三维卷积让时间维参与特征聚合，网络输出的条件张量在时间上是连续而不是彼此独立的。

输出通道数取 320，和 VAE 潜空间的通道数对齐，这是条件张量能与图像潜变量逐元素相乘的前提。运行时传入的通道元组是十六、三十二、九十六、二百五十六，比类里写的默认元组更大一级，更高的通道数换来更细的条件表达，代价是显存与算力。

输出层的零初始化是有意为之。训练刚开始时这一层输出全零，条件信息相当于没有注入，模型先学「保持参考图原样」这个最保守的行为，再逐渐学会利用条件。去掉这个初始化，训练早期的不稳定会直接放大成画面崩坏。

## 音频特征提取与时间对齐

音频侧的处理在 Whisper 的编码特征上完成。它输出的是每秒 50 帧的特征，而视频帧率默认是 24，两者不是整数倍关系，所以必须有一层显式的时间对齐，这也是这个模块里最绕的一段。

```python
import os
from .whisper import load_model
import numpy as np
import time
import sys
sys.path.append("..")

class Audio2Feature():
    def __init__(self,
                 whisper_model_type="tiny",
                 model_path="./models/whisper/tiny.pt",
                 device="cuda"):
        self.whisper_model_type = whisper_model_type
        self.model = load_model(model_path, device=device) #

    def get_sliced_feature(self,
                           feature_array,
                           vid_idx,
                           audio_feat_length=[2,2],
                           fps=25):
        """
        Get sliced features based on a given index
        :param feature_array:
        :param start_idx: the start index of the feature
        :param audio_feat_length:
        :return:
        """
        length = len(feature_array)
        selected_feature = []
        selected_idx = []

        center_idx = int(vid_idx*50/fps)
        left_idx = center_idx-audio_feat_length[0]*2
        right_idx = center_idx + (audio_feat_length[1]+1)*2

        for idx in range(left_idx,right_idx):
            idx = max(0, idx)
            idx = min(length-1, idx)
            x = feature_array[idx]
            selected_feature.append(x)
            selected_idx.append(idx)

        selected_feature = np.concatenate(selected_feature, axis=0)
        # print("before reshape:", selected_feature.shape)
        selected_feature = selected_feature.reshape(-1, 384)# 50*384
        return selected_feature,selected_idx

    def get_sliced_feature_sparse(self,feature_array, vid_idx, audio_feat_length= [2,2],fps = 25):
        """
        Get sliced features based on a given index
        :param feature_array:
        :param start_idx: the start index of the feature
        :param audio_feat_length:
        :return:
        """
        length = len(feature_array)
        selected_feature = []
        selected_idx = []

        for dt in range(-audio_feat_length[0],audio_feat_length[1]+1):
            left_idx = int((vid_idx+dt)*50/fps)
            if left_idx<1 or left_idx>length-1:
                left_idx = max(0, left_idx)
                left_idx = min(length-1, left_idx)

                x = feature_array[left_idx]
                x = x[np.newaxis,:,:]
                x = np.repeat(x, 2, axis=0)
                selected_feature.append(x)
                selected_idx.append(left_idx)
                selected_idx.append(left_idx)
            else:
                x = feature_array[left_idx-1:left_idx+1]
                selected_feature.append(x)
                selected_idx.append(left_idx-1)
                selected_idx.append(left_idx)
        selected_feature = np.concatenate(selected_feature, axis=0)
        selected_feature = selected_feature.reshape(-1, 384)# 50*384
        return selected_feature,selected_idx


    def feature2chunks(self,feature_array,fps,audio_feat_length = [2,2]):
        whisper_chunks = []
        whisper_idx_multiplier = 50./fps
        i = 0
        print(f"video in {fps} FPS, audio idx in 50FPS")
        while 1:
            start_idx = int(i * whisper_idx_multiplier)
            selected_feature,selected_idx = self.get_sliced_feature(feature_array= feature_array,vid_idx = i,audio_feat_length=audio_feat_length,fps=fps)
            #print(f"i:{i},selected_idx {selected_idx}")
            whisper_chunks.append(selected_feature)
            i += 1
            if start_idx>len(feature_array):
                break

        return np.array(whisper_chunks)

    def audio2feat(self,audio_path):
        # get the sample rate of the audio
        result = self.model.transcribe(audio_path)
        embed_list = []
        for emb in result['segments']:
            encoder_embeddings = emb['encoder_embeddings']
            encoder_embeddings = encoder_embeddings.transpose(0,2,1,3)
            encoder_embeddings = encoder_embeddings.squeeze(0)
            start_idx = int(emb['start'])
            end_idx = int(emb['end'])
            emb_end_idx = int((end_idx - start_idx)/2)
            embed_list.append(encoder_embeddings[:emb_end_idx])
        concatenated_array = np.concatenate(embed_list, axis=0)
        return concatenated_array

def load_audio_model(model_path, device):
    audio_processor = Audio2Feature(model_path=model_path, device=device)
    return audio_processor

if __name__ == "__main__":
    audio_processor = Audio2Feature(model_path="../../models/whisper/whisper_tiny.pt")
    audio_path = "./test.mp3"
    array = audio_processor.audio2feat(audio_path)
    print(array.shape)
    fps = 25
    whisper_idx_multiplier = 50./fps

    i = 0
    print(f"video in {fps} FPS, audio idx in 50FPS")
    while 1:
        start_idx = int(i * whisper_idx_multiplier)
        selected_feature,selected_idx = audio_processor.get_sliced_feature(feature_array= array,vid_idx = i,audio_feat_length=[2,2],fps=fps)
        print(f"video idx {i},\t audio idx {selected_idx},\t shape {selected_feature.shape}")
        i += 1
        if start_idx>len(array):
            break
```

四个方法分工明确。audio2feat 是入口，调模型的转写接口拿到分段结果，对每个分段取出编码嵌入并按秒数换算成帧数，拼接后返回整段音频的特征数组。get_sliced_feature 按视频帧号取出对应的音频特征窗口：先用视频帧号乘以 50 除以帧率得到音频特征的中心位置，再按左右各取多少帧的设置展开窗口，越界的帧号钳制到有效范围内。get_sliced_feature_sparse 是逐帧对齐的版本，每一帧单独取一对相邻特征，窗口外的帧用重复补齐的方式保持时间步数不变。feature2chunks 把整段特征按视频帧数切成一组一组的窗口。

| 方法 | 输入 | 输出 | 在链路里的位置 |
|---|---|---|---|
| audio2feat | 音频文件路径 | 整段特征数组 | 推理管线取音频特征的起点 |
| get_sliced_feature | 特征数组、视频帧号 | 单帧的特征窗口与索引 | 常规时间对齐 |
| get_sliced_feature_sparse | 特征数组、视频帧号 | 同上，逐帧取法 | 边界更精细的对齐方式 |
| feature2chunks | 特征数组、帧率 | 窗口数组 | 整段音频与整段视频的配对 |

对齐的换算只有一行。视频帧号乘以 50 再除以视频帧率，得到的是音频特征数组里的下标；帧率取 25 时两者的比例正好是二倍，帧率取 24 时是 2.0833，这个除不尽的系数正是必须做显式换算的原因。

有一个容易忽略的参数耦合：音频特征固定按 50 FPS 抽取，而视频帧率是可以调的。默认 24 与工具类里的默认 25 并不一致，管线侧传进来的帧率必须与切片时使用的帧率保持一致，否则窗口会随时间缓慢漂移，表现为画面与口播越到后面越对不上。

## 推理主流程：从参考图与音频到口播视频

推理入口是 process_video，它接收参考图路径、音频路径与十三个推理参数，返回最终视频的路径。整个过程可以拆成七步。

第一步读参考图并准备掩码。MTCNN 检测出所有人脸与置信度，第二步按置信度与面积挑出目标脸：先过滤掉置信度低于 0.8 的框，再在剩下的框里取面积最大的那个。第三步按掩码膨胀比把掩码区域外扩，第四步按裁剪膨胀比把参考图与掩码一起裁成以脸为中心的正方形，第五步把两者缩放到目标宽高。

第六步把处理好的图与掩码送进推理管线。图从 OpenCV 的 BGR 通道顺序转成 RGB，掩码归一化到 0 到 1 并补成单通道的批次张量。管线返回潜变量形式的视频，第七步把潜变量解码成像素并封装成 mp4，再由 moviepy 把原始音频贴回视频轨，输出最终文件。

| 阶段 | 输入 | 处理 | 输出 |
|---|---|---|---|
| 人脸检测 | 参考图 | MTCNN 检测全部人脸与置信度 | 边界框与置信度数组 |
| 目标选择 | 边界框与置信度 | 置信度过滤后取面积最大者 | 单个脸部框或空值 |
| 掩码构造 | 脸部框 | 按膨胀比外扩并二值化 | 人脸掩码 |
| 方形裁剪 | 参考图与掩码 | 以脸为中心取正方形并缩放 | 同尺寸的图与掩码 |
| 管线推理 | 图、掩码、音频、参数 | 逐帧去噪生成潜变量 | 潜变量视频 |
| 网格保存 | 潜变量视频 | 解码拼帧并封装 | 无声 mp4 |
| 混音封装 | 无声 mp4 与原音频 | 贴合音轨并重新编码 | 带声 mp4 |

找不到人脸时的兜底值得单独说。代码在选不出目标脸时，把整张图的掩码全部置为 255，也就是全白掩码，含义是整张图都参与条件控制，而不是只控制脸部区域。后果是画面整体跟着音频变化，人物不再保持静止。

随机种子这块代码写得很稳妥。种子为正数时按给定种子生成，为负数时才退回随机取值，区间在一百到一百万之间。这意味着同一张图、同一段音频、同一组参数可以复现出同一个视频，调试和对比才有意义。

## 输出工具链：网格拼帧、视频封装与方形裁剪

推理前后要落两个文件，中间靠一组工具函数连接，这些函数集中在项目的工具模块里。

```python
import importlib
import os
import os.path as osp
import shutil
import sys
from pathlib import Path

import av
import numpy as np
import torch
import torchvision
from einops import rearrange
from PIL import Image


def seed_everything(seed):
    import random

    import numpy as np

    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    np.random.seed(seed % (2**32))
    random.seed(seed)


def import_filename(filename):
    spec = importlib.util.spec_from_file_location("mymodule", filename)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def delete_additional_ckpt(base_path, num_keep):
    dirs = []
    for d in os.listdir(base_path):
        if d.startswith("checkpoint-"):
            dirs.append(d)
    num_tot = len(dirs)
    if num_tot <= num_keep:
        return
    # ensure ckpt is sorted and delete the ealier!
    del_dirs = sorted(dirs, key=lambda x: int(x.split("-")[-1]))[: num_tot - num_keep]
    for d in del_dirs:
        path_to_dir = osp.join(base_path, d)
        if osp.exists(path_to_dir):
            shutil.rmtree(path_to_dir)


def save_videos_from_pil(pil_images, path, fps=8, audio_path=None):
    import av

    save_fmt = Path(path).suffix
    os.makedirs(os.path.dirname(path), exist_ok=True)
    width, height = pil_images[0].size

    if save_fmt == ".mp4":
        codec = "libx264"
        container = av.open(path, "w")
        stream = container.add_stream(codec, rate=fps)

        stream.width = width
        stream.height = height

        for pil_image in pil_images:
            # pil_image = Image.fromarray(image_arr).convert("RGB")
            av_frame = av.VideoFrame.from_image(pil_image)
            container.mux(stream.encode(av_frame))
        container.mux(stream.encode())
        container.close()

    elif save_fmt == ".gif":
        pil_images[0].save(
            fp=path,
            format="GIF",
            append_images=pil_images[1:],
            save_all=True,
            duration=(1 / fps * 1000),
            loop=0,
        )
    else:
        raise ValueError("Unsupported file type. Use .mp4 or .gif.")


def save_videos_grid(videos: torch.Tensor, path: str, audio_path=None, rescale=False, n_rows=6, fps=8):
    videos = rearrange(videos, "b c t h w -> t b c h w")
    height, width = videos.shape[-2:]
    outputs = []

    for x in videos:
        x = torchvision.utils.make_grid(x, nrow=n_rows)  # (c h w)
        x = x.transpose(0, 1).transpose(1, 2).squeeze(-1)  # (h w c)
        if rescale:
            x = (x + 1.0) / 2.0  # -1,1 -> 0,1
        x = (x * 255).numpy().astype(np.uint8)
        x = Image.fromarray(x)

        outputs.append(x)

    os.makedirs(os.path.dirname(path), exist_ok=True)

    save_videos_from_pil(outputs, path, fps, audio_path=audio_path)


def read_frames(video_path):
    container = av.open(video_path)

    video_stream = next(s for s in container.streams if s.type == "video")
    frames = []
    for packet in container.demux(video_stream):
        for frame in packet.decode():
            image = Image.frombytes(
                "RGB",
                (frame.width, frame.height),
                frame.to_rgb().to_ndarray(),
            )
            frames.append(image)

    return frames


def get_fps(video_path):
    container = av.open(video_path)
    video_stream = next(s for s in container.streams if s.type == "video")
    fps = video_stream.average_rate
    container.close()
    return fps


def crop_and_pad(image, rect):
    x0, y0, x1, y1 = rect
    h, w = image.shape[:2]

    # 确保坐标在图像范围内
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(w, x1), min(h, y1)

    # 计算原始框的宽度和高度
    width = x1 - x0
    height = y1 - y0

    # 使用较小的边长作为裁剪正方形的边长
    side_length = min(width, height)

    # 计算正方形框中心点
    center_x = (x0 + x1) // 2
    center_y = (y0 + y1) // 2

    # 重新计算正方形框的坐标
    new_x0 = max(0, center_x - side_length // 2)
    new_y0 = max(0, center_y - side_length // 2)
    new_x1 = min(w, new_x0 + side_length)
    new_y1 = min(h, new_y0 + side_length)

    # 最终裁剪框的尺寸修正（确保是正方形）
    if (new_x1 - new_x0) != (new_y1 - new_y0):
        side_length = min(new_x1 - new_x0, new_y1 - new_y0)
        new_x1 = new_x0 + side_length
        new_y1 = new_y0 + side_length

    # 裁剪图像
    cropped_image = image[new_y0:new_y1, new_x0:new_x1]

    return cropped_image, (new_x0, new_y0, new_x1, new_y1)
```

本讲实际调用到的只有两个。一个是 save_videos_grid，它把批量视频张量按批次、时间、通道、高、宽的排布重排成逐帧序列，每一帧用网格拼图工具合成一张图，再转成 PIL 图像对象交给落盘函数。另一个是 crop_and_pad，它把人脸区域裁成正方形：先钳制坐标到图像范围内，取短边作为正方形边长，以原框中心为新框中心重新计算，必要时再修正一次边长，最后返回裁剪结果与实际使用的矩形。

| 工具函数 | 作用 | 本讲是否直接调用 |
|---|---|---|
| crop_and_pad | 以人脸为中心裁正方形并返回实际矩形 | 是，参考图与掩码各调一次 |
| save_videos_grid | 潜变量张量转逐帧网格图并落盘 | 是，无声 mp4 由它产出 |
| save_videos_from_pil | 图像序列封装成 mp4 或 gif | 是，被上一项调用 |
| seed_everything | 统一设置 torch、numpy、random 的随机种子 | 否，脚本用的是局部手动设种子 |
| read_frames | 从视频里逐帧读出图像 | 否，供批处理脚本使用 |
| get_fps | 读取视频的平均帧率 | 否，供批处理脚本使用 |

网格拼帧那一步有一个容易忽略的参数。默认的每行帧数是六，而本讲调用时传的是一，也就是一行只放一帧。原因是本讲一次只生成一段视频，网格的作用只是把批次摊平成可存储的画面序列；批量生成时才会用到多列的排布。

视频封装那一层同时支持 mp4 与 gif 两种后缀，mp4 走 libx264 编码并写入指定帧率，gif 走图像库的逐帧追加并按帧时长计算每帧停留时间。落到别的后缀直接抛值错误，避免生成一个打不开却没有任何提示的文件。

## 部署、启动参数与算力成本

代码写好不等于能跑。这一节是本讲真正交付给运维的部分，一份服务器侧的改动清单。

| 改动项 | 操作 | 是否必须 | 漏掉的后果 |
|---|---|---|---|
| 主脚本 | 上传改造后的 webgui.py | 必须 | 服务还是旧版，没有文案与语音入口 |
| 依赖清单 | 上传补过依赖的 requirements.txt | 必须 | 缺依赖时导入阶段直接报错 |
| 环境变量 | 上传 .env | 必须 | 读不到密钥与地址，两条链路都不通 |
| 音频目录 | 新建 storage/audio | 必须 | 点转换语音时写文件失败 |
| 依赖安装 | 按新的依赖清单重装 | 必须 | 同上 |
| 启动参数 | 把服务端口从 7680 改到 3000 | 可选 | 端口冲突或与既有服务撞车 |

启动脚本的参数解析器定义了两个选项，服务名默认监听所有网卡，服务端口默认 7680。本讲把端口改到 3000 启动，浏览器访问对应 IP 的 3000 端口就能看到改造后的页面。改端口时别忘了服务名那一项：默认值已经是全网卡监听，若被改回回环地址，远程访问会失败，现象是页面能打开却加载不出静态资源。

| 指标 | 观测值 | 说明 |
|---|---|---|
| 采样步数 | 三十步 | 扩散采样的迭代次数 |
| 单步耗时 | 约十八秒 | 取决于显卡与分辨率 |
| 输入音频长度 | 约两秒 | 一段短口播文案 |
| 整体观感 | 画面连贯、口播清晰 | 两秒样本不足以判断长片稳定性 |
| 长视频折算 | 一两分钟可能需要数小时 | 算力密集型任务的典型量级 |

这组数字是本讲最需要记住的部分。三十步采样、每步约十八秒，两秒的音频要走完接近九分钟的推理，而要生成一两分钟的口播视频，耗时是小时量级。这个模型的开销结构很清楚：主要成本落在采样步数与每步的单帧计算量上，音频长度只通过帧数间接影响它。

想提速有四条路，按性价比排序：换更更强的显卡、降采样步数、降分辨率与帧长、换用只加载第一阶段权重的轻量分支。显卡是唯一能改变量级的手段，其余三项都在参数侧，代价是细节与稳定性下降。

| 手段 | 操作 | 时间收益 | 代价 |
|---|---|---|---|
| 更换显卡 | 换更高算力的卡 | 量级提升 | 采购成本 |
| 降低采样步数 | 调小步数滑块 | 线性下降 | 细节与稳定性下降 |
| 降低分辨率与帧长 | 调小宽高与帧长滑块 | 明显下降 | 画面变小，动作幅度受限 |
| 使用半精度 | 主配置精度选 fp16 | 明显下降 | 个别算子可能精度不稳 |

## 代码

本讲交付三样东西：改造后的 EchoMimic 主脚本、配套的环境变量文件、以及两条启动命令。三个代码块都放在这一节，代码量最大的是主脚本。

工程目录结构如下，改造点集中在 webui.py、requirements.txt 与 .env 三处。

```text
echomimic/
├── assets/                       # 素材资源
├── configs/                      # 配置目录
│   └── prompts/
│       └── animation.yaml        # 主配置：权重路径、精度、推理配置入口
├── models/
│   └── whisper/                  # Whisper 权重目录
├── src/
│   ├── models/
│   │   ├── face_locator.py       # 人脸定位器
│   │   ├── unet_2d_condition.py  # 参考 UNet
│   │   ├── unet_3d_echo.py       # 去噪 UNet
│   │   └── whisper/
│   │       └── audio2feature.py  # 音频特征提取
│   ├── pipelines/
│   │   └── pipeline_echo_mimic.py
│   └── utils/
│       └── util.py               # 视频保存、方形裁剪等工具
├── storage/
│   └── audio/                    # TTS 生成的 mp3，按 uuid 命名
├── output/
│   └── tmp/                      # 推理产出的 mp4
├── .env                          # 环境变量，含凭证，不入库
├── .gitignore
├── requirements.txt              # 补入 python-dotenv 与 openai
├── webgui.py                     # 本讲改造的主文件
├── demo_motion_sync.py
├── infer_audio2vid.py
├── infer_audio2vid_acc.py
├── infer_audio2vid_pose.py
├── infer_audio2vid_pose_acc.py
├── LICENSE
└── README.md
```

主脚本是本讲的全部改造载体，三百五十九行，包含六个模型的初始化、推理主流程、两条新链路、界面声明与启动参数。

```python
#!/usr/bin/env python
# -*- coding: UTF-8 -*-
'''
webui
'''
import argparse
import os
import random
import uuid
from pathlib import Path

import cv2
import dotenv
import gradio as gr
import numpy as np
import requests
import torch
from PIL import Image
from diffusers import AutoencoderKL, DDIMScheduler
from facenet_pytorch import MTCNN
from moviepy.editor import VideoFileClip, AudioFileClip
from omegaconf import OmegaConf
from openai import OpenAI

from src.models.face_locator import FaceLocator
from src.models.unet_2d_condition import UNet2DConditionModel
from src.models.unet_3d_echo import EchoUNet3DConditionModel
from src.models.whisper.audio2feature import load_audio_model
from src.pipelines.pipeline_echo_mimic import Audio2VideoPipeline
from src.utils.util import save_videos_grid, crop_and_pad

dotenv.load_dotenv()

default_values = {
    "width": 512,
    "height": 512,
    "length": 1200,
    "seed": 420,
    "facemask_dilation_ratio": 0.1,
    "facecrop_dilation_ratio": 0.5,
    "context_frames": 12,
    "context_overlap": 3,
    "cfg": 2.5,
    "steps": 30,
    "sample_rate": 16000,
    "fps": 24,
    "device": "cuda"
}

ffmpeg_path = os.getenv('FFMPEG_PATH')
if ffmpeg_path is None:
    print(
        "please download ffmpeg-static and export to FFMPEG_PATH. \nFor example: export FFMPEG_PATH=/musetalk/ffmpeg-4.4-amd64-static")
elif ffmpeg_path not in os.getenv('PATH'):
    print("add ffmpeg to path")
    os.environ["PATH"] = f"{ffmpeg_path}:{os.environ['PATH']}"

config_path = "./configs/prompts/animation.yaml"
config = OmegaConf.load(config_path)
if config.weight_dtype == "fp16":
    weight_dtype = torch.float16
else:
    weight_dtype = torch.float32

device = "cuda"
if not torch.cuda.is_available():
    device = "cpu"

inference_config_path = config.inference_config
infer_config = OmegaConf.load(inference_config_path)

############# model_init started #############
## vae init
vae = AutoencoderKL.from_pretrained(config.pretrained_vae_path).to("cuda", dtype=weight_dtype)

## reference net init
reference_unet = UNet2DConditionModel.from_pretrained(
    config.pretrained_base_model_path,
    subfolder="unet",
).to(dtype=weight_dtype, device=device)
reference_unet.load_state_dict(torch.load(config.reference_unet_path, map_location="cpu"))

## denoising net init
if os.path.exists(config.motion_module_path):
    ### stage1 + stage2
    denoising_unet = EchoUNet3DConditionModel.from_pretrained_2d(
        config.pretrained_base_model_path,
        config.motion_module_path,
        subfolder="unet",
        unet_additional_kwargs=infer_config.unet_additional_kwargs,
    ).to(dtype=weight_dtype, device=device)
else:
    ### only stage1
    denoising_unet = EchoUNet3DConditionModel.from_pretrained_2d(
        config.pretrained_base_model_path,
        "",
        subfolder="unet",
        unet_additional_kwargs={
            "use_motion_module": False,
            "unet_use_temporal_attention": False,
            "cross_attention_dim": infer_config.unet_additional_kwargs.cross_attention_dim
        }
    ).to(dtype=weight_dtype, device=device)

denoising_unet.load_state_dict(torch.load(config.denoising_unet_path, map_location="cpu"), strict=False)

## face locator init
face_locator = FaceLocator(320, conditioning_channels=1, block_out_channels=(16, 32, 96, 256)).to(dtype=weight_dtype,
                                                                                                  device="cuda")
face_locator.load_state_dict(torch.load(config.face_locator_path))

## load audio processor params
audio_processor = load_audio_model(model_path=config.audio_model_path, device=device)

## load face detector params
face_detector = MTCNN(image_size=320, margin=0, min_face_size=20, thresholds=[0.6, 0.7, 0.7], factor=0.709,
                      post_process=True, device=device)

############# model_init finished #############

sched_kwargs = OmegaConf.to_container(infer_config.noise_scheduler_kwargs)
scheduler = DDIMScheduler(**sched_kwargs)

pipe = Audio2VideoPipeline(
    vae=vae,
    reference_unet=reference_unet,
    denoising_unet=denoising_unet,
    audio_guider=audio_processor,
    face_locator=face_locator,
    scheduler=scheduler,
).to("cuda", dtype=weight_dtype)


def select_face(det_bboxes, probs):
    ## max face from faces that the prob is above 0.8
    ## box: xyxy
    if det_bboxes is None or probs is None:
        return None
    filtered_bboxes = []
    for bbox_i in range(len(det_bboxes)):
        if probs[bbox_i] > 0.8:
            filtered_bboxes.append(det_bboxes[bbox_i])
    if len(filtered_bboxes) == 0:
        return None
    sorted_bboxes = sorted(filtered_bboxes, key=lambda x: (x[3] - x[1]) * (x[2] - x[0]), reverse=True)
    return sorted_bboxes[0]


def process_video(uploaded_img, uploaded_audio, width, height, length, seed, facemask_dilation_ratio,
                  facecrop_dilation_ratio, context_frames, context_overlap, cfg, steps, sample_rate, fps, device):
    if seed is not None and seed > -1:
        generator = torch.manual_seed(seed)
    else:
        generator = torch.manual_seed(random.randint(100, 1000000))

    #### face musk prepare
    face_img = cv2.imread(uploaded_img)
    face_mask = np.zeros((face_img.shape[0], face_img.shape[1])).astype('uint8')
    det_bboxes, probs = face_detector.detect(face_img)
    select_bbox = select_face(det_bboxes, probs)
    if select_bbox is None:
        face_mask[:, :] = 255
    else:
        xyxy = select_bbox[:4]
        xyxy = np.round(xyxy).astype('int')
        rb, re, cb, ce = xyxy[1], xyxy[3], xyxy[0], xyxy[2]
        r_pad = int((re - rb) * facemask_dilation_ratio)
        c_pad = int((ce - cb) * facemask_dilation_ratio)
        face_mask[rb - r_pad: re + r_pad, cb - c_pad: ce + c_pad] = 255

        #### face crop
        r_pad_crop = int((re - rb) * facecrop_dilation_ratio)
        c_pad_crop = int((ce - cb) * facecrop_dilation_ratio)
        crop_rect = [max(0, cb - c_pad_crop), max(0, rb - r_pad_crop), min(ce + c_pad_crop, face_img.shape[1]),
                     min(re + r_pad_crop, face_img.shape[0])]
        face_img, _ = crop_and_pad(face_img, crop_rect)
        face_mask, _ = crop_and_pad(face_mask, crop_rect)
        face_img = cv2.resize(face_img, (width, height))
        face_mask = cv2.resize(face_mask, (width, height))

    ref_image_pil = Image.fromarray(face_img[:, :, [2, 1, 0]])
    face_mask_tensor = torch.Tensor(face_mask).to(dtype=weight_dtype, device="cuda").unsqueeze(0).unsqueeze(
        0).unsqueeze(0) / 255.0

    video = pipe(
        ref_image_pil,
        uploaded_audio,
        face_mask_tensor,
        width,
        height,
        length,
        steps,
        cfg,
        generator=generator,
        audio_sample_rate=sample_rate,
        context_frames=context_frames,
        fps=fps,
        context_overlap=context_overlap
    ).videos

    save_dir = Path("output/tmp")
    save_dir.mkdir(exist_ok=True, parents=True)
    output_video_path = save_dir / "output_video.mp4"
    save_videos_grid(video, str(output_video_path), n_rows=1, fps=fps)

    video_clip = VideoFileClip(str(output_video_path))
    audio_clip = AudioFileClip(uploaded_audio)
    final_output_path = save_dir / "output_video_with_audio.mp4"
    video_clip = video_clip.set_audio(audio_clip)
    video_clip.write_videofile(str(final_output_path), codec="libx264", audio_codec="aac")

    return final_output_path


def fetch_data(query: str):
    """调用开放API获取对应Agent生成的文案内容"""
    # 1.从环境变量中获取数据
    url = os.getenv("LLMOPS_API_BASE")
    api_key = os.getenv("LLMOPS_API_KEY")
    app_id = os.getenv("LLMOPS_APP_ID")

    # 2.组装请求头
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    # 3.组装请求数据
    request_body = {
        "app_id": app_id,
        "end_user_id": "",
        "conversation_id": "",
        "stream": False,
        "query": query,
        "image_urls": [],
    }

    try:
        # 4.使用requests包发起post请求
        response = requests.post(url, json=request_body, headers=headers)
        if response.status_code == 200:
            data = response.json()
            return data["data"]["answer"]
        else:
            return f"请求失败: {response.status_code}"
    except Exception as e:
        return f"请求异常: {str(e)}"


def text_to_speech(text: str):
    """将传递的文本转换成音频数据"""
    try:
        client = OpenAI(
            api_key=os.getenv("OPENAI_API_KEY"),
            base_url=os.getenv("OPENAI_API_BASE"),
        )
        response = client.audio.speech.create(
            model="tts-1",
            voice="alloy",
            response_format="mp3",
            input=text,
        )
        audio_file = Path(__file__).parent / f"storage/audio/{str(uuid.uuid4())}.mp3"
        response.stream_to_file(audio_file)
        return audio_file
    except Exception as e:
        return f"语音生成失败: {str(e)}"


with gr.Blocks() as demo:
    gr.Markdown('# EchoMimic')
    gr.Markdown('![]()')
    with gr.Row():
        with gr.Column():
            # 数字人主题输入框&点击按钮
            input_box = gr.Textbox(label="文案主题", placeholder="请输入数字人口播文案主题")
            fetch_button = gr.Button("获取文案")
            output_box = gr.Textbox(
                label="文案内容",
                placeholder="请输入数字人口播文案内容或通过AI生成",
                lines=5,
                interactive=True
            )

            # 将文案装换成音频
            tts_button = gr.Button("转换为语音")
            uploaded_audio = gr.Audio(type="filepath", label="Input Audio")
            uploaded_img = gr.Image(type="filepath", label="Reference Image")

            # 绑定事件
            fetch_button.click(fetch_data, inputs=input_box, outputs=output_box)
            tts_button.click(text_to_speech, inputs=output_box, outputs=uploaded_audio)
        with gr.Column():
            output_video = gr.Video()

    with gr.Accordion("Configuration", open=False):
        width = gr.Slider(label="Width", minimum=128, maximum=1024, value=default_values["width"])
        height = gr.Slider(label="Height", minimum=128, maximum=1024, value=default_values["height"])
        length = gr.Slider(label="Length", minimum=100, maximum=5000, value=default_values["length"])
        seed = gr.Slider(label="Seed", minimum=0, maximum=10000, value=default_values["seed"])
        facemask_dilation_ratio = gr.Slider(label="Facemask Dilation Ratio", minimum=0.0, maximum=1.0, step=0.01,
                                            value=default_values["facemask_dilation_ratio"])
        facecrop_dilation_ratio = gr.Slider(label="Facecrop Dilation Ratio", minimum=0.0, maximum=1.0, step=0.01,
                                            value=default_values["facecrop_dilation_ratio"])
        context_frames = gr.Slider(label="Context Frames", minimum=0, maximum=50, step=1,
                                   value=default_values["context_frames"])
        context_overlap = gr.Slider(label="Context Overlap", minimum=0, maximum=10, step=1,
                                    value=default_values["context_overlap"])
        cfg = gr.Slider(label="CFG", minimum=0.0, maximum=10.0, step=0.1, value=default_values["cfg"])
        steps = gr.Slider(label="Steps", minimum=1, maximum=100, step=1, value=default_values["steps"])
        sample_rate = gr.Slider(label="Sample Rate", minimum=8000, maximum=48000, step=1000,
                                value=default_values["sample_rate"])
        fps = gr.Slider(label="FPS", minimum=1, maximum=60, step=1, value=default_values["fps"])
        device = gr.Radio(label="Device", choices=["cuda", "cpu"], value=default_values["device"])

    generate_button = gr.Button("Generate Video")


    def generate_video(uploaded_img, uploaded_audio, width, height, length, seed, facemask_dilation_ratio,
                       facecrop_dilation_ratio, context_frames, context_overlap, cfg, steps, sample_rate, fps, device):
        final_output_path = process_video(
            uploaded_img, uploaded_audio, width, height, length, seed, facemask_dilation_ratio, facecrop_dilation_ratio,
            context_frames, context_overlap, cfg, steps, sample_rate, fps, device
        )
        output_video = final_output_path
        return final_output_path


    generate_button.click(
        generate_video,
        inputs=[
            uploaded_img,
            uploaded_audio,
            width,
            height,
            length,
            seed,
            facemask_dilation_ratio,
            facecrop_dilation_ratio,
            context_frames,
            context_overlap,
            cfg,
            steps,
            sample_rate,
            fps,
            device
        ],
        outputs=output_video
    )
parser = argparse.ArgumentParser(description='EchoMimic')
parser.add_argument('--server_name', type=str, default='0.0.0.0', help='Server name')
parser.add_argument('--server_port', type=int, default=7680, help='Server port')
args = parser.parse_args()

# demo.launch(server_name=args.server_name, server_port=args.server_port, inbrowser=True)

if __name__ == '__main__':
    # demo.launch(server_name='0.0.0.0')
    demo.launch(server_name=args.server_name, server_port=args.server_port, inbrowser=True)
```

这份主脚本与原版 EchoMimic 的差别集中在四处：顶部新增环境变量加载与 TTS 客户端导入；模型初始化之前新增开放 API 与 TTS 两个函数；界面声明处新增三个控件与两个按钮；音频落盘路径指向 storage/audio 目录。

环境变量文件提供五个键，全部来自上一讲那份配置，值需要换成自己的。

```bash
OPENAI_API_KEY=<你的值>
OPENAI_API_BASE=<你的值>
LLMOPS_APP_ID=<你的值>
LLMOPS_API_KEY=<你的值>
LLMOPS_API_BASE=<你的值>
```

启动命令两条，先装依赖再拉起服务。服务端口按需要传参，默认是 7680。

```bash
pip install -r requirements.txt
python "webgui.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| Gradio | gr.Blocks | 上下文管理器，块内声明全部组件 | 布局容器，最后调用 launch 启动 |
| Gradio | gr.Row 与 gr.Column | 行内按 scale 分配宽度 | 布局容器，本身不携带数据 |
| Gradio | gr.Textbox | label, placeholder, lines, interactive | 字符串输入与回填 |
| Gradio | gr.Button | 构造参数为按钮文案 | 事件触发源 |
| Gradio | gr.Audio | type 取 filepath 时后端返回路径 | 文件路径字符串 |
| Gradio | gr.Image 与 gr.Video | type 取 filepath 时后端返回路径 | 文件路径字符串 |
| Gradio | 组件事件绑定 | 触发源, 处理函数, 输入组件, 输出组件 | 函数返回值填入目标组件 |
| OpenAI 客户端 | 客户端构造 | 传入密钥与接入地址 | 语音合成客户端 |
| OpenAI 客户端 | 语音合成调用 | 模型名, 音色名, 响应格式, 文本 | 语音响应对象 |
| OpenAI 客户端 | 响应的流式写文件方法 | 传入目标文件路径 | 写入完成返回文件路径 |
| requests | POST 请求 | 目标地址, JSON 请求体, 请求头字典 | 响应对象，状态码与 JSON 体 |
| diffusers | AutoencoderKL 的预训练加载 | 权重目录或路径 | VAE 模型对象 |
| diffusers | DDIMScheduler | 关键字参数形式的调度器配置 | 采样调度器 |
| omegaconf | OmegaConf.load 与 to_container | 配置路径，容器转换 | 配置对象与原生字典 |
| facenet_pytorch | MTCNN | 图片尺寸, 边距, 最小人脸尺寸, 阈值, 缩放系数 | 人脸检测器，detect 返回边界框与置信度 |
| Whisper | 模型转写 | 音频文件路径 | 分段结果，含编码嵌入 |
| moviepy | 视频片段与音频片段 | 文件路径 | 片段对象，可设置音轨并写出 |

## Demo 示例

本讲的验证分三段：工程段确认部署与启动，链路段确认两条 Agent 能力，推理段确认视频产出。

| 步骤 | 操作 | 预期结果 | 判定标准 |
|---|---|---|---|
| 1 | 上传主脚本、依赖清单与环境变量文件 | 服务器上三个文件已更新 | 内容与本地一致 |
| 2 | 新建 storage/audio 目录 | 目录存在且可写 | 目录存在 |
| 3 | 按依赖清单重装依赖 | 安装无冲突 | 导入 gradio 与 openai 不报错 |
| 4 | 启动服务并访问 3000 端口 | 页面正常渲染 | 左侧列多出文案与语音控件 |
| 5 | 输入「你好」并点获取文案 | 文案框出现内容 | 内容与主题相关，未报鉴权失败 |
| 6 | 手动改写文案后点转换为语音 | 音频组件出现可播放文件 | 能播放，内容与文案一致 |
| 7 | 上传参考图 | 图片组件显示预览 | 上传成功 |
| 8 | 点生成视频 | 终端出现采样进度 | 进度持续推进，步数递增 |
| 9 | 等待推理结束 | 视频组件出现可播放文件 | 文件可播放 |
| 10 | 播放视频核对音画 | 口播与画面同步 | 无明显漂移，音轨存在 |

第 5 步如果拿到的是鉴权失败而不是文案，先看环境变量文件有没有上传、dotenv 有没有加载；第 6 步如果报文件写入失败，看 storage/audio 目录是不是漏建了；第 8 步如果终端停在模型加载阶段还没进采样，看显存够不够、权重路径对不对；第 9 步如果视频出来了但没有声音，看音频路径与混音那一步的编码器。

排查顺序建议固定为：先看页面能不能打开，再单独验开放 API 的返回，再单独点转换语音，最后才看推理阶段。这条链路横跨三个外部依赖，先定位是哪个依赖坏了，比在页面上反复点高效得多。

## 面试可能被问到的问题

**上一讲的 Gradio Demo 与 EchoMimic 的 webgui.py 是什么关系，本讲迁移了哪些部分？**

迁移的是界面与两条调用链，不是模型。上一讲的 Demo 负责主题到文案、文案到音频，EchoMimic 负责参考图加音频到视频，本讲把开放 API 与 TTS 两个函数搬进 EchoMimic 主脚本，加三个控件与两个按钮，TTS 产物直接落进它原有的音频组件。六个模型与推理管线一行未动。

**为什么 TTS 生成的音频要落盘再回填组件，而不是直接把字节流返回？**

因为下游要用两遍这段音频。一遍喂给 Whisper 抽特征，一遍交给 moviepy 做混音封装，两者的接口都接受文件路径。落盘之后三方读同一个文件，省掉重复解码。组件的类型设为 filepath，回填的必须是路径而不是字节流，类型对不上组件就显示不出音频。

**请求头里的 Authorization 少写 f 前缀会发生什么？**

花括号会原样发出，服务端收到的是一段字面量文本而不是真实密钥，结果是每次调用都未授权。这种故障不抛异常、不崩溃，界面上只是显示一句失败提示，看起来像服务端的问题，排查时反而更费时间。区别只在一个字符，但它的表现是静默失败。

**请求体里 conversation_id 与 end_user_id 都传空字符串，分别表示什么？**

conversation_id 是会话标识，传空表示每次都是全新会话、不带历史上下文，代价是不能在同一个会话里追问。end_user_id 是终端用户标识，传空表示不区分调用方，适合单机自用或多用户共用配额。做多用户分账或按用户统计调用量时，两者都要填真实值。

**text_to_speech 的返回值类型与音频组件的 type 参数之间是什么契约？**

组件的 type 设为 filepath 时，后端必须返回文件路径，Gradio 拿到后把文件推给浏览器；返回字节流或者采样数组都会类型不匹配。函数返回的是路径对象，Gradio 会转成字符串处理。最常见的错是返回文本内容而不是路径，现象是组件显示不出音频。

**storage/audio 目录为什么必须先手工建好，代码里哪一处决定了这件事？**

落盘路径由主脚本所在目录加 storage/audio 加 uuid 加 mp3 后缀拼成，代码里没有创建目录的动作，流式写文件在目录不存在时直接抛异常。这个坑的特点是部署阶段看不出来，第一次点转换语音才暴露，属于上线前必须一次性做完的事。

**新增的两个按钮为什么复用 EchoMimic 原有的音频组件，而不是自己再放一个？**

原生音频组件在页面上同时是程序写入的播放目标和用户手动上传的入口。再建一个组件就出现两条音频通路，TTS 产出的走一条、用户上传的走另一条，而下游推理函数只认其中一个。复用之后无论音频从哪来，推理拿到的都是同一个组件的值，用户也少一次上传动作。

**六个模型分别承担什么职责，去掉哪一个会最先出问题？**

VAE 负责图像与潜变量互转，参考 UNet 提取参考图外观特征，去噪 UNet 逐帧去噪生成潜变量，人脸定位器把掩码编码成条件张量，音频处理器抽帧级特征，人脸检测器找脸。去掉任何一个都会崩，但最先出问题的是检测器与定位器：没有它们就没有条件张量，画面会退化成整图跟随音频。

**去噪网络初始化为什么要按 motion_module 权重是否存在走两条分支？**

因为模型有两个训练阶段，第一阶段只有图像到视频的基础能力，第二阶段额外引入运动模块做动作表达。权重存在就加载两阶段配置，打开运动模块与时间注意力；不存在就退回第一阶段组合，把这两个开关都关掉，只保留跨注意力维度。

**加载权重时把张量映射到 CPU、放宽严格匹配，各自解决什么问题？**

映射到 CPU 是为了避免显卡上同时存在两份权重造成显存峰值，先在内存里装载再交给模型搬运。放宽严格匹配允许权重与结构存在不匹配的键，好处是部分权重的检查点也能加载，代价是路径拼错时会静默加载出随机初始化的模型，输出正常但质量极差。

**人脸定位器的输入通道与输出通道分别是多少，320 这个数字从哪来？**

输入是二值人脸掩码，通道数为一；输出是条件张量，通道数取 320，对齐的是 VAE 潜空间通道数，这是条件张量能与图像潜变量逐元素相乘的前提。运行时传入的通道元组比类里的默认值更大一级，条件更细，显存与算力也更高。

**Whisper 特征是 50 FPS，视频帧率默认 24，这个不匹配是怎么处理的？**

靠显式换算：视频帧号乘以 50 再除以视频帧率，得到音频特征数组里的下标，再按左右窗口展开取出该帧特征。帧率取 25 时比例正好是二倍，取 24 时是 2.0833，除不尽才必须换算。帧率与切片时不一致时窗口会缓慢漂移，表现为越到后面音画越对不上。

**目标人脸是怎么挑出来的，找不到人脸时代码怎么处理？**

两级筛选。先用 0.8 的置信度门槛滤掉不可靠的框，再在剩下的框里按面积排序取最大的那个，也就是画面里最显著的脸。找不到时不是报错退出，而是把整张图的掩码全部置为 255，含义是整图参与条件控制，后果是人物不再保持静止。

**三十步采样、每步约十八秒，折算下来是什么量级的成本？**

两秒的音频要走完接近九分钟，而生成一两分钟的口播视频就是小时量级。开销结构很清楚：成本主要落在采样步数与每步的单帧计算量上，音频长度只是通过帧数间接影响它。提速的性价比排序是换显卡、降采样步数、降分辨率与帧长、启用半精度，前两项影响最大，前者能改变量级。

**启动脚本时检查 FFmpeg 的 PATH，关系到链路上的哪两个环节？**

关系到两个媒体处理环节：Whisper 解码音频依赖外部的 ffmpeg 可执行文件，moviepy 的音视频读写同样依赖它。缺了 ffmpeg 的症状并不直观，通常是音频长度为零或视频封装报错，而不是一句明确的缺失提示，所以在启动阶段检查更划算。

## 参考文档

- Gradio 官方文档（https://www.gradio.app/docs/），对应「界面改造」与「部署、启动参数与算力成本」两节，组件参数、事件绑定的四个元素以及不同版本之间的写法差异都可以在这里查证。
- OpenAI 语音合成接口文档（https://platform.openai.com/docs/api-reference/audio/createSpeech），对应「语音合成链路」一节，模型名、音色名、响应格式三个参数与流式写文件的用法以这份说明为准。
- Hugging Face diffusers 文档（https://huggingface.co/docs/diffusers/），对应「模型初始化的六个阶段与管线装配」一节，VAE 与 UNet 的预训练加载接口、调度器的参数形式都可以在这里核对。

## 总结

- **本讲是把两页合成一页的迁移**：Agent 侧的开放 API 与 TTS 两个函数搬进 EchoMimic 主脚本，新增三个控件与两个按钮，TTS 产物直接回填原生音频组件，模型侧六个模块一行不动。
- **迁移的难点不在代码而在依赖与环境**：依赖清单要补两个包，环境变量文件要上传，storage/audio 目录必须先建，这三件事漏任何一件都会在第一次点击时才暴露。
- **请求构造的坑集中在两处**：鉴权头少一个 f 前缀会静默失败成鉴权错误，响应取值路径必须落到 data 里的答案层，否则界面上会出现一整坨结构化内容。
- **六个模型在启动时全部加载**：VAE、参考 UNet、去噪 UNet、人脸定位器、音频处理器、人脸检测器，去噪网络还按运动模块权重是否存在分两条分支，启动慢与显存占用高都是这个设计的直接后果。
- **音频与视频的时间对齐靠显式换算**：Whisper 特征固定 50 FPS，视频帧率可变，两者不一致时窗口会缓慢漂移，音画会越到后面越对不上。
- **推理成本是量级问题不是调参问题**：三十步、每步约十八秒，两秒音频接近九分钟，长视频是小时量级，提速的有效手段只有换显卡、降步数、降分辨率与半精度。
- **排查按三段切开**：先看页面能不能开，再单独验开放 API，再单独验 TTS，最后才看推理阶段。这条链路横跨三个外部依赖，先定位坏在哪个依赖，比在页面上反复点高效得多。

相关度：100%。是否需要继续：否。代码是否可运行：是。
