---
disableNunjucks: true
title: "03 14-3 上手AI Agent1：AutoGPT安装、配置、使用"
date: 2026-11-29 09:34:00
categories: [提示词工程与大模型实战]
tags: [提示词工程与大模型实战]
---

# 03 14-3 上手AI Agent1：AutoGPT安装、配置、使用

概念讲完了，这节把 AutoGPT 装进本地机器跑一遍。选本地部署而不是网页版，理由很实际：AutoGPT 在本地运行不限制循环次数，所有代码和程序都在自己机器上；网页端的 AgentGPT 是收费应用。本节任务是给它一个真实目标：写一篇介绍阿拉斯加与加利福尼亚最新人口比的博文，看它能不能靠联网搜索和自我推进把任务跑完。

## 环境准备：三条 version 命令

从官方文档的 Build Your Own Agent 入口进入，按 Quick Start 走。系统支持 Linux、Mac、Windows，Windows 需要先装 WSL（适用于 Linux 的子系统），文档里有跳转链接，安装在 PowerShell 里一句命令搞定。Mac 上要备齐三样：Python、Git、Node，装完先逐一验证：

```bash
python3 --version
git --version
node --version
```

Python 建议 3.11.5 这个版本；Node 用 LTS 版本即可，视频时期最新 LTS 是 20.10.0，也可以用本地化的版本管理工具在多个 Node 版本之间切换。如果只是跑 AutoGPT 本体，Git 加 Python 加 OpenAI Key 就够了；后面要跑 evo.ninja 才需要 Node，它用 yarn 构建。

## setup 脚本：把环境一次配齐

先 fork 或克隆仓库（国内访问 GitHub 不方便的，用提前下载好的源码包也一样），用编辑器打开项目根目录，里面躺着一个 setup.sh 脚本。不懂代码没关系，它的逻辑读一遍就明白：安装项目依赖；如果 python3 不存在，用 pyenv 创建 Python 环境；如果 pyenv 本身不存在，先下载配置 pyenv 并安装 3.11.5 的 Python；如果没有 poetry 命令行，安装并配置 poetry。一句话，缺什么补什么。

直接执行这个脚本，装完 Poetry 后它可能提示要添加环境变量，把提示里的 export 那行复制执行，`poetry --version` 能打印出版本就算就位；平时用不上 poetry 可以随时 uninstall。

接着配置密钥。项目里有个 .env.template 文件，复制一份改名为 .env，把 OpenAI API Key 填进去（获取方式前面章节讲过）：

```ini
OPENAI_API_KEY=sk-xxxx
```

最后跑 `./run` 拉取依赖。拉取慢的话配一下 pip 的国内加速源，比如阿里云：

```ini
[global]
index-url = https://mirrors.aliyun.com/pypi/simple/
trusted-host = mirrors.aliyun.com
```

Windows 用户是在个人目录下建 .pip 文件夹，把这份 pip 配置文件放进去。

## run agent：Agent 家族的启动器

依赖装完，主角登场。执行 `./run agent` 会打印子命令说明：create 创建、list 列表、start 启动、stop 停止。先看列表：

```bash
./run agent list
```

里面内置了几个官方对接好的 Agent：AutoGPT 本体、evo.ninja，还有 Forge。翻官方文档可以看到 Forge 的三个卖点：无样板代码（no boilerplate），不需要配置模板；以大脑为中心的开发（brain centric development）；工具生态（tooling ecosystem），官方持续打造一流的配套工具。文档还标注了当前最佳 Agent 是 evo.ninja，官网上有部署好的案例可以直接提问。

本地启动 evo.ninja 会先碰个钉子：提示 agent 里没有 run 命令，因为它只有运行进程，对应代码需要先克隆初始化，执行一次 setup 让它把仓库拉下来即可。之后是 Node 一侧的流程：进入目录执行 `yarn` 安装依赖、`yarn build` 构建、`yarn start` 启动终端入口。

还有一个必须记住的配置细节：evo.ninja 的 .env 里除了 OpenAI Key，还要把模型选成 GPT-3.5 Turbo，否则默认消耗 GPT-4 的额度，测试几次钱包就空了。

## 实测一：evo.ninja 算出了比率，却没写博文

给它下达目标：写一篇博文，介绍阿拉斯加与加利福尼亚的最新人口比。启动后可以看到它走 researcher 角色开始联网搜索（内容全是英文），step 四、step 五地推进，先查阿拉斯加 2023 年的人口。第一次运行它最终道歉：I apologize, but I was unable to retrieve the latest population data，因为它调用的搜索服务还没配密钥。注册一个搜索 API（GitHub 登录、免费计划每月 100 次搜索、验证邮箱和手机号、创建 API Key），填进配置，重启再跑同一个目标。

这次跑通了：它搜索后响应，阿拉斯加与加利福尼亚的最新人口比是 39 比 1，整个搜索过程都打印在终端里。两个观察：它对中文支持不好，全程搜英文，返回结果也不翻译；但最终答案用了中文响应，推测是把你的问题连同搜索结果一起发给了大语言模型做总结。不过细心的话会发现：比率算出来了，博文没写，任务就结束了。目标只完成了一半。

## 实测二：AutoGPT 的对话式推进

再试 AutoGPT 本体。先在 .env 里配置 OpenAI Key，然后：

```bash
./run agent start autogpt
```

它会用 poetry 安装依赖，装完启动服务，终端打印 AutoGPT Server starting on 8000。浏览器打开本地 8000 端口，用 GitHub 登录授权，进入聊天页面。发送同样的任务：写一篇博文介绍阿拉斯加与加利福尼亚的最新人口比。

后台先吐出一条 system 消息，里面是默认的系统 Prompt：constraints 约束（不贬低不尊重、不带偏见）、best practices 最佳实践（通过权威数据源研究两州最新人口信息，以清晰、准确、易于理解的方式提供比较，并提供社会、经济、地理背景）。然后它开始干活：联网搜到了阿拉斯加 2023 年的人口数据，连引用链接都列了出来；再执行 read web page 读网页，准备下一个查询。

它的节奏是「一步一停」：每完成一步就中断，告诉下一步要做什么，等你点右侧的继续按钮才执行。嫌麻烦可以开启 continuous mode（持续模式），点 proceed 让它连续执行。跑完之后界面产生一个 artifact——「Comparison of Population of Alaska and California」博文，点开下载，是个 txt 文件。内容很简短：阿拉斯加 2023 年人口 72 万，较 2010 年增长 13.3%；加州三千多万，是人口最多的州。但依然没给比率。

于是继续对话，把任务说得更明确：上面的数据没问题，但博文里不仅要有分析，还要给出他们的人口比。它响应说下一次执行会把文件写到 blog post.md，开启持续模式让它跑下去。一段时间后任务显示博文已写好：阿拉斯加人口约占加州人口的 1.88%。手动验算一下，1 除以 0.0188 约等于 53 倍，数据准确，联网搜索到结果判断再到输出的整个链路形成了闭环。但输出效果和页面响应速度，确实令人煎熬。Forge 这条线，留给你自己照着同样的方法继续试。

```mermaid
flowchart TD
    A[准备 Python Git Node 环境] --> B[克隆仓库 执行 setup]
    B --> C[.env 配置 OpenAI Key 与模型]
    C --> D[run 拉依赖 配 pip 加速源]
    D --> E[run agent list 查看 Agent]
    E --> F[start evo.ninja 联网算比率]
    E --> G[start autogpt 8000 端口对话]
    F --> H[算出 39:1 未写博文]
    G --> I[产出博文 artifact 并给出 1.88%]
```

## 小结

- 环境三件套：Python 3.11.5、Git、Node LTS；Windows 先装 WSL；只跑 AutoGPT 本体不需要 Node。
- setup.sh 自动补齐 pyenv、Python、poetry；.env.template 复制改名 .env 填 OpenAI Key；依赖拉取慢就配阿里云 pip 源。
- `./run agent` 四个子命令 create、list、start、stop；内置 AutoGPT、evo.ninja、Forge 三个 Agent，Forge 卖点是无样板代码、大脑为中心、工具生态。
- evo.ninja 记得把模型设为 GPT-3.5 Turbo 省额度；搜索 API 免费计划每月 100 次；实测算出人口比 39:1 但没写博文，中文全程走英文搜索、结果由大模型中文总结。
- AutoGPT 本体跑在 8000 端口，GitHub 登录后对话式推进，每步可点继续或开持续模式；system prompt 自带 constraints 与最佳实践；最终博文给出 1.88%（约 53 倍），闭环成立但速度慢。
