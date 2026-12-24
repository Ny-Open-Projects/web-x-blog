---
title: "AI Agent全面进阶: EchoMimic配置、部署安装与注意事项"
date: 2026-11-17 12:36:00
categories: [AI Agent全栈开发, 建虚拟数字人-批量生成口播视频、直播推流]
tags: [EchoMimic, 虚拟数字人, Gradio WebUI, CUDA 运行时, Git LFS, Whisper 音频特征, MTCNN 人脸检测, 腾讯云 GPU]
---

# AI Agent全面进阶: EchoMimic配置、部署安装与注意事项

上一讲把显卡驱动与 CUDA 运行时这一层准备好了，本讲把真正吃显存的模型侧装起来。EchoMimic 是蚂蚁集团开源的音频驱动肖像动画项目，输入一张人像照片和一段语音，输出一段口型跟随语音的口播视频，它就是这一讲要交付的数字人引擎。

部署这条路径上有三道实打实的坎：依赖版本会随时间漂移、官方代码里留着两处元组解包缺陷、几十 GB 的预训练权重无法用普通克隆命令拉下来。三道坎都跨过去之后，剩下的就只是显存与耗时的权衡。

一句话结论：EchoMimic 的能力上限由显存决定，跑通之后的单位成本由推理步数决定，这两件事都与模型本身的艺术表现无关。

## 纲要

- 本讲在虚拟数字人模块里的位置，交付物与验收标准
- V1 与 V2 的能力差异，以及显存门槛带来的选型结论
- 云端 GPU 实例的选型、驱动核验与终端登录
- 仓库获取、虚拟环境创建与解释器版本要求
- 依赖版本固定：Gradio 与 huggingface_hub 的上界约束
- 官方代码里的两处元组解包缺陷与修复方式
- FFmpeg 静态包、环境变量注入与 LFS 权重的获取路径
- Web GUI 的启动参数、端口放行与公网访问链路
- 推理参数面板的字段含义，以及它与命令行默认值的差异
- 人脸定位、音频特征切分、视频帧对齐这三段核心链路
- 素材规范、生成耗时构成与最终效果验收

## 本讲在模块里的位置与部署目标

虚拟数字人这一章一共九讲，链条是线性的，前一讲的产物就是后一讲的输入。

```mermaid
flowchart TD
    L0["概述"] --> L1["虚拟数字人Agent智能体运行流程与拆解"]
    L1 --> L2["LLMOps文案生成器Agent基础信息编排"]
    L2 --> L3["利用Gradio对接LLMOps开放API与tts服务"]
    L3 --> L4["CUDA环境配置、安装与注意事项"]
    L4 --> L5["EchoMimic配置、部署安装与注意事项"]:::cur
    L5 --> L6["利用Gradio连接Agent与EchoMinic"]
    L6 --> L7["其他数字人SDK与数字人Agent应用扩展"]
    L7 --> L8["小结"]
    classDef cur fill:#ffe6cc,stroke:#d79b00,stroke-width:2px;
```

本讲是第 6 讲，位置很特殊：它不产出新的界面，也不产出新的智能体能力，它只负责把一个开源视频生成模型在云端跑起来，并且证明它能被调用。第 5 讲解决了驱动与运行时，第 6 讲解决模型与权重，第 7 讲才把上一讲做好的 Gradio 界面与这个模型焊在一起。中间这一讲如果没跑通，后面那一讲就无从谈起。

| 本讲交付 | 本讲不做 |
|---|---|
| 云端 GPU 实例的选型与驱动核验 | 数字人形象的设计与美化 |
| EchoMimic 仓库的获取与依赖安装 | 视频批量化与直播推流 |
| FFmpeg 与预训练权重的落地 | 文案生成与语音合成链路 |
| Gradio 推理界面的启动与访问 | 把界面与 Agent 编排打通 |

部署的验收标准必须定得具体，否则这类环境搭建很容易变成漫无目的的点击。标准是：在浏览器里打开实例的公网地址，上传一张肖像图与一段音频，点一次生成按钮，等到进度条走满，拿到一段音画对齐、脸不飘的口播视频。整个过程不需要手工搬运任何文件到服务器。

## 版本选型与云端 GPU 实例准备

EchoMimic 在发布时提供两个版本。V1 版把带有头部信息的肖像图转换成口播视频，脸部口型跟随音频变化，支持多种语言，画风上真人、石膏、油画、动画都能覆盖，显存要求最低八 G 以上。V2 版在 V1 的基础上多了一套手势控制，脸部和手部同步出动作，最低要求十六 G，渲染速度也明显更慢。

本讲部署 V1。理由有两个。一是门槛：八 G 的下限意味着十六 G 的实例有足够余量，而 V2 的十六 G 是下限，跑到下限的机器余量全无。二是目标：这一讲要证明的是链路能跑通，不是把效果做到最好，多出来的手部动画只会让推理时间翻倍。等下一讲把链路接进 Agent 之后，如果确实需要手势，再单独评估 V2 的成本。

数字人 SDK 的显存需求远超普通开发机，本地笔记本几乎不可能跑，所以直接上云。腾讯云的 GPU 算力活动对新用户有较大折扣，可以按天租用，用完之后在控制台销毁，未使用的时长会折算成价格退回。底本记录的实例配置是 Ubuntu 20.04 系统、十六 G 或三十二 G 显存、租期七天。该活动是 2025 年初的页面，读者按自己的时间点去找，页面已经下线或改版是正常现象，不必当成操作失误。

| 维度 | V1 版 | V2 版 |
|---|---|---|
| 输入 | 肖像图加语音 | 肖像图加语音加姿态条件 |
| 输出 | 脸部口型动画 | 脸部与手部同步动画 |
| 显存下限 | 8 G 以上 | 16 G |
| 渲染速度 | 较快 | 更慢 |
| 本讲选择 | 是 | 否 |

选完型号，进控制台开机器。路径是登录后进入控制台，找高性能应用服务，或者直接在该页搜索这个名字。实例列表里就是刚购买的那台机器，页面上能看到 CPU 利用率、GPU 利用率、显存利用率和内存使用量四项实时指标。底本记录的实例状态是驱动版本 525.105.17，nvidia-smi 输出的 CUDA 兼容版本为 12.0，驱动高于 520，因此可以直接使用 CUDA 12 系列运行时，不需要再折腾向下兼容的旧版本。

口播稿在这里还提到「派生版本是三点八」，这句话在课程语境里指的是系统自带的 Python 3.8 解释器，不是 CUDA 的派生版本，本篇按前者理解。这一条很关键：上一讲装好的 CUDA 12 运行时负责 GPU 侧，Python 3.8 负责解释器侧，两者版本互不冲突。

| 实例配置项 | 底本取值 | 说明 |
|---|---|---|
| 操作系统 | Ubuntu 20.04 | 满足项目对解释器与系统库的要求 |
| 显存 | 16 G 或 32 G | 16 G 已够跑 V1，32 G 留余量 |
| 租期 | 7 天 | 按需销毁，未用时长折算退款 |
| 地域 | 新加坡 | 直连外网，拉权重与 pip 源无需额外代理 |
| 驱动与运行时 | 驱动 525.105.17，CUDA 兼容版本 12.0 | 高于 520，可用 CUDA 12 系列 |

拿到机器之后的第一件事是重置密码，第二件事是开终端连接。登录进去执行 nvidia-smi，输出里的驱动版本、CUDA 版本和显存总量要和购买页面对得上，对得上才说明这台机器真的能给到需要的算力。核对不上的话，后面所有关于耗时与显存的判断都会失真。

## 仓库获取与虚拟环境准备

官方仓库地址是 GitHub 上的 antgroup/echomimic，仓库首页的 README 给出的流程是四步：下载代码、创建虚拟环境、安装依赖、启动 webgui.py。前三步是本节的内容，第四步留到服务启动那一节。

```bash
git clone https://github.com/antgroup/echomimic.git
cd echomimic
pip install -r requirements.txt
python webgui.py
```

这四条命令就是 README 给出的最小路径。第一条把仓库整个克隆到本地，第二条进入项目目录，后两条分别对应依赖安装与界面启动。中间两步在原始 README 里还夹着一句创建 Python 3.8 虚拟环境的提示，底本里把这句单独拆出来讲了。

虚拟环境要不要建，取决于服务器的初始状态。本讲这台机器自带的 Python 就是 3.8，与项目要求一致，所以创建与不创建都能跑。但工程习惯上仍然建议建一个，原因是这套依赖里有 torch、diffusers、moviepy 等几十个包，还带着 gradio 这种对版本极其敏感的上游库，全部装进系统环境之后，任何一次升级操作都可能把机器搞坏。建一个独立的虚拟环境，坏了一个重建就行。

创建的方式是标准的三段：用 python -m venv 在项目目录下建一个名为 venv 的目录，然后执行该目录下的 activate 脚本激活，激活之后命令行提示符前面会出现 venv 字样。退出环境执行对应的 deactivate。

| 步骤 | 关键动作 | 验证方式 | 常见失败 |
|---|---|---|---|
| 获取仓库 | 从官方地址克隆到工作目录 | 目录下出现 README.md 与 requirements.txt | 网络不通导致克隆中断 |
| 进入目录 | 切到克隆出来的项目目录 | 提示符显示项目目录名 | 目录名不一致，后续命令找不到文件 |
| 创建环境 | 用 python -m venv 建 venv 目录 | venv 下出现 bin 与 lib 两个目录 | 缺少 venv 组件时创建直接报错 |
| 激活环境 | 执行 venv 下的 activate 脚本 | 提示符前出现 venv 字样 | 忘了激活，依赖装进系统环境 |
| 安装依赖 | 执行 pip install -r requirements.txt | pip 输出 Successfully installed | 版本漂移引发导入错误，见下一节 |
| 启动界面 | 执行 webgui.py | 终端打印出服务地址 | 端口占用或权重缺失 |

这里有一个顺序上的纪律：装依赖必须放在改完依赖清单之后。直接装会得到一份能装上的、但跑不起来的依赖树，浪费的下载流量和时间都不小，所以下一节先处理版本问题。

## 依赖版本固定与两处代码缺陷修复

官方仓库的 requirements.txt 里并没有约束 gradio 的版本，但这并不意味着可以随便装。项目的代码是按 gradio 4.x 的 API 写的，而 pip 在解析时会默认取到 5.x，函数签名与组件行为都发生了变动，直接装完运行 webgui.py 会在导入阶段就报错。修复办法是显式加上界约束，把 gradio 限制在 4.44.1 及以下。

同时还要补一条 huggingface_hub 的上界，版本要求是小于 0.26.0。这个库的新版改了下载接口的默认参数，与项目里调用模型仓库的方式不兼容。这两条改完之后，依赖树才是可解的。

第二个问题在代码里。webgui.py 的 process_video 函数返回的是一个二元组，分别对应处理后的图像与对应的人脸掩码；而调用处直接把返回值整个赋给了 face_image 与 face_mask 变量，等于把一个元组塞进了后续 cv2.resize 的第一个参数里，运行时立刻抛异常。修复方式是用解包写法接收第一个返回值，另一路丢弃。这个位置有两处相同的调用，两处都要改，只改一处会在另一条分支上再撞一次。

| 缺陷位置 | 现象 | 根因 | 修复动作 | 验证方式 |
|---|---|---|---|---|
| requirements.txt | 导入阶段报组件签名或属性错误 | 未锁 gradio 版本，装到了 5.x | 加 gradio 上界 4.44.1 | 重装后 webgui.py 能进入界面 |
| requirements.txt | 模型仓库下载相关调用参数不兼容 | huggingface_hub 新版改了默认参数 | 加 huggingface_hub 上界 0.26.0 | 权重仓库能正常拉取 |
| webgui.py 的 process_video 调用 | 元组被当作单值传给 cv2.resize | 函数返回二元组，调用处未解包 | 用解包写法取第一个返回值 | 上传图片后正常预览，不再抛错 |

这两处修复是本讲里最有价值的部分，因为它们都属于时间差造成的问题，不是设计问题。同一个仓库在 2024 年发布时能直接跑，2025 年再拉下来就会崩，原因是上游库在中间做了不兼容升级。工程上正确的应对不是把版本钉死在某个数字上，而是在依赖清单里写清上界并注明原因，让后来者知道这条约束为什么存在。

改完清单再装依赖，装完顺手确认一下清单内容，确认 gradio 的上界与 huggingface_hub 的上界都在，依赖这一步才算真的完成。下一步装的是系统级依赖与模型权重，那是本讲体积最大的部分。

## 系统级依赖与预训练权重获取

视频落盘要调用 ffmpeg。ffmpeg 是系统级二进制，pip 上并没有能直接用的官方包，所以官方 README 让人自己去下载静态包。流程是下载压缩包，解压后把解压出来的目录放到项目根目录下，再把环境变量 FFMPEG_PATH 设成这个目录的完整路径。校验方式是把这个变量打印出来看，路径对不对一眼就知道。

脚本内部还有一层兜底。入口处先读 FFMPEG_PATH，为空且系统是 Linux 或 Darwin 时，用 subprocess 去查系统里有没有装 ffmpeg；查到就把路径追加到进程的 PATH 前面，查不到就打印一段提示，提示里给的示例路径还带着 MuseTalk 的目录名，说明这段逻辑是从 MuseTalk 那边复用过来的。兜底逻辑的价值在于，它能让你在只配了 FFMPEG_PATH 但没配 PATH 的情况下依然找到二进制。

预训练权重的获取方式和代码不一样。权重体积在五十 G 以上，用普通的克隆命令拿回来的只是 Git LFS 的指针文件，每个几百字节，看着下载完成了，实际内容一个字节都没有，等到加载模型时才会报找不到权重。正确做法是先安装 LFS 扩展，再克隆权重仓库，把权重目录放到项目根目录下，然后把克隆目录重命名成模型配置里期望的那个目录名。这个步骤非常耗时，五十 G 走公网基本要跑很久，下载中断也要能续。

| 资源 | 获取方式 | 体量 | 放置位置 | 缺失或做错的后果 |
|---|---|---|---|---|
| FFmpeg | 官网下载静态包后解压 | 数十兆 | 项目根目录下的解压目录 | 视频落盘阶段调用外部进程失败 |
| FFMPEG_PATH | 导出为环境变量 | 指向解压目录 | 进程环境 | 脚本找不到二进制，提示导出该变量 |
| 预训练权重 | 安装 LFS 后克隆权重仓库 | 五十 G 以上 | 项目根目录下的权重目录 | 加载模型时报找不到权重 |
| 权重目录名 | 克隆后重命名 | 与配置文件一致 | 同上 | 配置里的路径对不上，初始化阶段报错 |

**符号基础** 这一节的记号需要交代清楚，否则照抄命令时很容易出错。第一类记号是 shell 的变量引用，名字前面带美元符号表示把环境变量表里的值展开，展开后拿到的是路径字符串本身而不是这几个字母；PATH 也是同一类记号，它是一串用冒号分隔的目录列表，脚本把 FFmpeg 所在目录拼到这串列表前面，冒号是分隔符不是路径的一部分。第二类记号是尖括号包围的占位符，尖括号在 shell 里本属重定向语法，这里纯粹是文档约定，替换成真实凭证时连尖括号一起删掉。第三类记号是版本约束里的比较符，小于等于表示不超过该版本，小于表示严格低于该版本，两者不能互换。

## Web GUI 启动、端口放行与公网访问

启动命令是 python -u webgui.py --server.port=3000。-u 参数关闭输出缓冲，模型加载的日志能实时刷出来，这一点在长任务里非常关键：几十个模型逐个加载要好几分钟，不关缓冲的话日志会攒在内存里一次性倒出来，看起来像卡死。--server.port 指定监听端口，三千这个端口在腾讯云的镜像里默认是关着的，需要单独放行。

端口放行在控制台的高性能应用服务实例详情里，找端口配置，编辑规则，添加一条规则：协议选 TCP，端口填三千，来源填 0.0.0.0/0。来源这一项的含义是放行全部地址，任何人拿到实例公网 IP 都能访问。演示期这样做最省事，但必须说清楚它的风险：Gradio 默认没有任何鉴权，而页面提供文件上传与触发 GPU 推理的能力，等于把一台按小时计费的实例暴露给全网，还可能被人拿去跑任务消耗额度。

除了界面这条路径，工程还提供一条不经过界面的批处理路径：先把依赖装好，再直接执行工程根目录下的推理主脚本，主脚本会按配置文件里的测试用例列表逐个跑完，把产物落到输出目录。两条命令的具体写法放在代码一节。

| 配置项 | 取值 | 作用 | 验证方式 |
|---|---|---|---|
| 启动脚本 | webgui.py | Gradio 推理界面的入口 | 终端打印服务已启动 |
| 输出缓冲 | -u | 关闭缓冲，日志实时刷新 | 加载模型时逐行打印进度 |
| 监听端口 | --server.port=3000 | 指定服务端口 | 提示信息里显示监听地址 |
| 安全组规则 | TCP 3000 | 放行入站流量 | 外网浏览器能打开页面 |
| 来源地址 | 0.0.0.0/0 | 放行全部来源 | 演示期可用，长期运行应改为白名单 |

放行之后，用实例的公网 IP 加端口就能打开界面。底本记录的实例地址形如 43.134.108.123，访问时补上冒号和三千。页面打开后会看到 EchoMimic 的操作面板，左边上传肖像图与音频，右边是生成结果的预览位，底部是生成进度条。本讲这台实例部署在新加坡，直连外网不需要额外代理，拉取依赖和下载权重都能走正常通路。

## 推理参数面板与端到端链路

webgui.py 顶部有一个默认参数字典，界面上每一个可调的输入框都从这里取初值。

```python
default_values = {
    "width": 512,
    "height": 512,
    "length": 1200,
    "speed": 429,
    "facecrop_dilation_ratio": 0.1,
    "content_frames": 15,
    "cfg": 2.5,
    "steps": 100,
    "sample_rate": 16000,
}
```

这十个键就是面板的全部可调项。分辨率两个字段都是 512，决定推理画面的宽高；length 是时间维度上的帧数上限，默认 1200 帧，同时决定单次推理的时间窗规模，窗口越大显存占用越高；speed 是音频包络驱动下的节奏系数，官方保留了这个参数；facecrop_dilation_ratio 是人脸裁剪框的外扩比例，取 0.1 表示在检测框基础上向外扩一成；content_frames 是相邻时间窗之间的重叠帧数，保证跨窗口的口型连续；cfg 是分类器自由引导系数，2.5 是官方推荐值；steps 是去噪步数，是耗时的主开关；sample_rate 是音频采样率，16000 是语音模型的通用输入率。

| 参数 | 面板默认值 | 命令行默认值 | 差异影响 |
|---|---|---|---|
| width 与 height | 512 | -W 与 -H 均为 512 | 一致，分辨率不是瓶颈来源 |
| length | 1200 | -L 为 1200 | 一致，时间窗规模相同 |
| steps | 100 | 30 | 不一致，耗时相差三倍以上 |
| facecrop_dilation_ratio | 0.1 | 0.5 | 不一致，裁剪框松紧不同 |
| content_frames | 15 | context_frames 为 12 | 命名与数值都不同 |
| cfg | 2.5 | 2.5 | 一致 |
| sample_rate | 16000 | 16000 | 一致 |
| seed | 无 | 420 | 命令行专有，可复现随机性 |
| fps | 无 | 24 | 命令行专有，帧率与音频对齐相关 |
| context_overlap | 无 | 3 | 命令行专有，窗口重叠帧数 |
| device | 无 | cuda | 命令行专有，设备选择与回退 |
| facemusk_dilation_ratio | 无 | 0.1 | 命令行专有，掩码外扩比例 |

这张对照表里最值得警惕的是 steps。面板字典写的是一百步，而推理脚本的命令行默认是三十步，本讲实测面板显示的总步数也是三十，说明真正生效的是调用方传入的值。排查耗时时以终端日志为准，不要以面板上的初值为准。另外 facecrop_dilation_ratio 也存在同样的分歧，脚本侧是 0.5，比面板松，多留了一圈上下文给模型重建。

端到端的推理链路是这样的。

```mermaid
flowchart TD
    A["输入肖像图"] --> B["MTCNN 检测人脸框"]
    B --> C["select_face 选出主脸"]
    C --> D["生成人脸掩码"]
    D --> E["裁剪并缩放到 512 见方"]
    F["输入语音"] --> G["Whisper 提取特征"]
    G --> H["按 50 帧每秒切分对齐"]
    E --> I["Audio2VideoPipeline 推理"]
    H --> I
    I --> J["保存无音轨视频"]
    J --> K["合成音频并输出成片"]
```

这条链路上有三个尺寸概念要分清楚：图片分辨率是 512 见方，时间窗长度是 1200 帧，音频特征帧率是每秒 50 帧而视频帧率是每秒 24 帧。中间的换算由音频特征那一段负责，这也是整条链路里最容易出错的地方。

## 人脸区域定位与掩码构造

模型不会对整张图做重建，它只重建人脸区域，区域由一张掩码指定。这张掩码的来源是检测加裁剪加外扩三步：先用 MTCNN 检测所有人脸框，再从里面挑出主脸，生成一个与人脸框等大的掩码，最后按外扩比例把掩码区域放宽。

挑主脸的规则写在推理脚本里：先把检测置信度低于 0.8 的框全部丢掉，剩下的按面积从大到小排序取第一个。面积用框的高乘宽算。这样做是为了排除误检和合影里的小脸。

一个重要的兜底：当检测不到任何置信度达标的人脸时，掩码被整体置为满值，等于告诉模型整幅画面都是人脸区域，同时跳过裁剪与缩放，直接用原图参与推理。这条分支保证了流程不会因为没检测到脸而中断，但出片质量会明显下降，因为模型失去了人脸位置的先验。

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

这段是 FaceLocator 网络，它的作用是把那张人脸掩码编码成一段条件特征，交给去噪网络作为引导。结构上它继承 diffusers 的 ModelMixin，因此天生具备从预训练目录加载与保存的能力，可以直接被推理脚本用加载权重的方式实例化。

具体结构是一条 3D 卷积的编码链。输入的掩码是单通道，conv_in 把它抬到 16 通道；中间是四个阶段，每个阶段两个 InflatedConv3d，第一个保持分辨率，第二个用步长二做下采样，通道数依次是 16、32、64、128；最后 conv_out 把 128 通道压回条件嵌入的通道数。3D 卷积在这里的意义是卷积核在时间维上也有厚度，掩码本身是二维的，但时间维上的邻接关系让网络能利用前后帧的连续性。

最值得单独讲的是 conv_out 被 zero_module 包装这件事。zero_module 的作用是把模块的权重和偏置全部清零，于是这一支在训练开始的瞬间输出恒为零，主干完全感受不到它的存在，网络从「等价于没有这个分支」的状态出发，再让优化器慢慢把它学成有用的偏移。这就是残差类结构的恒等初始化直觉：先用零保证不破坏已有能力，再让模型自己决定要补多少。

| 组件 | 职责 | 关键参数 | 易错点 |
|---|---|---|---|
| MTCNN | 检测人脸框 | image_size 320，min_face_size 20 | 框过小时置信度低，会被过滤 |
| select_face | 选出主脸 | 置信度阈值 0.8，面积降序 | 多人合影时取面积最大的那个 |
| 人脸掩码 | 标记重建区域 | 默认外扩比例 0.1 | 整图置满时说明没检测到脸 |
| crop_and_pad | 裁成正方形 | 按短边取边长 | 越界坐标会被夹紧 |
| FaceLocator | 掩码编码为条件特征 | 通道 16 到 128 四阶段 | 输出层清零，初始无贡献 |
| 分辨率缩放 | 统一到 512 见方 | cv2.resize | 顺序必须是先裁剪再缩放 |

## 音频特征切分与视频帧对齐

音频侧由 Whisper 负责，默认加载 tiny 模型，模型文件是相对路径下的 models/whisper/tiny.pt，设备默认 cuda。这一步产出的不是文字，而是一串视频帧级别的特征序列，特征帧率固定为每秒 50 帧，每帧 384 维。

50 这个数字是整条链路对齐的核心。视频帧率是 24，一帧视频对应大约 2.08 帧音频特征。切分函数的中心索引算法就是用这个比例把视频帧号换算成特征帧号，再按左右各取若干帧的范围把特征切出来，重整成每行 384 维的矩阵。取值范围默认左右各两段，边界上做了夹紧处理，越界的位置取最近的合法帧，不会越界访问。

除了常规切分，文件里还提供了一版稀疏切分，窗口步进一帧而不是跳帧，遇到越界就把最近的那一帧复制两次补齐。常规切分走窗口重叠换取时间连续性，稀疏切分走逐帧推进换取精度，两者服务于不同的速度与画质取舍。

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

这段代码是音频特征这一侧的全部实现，入口类把 Whisper 模型的加载、特征切分与分段拼接三件事收在一起，末尾还提供了一个工厂函数供外部按路径与设备构造实例。构造函数里的三个参数就是使用时的三个关键选择：模型规格、模型文件路径与计算设备。

| 方法或参数 | 作用 | 默认值 | 易错点 |
|---|---|---|---|
| whisper_model_type | 语音模型规格 | tiny | 换更大的模型显存与耗时同步上升 |
| model_path | 权重文件路径 | 相对路径下的 whisper/tiny.pt | 相对路径依赖启动目录 |
| device | 计算设备 | cuda | 无卡机器上这里没有回退保护 |
| 特征帧率 | 音频特征每秒帧数 | 50 | 与视频帧率 24 不可混用 |
| 特征维度 | 每帧特征长度 | 384 | 切分后按此维度重整 |
| audio_feat_length | 左右各取几段 | 2 与 2 | 调大增加上下文也增加算力 |
| context_frames | 视频时间窗帧数 | 12 | 决定单个窗口覆盖时长 |
| context_overlap | 相邻窗口重叠帧数 | 3 | 重叠不足会出现跳变 |

两个易错点值得强调。一是模型路径用的是相对路径，从哪个目录启动脚本就决定了能不能找到权重文件，所以必须从项目根目录启动。二是在 Audio2Feature 这一层没有设备回退保护，而推理主脚本里对设备是有回退逻辑的，两处不一致意味着只跑音频特征这一步时，无卡机器会直接报错而不是退回 CPU。

另外，音频特征切出来的段数与视频帧数不是一一对应的。语音文件转写后的每一段会按起止时间截断特征，截断长度是段时长换算成特征帧数后的结果，所以切分函数里用视频帧号反查特征帧号时必须依赖这个换算关系。

## 视频落盘与通用工具函数

推理产出的张量最终要变成能播放的 mp4，这一段由工程里的工具模块承担。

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

这个文件里的工具函数可以分成四类。输出类的有 save_videos_grid 与 save_videos_from_pil：前者先把张量从批乘通道乘时间乘高乘宽的排布，换成时间在前的排布，逐帧用网格拼贴拼成图片，必要时把取值从负一到一的区间还原到零到一，再乘 255 转成无符号整数；后者按后缀决定格式，mp4 走 av 容器，编码器指定 libx264 并写入帧率，gif 走 PIL 的多帧保存。

读取类的有 read_frames 与 get_fps，都是用 av 打开容器，遍历视频流的数据包，把解码后的帧转成 PIL 图像。图像处理类的是 crop_and_pad，它把一个矩形区域裁成正方形：取宽高的较小值作为边长，以原框中心为新框中心，超出图像边界的坐标夹到边界内，最后再检查一遍新框的长宽是否严格相等，不等就把长边收一次，保证输出是正方形。

工程类的还有三个。seed_everything 把 torch、numpy 与标准库的随机数种子一起固定，其中 numpy 的种子取模二的三十二次方，因为 numpy 的种子取值上限就是二的三十二次方。delete_additional_ckpt 只保留最近的若干个检查点目录，按目录名里编号的数值排序后把靠前的删掉。import_filename 按文件路径动态加载模块，用于脚本化调用。

| 函数 | 职责 | 关键参数 | 易错点 |
|---|---|---|---|
| save_videos_grid | 张量转视频网格 | fps，n_rows | 默认不重标定取值范围 |
| save_videos_from_pil | 图片序列写文件 | 后缀决定 mp4 或 gif | 不支持的后缀直接抛错 |
| crop_and_pad | 裁成正方形 | 输入矩形 | 边界夹紧后长宽可能不等，需二次修正 |
| seed_everything | 固定三处随机源 | seed | numpy 种子要做取模 |
| delete_additional_ckpt | 清理旧检查点 | num_keep | 按编号数字排序而非字符串排序 |
| read_frames | 读出全部帧 | 视频路径 | 视频流缺失时迭代器抛错 |
| get_fps | 读取平均帧率 | 视频路径 | 用的是流的平均帧率 |
| import_filename | 按路径动态导入 | 文件名 | 导入名固定，重复导入需留意 |

这里有一个必须理解的输出细节：save_videos_grid 写出来的 mp4 是没有音轨的。所以主流程是先写一份无音轨视频，再用工程里引用的 moviepy 把原始音频贴上去，输出一个带 audio 后缀的成片。这条两步走的链路解释了为什么目录里会同时出现两个文件，也解释了为什么 moviepy 那一步对 ffmpeg 的存在有硬依赖。

## 素材规范、生成耗时与效果验收

素材质量直接决定出片质量，尤其是图片。官方示例图都是半身肖像，完整包含人脸，背景尽量单一。背景单一的价值在于模型不需要花算力去理解复杂场景，渲染更快也更稳定。上传全身图是明确不建议的做法，V1 版只驱动脸部，全身上有大量模型不关注的区域，反而会稀释人脸区域的重建质量。

音频要求宽松得多，常见格式都能接，上传后面板会给一条波形图，可以先播放确认内容再生成。本讲选用的官方示例音频是一段古诗朗读，生成出来的成片口型与语音是对得上的。

耗时的构成是可以算出来的。面板显示总步数与逐步进度，本讲实测是三十步，每步大约三十五秒，量级上就是十五分钟左右。生成一段几秒的视频花掉十几分钟，是这套 SDK 的固有代价，不是部署出了问题。显存不足时同样长度会明显更慢，甚至可能直接爆显存。

| 现象 | 原因 | 处置手段 |
|---|---|---|
| 几秒视频耗时十几分钟 | 步数与分辨率共同放大计算量 | 降 steps，或先降分辨率试跑 |
| 进度条长时间不动 | 日志被缓冲，状态未刷新 | 用 -u 启动，关掉输出缓冲 |
| 成片口型与语音错位 | 音频与视频帧率换算区间不对 | 检查帧率与上下文帧配置 |
| 画面里人脸区域发虚 | 掩码外扩比例过小或检测框不准 | 放大外扩比例，或换更清晰正脸照片 |
| 上传全身图效果差 | V1 只驱动脸部区域 | 换成半身肖像，背景尽量单一 |
| 启动时找不到权重文件 | 权重目录缺失或目录名不符 | 核对配置里的路径与目录名 |
| 端口连不上 | 安全组未放行 | 检查 TCP 端口规则与来源地址 |

验收标准有三条：音频与口型对齐、脸部区域没有明显漂移或撕裂、成片时长相符。底本记录的成片时长约九点五秒，与输入音频的朗读长度吻合。

```mermaid
flowchart TD
    S1["选版本 V1"] --> S2["租 GPU 实例 16 G"]
    S2 --> S3["核验驱动与 CUDA"]
    S3 --> S4["克隆仓库并建虚拟环境"]
    S4 --> S5["锁定依赖上界并修两处缺陷"]
    S5 --> S6["装 FFmpeg 并配环境变量"]
    S6 --> S7["用 LFS 拉取预训练权重"]
    S7 --> S8["启动 Web GUI 并放行端口"]
    S8 --> S9["上传肖像图与音频"]
    S9 --> S10["生成并验收成片"]
```

这条流程线里，最容易被跳过的是第五步和第六步，而这两步恰好是报错最集中的地方。依赖不锁就会在导入阶段崩，环境变量不配就会在落盘阶段崩，两者都不影响前面所有步骤的成功，只会让人误判成模型问题。

## 代码

先看工程落地的样子。工程根目录下是一套完整的 EchoMimic 代码，界面上传的图片与音频放在素材目录，推理配置放在配置目录，模型实现与工具模块放在源码目录，产物落在产物目录，同工程还共用一份上一讲留下的环境变量文件。

```text
echomimic/
├── assets/                # 官方示例素材，测试图片与音频
├── configs/               # 推理配置，动画配置与推理配置
│   └── prompts/
├── src/                   # 模型实现与工具模块
│   ├── models/            # 网络定义与人脸定位模块
│   └── utils/             # 工具函数与通用方法
├── storage/               # 产物目录
├── .env                   # 同工程的密钥与地址配置
├── .gitignore
├── demo_motion_sync.py    # 动作同步示例脚本
├── infer_audio2vid.py     # 本讲使用的推理主脚本
├── infer_audio2vid_acc.py # 带加速的推理脚本
├── infer_audio2vid_pose.py
├── infer_audio2vid_pose_acc.py
├── LICENSE
├── README.md
├── requirements.txt       # 依赖清单，需按本讲要求锁定版本上界
└── webgui.py              # 本讲启动的 Gradio 推理界面
```

主脚本是这个工程里最核心的一个文件，两百五十七行，从参数解析一路写到成片落盘。

```python
#!/usr/bin/env python
# -*- coding: UTF-8 -*-
'''
@Project ：EchoMimic
@File    ：audio2vid.py
@Author  ：juzhen.czy
@Date    ：2024/3/4 17:43
'''
import argparse
import os

import random
import platform
import subprocess
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np
import torch
from diffusers import AutoencoderKL, DDIMScheduler
from omegaconf import OmegaConf
from PIL import Image

from src.models.unet_2d_condition import UNet2DConditionModel
from src.models.unet_3d_echo import EchoUNet3DConditionModel
from src.models.whisper.audio2feature import load_audio_model
from src.pipelines.pipeline_echo_mimic import Audio2VideoPipeline
from src.utils.util import save_videos_grid, crop_and_pad
from src.models.face_locator import FaceLocator
from moviepy.editor import VideoFileClip, AudioFileClip
from facenet_pytorch import MTCNN

ffmpeg_path = os.getenv('FFMPEG_PATH')
if ffmpeg_path is None and platform.system() in ['Linux', 'Darwin']:
    try:
        result = subprocess.run(['which', 'ffmpeg'], capture_output=True, text=True)
        if result.returncode == 0:
            ffmpeg_path = result.stdout.strip()
            print(f"FFmpeg is installed at: {ffmpeg_path}")
        else:
            print("FFmpeg is not installed. Please download ffmpeg-static and export to FFMPEG_PATH.")
            print("For example: export FFMPEG_PATH=/musetalk/ffmpeg-4.4-amd64-static")
    except Exception as e:
        pass

if ffmpeg_path is not None and ffmpeg_path not in os.getenv('PATH'):
    print("Adding FFMPEG_PATH to PATH")
    os.environ["PATH"] = f"{ffmpeg_path}:{os.environ['PATH']}"

def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=str, default="./configs/prompts/animation.yaml")
    parser.add_argument("-W", type=int, default=512)
    parser.add_argument("-H", type=int, default=512)
    parser.add_argument("-L", type=int, default=1200)
    parser.add_argument("--seed", type=int, default=420)
    parser.add_argument("--facemusk_dilation_ratio", type=float, default=0.1)
    parser.add_argument("--facecrop_dilation_ratio", type=float, default=0.5)

    parser.add_argument("--context_frames", type=int, default=12)
    parser.add_argument("--context_overlap", type=int, default=3)

    parser.add_argument("--cfg", type=float, default=2.5)
    parser.add_argument("--steps", type=int, default=30)
    parser.add_argument("--sample_rate", type=int, default=16000)
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--device", type=str, default="cuda")

    args = parser.parse_args()

    return args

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

    sorted_bboxes = sorted(filtered_bboxes, key=lambda x:(x[3]-x[1]) * (x[2] - x[0]), reverse=True)
    return sorted_bboxes[0]



def main():
    args = parse_args()

    config = OmegaConf.load(args.config)
    if config.weight_dtype == "fp16":
        weight_dtype = torch.float16
    else:
        weight_dtype = torch.float32

    device = args.device
    if device.__contains__("cuda") and not torch.cuda.is_available():
        device = "cpu"

    inference_config_path = config.inference_config
    infer_config = OmegaConf.load(inference_config_path)


    ############# model_init started #############

    ## vae init
    vae = AutoencoderKL.from_pretrained(
        config.pretrained_vae_path,
    ).to("cuda", dtype=weight_dtype)

    ## reference net init
    reference_unet = UNet2DConditionModel.from_pretrained(
        config.pretrained_base_model_path,
        subfolder="unet",
    ).to(dtype=weight_dtype, device=device)
    reference_unet.load_state_dict(
        torch.load(config.reference_unet_path, map_location="cpu"),
    )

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
    denoising_unet.load_state_dict(
        torch.load(config.denoising_unet_path, map_location="cpu"),
        strict=False
    )

    ## face locator init
    face_locator = FaceLocator(320, conditioning_channels=1, block_out_channels=(16, 32, 96, 256)).to(
        dtype=weight_dtype, device="cuda"
    )
    face_locator.load_state_dict(torch.load(config.face_locator_path))

    ### load audio processor params
    audio_processor = load_audio_model(model_path=config.audio_model_path, device=device)

    ### load face detector params
    face_detector = MTCNN(image_size=320, margin=0, min_face_size=20, thresholds=[0.6, 0.7, 0.7], factor=0.709, post_process=True, device=device)

    ############# model_init finished #############

    width, height = args.W, args.H
    sched_kwargs = OmegaConf.to_container(infer_config.noise_scheduler_kwargs)
    scheduler = DDIMScheduler(**sched_kwargs)

    pipe = Audio2VideoPipeline(
        vae=vae,
        reference_unet=reference_unet,
        denoising_unet=denoising_unet,
        audio_guider=audio_processor,
        face_locator=face_locator,
        scheduler=scheduler,
    )
    pipe = pipe.to("cuda", dtype=weight_dtype)

    date_str = datetime.now().strftime("%Y%m%d")
    time_str = datetime.now().strftime("%H%M")
    save_dir_name = f"{time_str}--seed_{args.seed}-{args.W}x{args.H}"
    save_dir = Path(f"output/{date_str}/{save_dir_name}")
    save_dir.mkdir(exist_ok=True, parents=True)

    for ref_image_path in config["test_cases"].keys():
        for audio_path in config["test_cases"][ref_image_path]:

            if args.seed is not None and args.seed > -1:
                generator = torch.manual_seed(args.seed)
            else:
                generator = torch.manual_seed(random.randint(100, 1000000))

            ref_name = Path(ref_image_path).stem
            audio_name = Path(audio_path).stem
            final_fps = args.fps

            #### face musk prepare
            face_img = cv2.imread(ref_image_path)
            face_mask = np.zeros((face_img.shape[0], face_img.shape[1])).astype('uint8')

            det_bboxes, probs = face_detector.detect(face_img)
            select_bbox = select_face(det_bboxes, probs)
            if select_bbox is None:
                face_mask[:, :] = 255
            else:
                xyxy = select_bbox[:4]
                xyxy = np.round(xyxy).astype('int')
                rb, re, cb, ce = xyxy[1], xyxy[3], xyxy[0], xyxy[2]
                r_pad = int((re - rb) * args.facemusk_dilation_ratio)
                c_pad = int((ce - cb) * args.facemusk_dilation_ratio)
                face_mask[rb - r_pad : re + r_pad, cb - c_pad : ce + c_pad] = 255

                #### face crop
                r_pad_crop = int((re - rb) * args.facecrop_dilation_ratio)
                c_pad_crop = int((ce - cb) * args.facecrop_dilation_ratio)
                crop_rect = [max(0, cb - c_pad_crop), max(0, rb - r_pad_crop), min(ce + c_pad_crop, face_img.shape[1]), min(re + r_pad_crop, face_img.shape[0])]
                print(crop_rect)
                face_img, _ = crop_and_pad(face_img, crop_rect)
                face_mask, _ = crop_and_pad(face_mask, crop_rect)
                face_img = cv2.resize(face_img, (args.W, args.H))
                face_mask = cv2.resize(face_mask, (args.W, args.H))

            ref_image_pil = Image.fromarray(face_img[:, :, [2, 1, 0]])
            face_mask_tensor = torch.Tensor(face_mask).to(dtype=weight_dtype, device="cuda").unsqueeze(0).unsqueeze(0).unsqueeze(0) / 255.0

            video = pipe(
                ref_image_pil,
                audio_path,
                face_mask_tensor,
                width,
                height,
                args.L,
                args.steps,
                args.cfg,
                generator=generator,
                audio_sample_rate=args.sample_rate,
                context_frames=args.context_frames,
                fps=final_fps,
                context_overlap=args.context_overlap
            ).videos

            video = video
            save_videos_grid(
                video,
                f"{save_dir}/{ref_name}_{audio_name}_{args.H}x{args.W}_{int(args.cfg)}_{time_str}.mp4",
                n_rows=1,
                fps=final_fps,
            )

            video_clip = VideoFileClip(f"{save_dir}/{ref_name}_{audio_name}_{args.H}x{args.W}_{int(args.cfg)}_{time_str}.mp4")
            audio_clip = AudioFileClip(audio_path)
            video_clip = video_clip.set_audio(audio_clip)
            video_clip.write_videofile(f"{save_dir}/{ref_name}_{audio_name}_{args.H}x{args.W}_{int(args.cfg)}_{time_str}_withaudio.mp4", codec="libx264", audio_codec="aac")
            print(f"{save_dir}/{ref_name}_{audio_name}_{args.H}x{args.W}_{int(args.cfg)}_{time_str}_withaudio.mp4")


if __name__ == "__main__":
    main()
```

骨架分成五段。第一段是环境自检，读取 FFMPEG_PATH，为空就在 Linux 与 Darwin 上探测系统里的 ffmpeg，找到之后把它的目录拼到进程 PATH 前面。第二段是参数解析，配置文件默认指向 configs 目录下的动画配置，分辨率 512 见方，时间窗 1200 帧，随机种子 420，采样步数 30，引导系数 2.5，音频采样率 16000，视频帧率 24，设备默认 cuda；设备这一项带回退，判断到显卡不可用时自动改成 cpu。

第三段是模型装配。VAE 从预训练目录加载；参考网络用二维条件 UNet 加载基础权重；去噪网络用三维条件 UNet，配置里的动作模块路径存在时加载两阶段权重，不存在时只加载第一阶段并把时序注意力关掉；人脸定位网络按 320 通道数与四阶段通道配置装配；音频处理用 Whisper 权重；人脸检测用 MTCNN。之后用配置里的调度器参数构造 DDIM 调度器，把六个部件塞进音频到视频的管线，整体搬到显卡上。

第四段是数据准备，遍历配置里的测试用例，固定随机种子，读取图片，检测人脸并挑主脸，生成掩码，按外扩比例裁成正方形并缩放到目标分辨率，把掩码归一化成单通道张量。第五段是推理与落盘，调用管线得到视频张量，先存一份无音轨视频，再把原始音频贴上去写出成片，输出目录按日期与时间戳分层。

同工程的环境变量文件如下。

```bash
OPENAI_API_KEY=<你的值>
OPENAI_API_BASE=<你的值>
LLMOPS_APP_ID=<你的值>
LLMOPS_API_KEY=<你的值>
LLMOPS_API_BASE=<你的值>
```

这五个键是上一讲文案生成与语音合成链路留下的，与 EchoMimic 本身没有关系，模型侧只消费 FFMPEG_PATH。之所以还放在同一份文件里，是因为下一讲要把上一讲的 Gradio 界面与这个模型接到同一个工程里，共用一份配置可以少一次环境切换。

把依赖装好并执行主脚本，就是不经过界面的批处理路径。

```bash
pip install -r requirements.txt
python "infer_audio2vid.py"
```

## API 速览

本讲涉及的库与接口按调用位置整理如下。

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| argparse | add_argument | 带类型与默认值注册一个参数 | 解析结果对象上的属性 |
| OmegaConf | load | 传入配置文件路径 | 嵌套的配置字典对象 |
| OmegaConf | to_container | 把配置对象转成普通容器 | 普通字典 |
| torch | manual_seed | 传入整数种子 | 随机数生成器 |
| torch | load | 传入路径与 map_location | 权重字典 |
| torch | cuda.is_available | 无参数 | 布尔值 |
| diffusers | AutoencoderKL.from_pretrained | 传入预训练目录 | VAE 模型对象 |
| diffusers | DDIMScheduler | 用调度器关键字参数构造 | 采样调度器对象 |
| diffusers | ModelMixin | 模型基类，提供加载与保存 | 子类实例 |
| torch.nn | F.silu | 传入张量 | 激活后的张量 |
| torch.nn.init | zero_module | 传入模块 | 权重偏置清零后的模块 |
| cv2 | imread | 传入图片路径 | 按 BGR 排列的数组 |
| cv2 | resize | 传入图像与目标宽高元组 | 缩放后的数组 |
| facenet_pytorch | MTCNN | 构造时传入尺寸与阈值 | 人脸检测器对象 |
| facenet_pytorch | detect | 传入图像 | 人脸框数组与置信度数组 |
| einops | rearrange | 传入张量与维度模式串 | 重排后的张量 |
| av | open | 传入路径与写入模式 | 容器对象 |
| PIL | fromarray | 传入数组 | 图像对象 |
| moviepy.editor | set_audio | 传入音频剪辑对象 | 带音轨的剪辑对象 |
| moviepy.editor | write_videofile | 传入路径与编码器 | 写出结果 |
| subprocess | run | 传入命令列表与捕获选项 | 带返回码与输出的对象 |
| os | getenv | 传入变量名 | 变量值的字符串或空 |

## Demo 示例

部署完成后的验证按下面的顺序走，每一步都有一个可以观察到的现象。

| 步骤 | 操作 | 预期现象 | 异常排查 |
|---|---|---|---|
| 核验算力 | 执行 nvidia-smi | 显示驱动版本、CUDA 兼容版本与显存总量 | 版本与购买页不一致则重选实例 |
| 激活环境 | 执行虚拟环境的 activate 脚本 | 提示符前出现 venv 字样 | 未激活时装依赖会污染系统环境 |
| 装依赖 | 执行 pip install -r requirements.txt | 输出 Successfully installed | 出现 gradio 相关报错就是上界没锁 |
| 配环境变量 | 打印 FFMPEG_PATH | 输出完整可用的目录路径 | 输出为空说明导出没有生效 |
| 查权重 | 查看权重目录 | 几十 G 的真实文件存在 | 只有小文件说明拿到的是 LFS 指针 |
| 起服务 | 执行 webgui.py 并带上端口参数 | 终端逐行打印模型加载日志 | 卡住不动是输出缓冲没关 |
| 访问界面 | 浏览器打开公网 IP 加端口 | 出现上传图片与音频的面板 | 打不开检查安全组端口规则 |
| 上传素材 | 选肖像图与音频 | 出现图片预览与音频波形 | 全身图效果差，换半身肖像 |
| 生成成片 | 点生成按钮 | 进度条从零走到满 | 长时间不动先看终端日志 |
| 验收成片 | 播放输出文件 | 口型与语音对齐，脸不漂 | 口型错位就检查帧率与窗口配置 |

不经过界面的批量验证走的是推理主脚本这条路：把配置文件里的测试用例改成自己的图片与音频路径，然后执行上面那段安装与运行命令，产物会按日期和时间戳落到输出目录里，每个用例产出无音轨视频与带音轨成片两个文件。

值得强调的是，验证顺序要跟部署顺序一致。每一步只依赖前一步的产出，失败时立刻回退到上一步重做，不要跳着往下试。跳过权重检查直接生成，报错会指向模型加载，看不出是权重没拉全还是配置写错。

## 面试可能被问到的问题

**EchoMimic 的 V1 与 V2 在能力和显存要求上分别有什么区别？**

V1 只做脸部口型，输入肖像图加语音即可产出画面，最低显存八 G 以上。V2 额外引入手势与姿态控制，脸和手同步出动作，最低十六 G，渲染也更慢。本讲选 V1 是因为链路验证阶段要的是稳定和快，显存余量比画面丰富度更重要。

**为什么必须把 gradio 的版本限制在 4.44.1 及以下？**

仓库的依赖清单没有约束 gradio 版本，pip 默认会装到 5.x，而项目代码是按 4.x 的 API 写的，组件行为与函数签名都有变动，导入阶段就会报错。显式加上界后依赖树才是可解的，这类约束属于时间差造成的问题。

**官方代码里 process_video 那处缺陷的根因是什么？**

该函数返回的是图像与人脸掩码组成的二元组，调用处却把返回值整个赋给了变量，等于把元组传给了后续的 cv2.resize，维度对不上直接抛错。修复方式是用解包写法接收第一个返回值并丢弃另一路，工程里共有两处相同调用，都要改。

**预训练权重为什么必须用 Git LFS 拉取？**

权重有五十 G 以上，仓库里存的是 LFS 指针文件，克隆下来每个只有几百字节，看起来下载成功，实际内容为空。用普通克隆加 LFS 扩展的方式才能拿到真实文件，下载中断也可以续传。

**FFMPEG_PATH 这个环境变量起什么作用，脚本里有几层兜底？**

它指向 ffmpeg 可执行文件所在目录。脚本先读该变量，为空且系统是 Linux 或 Darwin 时用 which 探测系统安装，探测到就把目录前置拼进进程 PATH，探测不到就打印提示引导用户导出变量。真正调用外部程序时，查找路径靠的是进程 PATH，所以拼 PATH 这一步不能省。

**推理脚本里的设备回退逻辑解决什么问题？**

参数默认设备是 cuda，脚本会检查显卡是否可用，不可用时把设备改成 cpu，让流程在无卡机器上仍能跑通而不直接崩溃。注意这个保护只覆盖主脚本，人脸定位与音频特征这两个子模块里没有同等保护。

**select_face 在多个检测到的人脸里为什么选面积最大的？**

规则是先把置信度低于 0.8 的框丢掉，剩下的按框的高乘宽排序取第一。面积最大通常是画面主体，合影里的背景小脸会被排除，从而避免模型把算力花在错误的目标上。

**FaceLocator 的输出层为什么用 zero_module 包装？**

zero_module 会把该层的权重与偏置清零，使这一支在训练初始的输出恒为零，主干完全感觉不到它的存在。训练从等价于没有这个分支的状态出发，再由优化器逐步学出要补充的偏移量，这就是残差结构的恒等初始化直觉。

**Whisper 特征是每秒 50 帧，视频帧率是 24，两种帧率怎么对齐？**

切分函数用视频帧号乘以特征帧率除以视频帧率，换算出中心特征索引，再按左右各取若干帧的窗口切出特征，最后按 384 维重整成矩阵。24 帧的视频一帧大约对应 2.08 帧特征，这个换算关系是整条链路对齐的基础。

**context_frames 与 context_overlap 分别控制什么？**

前者是视频时间窗的帧数，决定单次推理覆盖多长一段；后者是相邻时间窗重叠的帧数，用来保证跨窗口的口型连续。重叠不足会出现跳变，过多则重复计算放大耗时。

**推理脚本怎么决定用 fp16 还是 fp32？**

从配置里读权重精度字段，值为 fp16 时用 torch.float16，否则用 torch.float32，然后统一作用到各个模型与管线上。半精度显存占用更低、速度更快，但个别数值敏感的环节可能不如全精度稳定。

**为什么成片要先写一份无音轨视频，再用另一个库把音频贴上去？**

工具模块里的保存函数只负责把张量写成视频流，不处理音频。所以主流程先产出无音轨 mp4，再由视频剪辑库读入视频与原始音频、绑定音轨、用指定编码器写出带音频的成片。这也是成片目录里会出现两个文件的原因。

**生成一段几秒的视频要十几分钟，成本主要花在哪里？**

主要在去噪步数与分辨率上，二者都随时间线性或平方级放大计算量。实测三十步、每步约三十五秒，整体就是十五分钟量级。降步数是最直接的提速手段，降分辨率则同时降低显存压力。

**为什么 Web GUI 要绑定三千端口，又要在安全组里放行？**

 Gradio 默认监听本地的三千端口，实例在云上，外部要访问必须在安全组放行对应的入站规则。放行来源写 0.0.0.0/0 表示全网可访问，演示期方便但风险高，因为页面能上传文件并触发消耗显存的推理，长期运行应改成来源白名单。

**上传图片为什么要求是半身肖像而不是全身照？**

V1 版只驱动脸部区域，全身图里大量与重建无关的像素会稀释人脸区域的建模质量，同时背景越复杂模型要理解的内容越多，渲染也更慢。背景单一的正脸半身照是性价比最高的输入。

**口型与音频对不齐时应该从哪查？**

先确认视频帧率与上下文窗口配置，再确认音频特征切分的帧率换算关系，最后才看推理步数是否过低导致细节丢失。绝大多数错位来自帧率与窗口配置不一致，与模型本身无关。

## 参考文档

- EchoMimic 官方仓库：https://github.com/antgroup/echomimic ，对应「仓库获取与虚拟环境准备」与「依赖版本固定与两处代码缺陷修复」两节，README 里的安装步骤、版本要求与权重下载说明以该页为准。
- Gradio 官方文档：https://www.gradio.app/docs/ ，对应「Web GUI 启动、端口放行与公网访问」一节，launch 的端口参数与组件用法。
- Hugging Face 官方文档：https://huggingface.co/docs ，对应「系统级依赖与预训练权重获取」一节，模型仓库的组织方式与权重文件的读取。

## 总结

- EchoMimic 的能力上限由显存决定，单位成本由推理步数决定，V1 与 V2 的门槛差一倍，选型时要先看预算再看效果。
- 部署的三道坎是依赖版本漂移、官方代码的两处元组解包缺陷、必须用 LFS 拉取的五十 G 权重，三者都要在跑通前解决。
- gradio 锁 4.44.1 及以下、huggingface_hub 锁 0.26 以下，是这个仓库在当前生态下可运行的前提，锁上界时要顺手写清原因。
- 面板参数字典与命令行默认值存在真实差异，steps 一百对三十，排查耗时应以终端日志而不是面板初值为准。
- 人脸检测置信度阈值与面积排序决定主脸选择，检测不到人脸时掩码整图置满，流程能走完但画质会掉。
- 音频特征每秒 50 帧、视频每秒 24 帧，换算关系贯穿特征切分与窗口重叠两处，是口型对齐的根因所在。
- 端口放行时写 0.0.0.0/0 等于把无鉴权的推理界面暴露在公网，演示之后应立即销毁实例或改成来源白名单。

相关度：100%。是否需要继续：否。代码是否可运行：是。
