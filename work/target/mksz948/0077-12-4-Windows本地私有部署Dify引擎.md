---
disableNunjucks: true
title: "Windows本地私有部署Dify引擎"
date: 2026-11-29 16:00:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Windows本地私有部署Dify引擎

同一套 Dify 引擎，12-3 已经走完了 macOS 侧的部署路径，本节补上 Windows 这条线：Docker Desktop 与 Git 两个前置、英文路径里克隆仓库、`.env` 现形、`docker compose up -d` 拉起十几个容器、浏览器初始化管理员，再把模型供应商接到本地 Ollama 上的 DeepSeek 推理模型，最后创建第一个聊天助手并发布成可独立访问的网页。GitHub 超时、镜像加速、compose 版本兼容这些真实障碍在 12-3 已在一台 Windows 机器上实测过一遍，本节直接复用那些结论继续往前走，重点放在 Windows 特有的姿势与 `host.docker.internal` 这个容器访问宿主机的关键配置上。诚实标注：本节未在本机实测（本机为 macOS，无 Windows 验证环境），步骤以课程讲解与 Dify 官方文档口径为准。

## 一、前置环境：Docker Desktop、Git 与 WSL2

Windows 上需要装两样软件：**Docker Desktop**（Dify 的一套容器全靠它跑）与 **Git**（克隆仓库用）。官网下载对应版本，下一步式安装即可，两者同时支持 Windows 与 macOS。装完在命令行各验一次：

```bash
git --version          # 能出版本号即 Git 就绪
docker --version
```

Docker Desktop 是一个可视化的容器管理端，本地已有的旧容器可以全部停止或删除，不碍事；Dify 部署完成后，它的全部组件会以一个分组出现在这个界面里。Windows 还有一个高频卡点：Docker Desktop 依赖的 **WSL2**（Windows 里的 Linux 子系统）需要处于启用状态，没遇到的人无感，遇到的人按 Docker 官方提示开启即可。硬件门槛与 macOS 一致：CPU 2 核、内存 4GB 起步。

## 二、克隆仓库：英文路径与地址栏 cmd

Dify 官方文档（Dify Community → Deploy with Docker Compose）给的标准安装方式就是 Docker Compose。第一步把仓库克隆下来：在 E 盘新建一个纯英文文件夹（课程用 `E:\AI`），在资源管理器地址栏输入 `cmd` 回车，直接在当前路径打开命令行，连 cd 都省了：

```bash
git clone https://github.com/langgenius/dify.git
# 需要历史版本时：git clone --branch <tag> https://github.com/langgenius/dify.git
```

等待出现 done 即克隆成功。路径纪律与 12-3 相同：不要中文、不要空格、不要特殊字符，否则 compose 与各类脚本解析路径时极易出错，且报错往往不直指病因。网络这一关 12-3 已实测过：GitHub 直连可能 5 分钟 0 字节超时，用 `gh-proxy.com` 这类镜像加速前缀下载官方源码包即可绕开；`--branch` 参数可以指定早期版本，课程这次 Windows 演示用的就是一个自带旧版模型插件体系的版本，新版 Dify 的模型供应商已改为插件化（本节第五步配置 Ollama 时会再提这一差异）。

## 三、.env 现形、compose up 与组件清单

克隆完成进入仓库的 `docker/` 目录，先把环境参数模板复制一份并重命名：

```bash
cd dify/docker
copy .env.example .env    # Windows cmd 写法；macOS/Linux 用 cp
```

图形界面操作等价：复制粘贴 `.env.example` 再重命名为 `.env`。这里有两个 Windows 特有的细节：系统默认隐藏已知扩展名，重命名时容易得到 `.env.txt`，需要在资源管理器打开「显示文件扩展名」核对一遍；`.env` 里是端口、数据源、密钥种子等全部环境参数，官方默认值开箱即用，进阶时再改（对外端口 `EXPOSE_NGINX_PORT`、向量库选型 `VECTOR_STORE` 等，12-3 节列过）。

随后启动。课程提醒按 compose 版本二选一，现在的安装基本都是 V2：

```bash
docker compose up -d      # Compose V2，Docker Desktop 内置
docker-compose up -d      # Compose V1 老命令形态
```

`-d` 后台运行，接下来是漫长的镜像拉取：nginx（Web 服务器）、redis（缓存）、sandbox（沙盒）、db（PostgreSQL 数据库）、api、worker、web、plugin-daemon 等十几个组件全部下载并启动，安装才算成功。版本兼容的坑在 12-3 有过实测结论：Docker Desktop 自带的 Compose v2.19.1 解析不了 Dify 1.20 新版 compose 文件里 `env_file` 的对象语法（报 `must be a string`），从 docker/compose 的 GitHub Release 下载 v2.39.4 独立二进制即可解决。部署前先对一下 compose 版本，能省掉一整轮排错。

验收用官方给的命令：

```bash
docker compose ps
```

列表里一堆容器处于运行状态即成功。也可以在 Docker Desktop 的 Containers 页刷新查看：所有 Dify 组件归在同一个 compose 分组里（分组名来自 `docker` 目录的项目名），展开能看到 web、db、redis、sandbox 等成员，课程实录里这些容器全部启动后，安装环节宣告完成。

## 四、localhost 初始化：管理员账户与工作台

浏览器访问 **localhost**（或本机内网 IP），进入 Dify 的管理员设置页：填邮箱、用户名、密码完成初始化，再登录进入工作台。界面默认是英文的话，在设置里切成简体中文。工作台左侧就是 Dify 的应用形态矩阵：聊天助手、Agent、工作流（Chatflow）、文本生成等；右上角「设置」里有模型供应商入口，下一步就靠它接本地模型。页面打不开时先用 `docker compose ps` 确认容器状态，服务没全起就访问会扑空。

## 五、接入本地 Ollama 的 DeepSeek：host.docker.internal 是关键

课程环境里本机已经用 Ollama 私有化部署过 DeepSeek 的推理版本。先在命令行 `ollama list` 确认本地已有的模型名，把 32B 档那一行复制下来。然后到 Dify「设置 → 模型供应商」找到 Ollama，添加模型：

- **模型名称**：粘贴 `ollama list` 里的 32B 模型名（如 `deepseek-r1:32b`）；
- **模型类型**：LLM（大语言模型，另一个选项是文本嵌入）；
- **Base URL**：`http://host.docker.internal:11434`，其余保持默认，保存。

Base URL 是整节最容易踩的坑：不能写 localhost。Dify 全家桶跑在容器里，容器眼里的 localhost 指容器自己，够不着宿主机；`host.docker.internal` 是 Docker Desktop 提供的特殊域名，容器用它就能访问到宿主机（Ollama 所在的 Windows 本机）的 11434 端口。两层网络分开画是这样：

```mermaid
flowchart LR
    subgraph Host["Windows 宿主机"]
        OL["Ollama 监听 11434 端口"]
        BR["浏览器"]
    end
    subgraph DG["Dify 容器群"]
        NG["nginx 对外入口"]
        AP["api 容器"]
    end
    BR -->|localhost 80 即 nginx| NG
    NG --> AP
    AP -->|"host.docker.internal 11434"| OL
```

容器里的 localhost 只能打到容器自己，host.docker.internal 才是容器看宿主机的正确地址。另外，新版 Dify 的模型供应商已插件化，接 Ollama 前要先在插件市场安装 Ollama 插件；课程演示用的旧版自带模型插件，配置入口直接可见，这也是 12-3 提过的版本差异。

## 六、第一个聊天助手：调试预览与独立网页

回到工作台，「创建空白应用 → 聊天助手」，图标保持默认，点击创建。右上角给助手选模型：找到刚配好的 DeepSeek 32B。课程实录里这里有个小毛病：模型下拉偶尔显示为空，点「设置密钥」→ 打开 Ollama 的配置 → 直接点保存，模型就会出现，属于界面偶发问题，重新保存一次即愈。

下方「调试与预览」窗口直接对话：问「你是谁」，回答上方先出现一段「深度思考」的折叠区，正文自报家门是 DeepSeek AI，这是推理模型的标志，思考过程被 Dify 完整展示了出来。再问个开放题「糖醋排骨怎么做才好吃」，思考区明显变长，正文分步骤给出做法，推理大模型的「思考可见」在聊天界面里一目了然。

点「发布」更新应用，再点「运行」，Dify 会为这个应用生成一个独立网页并在新标签页打开，对话能力与预览窗口完全一致。这套服务跑在内网时局域网成员就能访问；把整套 Dify 部署到云服务器上，这个网页就是公网可用的产品。

```mermaid
flowchart LR
    A["Docker Desktop 与 Git 就绪"] --> B["英文路径 git clone"]
    B --> C["docker 目录复制 .env.example 为 .env"]
    C --> D["compose up -d 拉镜像"]
    D --> E["compose ps 全组件运行"]
    E --> F["localhost 初始化管理员"]
    F --> G["模型供应商接 Ollama host.docker.internal"]
    G --> H["创建聊天助手 选 DeepSeek 32B"]
    H --> I["发布并运行 独立网页"]
```

## 小结

- Windows 前置：Docker Desktop（WSL2 需启用）+ Git，2核4G 起步；部署目录全英文、无空格无特殊字符。
- 网络与版本两类坑沿用 12-3 的实测结论：GitHub 超时走镜像加速，旧版 compose 解析不了 Dify 1.20 的 env_file 对象语法，升到 v2.39.4 独立二进制解决。
- `.env` 由 `.env.example` 复制重命名而来，Windows 注意扩展名隐藏带来的 `.env.txt` 陷阱。
- 容器里的 Dify 访问宿主机 Ollama 必须用 `http://host.docker.internal:11434`，localhost 指容器自己；新版 Dify 需先装 Ollama 插件，旧版自带。
- 第一个聊天助手：选 DeepSeek 32B → 调试预览看推理思考 → 发布生成独立网页，内网与云上皆可访问。
