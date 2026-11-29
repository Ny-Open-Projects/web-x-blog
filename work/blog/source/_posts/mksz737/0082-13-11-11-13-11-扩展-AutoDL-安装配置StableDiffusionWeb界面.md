---
disableNunjucks: true
title: "11 13-11 [扩展]AutoDL：安装配置StableDiffusionWeb界面"
date: 2026-11-29 09:20:00
categories: [提示词工程与大模型实战]
tags: [提示词工程与大模型实战]
---

# 11 13-11 [扩展]AutoDL：安装配置StableDiffusionWeb界面

上一节把 GPU 实例租好、文件通道打通，这一节把机器真正用起来：在 AutoDL 的 Linux 实例里，从零把 Stable Diffusion WebUI 装出来、跑起来、出第一张图，最后把整套环境保存成镜像，下次租实例直接加载，不用再手搓一遍。全程绕不开几条基础 Linux 命令，跟着敲一遍，你会搞清楚官方安装脚本每一步都在做什么，后面自己调整目录、换模型、装插件都有底气。

## 开机先体检：两条命令摸清机器底细

打开实例终端，先别急着装，用两条命令确认机器状态。第一条 `uname -a` 查看系统内核版本，确认这套环境是什么底子；第二条 `nvidia-smi` 查看英伟达显卡的状态：驱动是否正常、显存总量多少、当前占用了多少。输出里几处字段值得读：P8 是显卡的低功耗状态，性能档位从 P0 排到后面，负载上来会自动升档；风扇转速和 temperature（温度）反映散热情况；performance 就是当前性能档位。安装过程中如果终端冒出黄色的 Warn，那只是警告不是报错，只有红色 Error 才需要停下来处理。

## 两条安装路线：手搓脚本与社区镜像

AutoDL 上装 Stable Diffusion 有两条路。第二条最省事：创建实例时在镜像区选「社区镜像」——由其他开发者提供、已经在 AutoDL 上跑通的现成系统镜像，里面打包好了应用，Stable Diffusion 就在其中。在搜索框输入 Stable Diffusion-WebUI 会出来一长串版本，每条都标注了创建时间、下载量、镜像大小，以及对应的框架和 CUDA 版本。挑选原则就两条：下载量高说明口碑过硬，创建时间离现在近说明依赖没那么旧；再核对框架和 CUDA 版本与实例配置是否匹配，选好就能直接用。

第一条路是手动安装，也就是这节要走的：官方文档写得简单，实际操作时会碰到权限、用户相关的不少坑，但亲手过一遍能了解整个安装过程，方便后续对文件和目录做调整。两条路的全貌如下：

```mermaid
flowchart TD
    A[AutoDL 安装 SD WebUI] --> B[社区镜像 一键带环境]
    A --> C[手动安装 官方脚本]
    C --> C1[创建非 root 用户]
    C1 --> C2[装 Python 基础环境]
    C2 --> C3[git clone 官方仓库]
    C3 --> C4[创建 venv 虚拟环境]
    C4 --> C5[执行 webui.sh 装依赖]
    C5 --> C6[模型文件移入 models 目录]
    C6 --> C7[补齐 CLIP 模块 改 6006 端口]
    C7 --> C8[自定义服务访问 出图验证]
```

手动路线看起来步骤多，其实是官方文档里几条命令的顺序执行，下面逐段拆开。

## 第一道坎：Stable Diffusion 不允许 root 运行

官方脚本有硬性规定：不能在 root 用户权限下运行。所以第一步是创建一个普通用户，用 `adduser` 命令，后面接用户名，这里设为 user，名字尽量简单好记：

```bash
adduser user
```

回车后系统依次输出 creating group、creating home directory，然后要求设置密码。注意输入密码时屏幕不会有任何显示，连星号都没有，盲打完回车再输一遍确认；Full Name 之类的附加信息一路回车跳过即可。用 `ls /home` 看到多出一个 user 目录，用户就建好了。

接着装 Python 基础环境。先 `apt-get update -y` 更新软件源（实例默认配置的是华为源，速度不错），再从 GitHub 上 Stable Diffusion 的官方文档把安装命令复制过来执行：

```bash
sudo apt-get install python3-pip libtcmalloc-minimal4
```

这一条装了 pip 工具和一个叫 libtcmalloc-minimal4 的内存分配优化库，都是官方要求的依赖。

然后 `su user` 切到普通用户（提示符会变色），`cd /home/user` 进入个人目录，用 git clone 把官方仓库拉下来，cd 进目录后 `pwd` 确认位置。下一句命令创建虚拟环境：

```bash
python3.10 -m venv venv
```

venv 是 Python 的内置模块，作用是在当前目录下建一个独立的虚拟环境：项目所需的全部依赖都装进这个 venv 文件夹，与系统全局环境互不干扰。执行完 `ls` 会看到多出一个 vnv 目录，这一步就算完成了。

有同学会问：创建实例时基础镜像不是可以勾选 PyTorch 吗，为什么不用？因为那个 PyTorch 是全局安装的，版本对不上号，而很多 AI 库和模型对 Python 环境有硬性要求，装进虚拟环境的版本才是官方文档校准过的，坑最少。

## webui.sh：一条脚本串起全部依赖

官方文档说，之后只需要执行 `./webui.sh`（输入 ./w 按 Tab 键自动补全文件名），脚本会自动完成剩下的所有事：先下载 torch 和 torchvision——实例的下载带宽大约二十兆，这一段要等一阵。等待期间它会继续安装 CodeFormer 等其余依赖。

装到「从 Hugging Face 下载主模型」这一步时，可以先按 Ctrl+C 退出。模型文件不用现场下，上一节 AutoPanel 公网网盘已经把它下载到了实例的 `/root/autodl-tmp` 目录，现在挪进正式位置：

```bash
mv /root/autodl-tmp/v1-5-pruned-emaonly.safetensors \
  /home/user/stable-diffusion-webui/models/Stable-diffusion/
```

有一点要处理：通过网盘上传的文件，所有者默认是 root，而 WebUI 要以 user 用户运行，所以要改属主：

```bash
chown user:user \
  /home/user/stable-diffusion-webui/models/Stable-diffusion/v1-5-pruned-emaonly.safetensors
```

ls 确认文件就位后，退回项目根目录，再次以 user 用户执行 `./webui.sh`。

## 第二道坎：缺 CLIP 模块与 6006 端口

第二次启动会报一个新的错：缺少 openai/clip-vit-large-patch14 模块——这是提示词与图像对齐用的 CLIP 模型，约 1.8GB，同样来自 Hugging Face，得把整个文件夹下载后放进项目的 openai 目录。层级要和报错信息里的路径对上：先建 openai/clip-vit-large-patch14 目录，再把文件全部移进去：

```bash
cd /home/user/stable-diffusion-webui
mkdir -p openai/clip-vit-large-patch14
mv /root/autodl-tmp/clip-vit-large-patch14/* openai/clip-vit-large-patch14/
chown -R user:user openai
```

`chown -R` 是递归修改，把整个目录连同里面所有文件的属主一并改成 user。

接下来解决「外面怎么访问」的问题。AutoDL 实例面板有个「自定义服务」入口，规则写得很清楚：服务必须以 6006 端口启动，才能通过入口分配的域名访问。而 webui.sh 默认把服务起在本机的 7860 端口，外面是看不见的。改法是编辑项目里的 webui-user.sh 文件，用 vi 打开后，把光标移到 export commandline_args 这一行，按 a 进入插入模式，删掉行首的注释井号，补上端口参数，按 ESC 退出编辑，再输入英文冒号 wq 保存：

```bash
export commandline_args="--port 6006"
```

重新执行 `./webui.sh`，启动日志里能看到参数已经传进来（--port 6006），接着出现 model loaded，模型加载完成。回到实例面板点「自定义服务」，点访问后会分配一个专属域名，浏览器打开就是熟悉的 WebUI 界面。随手测一张：正向提示词填 a girl, beautiful girl，点 Generate，大约 2.3 秒就出图了。从开机到出图，整套流程走完。

## 收尾：关机止损与镜像沉淀

跑通之后别急着兴奋，先做两件事。第一件是关机：按量计费的规则是关机即释放 GPU 资源，不再计费；但提示也写明，再次开机可能面临空闲 GPU 不足、无法开机的局面，所以模型和环境要提前固化。第二件就是固化本身：在实例的「更多」菜单里点「保存镜像」，起个名字（比如 SD-default），保存进度在左侧「我的镜像」里查看。

镜像的价值立刻显现：下次想用，租新实例时点「加载镜像」选中它，上一节所有的安装配置直接继承，一分钟进入可出图状态；不再续租 GPU 时环境也保住了，释放算力就是省钱。镜像还能共享给其他人使用。计费方面有免费额度（30GB 量级），额度内不花钱；超出部分按镜像总大小以天计费，量级是每 GB 每天 0.01 元上下：一个 18GB 的镜像一天约一毛八，三十天五块四，比重新手搓一遍安装流程划算得多。

## 小结

- 开机先 `uname -a` 和 `nvidia-smi` 体检：P8 是低功耗档位，温度、风扇、性能档位都在这份输出里；黄色 Warn 不管，红色 Error 才处理。
- 安装两条路：社区镜像搜索 Stable Diffusion-WebUI 按下载量和时间挑；手动路线按官方脚本走，为的是摸清全过程、方便后续调目录。
- SD 不允许 root 运行：adduser 建普通用户、apt-get 装 python3-pip 与 libtcmalloc-minimal4、git clone 仓库、python3.10 -m venv 建虚拟环境；镜像里全局的 PyTorch 版本不可控，不用。
- ./webui.sh 自动装 torch 等依赖；主模型与 CLIP 模块（openai/clip-vit-large-patch14，约 1.8GB）提前备好移入对应目录，chown 改属主给 user。
- webui-user.sh 里加 --port 6006，从「自定义服务」入口拿域名访问；正向提示词随手一句，2.3 秒出图。
- 最后关机释放 GPU、保存镜像沉淀环境：额度内免费，超出约 0.01 元/GB/天，18GB 镜像一个月五块四。
