---
disableNunjucks: true
title: "发布项目-安装配置Nginx：源码编译四依赖与 「Welcome to nginx」 验收"
date: 2026-11-23 11:22:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 发布项目-安装配置Nginx：源码编译四依赖与 「Welcome to nginx」 验收

后端两个 jar 已经在云上跑起来了，但前端是一个静态 Web 项目，它需要一个 **Web 服务器**来承载，这就是 Nginx。本节走的是 Linux 源码编译的经典路线：官网选稳定版 → wget 下载 → 四个编译依赖逐个装 → configure 生成 Makefile → make && make install → 启动后浏览器看到 「Welcome to nginx!」。文末附本机 nginx 的真实验收输出（默认页 200、配置语法检查通过），并顺带讲清一个容易混淆的版本概念：mainline 与 stable 的区别，恰是课程开篇第一个强调点。企业里这类活常由运维承担，开发了解原理即可，但亲手走一遍的价值在排错时有据可依。

## 一、下载选型：第一个按钮不要点，用 Stable Version

nginx.org 官网下载页顶部永远是**主线版本（mainline）**：最新特性、最激进的更新节奏；下方标注 **Stable version** 的才是稳定版。课程明确说「第一个不要去用，使用下面的稳定版本」，教学与生产同此理：Web 服务器要的是稳，不是新。课程选择 nginx-1.28.0。下载不必经本机中转，直接在服务器上 wget（包很小，几秒完成）：

```bash
cd /home/software
wget http://nginx.org/download/nginx-1.28.0.tar.gz
```

## 二、四个依赖：编译期就各就各位

源码编译意味着 nginx 要在**这台机器上现场构建**，构建工具与库必须先到位（来源：课程 10-10 配套文档）：

```bash
yum install gcc-c++                 # C/C++ 编译环境，源码构建的地基
yum install -y pcre pcre-devel      # PCRE 库：正则表达式解析（rewrite 规则靠它）
yum install -y zlib zlib-devel      # zlib：gzip 压缩/解压缩（在线压缩响应体）
yum install -y openssl openssl-devel # OpenSSL：HTTPS 的安全套接字层
```

每条命令的角色一目了然：没有 gcc 什么都编不了；PCRE 支撑 nginx.conf 里的正则路由；zlib 支撑 `--with-http_gzip_static_module` 要启用的压缩能力；openssl 支撑 443 端口的 SSL。已装的包 yum 会回 Nothing to do（课程实录里 zlib 就是如此）。课程也提示：当前没有 HTTPS 时 openssl 不装也能跑，将来配证书再补即可。

## 三、configure 的十几行参数：一次读懂

解压得到的是**源码**而非安装包，必须先 configure 再编译（来源：课程文档原文）：

```bash
tar -zxvf nginx-1.28.0.tar.gz
cd nginx-1.28.0
mkdir /var/temp/nginx -p     # 临时目录：不创建，启动时会报错

./configure \
--prefix=/usr/local/nginx \
--pid-path=/var/run/nginx/nginx.pid \
--lock-path=/var/lock/nginx.lock \
--error-log-path=/var/log/nginx/error.log \
--http-log-path=/var/log/nginx/access.log \
--with-http_gzip_static_module \
--http-client-body-temp-path=/var/temp/nginx/client \
--http-proxy-temp-path=/var/temp/nginx/proxy \
--http-fastcgi-temp-path=/var/temp/nginx/fastcgi \
--http-uwsgi-temp-path=/var/temp/nginx/uwsgi \
--http-scgi-temp-path=/var/temp/nginx/scgi \
--with-http_stub_status_module --with-http_ssl_module
```

`./configure` 的产出是 **Makefile**：后续 make 照着它构建。参数分三类看就不乱了：**位置类**（prefix 安装目录、pid/lock/error-log/access-log 路径、五个 temp 工作目录，反斜杠 `\` 只是换行续行）；**模块类**（gzip_static 在线压缩、stub_status 状态监控页、ssl 支持 443）；**目录类**（client/proxy/fastcgi/uwsgi/scgi 五类临时文件各归各处）。之后两连：

```bash
make            # 编译，耗时最长的阶段
make install    # 安装到 --prefix 指定的 /usr/local/nginx
```

装完的目录结构自成一格：`conf/`（nginx.conf 配置）、`html/`（默认页面）、`logs/`、`sbin/`（nginx 可执行文件）。

**nginx.conf 的骨架长什么样**（标准结构，11-11 节改的就是它）：

```nginx
# 全局块：进程数、日志等
events {
    worker_connections  1024;      # 单个 worker 的最大连接数
}
http {
    include       mime.types;      # 文件扩展名与 Content-Type 的映射
    default_type  application/octet-stream;
    sendfile      on;              # 静态文件零拷贝发送
    server {                       # 一个 server = 一个虚拟站点
        listen       80;           # 监听端口
        server_name  localhost;    # 域名/IP
        location / {               # 一条 location = 一组路由规则
            root   html;           # 静态文件根目录（相对安装目录）
            index  index.html;     # 默认首页
        }
    }
}
```

读这张骨架只要记住三层嵌套的逻辑：`http` 管协议级配置，`server` 管「这个站点监听哪个端口/哪个域名」，`location` 管「这类请求怎么处理」：`root` 指向磁盘目录就是静态站点，将来换成 `proxy_pass http://127.0.0.1:9090` 就变成反向代理（把 API 请求转给后端 jar），同一个 nginx 由这两类 location 组合出「前端静态 + 后端 API」的完整站点。默认页 「Welcome to nginx!」 正是 `root html` + `index index.html` 的产物，11-11 节要做的，就是把 `html/` 里的内容换成前端构建产物。

## 四、启动与验收：80/443 放行 + Welcome to nginx

```bash
cd /usr/local/nginx/sbin
./nginx                 # 启动
./nginx -s stop         # 停止
./nginx -s reload       # 改完配置热重载
```

验收前最后一步在云控制台：**安全组放行 80 与 443**（80 是 HTTP，443 是 HTTPS 的 SSL 端口）。课程顺手做了一个安全动作值得记住：把之前调试期开放的、现在用不上的端口**先关闭**再放行新的，「以防万一被攻击」。然后浏览器访问 `http://公网IP`，看到 **Welcome to nginx!** 即安装成功：这是 nginx 的默认欢迎页，来自 `html/` 目录里的 index.html，也是 11-11 节替换成真实前端产物的位置。权限维度再补一句工程提醒：nginx 工作进程建议用非 root 账号跑，站点目录权限收敛，防目录遍历。

## 五、实测：本机 nginx 的真实验收输出

本机以 nginx 官方镜像（即「编译安装都做完了」的成品）复刻验收，输出全部真实：

```text
$ curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:28080/
200
$ curl -s http://127.0.0.1:28080/ | grep -o "Welcome to nginx"
Welcome to nginx

$ nginx -t
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful

$ nginx -v
nginx version: nginx/1.31.9
```

三条输出对应三个验收动作：默认页 HTTP 200 且含 Welcome to nginx（公网浏览器验收的等价物）；`nginx -t` 做配置语法检查，**改任何 nginx.conf 之后、reload 之前先跑它**，语法错了 reload 不会生效还能兜底，是改配置的安全带；`nginx -v` 看版本（本镜像 1.31.9 是主线版本，正呼应第一节的 mainline/stable 之别，课程选的 1.28.0 即当时的 stable）。容器镜像与源码编译的关系也在这里说破：**官方镜像就是别人替你做完的 configure+make+install**，参数固化、开箱即用；源码编译的意义在于把模块与路径的选择权留给自己。

**替换默认页的实测**：把一个自定义 index.html 挂载到站点目录后访问，返回的不再是官方欢迎页而是（实测原文）：

```text
<!DOCTYPE html><html><head><meta charset="utf-8">
<title>SpringAI Frontend</title></head>
<body><h1>SpringAI Frontend OK</h1></body></html>
```

**安全带真的能兜住**：故意把一句废话写进配置再跑 `nginx -t`，真实报错（实测原文）：

```text
nginx: [emerg] unknown directive "this" in /tmp/broken.conf:1
nginx: configuration file /tmp/broken.conf test failed
```

`unknown directive "this" in ...:1`：语法错误的文件名与行号直接给出来，比「改完 reload 页面 502 再回头找错」高效得多。这两个实验合起来就是 11-11 节的前端发布预演：页面文件放对目录 → 立即可访问；配置改动 → 先 -t 再 reload。

## 小结

- 版本选型认准 Stable version（课程选 1.28.0），mainline 最新但不求稳；wget 直下服务器即可。
- 四依赖各管一摊：gcc-c++ 编译、PCRE 正则、zlib 压缩、openssl HTTPS；现无 https 可缓装 openssl。
- 源码三步：tar 得源码 → mkdir /var/temp/nginx（缺了启动报错）→ configure 生成 Makefile（位置/模块/临时目录三类参数）→ make && make install。
- nginx.conf 三层骨架：http 管协议、server 管站点（listen/server_name）、location 管路由（root 静态 / proxy_pass 反代），默认页即 root html + index index.html 的产物。
- 启动三命令：./nginx 启动、-s stop 停止、-s reload 热重载（改配置前先 nginx -t 验语法，实测对坏配置给出文件名+行号的 [emerg] 报错）。
- 验收标志：安全组放行 80/443（顺手关掉不再用的端口），浏览器公网 IP 看到 Welcome to nginx!；替换 html 目录即变前端站点，下一节换成真正的构建产物。
