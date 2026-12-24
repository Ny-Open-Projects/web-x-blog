---
disableNunjucks: true
title: "Docker 安装 SearXNG：从部署到 JSON 接口的验收"
date: 2026-11-23 10:12:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Docker 安装 SearXNG：从部署到 JSON 接口的验收

上一节的玩具里，「引擎」是模拟的。这一节把真家伙装起来：Docker 部署 SearXNG，网页里挑搜索引擎、改语言，再用课程同款的 `/search?format=json` 接口拿到结构化结果，**能拿到 JSON，部署就算成功**。实测在一个一次性容器里完成了部署、UI 检查与 JSON 接口验证，并记录了两个部署要点：新版 SearXNG 默认关闭 JSON 输出（需挂配置开启）、上游引擎的可达性由网络环境决定（课程同样「按网络挑引擎」）。

## 一、安装：官方镜像与课程命令逐参数拆解

官方文档（docs.searxng.org）提供 Docker Container 安装方式，Docker Hub 的镜像名是 `searxng/searxng`。课程基于官方示例改了端口与容器名（来源：课程配套文档「使用Docker安装SearXNG」）：

```bash
docker pull searxng/searxng:latest

docker run -p 6080:8080 \
  --name searxng \
  --restart=always \
  -v "/Volumes/lee/docker/SearXNG/etc/searxng" \
  -e "BASE_URL=http://localhost:$PORT" \
  -e "INSTANCE_NAME=lee-instance" \
  searxng/searxng
```

逐个参数看：`-p 6080:8080` 把容器内的 8080 映射到宿主机 6080，**8080 是众多中间件的默认端口，经常被占用，建议改掉**；`--name searxng` 取名，重名会直接报错（课程第二次运行时改成了 `searxng-book` 才起来，这是个高频小坑）；`--restart=always` 随 Docker 自启；`-v` 把配置目录挂载出来做持久化，路径务必改成自己操作系统的实际路径，容器内的标准位置是 `/etc/searxng`；`BASE_URL` 是对外访问地址；`INSTANCE_NAME` 是实例名，随意。另外提醒一句：SearXNG 是对所有人开放的搜索服务，若部署到公网服务器，容易被当成免费搜索代理滥用，生产上建议绑内网或加访问控制。

启动后访问 `http://localhost:6080` 进入搜索页面。首次可能出现提示类信息，进 **Preferences（首选项）** 做两件事：语言改成中文（保存刷新后提示消失）；**挑选搜索引擎**：分类有综合、图片、新闻、视频等，按网络环境勾选：课程开启 Bing、百度、搜狗（外网可用再加 Google、维基百科），每个引擎还能设置权重。保存后直接在页面搜索，每条结果会带来源引擎的标志，百度、搜狗、Bing 各自可见，元搜索的聚合效果立即可见。

## 二、JSON 接口：部署成功的验收标准

网页是给人用的，应用集成用的是 JSON 接口。地址形态与课程 8-3 要调用的一致：

```text
http://localhost:6080/search?q=查询词&format=json
```

`q` 是查询词，`format=json` 让 SearXNG 直接吐结构化结果。响应是一个大 JSON：顶层有 `query`（回显查询词）、`results`（结果数组）、`answers`、`infoboxes`、`suggestions`、`unresponsive_engines` 等字段；`results` 里每条包含 `title`、`url`、`score`（相关度得分）、`category`（分类）、`engines`（来自哪些引擎）、`content`（摘要），8-3 的 Java 代码解析的就是这些字段。**只要这个 JSON 能出来，部署就成功了。** 联调前先在浏览器里把这个 URL 过一遍，确认 JSON 可用再动手写代码，能省掉不少调试时间。

SearXNG 的两种访问方式值得分清楚：带网页界面的搜索是**给人用的**：有引擎标志、可点进来源、可在 Preferences 里改偏好；`format=json` 是**给程序用的**：没有界面，只有纯数据，恰好适合被 OkHttp 这样的 HTTP 客户端消费。同一个部署实例、同一份引擎配置，两种出口互不影响，这也是把搜索引擎做成独立中间件的好处：谁接它，都只认接口。

## 三、实测：一次性容器的完整部署记录

本机此前没有该镜像，`docker pull searxng/searxng:latest` 拉取后（276MB），起一次性容器 `mksz948-searxng`（`-p 26080:8080`），并挂载了一份 `settings.yml` 配置：

```yaml
use_default_settings: true   # 继承官方默认设置，只做增量覆盖

server:
  secret_key: "mksz948-test-secret-key"
  limiter: false             # 测试环境关闭限流器，避免脚本请求被当成机器人

search:
  formats:
    - html
    - json                   # 关键：开启 JSON 输出
```

实测结果分两层。**部署层全部通过**：`GET /` 返回 200 且页面含 SearXNG 标识；`GET /search?q=spring+ai&format=json` 返回 200，JSON 结构完整（`query`、`results`、`answers`、`infoboxes`、`suggestions`、`unresponsive_engines` 全部在列）——应用集成所依赖的接口契约成立。

**结果层如实记录**：`results` 为空数组，`unresponsive_engines` 如实报告了原因：

```json
"unresponsive_engines": [
  ["baidu", "parsing error"],
  ["brave", "timeout"],
  ["duckduckgo", "timeout"],
  ["google cse", "timeout"],
  ["sogou", "unexpected crash"]
]
```

测试容器所在网络访问这些外部搜索引擎受限（超时/解析失败），所以没有真实结果回流。这恰好印证了课程反复强调的一点：**搜索引擎的挑选取决于你的网络环境**：网页 Preferences 里勾选（或 settings.yml 里配置）可达的引擎（如 Bing、百度、搜狗），结果自然会回流。部署验证与结果可达是两件事：前者本节已闭环，后者跟着网络走。

## 四、两个部署要点（实测踩坑记录）

**要点一：新版默认关闭 JSON 输出。** 直接请求 `format=json` 会得到 403 Forbidden——官方出于防滥用考虑，默认 `formats` 只有 html 和 rss。解法就是上面那份挂载方案：写一份 `settings.yml`（`use_default_settings: true` 继承默认，再声明 `formats: [html, json]`），挂到容器 `/etc/searxng`。课程环境之所以「默认就能出 JSON」，是版本差异所致，遇到 403 按此处理即可。

**要点二：`unresponsive_engines` 是排查入口。** 检索结果为空时先看这个字段：它逐个报告引擎级的状态（timeout、parsing error、unexpected crash）。是网络不通、是引擎被反爬、还是解析异常，一眼定位，再决定开哪些引擎、换哪些数据源。

## 小结

- SearXNG 用官方镜像一条 `docker run` 部署：`-p 6080:8080` 避开 8080 冲突、`--name` 注意重名报错、`--restart=always` 自启、`-v` 挂配置目录、`BASE_URL`/`INSTANCE_NAME` 环境变量。
- 部署成功的验收标准是 JSON 接口可用：`/search?q=查询词&format=json` 返回含 `results` 数组的结构化 JSON，字段（title/url/score/engines/content）就是 8-3 Java 解析的目标。
- 新版默认关闭 JSON 格式：挂载 `settings.yml` 开 `formats: [html, json]`；测试环境可加 `limiter: false`。
- 结果为空先看 `unresponsive_engines`：引擎可达性由网络环境决定，按课程指引挑选可达引擎（Bing/百度/搜狗）。
- 网页 Preferences 还能改语言、按分类（综合/图片/新闻/视频）勾选引擎与权重，元搜索的可定制性就在这里。
