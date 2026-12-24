# 深入前端: 监控平台-Caddy 反向代理与自动 HTTPS

> 前端部署到最后一步，总要有人在 80 与 443 上把静态资源和接口接起来。Nginx 能做，但证书要自己申请、自己续期、自己配路径。Caddy 把这个环节压成一个域名加两行配置，代价是必须搞清它的匹配顺序、前缀剥离和签发条件，否则会卡在一个 404 上半小时。

## 纲要

- 一个 404 卡了半小时
- 为什么选 Caddy 而不是 Nginx
- Caddyfile 的四段结构
- 站点地址：写端口还是写域名
- 静态资源：`root`、`handle`、`try_files`
- SPA 的 history 路由为什么会 404
- 压缩与缓存头：`encode` 与 `header`
- 反向代理：`handle_path` 与前缀剥离
- `handle` 与 `handle_path` 的差别
- 前缀写 `prefix` 还是 `suffix`
- 自动 HTTPS：签发条件、免费 CA、限流
- 80 与 443 必须都暴露
- 配置热更新：挂载文件加 `caddy reload`
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一个 404 卡了半小时

现象是这样：静态页面能打开，接口请求返回 404，Network 面板里请求地址是 `/api/count`，服务端日志里什么都没有。

排查顺序通常是：先怀疑 Caddy 没匹配上，再怀疑反代地址写错，再怀疑容器网络不通。真实原因往往只是配置里多了一个斜线，或者把 `handle_path` 写成了 `handle`。

这类问题的共同点是：配置语法完全合法，Caddy 不报错，`caddy validate` 也通过，但请求就是到不了后端。因为匹配与改写是两件事，匹配上了不代表改写对了。

素材里的现场更典型：讲师在 `strip` 的 `prefix` 与 `suffix` 之间反复切换，又因为 `handle` 与 `handle_path` 混用，来回重启了七八次，最后发现是两个字符的问题。这段折腾很值得复盘，因为它是这类配置的通用陷阱。

## 为什么选 Caddy 而不是 Nginx

素材给的理由很直接：Nginx 要做 HTTPS 带证书的代理，得自己去申请证书，或者用其他方案解决证书问题，比较麻烦；Caddy 自带自动 HTTPS，域名配上去就自动签发与续期。

这个差别在有两个以上域名时会被放大。假设要给十个子应用各配一个域名，Nginx 的方案是十个证书文件、十段 `server` 块、一套续期脚本加定时任务；Caddy 的方案是十行站点地址，证书全部自动管理。

Caddy 的另一个优势是配置语法短。同一个反代，Nginx 要写 `location`、`proxy_pass`、`proxy_set_header` 四五条，Caddy 一行 `reverse_proxy` 就够，常用的头它会自动补。

代价也要说清楚。Caddy 的生态比 Nginx 小，遇到冷门需求（比如极细粒度的连接限速、复杂的 `map` 变量）资料少；团队里熟悉 Nginx 的人更多，交接成本高。所以选型的判断标准不是“哪个更强”，而是“证书管理这件事占多少运维成本”。子应用多、域名多，Caddy 的优势明显；单域名、已有成熟 Nginx 体系，换的动力不大。

## Caddyfile 的四段结构

一个能用的 Caddyfile 只分四段：

```
:5573 {
    encode gzip
    root * /app
    handle {
        try_files {path} /index.html
        file_server
    }
    handle_path /api/* {
        reverse_proxy 127.0.0.1:8000
    }
}
```

四段分别是：站点地址、全局指令、静态资源处理、接口代理。顺序有讲究，`handle` 块按书写顺序匹配，先匹配到的先执行，匹配到之后不再往下走。

一次请求进来之后的判定路径如下：

```mermaid
flowchart TD
    A["浏览器请求"] --> B{"Host 是域名还是端口"}
    B -->|域名| C["自动申请或复用证书"]
    B -->|端口| D["直接明文服务"]
    C --> E{"路径以 /api/ 开头"}
    D --> E
    E -->|是| F["handle_path 剥离前缀"]
    F --> G["reverse_proxy 到后端服务"]
    E -->|否| H["root 定位到 /app"]
    H --> I{"文件存在"}
    I -->|存在| J["file_server 返回文件"]
    I -->|不存在| K["try_files 回退 index.html"]
    K --> J
```

素材里也强调了顺序：一般把端口代理放到前面，静态资源放到后面，因为静态资源是模糊匹配，会贪婪地吃掉所有请求。如果静态资源写在前面，`/api/count` 会被它先接住，然后去 `/app/api/count` 找文件，找不到就 404。

## 站点地址：写端口还是写域名

Caddyfile 的第一行决定了很多事情：

```
:5573 {
    ...
}
```

这是“只监听端口”，不绑定域名。特点是启动快、不需要 DNS、不需要证书，适合本地调试。它永远不会签发证书，因为证书是绑定域名的，一个裸端口没有身份可以证明。

```
monitor.example.com {
    ...
}
```

这是“绑定域名”。Caddy 看到域名之后会自动做三件事：向 CA 申请证书、把 80 端口的 HTTP 请求重定向到 443、启动续期任务。整个过程不需要人工干预。

```
localhost {
    ...
}
```

这是本地域名。技术上也能签发证书，因为 `localhost` 是一个合法的主机名，CA 可以通过 HTTP 或 TLS 挑战验证。素材里就演示了给 `localhost` 签发证书，证书链显示由 ZeroSSL 签发。

但这条路的坑在于限流。免费 CA 对同一域名的签发频率有严格限制，素材里因为反复调试触发了限制，导致一段时间内签不出来。所以本地调试的正确姿势是先用 `:端口` 或 `tls off`，把逻辑调通之后再验证证书。

## 静态资源：`root`、`handle`、`try_files`

`root * /app` 这一行的意思是：所有请求的根目录是容器内的 `/app`。`*` 是匹配器，表示匹配一切。

`handle` 块里的内容按顺序执行：

```
handle {
    try_files {path} /index.html
    file_server
}
```

`try_files` 先尝试用请求路径去找文件，找不到就回退到 `/index.html`。`file_server` 负责把找到的文件返回。

这里的 `/app` 是容器内路径，不是宿主路径。这一点极易搞混。编排里通常这样挂载：

```yaml
volumes:
  - ./dist:/app
```

宿主的 `./dist` 挂到容器的 `/app`，所以 Caddyfile 里写 `/app`。如果写成宿主路径，容器里找不到，表现是所有静态资源 404，但首页能打开（因为 `try_files` 回退到了 `index.html`，而 `index.html` 本身也在 `/app` 下，如果 `root` 指错，首页也会 404）。

## SPA 的 history 路由为什么会 404

单页应用用 history 模式时，`/detail/1024` 这样的地址在服务端并不存在对应文件。用户直接访问或者刷新，请求会打到服务器，服务器找不到 `detail/1024` 这个文件，返回 404。

Nginx 的解法是 `try_files $uri $uri/ /index.html`。Caddy 的解法是：

```
try_files {path} /index.html
```

`{path}` 是请求路径的占位符。找不到就返回 `index.html`，由前端路由接管，页面正常渲染。

这个配置有一个副作用：真正的 404 也会被吞掉。用户访问一个不存在的页面，拿到的是 `index.html` 加前端路由的兜底页，HTTP 状态码是 200。对 SEO 不友好，但对监控平台这类内部系统无所谓。如果要做正确的 404，需要前端路由配合，在匹配不到时渲染 404 页面并把状态码改掉，或者用 Caddy 的 `handle_errors` 单独处理。

## 压缩与缓存头：`encode` 与 `header`

```
encode gzip zstd
header Cache-Control "max-age=0"
```

`encode` 开启压缩，`gzip` 与 `zstd` 可以同时写，Caddy 会按客户端的 `Accept-Encoding` 协商。素材里提到可以配压缩级别，默认值通常够用，调高会增加 CPU 开销。

`header` 设置响应头。监控平台的前端是频繁发版的，所以缓存策略取最保守的 `max-age=0`，每次都回源验证。生产环境的静态资源如果带内容哈希，应该反过来，给 `immutable` 加一年缓存，这属于构建产物命名策略的范畴。

跨域头也在这里配：

```
header Access-Control-Allow-Origin "*"
header Access-Control-Allow-Methods "GET, POST, OPTIONS"
header Access-Control-Allow-Headers "Content-Type"
```

素材里提醒这些可以在应用层配，也可以在网关层配。放在网关层的好处是统一，坏处是应用层看不到这些头，排查跨域问题时要记得往上找一层。

## 反向代理：`handle_path` 与前缀剥离

接口代理的完整写法：

```
handle_path /api/* {
    reverse_proxy monitor-server:3000
}
```

`handle_path` 做两件事：匹配 `/api/*`，并且在转发前把 `/api` 前缀去掉。于是 `/api/count` 到后端变成 `/count`。

如果后端接口本身带 `/api` 前缀，就用 `handle` 加显式 `rewrite`：

```
handle /api/* {
    rewrite * /api{uri}
    reverse_proxy monitor-server:3000
}
```

这里的差别是：`handle_path` 自动剥离前缀，`handle` 保留原路径。选哪个取决于后端路由怎么定义。后端是 `/count`，用 `handle_path`；后端是 `/api/count`，用 `handle`。

素材里踩的坑正是这一层。配置写的是 `handle` 但期望它剥离前缀，结果请求原样转发到后端 `/api/count`，后端没有这个路由，返回 404。改成 `handle_path` 之后立刻通了。

## `handle` 与 `handle_path` 的差别

这一组指令的区别值得单独列一张表：

| 指令 | 匹配 | 是否剥离前缀 | 适用 |
|---|---|---|---|
| `handle /api/*` | 匹配 `/api/` 开头 | 不剥离 | 后端路由带 `/api` |
| `handle_path /api/*` | 匹配 `/api/` 开头 | 剥离 `/api` | 后端路由不带 `/api` |
| `route` | 按顺序执行不短路 | 不剥离 | 需要多个指令串联 |
| `reverse_proxy` | 单独使用 | 不剥离 | 简单全量代理 |

还有一个隐藏差异：`handle` 块之间是互斥的，匹配到一个就不再往下；`route` 是顺序执行，可以叠加多个处理。需要“先改写再代理”时用 `route`，需要“二选一”时用 `handle`。

素材里的另一处折腾是 `rewrite` 的目标写法。`rewrite * /pass` 里的 `*` 表示匹配一切，`/pass` 是目标。如果写成 `rewrite * pass`（少了斜线），Caddy 会把它当成相对路径，拼出来的地址不对，表现还是 404。

## 前缀写 `prefix` 还是 `suffix`

`uri strip_prefix` 与 `uri strip_suffix` 是两个容易混的指令：

```
@api path /api/*
uri strip_prefix /api
```

`strip_prefix` 去掉开头，`strip_suffix` 去掉结尾。素材里一开始写成了 `suffix`，于是 `/api/count` 没有被剥离，因为它的结尾是 `count` 不是 `/api`。这个错误不会报错，只会让请求原样转发。

判断方法很直接：要处理的是路径前缀就用 `prefix`，要处理的是文件扩展名（比如去掉 `.html`）才用 `suffix`。`suffix` 在这种场景下几乎用不到，写它基本就是笔误。

## 自动 HTTPS：签发条件、免费 CA、限流

Caddy 的自动 HTTPS 有三个前提：

第一，站点地址必须是域名，不能是裸端口。`https://monitor.example.com` 可以，`:5573` 不行。

第二，域名必须能解析到这台机器，并且 80 或 443 可被外部访问。CA 要通过 HTTP-01 或 TLS-ALPN-01 挑战验证域名归属，访问不到就签不出来。

第三，80 与 443 都要在编排里暴露。只暴露 443 会导致 HTTP 挑战失败，只暴露 80 会导致 HTTPS 访问不了。

```
ports:
  - '80:80'
  - '443:443'
```

证书由谁签发？Caddy 默认优先用 Let's Encrypt，失败时回退到 ZeroSSL。素材里看到的证书链就是 ZeroSSL 签的。两者都是免费 CA，有效期 90 天，Caddy 会在到期前自动续期，不需要 cron。

限流的细节要记住：Let's Encrypt 对同一组域名有“每周 50 张”的限额，还有“重复证书 5 张”的限制。调试时反复删容器重建，很容易触发。触发之后只能等，没有绕过办法。所以本地调试不要用真实域名，用 `:端口` 或 `tls off`。

## 80 与 443 必须都暴露

这一条看起来是废话，实际踩的人不少。

只映射 443 时，浏览器访问 `http://域名` 会连不上，因为 80 没有监听，跳转也就无从发生。只映射 80 时，HTTPS 访问直接拒绝。

还有一个更隐蔽的问题：Caddy 的证书文件存在容器的 `/data` 目录下。如果不挂卷，容器重建后证书丢失，会重新申请，一天重建十次就可能触发限流。生产环境必须挂：

```yaml
volumes:
  - ./caddy/data:/data
  - ./caddy/config:/config
```

`/data` 存证书与密钥，`/config` 存运行时的自动生成配置。两个都挂上，重建容器才能复用已有证书。

## 配置热更新：挂载文件加 `caddy reload`

Caddyfile 改完之后有两种生效方式。重启容器最直接，但会中断连接。更优雅的是热加载：

```bash
docker exec -it monitor-caddy sh
cd /etc/caddy
caddy reload
```

`reload` 会在不中断现有连接的前提下加载新配置，失败时保留旧配置继续服务。这一点比 Nginx 的 `reload` 更安全，因为 Nginx 配置写错会导致新 worker 起不来，Caddy 是原子替换加回滚。

前提是 Caddyfile 被挂载进容器：

```yaml
volumes:
  - ./caddy/Caddyfile:/etc/caddy/Caddyfile
```

挂载是双向的，宿主上改文件，容器内立刻可见。素材里演示了这一点：外部编辑器保存后，进容器 `cat` 一下就能看到新内容。这就是绑定挂载的价值，不需要 `docker cp`，也不需要重建镜像。

## API 速览

| 指令或字段 | 作用 | 关键点 |
|---|---|---|
| `:端口` | 只监听端口 | 不会签发证书 |
| `域名 { }` | 绑定域名 | 自动申请与续期证书 |
| `tls off` | 关闭自动 HTTPS | 本地调试用，端口场景 |
| `root * /path` | 设置站点根目录 | 路径是容器内路径 |
| `handle { }` | 互斥匹配块 | 匹配到即停止 |
| `handle_path /api/*` | 匹配并剥离前缀 | 后端路由不带 `/api` 时用 |
| `try_files {path} /index.html` | 回退到入口文件 | 修 SPA 刷新 404 |
| `file_server` | 静态文件服务 | 需要配 `root` |
| `encode gzip zstd` | 响应压缩 | 按 `Accept-Encoding` 协商 |
| `header` | 设置响应头 | 缓存与跨域都在这里 |
| `reverse_proxy host:port` | 反向代理 | 目标写内网地址或服务名 |
| `caddy reload` | 热加载配置 | 失败自动回滚 |

## Demo 简单示例

一份完整的 Caddyfile，静态资源与接口代理都覆盖：

```
{
    admin off
}

monitor.example.com {
    encode gzip zstd

    header {
        Cache-Control "max-age=0"
        X-Content-Type-Options "nosniff"
    }

    handle_path /api/* {
        reverse_proxy monitor-server:3000
    }

    handle {
        root * /app
        try_files {path} /index.html
        file_server
    }
}
```

对应的编排片段：

```yaml
monitor-caddy:
  image: caddy:2.8
  container_name: monitor-caddy
  ports:
    - '80:80'
    - '443:443'
  volumes:
    - ./caddy/Caddyfile:/etc/caddy/Caddyfile
    - ./caddy/data:/data
    - ./dist:/app
  networks:
    - monitor-net
```

本地没有域名时把第一行换成 `:5573`，并在块内加 `tls off`，就能用端口调试。

三个可以动手验证的点。把 `handle_path` 改成 `handle`，观察 `/api/count` 是否变成 404。把 `try_files` 那一行删掉，刷新 `/detail/1024`，观察是否 404。把 `:5573` 换成 `localhost` 并删掉 `tls off`，打开浏览器看证书由谁签发，连续重建几次看是否触发限流。

## 项目难点与解决方案

**难点一：路径前缀的匹配与剥离是两个动作。**

现状是配置能匹配上但请求到后端 404，因为前缀没被去掉。原因是指令选错，`handle` 只匹配不改写，`handle_path` 才剥离。解法是把“后端路由带不带前缀”作为唯一判据写进注释：带前缀用 `handle`，不带用 `handle_path`。同时在后端加一条兜底路由，把收到的未知路径打到日志里，让问题在第一次请求时就暴露。

**难点二：容器内路径与宿主路径混淆。**

现状是 `root` 写成了宿主路径，容器里找不到文件，所有静态资源 404。原因是编辑 Caddyfile 时脑子里想的是本机目录结构。解法是约定一条规则：Caddyfile 里出现的所有路径都是容器内路径，宿主路径只出现在编排的 `volumes` 里。新人接手时先看编排的挂载关系，再看 Caddyfile。

**难点三：证书签发失败没有明显提示。**

现状是页面打不开，日志里只有一行 ACME 错误，不知道是 DNS 没解析还是端口没开。原因是签发的三个前提（域名、解析、端口）任一不满足都表现为同一种失败。解法是排查按固定顺序：先 `dig 域名` 确认解析，再 `curl -I http://域名` 确认 80 通，再 `curl -I https://域名` 确认 443 通，最后看 Caddy 日志里的 ACME 报错。

**难点四：免费 CA 的限流不可恢复。**

现状是调试期间反复重建容器，触发了每周签发限额，之后几天都签不出来。原因是 Caddy 每次启动都尝试申请，重建次数多了就超限。解法是开发环境用 `tls off` 或 `:端口`，只在最终验收时用真实域名；同时把 `/data` 挂出来复用已有证书，避免重复申请。

## 面试考点精讲

### 题目1：Caddy 的自动 HTTPS 需要什么条件，为什么裸端口没有证书

**【标准答案】**
> 需要域名、域名解析到本机、80 或 443 可被外部访问。裸端口没有域名身份，CA 无法验证归属，所以签不出证书。

① **身份的前提**：证书绑定的是域名，不是 IP 也不是端口。CA 签发前必须验证申请者对该域名有控制权，验证方式是 HTTP-01（在 80 端口放一个特定文件）或 TLS-ALPN-01（在 443 上用特定证书握手）。裸端口 `:5573` 没有域名，这两个挑战都无从发起。

② **三个前提缺一不可**：域名必须在站点地址里写出来；DNS 的 A 记录必须指向这台机器的公网 IP；安全组或防火墙必须放行 80 与 443。任一不满足，Caddy 日志里会出现 ACME 错误，页面表现为证书无效或连接超时。

③ **自动续期**：证书有效期 90 天，Caddy 在到期前 30 天开始续期，续期失败会重试。续期状态存在 `/data` 目录，所以这个目录必须挂卷，否则容器重建后证书丢失，需要重新申请，反复重建会触发 CA 的签发限额。

④ **代价与取舍**：自动 HTTPS 把证书管理成本降到接近零，代价是必须让 Caddy 直接监听 80 与 443，前面不能再套一层会改写 Host 头的代理，否则挑战会失败。之所以仍推荐它，是因为手工证书的续期遗漏是线上事故的高发原因，自动化带来的确定性远大于这点限制。

**【机制串联】**
Caddyfile 写入域名 → 启动时检查 `/data` 有无可用证书 → 没有则向 CA 发起 ACME 挑战 → CA 访问 `http://域名/.well-known/acme-challenge/...` 验证 → 通过后签发证书 → Caddy 加载证书并开始服务 → 到期前 30 天自动续期。

**【场景延伸】**
- 本地想验证证书链路。答：用 `localhost` 作站点地址，能签发但会受限流，验证一次就够，不要反复重建。
- 前面有一层云负载均衡。答：负载均衡要透传 Host 头并放行 80，否则 HTTP-01 挑战失败，可以改用 DNS-01 挑战。

**【追问】**
- 为什么只暴露 443 不行。答：HTTP-01 挑战走 80，不放行就签不出来；同时 HTTP 到 HTTPS 的跳转也需要 80 监听。
- 证书签不下来但页面还能开。答：可能是浏览器缓存了旧证书，或者 Caddy 回退用了本地自签证书，需要看日志确认。

**【易错】** 以为配了域名就一定有证书。域名没解析、端口没放行、前面有代理改写 Host，三种情况都会让签发失败，表现都是同一个证书错误。

### 题目2：`handle` 与 `handle_path` 有什么区别，反代时该怎么选

**【标准答案】**
> `handle` 只匹配不改写，`handle_path` 匹配后会把匹配到的前缀从路径里去掉。后端路由带 `/api` 用 `handle`，不带用 `handle_path`。

① **匹配行为相同**：两者都用路径匹配器，`/api/*` 表示以 `/api/` 开头的所有请求。区别只在匹配之后对路径的处理。

② **改写行为的差异**：`handle_path /api/*` 会把 `/api` 从转发路径里剥掉，`/api/count` 到后端变成 `/count`。`handle /api/*` 原样转发，后端收到 `/api/count`。选错的表现是后端 404，且 Caddy 日志里没有任何错误。

③ **与 `rewrite` 的关系**：需要更复杂的改写时用 `handle` 加显式 `rewrite`，比如把 `/api/v1/*` 改成 `/internal/*`。`handle_path` 只做前缀剥离这一种改写，能力有限但语义清晰。

④ **代价与取舍**：`handle_path` 写起来短，但隐式改写让人误以为路径没变，排查时要记得这一层；`handle` 加 `rewrite` 显式但啰嗦。之所以推荐优先用 `handle_path`，是因为绝大多数后端路由不带网关前缀，隐式剥离正好符合预期，且少写一行就少一个出错点。

**【机制串联】**
请求 `/api/count` 进入 → `handle_path /api/*` 匹配成功 → 剥掉 `/api` 得到 `/count` → `reverse_proxy` 转发到 `monitor-server:3000` → 后端按 `/count` 路由 → 返回结果。

**【场景延伸】**
- 后端路由本身是 `/api/count`。答：用 `handle /api/*` 原样转发，或者干脆去掉网关前缀，让前后端路径一致。
- 需要把 `/api` 改写成 `/internal`。答：用 `handle` 加 `rewrite * /internal{uri}`，不要指望 `handle_path` 做这件事。

**【追问】**
- `handle` 块之间会同时执行吗。答：不会，`handle` 是互斥的，匹配到一个就停止，需要顺序执行用 `route`。
- 前缀剥离后查询串还在吗。答：在，`handle_path` 只改路径，`?id=1` 这类查询参数原样保留。

**【易错】** 把 `handle_path` 当成“带路径的 handle”，忽略它会改写路径。这个误解会让人在后端 404 时反复检查后端路由，而问题在网关。

### 题目3：SPA 刷新页面 404 的原因是什么，Caddy 里怎么修

**【标准答案】**
> history 模式下前端路由是浏览器行为，服务端没有对应文件。刷新时请求打到服务器找不到文件就 404，修法是 `try_files {path} /index.html` 回退到入口。

① **两种路由模式的差异**：hash 模式的路径在 `#` 之后，浏览器不会把它发给服务器，所以刷新永远请求 `/`，不会 404。history 模式用真实路径，刷新时整条路径发给服务器，服务器按文件查找，找不到就 404。

② **回退的语义**：`try_files {path} /index.html` 表示先按请求路径找文件，找不到返回 `index.html`。浏览器拿到 `index.html` 后加载 JS，前端路由读 `location.pathname` 渲染对应页面，用户看到的是正确内容。

③ **静态资源不能被回退**：回退只应该作用于页面路由，`/assets/index-a1b2.js` 这类请求如果也被回退成 `index.html`，浏览器会拿到一段 HTML 当 JS 执行，报语法错误。Caddy 的 `file_server` 会优先返回存在的文件，所以正常情况不会误伤，但如果构建产物路径写错，表现就是满屏的 JS 语法错误。

④ **代价与取舍**：回退让真正的 404 也返回 200，对 SEO 和监控不友好，因为爬虫与错误统计都拿不到 404。之所以仍然这样做，是因为单页应用的 404 判断只能由前端路由完成，服务端没有能力区分“路由不存在”与“文件不存在”。要做得更严谨，需要前端在匹配不到路由时渲染 404 页并触发一次状态码上报。

**【机制串联】**
用户刷新 `/detail/1024` → 请求打到 Caddy → `try_files` 找不到 `detail/1024` 文件 → 回退返回 `/index.html` → 浏览器加载 JS → 前端路由匹配 `/detail/1024` → 渲染详情页 → 状态码 200。

**【场景延伸】**
- 部署到子路径 `/monitor/` 下。答：构建时设 `base` 为 `/monitor/`，Caddy 的 `root` 与 `try_files` 目标同步调整，否则资源路径会 404。
- 需要保留真实 404 状态码。答：前端路由匹配失败时渲染 404 页，同时通过接口上报一次，或者在 Caddy 里对已知的 API 前缀单独 `handle` 并返回 404。

**【追问】**
- 为什么不直接把 `index.html` 作为所有请求的响应。答：静态资源也会被替换成 HTML，JS 与 CSS 全部加载失败。
- `try_files` 的 `{path}` 和 `{uri}` 有什么区别。答：`{path}` 是文件系统路径，`{uri}` 是请求 URI，静态文件匹配用 `{path}`。

**【易错】** 只在开发环境验证路由，开发服务器自带 history 回退，所以本地一切正常，上线后刷新才 404。

## 参考文档

**官方文档**

- Caddy 官方文档：https://caddyserver.com/docs/
- Caddyfile 指令总览：https://caddyserver.com/docs/caddyfile/directives
- `reverse_proxy` 指令：https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
- `handle_path` 指令：https://caddyserver.com/docs/caddyfile/directives/handle_path
- `try_files` 指令：https://caddyserver.com/docs/caddyfile/directives/try_files
- 自动 HTTPS 说明：https://caddyserver.com/docs/automatic-https

**证书与规范**

- Let's Encrypt 签发限额：https://letsencrypt.org/docs/rate-limits/
- ACME 协议说明：https://datatracker.ietf.org/doc/html/rfc8555
- ZeroSSL 官网：https://zerossl.com/

**部署实践**

- Caddy 官方 Docker 镜像：https://hub.docker.com/_/caddy
- 静态文件服务最佳实践：https://caddyserver.com/docs/caddyfile/patterns#static-file-server

## 总结

Caddy 在这个项目里承担三件事：把静态资源发出去、把接口请求转给后端、把 HTTPS 这件事自动化。

四条最容易踩的规则。站点地址写域名才会签发证书，裸端口永远没有；`handle_path` 会剥离前缀，`handle` 不会，选错就是后端 404；`try_files {path} /index.html` 修的是 SPA 刷新 404，代价是真 404 也返回 200；80 与 443 都要暴露，`/data` 必须挂卷，否则证书会反复重新申请并触发限流。

配置改完用 `caddy reload` 热加载，失败自动回滚，比重启容器安全。所有路径都写容器内路径，宿主路径只出现在编排的 `volumes` 里，这条约定能省掉一半的“文件找不到”问题。
