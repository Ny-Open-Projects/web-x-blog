# 把 AI 助手装进 IDE：通义灵码与前端预览环境一次配齐

这门课有个有趣的设定：你将同时使用两种 AI——一种是你亲手造的（用 Spring AI 搭建的智能引擎），另一种是拿来就用的（AI 编程助手）。这一课完成"拿来就用"的部分：在 VS Code 与 IDEA 里装好阿里的通义灵码，再配上 Live Server 让课程前端源码一键跑起来。读完这篇你会知道这些工具各自解决什么问题、AI 编程助手的能力边界在哪，以及静态页面的"一键预览"背后到底是什么在服务。

## VS Code 与它的两个插件

VS Code 是微软推出的开源编辑器，Windows 和 macOS 都支持，前端开发领域几乎是标配——虽然课程主线是 Java 后端（IDEA），但课程附带的前端源码用 VS Code 打开最顺手。装好后先备两个插件。

**第一个：通义灵码（Lingma - Alibaba Cloud AI Coding Assistant）**。阿里推出的 AI 编程助手，在 VS Code 扩展市场搜"Lingma"即可安装，登录账号就能用，个人使用免费。它有多普及？插件市场页面上的数据可以说明：下载量超过 144 万，评分 4.5 星，口号是"Type Less, Code More"。支持的面也很宽——

- **IDE**：VS Code、IntelliJ IDEA、Visual Studio 及各 JetBrains 系 IDE（IDEA 用户走 Settings → Plugins 搜索同款即可）；
- **语言**：Java、Python、Go、C/C++、JavaScript/TypeScript、PHP、Ruby、Rust、Scala 等。

**第二个：Live Server**。一个本地静态 Web 服务器插件，对前端源码提供"一键启动"的预览环境。为什么需要它？课程前端是纯静态的 HTML/CSS/JS，如果直接双击 HTML 文件用浏览器打开，地址栏是 `file://` 协议——浏览器在这种协议下对脚本加载、跨域请求有诸多限制；而一旦走 `http://` 协议由真正的服务器伺服，这些问题就不存在了。课程后续做 SSE 前后端联调（第 6 章）时，前端页面就必须以 http 方式访问。

## AI 编程助手：能做什么，不能替你做什么

通义灵码这类助手的工作原理一句话概括：**收集你当前文件与上下文，发给后台大模型，把模型返回的补全或回答呈现给你**。所以它天然擅长四类事：

1. **生成样板代码**——格式化工具、CRUD 方法、DTO 转换这类结构清晰的代码，几句描述就能出一版；
2. **解释源码**——阅读陌生代码时让它逐段讲解，比查文档快；
3. **排查异常**——把堆栈贴给它，常见报错能直接给出原因和修复建议；
4. **随问随答**——当做一个不用切换窗口的技术问答入口。

但它不能替你做的事同样明确：理解业务、做架构决策、为代码质量负责。这也是这门课的态度——助手可以帮你写得更"快"，而课程要教的是怎么把 AI 能力"造"进项目里，两件事方向相反，正好互补。

看一个典型的"样板代码"场景：商品表的价格以"分"存储（39900 分），前端展示却需要"元"。这种单元转换小工具正是让助手代劳的典型需求——思路清楚、边界清晰、写错了也容易验证：

```java
import java.math.BigDecimal;
import java.math.RoundingMode;

public class PriceUtil {
    // 价格以“分”存储（如 39900），界面展示需要转成“元”
    public static String fenToYuan(int fen) {
        return new BigDecimal(fen)
                .divide(new BigDecimal(100), 2, RoundingMode.HALF_UP)
                .stripTrailingZeros().toPlainString();
    }

    public static void main(String[] args) {
        int[] samples = {39900, 12900, 50, 0};
        for (int fen : samples) {
            System.out.println(fen + " 分 -> " + fenToYuan(fen) + " 元");
        }
    }
}
```

在本机 JDK 21 容器中编译运行，真实输出：

```text
39900 分 -> 399 元
12900 分 -> 129 元
50 分 -> 0.5 元
0 分 -> 0 元
```

留意两个细节：金额换算用 `BigDecimal` 而不是 `double`（浮点数算钱会出精度事故）；`stripTrailingZeros().toPlainString()` 去掉多余的零并避免科学计数法。这类"知道哪里容易翻车"的判断，正是助手生成之后必须由人来把关的部分。

## Live Server 实测：前端源码这样跑起来

Live Server 的本质是一个静态文件服务器：把某个目录作为站点根，浏览器请求哪个文件就返回哪个文件。课程前端源码是真实可跑的（目录含 `pages`、`css`、`js`、`libs`、`img`，其中 `pages` 下已有 `sse-client.html` 等 SSE 客户端页面，将在第 6 章联调时使用）。

本机用 Node 容器复现了 Live Server 的工作方式——一个极简静态服务器，按请求路径返回文件：

```javascript
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = '/site';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8'
};

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, {'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream'});
    res.end(data);
  });
}).listen(8080, () => console.log('static server listening on 8080'));
```

把课程前端目录挂载进容器后请求其中一个真实页面，返回内容如下（节选）：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>SSE 客户端示例</title>
</head>
<body>
    <h1>SSE 客户端示例1</h1>
    <div id="messages"></div>
</body>
</html>
<script>
    let source = null;
    let userId = Math.random().toString(36).substr(2, 9);
    if (window.EventSource
```

页面以 `text/html` 正常返回，`window.EventSource` 的身影已经出现——这就是未来连接课程后端 SSE 服务的客户端代码。装了 Live Server 后，这一切只需右键目录选"Open with Live Server"，连自己写服务器都不用。

## 小结

- 本课装备清单：VS Code + 通义灵码（VS Code 与 IDEA 双端）+ Live Server；灵码免费、支持十余种语言与主流 IDE。
- AI 编程助手的原理是"上下文进、大模型出"，擅长样板代码、源码解释、异常排查与问答；业务理解与架构决策仍由人负责。
- 金额换算等样板代码可以交给助手起草，但 `BigDecimal`、去尾零这些容易翻车的细节必须人工验证——生成后跑一遍测试是底线动作。
- Live Server 的本质是静态文件服务器；直接双击 HTML 的 `file://` 方式有跨域与加载限制，联调必须走 `http://`。
- 课程前端已就位，`pages/sse-client.html` 等页面将在第 6 章 SSE 联调中与后端对接。
