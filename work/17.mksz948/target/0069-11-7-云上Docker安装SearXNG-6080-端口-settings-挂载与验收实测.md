---
disableNunjucks: true
title: "云上Docker安装SearXNG：6080 端口、settings 挂载与验收实测"
date: 2026-11-23 11:16:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 云上Docker安装SearXNG：6080 端口、settings 挂载与验收实测

三位住客的最后一户：**SearXNG**：第 8 章的元搜索引擎，MCP 服务器实时联网搜索的后端。云上的安装配方与 8-2 节同源，新增的云环境要点集中在三处：宿主机端口避开 8080 改用 **6080**、settings.yml 挂载目录规划、安全组放行 6080 后用浏览器验收。文末是本机 searxng 容器的验收实测：首页 200、搜索页 200、JSON 接口结构验证，以及一个值得单独讨论的真实现象：上游搜索引擎在受限网络下的超时记录。

## 一、目录与端口：又一个「默认值不可信」的案例

SearXNG 容器需要挂载一个 **settings.yml**（自定义配置：实例名、语言、启用的搜索引擎、输出格式等）。宿主机目录骨架照旧按课程约定创建：

```bash
mkdir -p /home/docker/searxng
# 把 settings.yml 放进该目录后挂载
```

端口的选择再次踩在安全经验的延长线上：SearXNG 容器内监听 8080，但**宿主机端口绝对不要用 8080**：这也是公网扫描的高频端口（Tomcat、各类管理后台的默认值）。课程选 **6080**。镜像拉取与运行（配置沿用 8-2 节的 settings：关闭限流器、开启 html/json 输出格式、启用 bing/baidu/sogou 引擎）：

```bash
docker pull searxng/searxng
docker run -d --name searxng --restart always \
  -p 6080:8080 \
  -v /home/docker/searxng:/etc/searxng \
  -e INSTANCE_NAME=springai-searxng \
  -e BASE_URL=http://<公网IP>:6080/ \
  searxng/searxng
```

两个环境变量值得解释：`INSTANCE_NAME` 是实例显示名（搜索页上会看到）；`BASE_URL` 告诉 SearXNG 对外地址，不配的话，页面上的部分链接与重定向会指向容器内默认地址。`--restart always` 让容器随 Docker 引擎自启（呼应 11-4 节的开机自启：服务器重启后，MySQL/Redis/SearXNG 三兄弟全部自动回归，这就是容器化部署的复利）。

## 二、安全组：这次连「来源」一起看懂

与 11-5/11-6 不同，SearXNG 的 6080 要对**所有访问者**开放（它是给前端用户用的搜索入口），所以安全组规则是：协议 TCP、端口 6080、来源 0.0.0.0/0。这条规则的语义是「白名单允许任意 IP 请求 6080」，它和 MySQL/Redis 那种「只给自己用、用完即关」的规则在风险模型上完全不同：搜索接口是公开服务，安全防线要靠应用层（限流器 limiter、验证码）而不是网络层封堵。这也是为什么生产环境**不建议**像 8-2 那样关闭 limiter，本节复刻沿用 8-2 配置仅为验证 JSON 接口。

## 三、settings.yml 全文与 limiter 的取舍

挂载进容器的 settings.yml 并不需要从头写，`use_default_settings: true` 让它继承 SearXNG 内置默认值，只需覆盖差异项（本机验证工程的实际文件）：

```yaml
use_default_settings: true

server:
  secret_key: "mksz948-test-secret-key"
  limiter: false

search:
  formats:
    - html
    - json

engines:
  - name: bing
    disabled: false
  - name: baidu
    disabled: false
  - name: sogou
    disabled: false
```

四段各有含义：`secret_key` 用于会话签名，生产必须换成随机长串；`limiter` 是反机器人限流器（基于 IP 频次与浏览器指纹），开生产必须 true，否则接口会被脚本滥用，关掉它唯一的正当理由是让 8-5 节 OkHttp 这样的**程序化调用**不被当成机器人拦截；`formats` 列表里没有 `json` 时，`format=json` 请求会被 403 拒绝（8-2 节踩过的点）；`engines` 段把默认禁用的国内引擎显式打开。别忘了 SearXNG 是元搜索：它自己不生产结果，只聚合上游，所以「配置了哪些引擎」直接决定搜索质量。顺带补上它的另一层价值：请求先打到自己的实例再由它转发，搜索内容不直接暴露给上游引擎，隐私面比前端直调第三方搜索好得多。

## 四、实测：三道验收题与一个真实现象

本机以 searxng/searxng 镜像（挂载 8-2 的 settings.yml，宿主机端口 26080 映射容器 8080）做了验收，输出全部真实。

**验收一：首页**（实测原文）：

```text
$ curl -s -o /dev/null -w "http_code=%{http_code} content_type=%{content_type}" http://127.0.0.1:6080/
http_code=200 content_type=text/html; charset=utf-8
$ curl -s http://127.0.0.1:6080/ | grep -o "<title>[^<]*</title>"
<title>SearXNG</title>
```

200 + HTML + SearXNG 标题，对应课程里「浏览器打开公网IP:6080 看到搜索界面」的验收动作。

**验收二：搜索页**（实测原文）：

```text
$ curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:6080/search?q=spring+ai"
200
```

**验收三：JSON 接口**（8-5 节 OkHttp 消费的正是它）：

```text
$ curl -s "http://127.0.0.1:6080/search?q=spring+ai&format=json"
{"query": "spring ai", "results": [], "answers": [], "corrections": [],
 "infoboxes": [], "suggestions": [],
 "unresponsive_engines": [["baidu", "parsing error"],
   ["brave", "Suspended: timeout"], ["duckduckgo", "Suspended: timeout"],
   ["google cse", "timeout"], ["sogou", "unexpected crash"]]}
```

JSON 结构完整（query/results/answers/unresponsive_engines 字段俱在），但 `results` 为空，**上游搜索引擎全部超时或解析失败**。这是真实且有教学价值的现象：SearXNG 自己只是「转发聚合层」，结果质量取决于它到 bing/google/baidu 等上游的**出网连通性**。本验证环境的出口网络受限，上游集体超时；课程运行在香港服务器上，出网畅通，各引擎正常返回。

服务端日志把同一件事说了第二遍（`docker logs searxng` 实测原文）：

```text
ERROR:searx.engines.duckduckgo: engine timeout
ERROR:searx.engines.google cse: engine timeout
ERROR:searx.engines.brave: engine timeout
WARNING:searx.engines.brave: ErrorContext('searx/search/processors/online.py', 211,
    'response = req(params["url"], **request_args)', 'curl_cffi.requests.exceptions.Timeout',
    None, (None, None, 'search.brave.com')) False
```

日志的读法：引擎名 + 故障类型（timeout / parsing error / unexpected crash），后面的 ErrorContext 还给出请求目标域名（search.brave.com、html.duckduckgo.com）与异常类型（curl_cffi 的 Timeout）。响应里的 `unresponsive_engines` 与日志一一对应，排查时先看这个字段：**全部超时**指向服务器出网被限（换地域或配代理）；**个别超时**指向该引擎被上游风控（等自动恢复或换引擎）；**parsing error** 多是上游改版，等 SearXNG 更新。部署时要记住：**SearXNG 的可用性 = 服务本身活着 + 上游引擎可达**，两件事要分别排查。

## 五、验收后的小配置与小坑

浏览器里还有两步收尾：首选项里把界面语言改成中文并保存。课程实录里这里有个小坑：**保存后页面可能跳回 localhost**：因为 BASE_URL 未正确配置时，保存动作的重定向会落到容器内默认地址；把 BASE_URL 配成 `http://公网IP:6080/`（或在 settings.yml 里指定）即可避免。这与本节 docker run 里的 `-e BASE_URL` 一一对应。

```mermaid
flowchart LR
    A[浏览器 公网IP 6080] --> B[安全组 TCP 6080 对全网开放]
    B --> C[宿主机 6080]
    C -->|端口映射| D[容器内 8080 SearXNG]
    D -->|聚合转发| E[(bing / google / baidu ...)]
    F[settings.yml 挂载] --> D
    G[BASE_URL INSTANCE_NAME 环境变量] --> D
```

## 小结

- 云上 SearXNG = 8-2 配方 + 云化三件事：宿主机端口 6080（避开 8080 高危端口）、settings 目录挂载、安全组对全网放行 6080（公开服务靠应用层限流，不靠网络封堵）。
- settings.yml 用 use_default_settings 继承默认值再覆盖差异：secret_key 生产换随机串、limiter 生产必须开、formats 补 json 才能被程序消费、engines 段决定聚合质量。
- BASE_URL 与 INSTANCE_NAME 两个环境变量必须配对公网地址，否则保存偏好会重定向回 localhost。
- --restart always 让容器随 Docker 自启，配合 11-4 的引擎自启，服务器重启后全家桶自动回归。
- 实测验收：首页与搜索页 200、JSON 接口字段结构完整；results 为空的原因是上游引擎超时（unresponsive_engines 与容器日志一一对应）：SearXNG 可用性要拆成「服务活着」与「上游可达」两件事分别排查，全部超时看出网、个别超时看引擎风控。
- 至此云上中间件三件套齐了：MySQL 5506、Redis 9379、SearXNG 6080，下一节把 Spring Boot 应用打包发布上去。
