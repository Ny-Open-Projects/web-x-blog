---
disableNunjucks: true
title: "跨域-CORS"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 跨域-CORS
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 29 分钟 ｜ **篇目**：1750 / 2037

**导语**：CORS——HTTP1.1 的跨域方案（JSONP 的限制太多）。对前端零成本：**在百度 fetch 京东能直接拿到响应**；服务端通过响应头放行。核心考点是**三种请求的判定与交互流程**：简单请求、需要预检的请求、附带身份凭证的请求——**影响从上到下递增，要求也越来越严格**。

## 本篇路线

- **定位**：CORS = Cross-Origin Resource Sharing（跨域资源共享）；**思路：跨域访问得到服务器允许，浏览器就不再拦截**；前端啥都不用做，代价全在服务器端
- **三种模式（影响递增）**：①简单请求（拿点数据，影响小）②需要预检的请求（修改/删除，影响大）③附带身份凭证（带 cookie 的管理员操作，影响最大）
- **简单请求三条件（同时满足）**：①**请求方法是 GET/POST/HEAD 之一**（POST 也可能是简单请求）②**请求头只包含安全字段——加了自定义头就不再是简单请求**（实测给京东请求加 header a=123，立即跨域失败）③**Content-Type 限于三个值：text/plain、multipart/form-data、application/x-www-form-urlencoded——注意没有 application/json！**
- **判定练习**：GET 无自定义头（CT 默认 text/plain）= 简单；PUT = 预检；带自定义头 = 预检；POST + `content-type: application/json` = **预检**（平时 AJAX 都这么写，所以大多要预检）
- **简单请求交互**：浏览器自动在请求头加 **Origin**（页面源）→ 服务器响应头返回 **Access-Control-Allow-Origin**——**`*` = 允许所有源 / 具体源（只允许百度）**；**建议不用星号：动态设置**（百度来就返回百度、淘宝来就返回淘宝）——写星号省事但有后续问题
- **预检请求**：不是简单请求 = 需要预检——**先发预检（敲门），允许后才发真实请求，共两次**；预检失败浏览器警告（真实请求根本没发出）
- **预检请求三特征**：**方法 OPTIONS、无请求体、请求头带三个——Origin + Access-Control-Request-Method（真实请求的方法）+ Access-Control-Request-Headers（将要带的自定义头，只是告知不实际携带）**
- **服务器允许的响应**：**Access-Control-Allow-Origin（必须）+ Access-Control-Allow-Methods（允许的方法）+ Access-Control-Allow-Headers（允许的头）+ Access-Control-Max-Age（预检结果缓存，86400=一天，期间不重复预检）**——对不上就不允许
- **身份凭证**：**跨域时浏览器不会自动带 cookie**——XHR 要 `xhr.withCredentials = true`；fetch 要 `credentials: 'include'`；**也要预检**；响应必须加 **Access-Control-Allow-Credentials: true**（没带 = 拒绝）；**带凭证的服务器不能设星号**（太危险——所有网站都能带 cookie 过来）
- **额外补充**：**默认浏览器只暴露基础响应头**，自定义头（如 Authorization 里的 token）拿不到——服务器要加 **Access-Control-Expose-Headers**（实测聊天机器人登录接口因此能拿到 token）
- **面试答法**：先判**有没有带身份凭证**（带 → 必须预检 + Allow-Credentials + 不能星号）→ 再判是不是**简单请求** → 不是简单请求 = **预检**；预检和凭证请求都是两次交互（预检 + 真实请求），真实请求跟简单请求流程相同

## 一、CORS 是什么

实验：在百度的页面里用 fetch 请求 `https://www.jd.com`——**没有任何跨域报错**，用 text() 还能拿到京东完整的 HTML。前端一行 CORS 代码都没写，怎么就通了？

**这就是 CORS**：Cross-Origin Resource Sharing，跨域资源共享。它是 **HTTP1.1 提出的方案**（之前普遍用 JSONP，限制很多）。浏览器之所以拦截跨域，是怕安全问题；**但只要服务器表态"允许"，浏览器就没有必要再拦**——所以它对前端零成本，**写代码解决跨域的是后端**。

因为不同请求对服务器的影响不同（GET 拿数据影响小、PUT/DELETE 影响大、带 cookie 影响更大），CORS **没有一刀切，分三种模式**，影响越大要求越严。

## 二、简单请求

**三个条件同时满足才是简单请求**：

1. 方法是 **GET / POST / HEAD** 之一
2. 请求头**只包含安全字段**——别随手加自定义头（安全字段是哪些不用背，记住"别乱加"就行）
3. **Content-Type 限于三个值**：`text/plain`、`multipart/form-data`、`application/x-www-form-urlencoded`——**没有 application/json！**

```js
// 判定练习
fetch(url)                              // 简单：GET，无自定义头
fetch(url, { method: 'PUT' })           // 预检：方法不在三个里
fetch(url, { headers: { a: '123' } })   // 预检：加了自定义头
fetch(url, { method: 'POST',
  headers: { 'content-type': 'application/json' } })  // 预检！平时 AJAX 最常见的就是这种
```

## 三、简单请求的交互

1. 浏览器**自动**在请求头加上 **Origin: 当前页面源**，告诉服务器"我是百度页面的请求"
2. 服务器允许 → 响应头带 **Access-Control-Allow-Origin**：
   - `*`：允许所有源（写法简单，但可能埋坑）
   - 具体源：`https://www.baidu.com`——只放行百度
3. 浏览器看到允许 → 把响应正常交给 JS

**建议不用星号**：正规做法是**动态设置**——谁请求就返回谁的源（百度来返回百度、淘宝来返回淘宝）。星号省事，但等你要处理凭证时它是禁区（见下文）。

## 四、需要预检的请求

不是简单请求 = 需要预检。**浏览器不会直接发真实请求，先发一个"预检"敲门**——允许了才发真实请求，所以是**两次交互**。

**预检请求的样子**：

- **请求方法 OPTIONS**（专门用来"问询"）
- **没有请求体**
- 请求头带三个字段：**Origin** + **Access-Control-Request-Method**（接下来真实请求的方法，如 POST）+ **Access-Control-Request-Headers**（接下来要带的自定义头，如 A、B、content-type——**只是告知，并不实际携带**）

**服务器允许时的响应头**：

```
Access-Control-Allow-Origin: ...        ← 必须，与简单请求同
Access-Control-Allow-Methods: POST      ← 允许的方法
Access-Control-Allow-Headers: A, B, content-type  ← 允许的头
Access-Control-Max-Age: 86400           ← 预检结果缓存一天，期间不重复预检
```

**对不上就拒绝**（问的是 POST、允许的却是 PUT → 完蛋）。预检失败时浏览器会显示警告——真实请求根本没发出去。

## 五、附带身份凭证的请求

**跨域时浏览器不会自动带 cookie**！要手动开启：

```js
// XHR
xhr.withCredentials = true;
// fetch
fetch(url, { credentials: 'include' });
```

带凭证的请求**也要先预检**，且要求最严：

- 服务器响应必须带 **Access-Control-Allow-Credentials: true**——没带，浏览器视为拒绝
- **此时 Allow-Origin 不能是星号**——写星号意味着所有网站都能带 cookie 来，太危险；让你多写点代码，是提醒你自己知道在做什么

## 六、响应头的暴露问题（补充）

**默认情况下，浏览器只把基础响应头（Content-Type、Content-Length 等）暴露给 JS**；服务器自定义的头（如 **Authorization**，里面放 token）**默认拿不到**。实测聊天机器人登录接口能拿到 Authorization，就是因为服务器加了：

```
Access-Control-Expose-Headers: Authorization
```

## 七、面试答法

1. **先看带没带身份凭证**（withCredentials / credentials: 'include'）——带 → 属于第三种，必须预检，响应要有 Allow-Credentials，且不能写星号
2. 不带凭证 → **判是不是简单请求**（方法 + 安全头 + CT 三值）
3. 是 → 简单请求（Origin / Allow-Origin 一次交互）；**不是 → 预检请求**（OPTIONS 预检 + 真实请求，真实请求流程与简单请求相同）

最后强调：**CORS 对前端日常开发几乎无感，所有工作都在服务器端**。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/09. 跨域-CORS/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <script>
      fetch('https://study.duyiedu.com/api/user/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({ loginId: 'admin', loginPwd: '123123' }),
      })
        .then((resp) => {
          console.log(resp.headers.get('authorization'));
          return resp.json();
        })
        .then((resp) => {
          console.log(resp);
        });
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[跨域-代理](/2026/12/05/duiyi/1749-interview-m06-008/) ｜ 下一篇：[跨域-JSONP](/2026/12/05/duiyi/1751-interview-m06-010/) ➡️ ｜ 返回模块 ｜ 所属合集
