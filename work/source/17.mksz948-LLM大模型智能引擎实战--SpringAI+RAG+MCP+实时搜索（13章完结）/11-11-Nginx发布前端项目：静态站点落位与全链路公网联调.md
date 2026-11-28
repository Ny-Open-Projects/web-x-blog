# 11-11 Nginx发布前端项目：静态站点落位与全链路公网联调

Nginx 站起来了，还举着默认的欢迎页。最后一公里：把前端项目放到它的 `html` 目录里，把前端的 API 地址改成云服务器，然后完成**全链路公网联调**——浏览器打开页面、对话走 SSE、商品查询走 MCP 数据库工具、甚至把结果发邮件。本章的部署收官战，打完它，第 9 章写的那套 MCP 工具就真正"住进"了互联网。

## 一、前端两处地址改造：让页面找到云上的后端

前端源码里有两类地址必须改造，逻辑与 11-8 节的 web.domain 一脉相承：

1. **SSE 连接地址**：页面建立 EventSource 的 URL 从本地开发地址改成 `http://公网IP:8888`（MCP server 的 SSE 端口）；
2. **请求地址（request address）**：业务接口的基址改成 `http://公网IP:9090`（MCP client 的服务端口）。

课程的改造习惯值得学一下：**不覆盖旧地址，而是注释旧行、另起一行写新地址**——回滚到本地联调时把注释反转即可，比翻 git 记录快。这类改动将来应该彻底配置化（区分 dev/prod 的前端环境变量），课程用注释切换是轻量折衷。另外别忘了 6-5 节的 CORS：前端从 `http://公网IP` 来，后端的跨域白名单里必须有它——11-8 节的 `web.domain: http://101.32.223.87` 正是为此准备的。

## 二、发布动作：zip → SFTP → 解压进 html

Nginx 的前端发布没有构建步骤（前端已提前 build 好），本质是**文件搬家**：

1. 把前端项目目录压缩成 `abc.zip`（名字随意）；
2. SFTP 上传到 Nginx 的站点目录——10-10 节 configure 时 `root html` 指向的位置，源码编译安装是 `/usr/local/nginx/html`，容器化则是挂载的 `/usr/share/nginx/html`；
3. 服务器上解压：`unzip abc.zip` → `yes` 覆盖确认。

解压后的目录结构是 `pages/spring-ai/...`（前端工程的页面目录），所以访问路径带上子目录前缀：`http://公网IP/pages/spring-ai/`。Nginx 不需要重启——静态文件挂上去就生效，这正是"root 指目录、index 定首页"这套配置的便利之处。解压命令的两个细节：`unzip abc.zip` 默认解到**当前目录**，要指定目录用 `-d /usr/local/nginx/html`；同名文件会交互式询问是否覆盖，`yes` 回车确认即可（脚本化场景用 `unzip -o`）。

## 二点五、发布后的两件工程小事：缓存与压缩

静态站点上线后有两件事立刻值得做，本机均以真实 nginx 验证过。**第一件是缓存**：css/js 这类带内容指纹的文件让浏览器长缓存，首页 HTML 不缓存。给 11-10 的 nginx.conf 加一段：

```nginx
location ~* \.(css|js)$ {
    root /usr/share/nginx/html;
    expires 30d;
    add_header Cache-Control "public";
}
```

实测响应头（真实原文）：

```text
$ curl -sI http://<host>/pages/spring-ai/assets/style.css
Content-Type: text/css
ETag: "6b0151d5-30"
Expires: Mon, 21 Dec 2026 08:13:40 GMT
Cache-Control: max-age=2592000
Cache-Control: public
```

`Expires` 整整 30 天后、`max-age=2592000` 秒——二次访问的 css/js 直接走浏览器缓存，不再消耗服务器带宽。**第二件是压缩**：`gzip on` 加上按类型启用（`gzip_types text/css application/javascript ...`），实测带上 `Accept-Encoding: gzip` 请求 js，响应头出现 `Content-Encoding: gzip`——文本类资源传输体积可缩到几分之一。注意 gzip_min_length 要设个下限，别去压那些本来就几百字节的文件，压缩本身也有成本。

## 三、联调验收：四层能力的公网实弹

课程在页面上按顺序打完四发子弹，每发对应一层能力（均为课程实录）：

| 验收动作 | 考验的链路 | 通过标志 |
|---|---|---|
| 打开页面 F12 无报错 | Nginx 静态服务 + 资源加载 | 页面渲染完整、控制台干净 |
| 问"你是谁" | 前端 SSE → client → 大模型 | 流式回答逐字输出 |
| "查询所有商品" | SSE + MCP 数据库工具链（getSortEnum 等编排 → QueryWrapper → MySQL 5506） | 商品列表返回 |
| "请把刚才的内容发送到我的邮箱" | 大模型记忆 + 邮件 MCP 工具 | 邮箱收到商品列表邮件 |

注意第三发弹药打穿的是**整条第 10 章的链路**：模型自动编排映射工具 → 查询工具 → 云上的 MySQL——公网上没有任何一环是本机的。第四发则带上了第 9 章的 ChatMemory（"刚才的内容"）与 flexmark 渲染的 HTML 邮件。课程也如实留了一句：有的指令模型没完全听懂（列表格式没改对）——**大模型的听指令能力有随机性，联调时要容忍重试**。

## 四、实测：双容器复刻前端落位与后端连通

本机用两个容器复刻了发布的两个关键面（输出全部真实）：nginx 容器挂载前端 dist（含 `pages/spring-ai/` 子目录与 assets），后端为真实 Spring Boot 应用容器，同处一个 Docker 网络。

**前端面**——页面与静态资源经 Nginx 路径前缀访问（实测原文）：

```text
/pages/spring-ai/            -> HTTP 200
/pages/spring-ai/assets/style.css -> HTTP 200
/pages/spring-ai/assets/app.js    -> HTTP 200
页面中 API_BASE = http://101.32.223.87:9090
```

index.html 里的地址改造一目了然：`API_BASE` 指向公网 IP + 9090，`SSE_BASE` 指向 8888——正是第一节那两处改造。

**后端面**——同一网络内的客户端直连后端接口（实测原文）：

```text
node client -> http://172.31.0.2:8080/probe
BACKEND_RESP: {"profile": "dev", "db.url": "jdbc:mysql://127.0.0.1:3306/springai-items-mcp?useSSL=false", ...}
```

后端容器 IP 172.31.0.2 可达、接口返回 JSON——这等价于真实部署里"前端页面所在 Nginx 与后端 jar 同机/同内网，API 地址可达"的网络前提。两个面的关系一图收束：

```mermaid
flowchart LR
    A[用户浏览器 公网IP pages spring-ai] --> B[Nginx html 静态文件]
    A -->|API_BASE 公网IP 9090| C[MCP client jar]
    C -->|SSE localhost 8888| D[MCP server jar]
    D --> E[(MySQL 5506 / Redis 9379 / SearXNG 6080)]
    B -.CORS 白名单 web.domain.- C
```

浏览器、Nginx、client、server、中间件五层各就各位——这就是本章搭建完毕的完整生产形态。

## 小结

- 前端两处地址改造：SSE 连接地址（公网IP:8888）与 request address（公网IP:9090）；注释旧地址保留切换能力；CORS 白名单（11-8 的 web.domain）必须包含前端来源。
- 发布三步：前端目录打 zip → SFTP 上传到 Nginx 的 html 站点目录 → unzip（-d 指定目录、-o 免交互覆盖）；静态文件挂上即生效，无需重启 Nginx。
- 发布后两件工程小事：css/js 上 expires 30d 长缓存（实测响应头 max-age=2592000 + ETag），gzip_types 按类型压缩（实测响应头 Content-Encoding: gzip）。
- 带子目录的访问路径（/pages/spring-ai/）来自前端工程自身的目录结构，Nginx 的 root 只到 html 这一层。
- 联调四连：静态页面、SSE 对话、MCP 商品查询（穿到云上 MySQL）、记忆+邮件——第 9/10 章的工具在公网真实闭环。
- 实测：dist 三资源全 200、API_BASE 改造可见、同网络客户端直达后端 /probe；至此第 11 章部署收官，下一章回到本地，用 Cursor/CherryStudio/Dify 集成自己的 MCP 服务。
