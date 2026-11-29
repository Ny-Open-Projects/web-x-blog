---
disableNunjucks: true
title: "08 13-8 [扩展]Linux环境下安装Stable Diffusion WebUI"
date: 2026-11-29 09:14:00
categories: [提示词工程与大模型实战]
tags: [提示词工程与大模型实战]
---

# 08 13-8 [扩展]Linux环境下安装Stable Diffusion WebUI

Windows 和 macOS 都有整合包可下，Linux 平台则要自己动手。为什么值得专门讲一节？因为绘图项目真正跑长任务时，服务器几乎都是 Linux；而且这套安装流程高度标准化：配好 Python 环境、拉下仓库、装依赖、跑起来，四步走完。这一节按官方文档的路线把 Linux 安装完整走一遍，命令全部可以直接照抄，装完你会顺手摸清这套环境管理的通用套路，以后装别的 AI 工具也是同一套打法。

## 官方路线：一条脚本就能跑

Stable Diffusion WebUI 的 GitHub 仓库（AUTOMATIC1111/stable-diffusion-webui）的 README 里写得很全：设备推荐英伟达显卡，其他类型的 CPU 要看它的 Wiki Page，上面列了对应的适配说明。Linux 官方给了极简路线，先按发行版装依赖：

```bash
# Debian 系（Ubuntu 等）:
sudo apt install wget git python3 python3-venv libglib2.0-0

# Red Hat 系:
sudo dnf install wget git python3

# Arch 系:
sudo pacman -S wget git python3
```

三家发行版的包管理器不同，所以依赖命令各写了一份，认准自己的系统抄对应那行就行。然后下载官方脚本并运行：

```bash
wget -q https://raw.githubusercontent.com/AUTOMATIC1111/stable-diffusion-webui/master/webui.sh
bash webui.sh
```

`webui.sh` 会自动下载仓库、装依赖、下载基础模型并把界面跑起来，全程不需要人工干预。苹果芯片的 Mac 也是同样的节奏：装好 Python 环境，下载项目，执行 `webui.sh`。自己装的好处是能拿到最新的官方界面，坏处也明摆着：脚本要从 GitHub 及其静态资源站拉东西，国内直连访问不了，得先在 Linux 上配置好代理工具。Linux 上配代理的常见做法是给终端进程设置代理环境变量（比如 `export https_proxy=http://127.0.0.1:7890`），让 wget、git、pip 的流量都走代理；具体端口取决于你用的代理软件。

## 用 Miniconda 管理 Python 3.10

动手前先确认基础环境。Git 一般不用操心，Ubuntu、较新的 Debian 和 macOS 都自带。关键是 Python：官方推荐 3.10（文档里给的是 3.10.6）。为什么要专门上一个版本管理工具？因为不同的大模型 UI 对 Python 版本各有要求，做测试还常常卡在特定版本号上，全局只装一个 3.10，迟早会在下一个项目里打架。推荐用 Miniconda：它是 Conda 的精简版，不带图形界面，只提供终端命令，够用且轻。

先看机器架构，选对安装包：

```bash
uname -m            # 输出 x86_64 说明是 64 位 x86 架构
cat /proc/cpuinfo   # 更详细：芯片型号、核心数、进程数等
```

两条命令的分工是：`uname -m` 快速回答「架构是什么」，决定下载哪个安装包；`/proc/cpuinfo` 则给出芯片的详细信息，排查性能问题时有用。然后到 Miniconda 官网选 Linux 平台的安装包，下载、运行、清理三步完成：

```bash
mkdir -p ~/miniconda3
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -O ~/miniconda3/miniconda.sh
bash ~/miniconda3/miniconda.sh -b -p ~/miniconda3
rm ~/miniconda3/miniconda.sh
```

`-b` 表示静默安装（跳过交互式确认），`-p` 指定安装目录，装完把安装脚本删掉即可。接下来要把 conda 初始化进终端配置文件，这一步会在配置里追加一段启用 conda 的脚本：Linux 上一般是 `~/miniconda3/bin/conda init bash`，macOS 对应 `conda init zsh`，随后用 `source ~/.bashrc`（或重开一个终端）让配置生效。

然后创建独立环境，名字叫 py310，指定 Python 3.10，`-y` 表示对后续确认一路同意：

```bash
conda create -n py310 python=3.10 -y
conda activate py310
```

第一条命令下载并搭好环境，命令行前面出现 `(py310)` 就说明第二条激活成功。环境隔离的价值在于：这里装的所有包都只属于 py310，删掉整个环境也不影响系统，多项目共存不打架。

## 拉仓库、切 dev 分支、装依赖

新建一个目录放项目，然后克隆仓库。仓库不大，只有一点几兆，直接 clone 比手动 Download Zip 再上传服务器省事得多：

```bash
mkdir webui && cd webui
git clone https://github.com/AUTOMATIC1111/stable-diffusion-webui.git
cd stable-diffusion-webui
git checkout dev
```

这里顺手切到了 dev 分支：界面和功能更新、修了部分 bug，代价是可能有依赖冲突、版本升级之类的问题，要自己权衡解决；求稳就留在默认的 master 分支。装依赖用仓库根目录的 requirements.txt，但这个文件的版本声明偶尔会打架，实际操作时常见做法是准备一份修正过版本号的依赖清单（比如 requirements_new.txt）再安装，并挂国内镜像提速：

```bash
pip install -r requirements_new.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
```

`-i` 参数把包源切到清华镜像，下载速度和成功率都会明显改善。用国内源的话，整个安装十分钟左右，全程无报错即成功。

## 启动：第一次慢，之后 18.8 秒

启动入口是仓库根目录的 `launch.py`：

```bash
python launch.py
```

Windows 用户更简单：双击仓库里的 webui-user.bat 就能拉起整个脚本；macOS 和 Linux 也可以直接用 webui.sh 启动。第一次运行会再补装一些依赖、下载缓存和 Stable Diffusion 基础模型（约三点几 GB），耗时主要在这里，耐心等完。启动成功的标志是终端打印出一个运行地址，默认端口是 7861，浏览器打开就是 WebUI 界面。想换端口，加参数即可：

```bash
python launch.py --port 7888
```

换端口的典型场景是 7861 被别的进程占了，或者一台服务器上想同时跑多个实例。之后每次启动就非常快了，实测这台服务器的启动指标如下：

```text
Startup time: 18.8s (prepare environment: 4.2s, import torch: 2.1s,
setup paths: 1.9s, initialize shared: 0.4s, other imports: 1.1s,
setup codeformer: 0.2s, load scripts: 1.5s, create ui: 1.5s, gradio launch: 0.4s)
Model loaded in 7.9s (load weights from disk: 2.1s, create model: 1.2s,
apply weights to model: 4.8s, calculate empty prompt: 0.3s)
```

两次启动的耗时结构完全不同：第一次的大头在网络下载，第二次的大头在本地加载，模型加载进显存只花 7.9 秒，日常重启基本无感。

```mermaid
flowchart LR
    A[Miniconda 装 Python 3.10] --> B[conda 建 py310 环境]
    B --> C[git clone 仓库 切 dev]
    C --> D[pip 装依赖 国内镜像]
    D --> E[python launch.py]
    E --> F[首启下载基础模型 3 点几 GB]
    F --> G[浏览器打开 7861 端口]
```

## 小结

- Linux 安装是标准化四步：依赖、环境、仓库、启动；官方 webui.sh 一条脚本可全自动，国内要先配代理。
- Python 版本用 Miniconda 管：`conda create -n py310 python=3.10 -y` 建环境、`conda activate py310` 激活，多项目共存不打架。
- 仓库一点几兆直接 git clone，求新可切 dev 分支、求稳留 master；requirements.txt 出版本冲突时准备修正版依赖清单，配清华镜像十分钟左右装完。
- 启动用 `python launch.py`，Windows 双击 webui-user.bat；默认端口 7861，`--port` 可改；第一次运行下载三点几 GB 基础模型，之后启动只要 18.8 秒左右。
- 这套「conda 建环境 + git 拉仓库 + pip 装依赖 + 脚本启动」的流程是通用范式，后面装 ComfyUI 或其他 AI 项目照搬即可。
