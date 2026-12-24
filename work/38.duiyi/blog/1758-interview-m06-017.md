---
disableNunjucks: true
title: "CSRF攻击"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# CSRF攻击
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 31 分钟 ｜ **篇目**：1758 / 2037


CSRF 攻击曾把一票做网站的公司吓得头皮发麻：攻击成本几乎为零——一个静态页面加两三行代码就够，效果却特别好、影响范围特别大。美国 2000 年左右就发现了这个漏洞，国内起步晚，2006 年才发现并开始防护。现在主流后端框架基本默认支持防护，但它依然是高频面试题：让你谈一谈 CSRF 攻击。

## 攻击原理：借用你的身份

CSRF 全称跨站请求伪造（Cross Site Request Forgery）：**攻击者利用用户的身份信息（cookie），执行用户非本意的操作**。

完整流程：

1. 用户正常登录银行网站 bank.com，拿到记录登录态的 cookie——cookie 记录了域名，只有以后访问 bank.com 才会自动携带（这是正常的、也是必要的安全设计）
2. 攻击者做了一个"危险网页"，用各种标题党诱导用户点击（"十个男人九个受不了"这种）
3. 危险页面的 HTML 里藏了一行代码：

```html
<img src="https://bank.com/transfer?to=攻击者账户&money=100000" style="display:none">
```

4. 浏览器渲染页面时必须去请求这张"图片"——请求打向了银行服务器。**因为请求的域和 cookie 的域一致，浏览器自动把 cookie 带过去了**
5. 银行一看：cookie 有效，是登录过的本人，转账完成

用户全程无感知：页面可能一片空白，标题党点进去看一眼就关了，转账已经发生。跨域请求发不出去（同源策略），但**这个请求根本不跨域**——它就是奔着 bank.com 去的，这正是它防不胜防的原因。

## 防御一：不使用 cookie

最狠的一招，釜底抽薪：登录态不用 cookie 存，改用 **localStorage**，请求时由 JS 手动把身份信息加进请求头（如 authorization）。这样 CSRF 的图片请求发得出去（请求本身防不了），但**不带身份 → 转账失败**，目的就达到了。

两个代价：

- **兼容性略差**：localStorage 是 H5 的东西，碰上还在用 IE6 的政府部门网站就抓瞎；面向全球用户的大站必须考虑兼容
- **SSR 遇到困难**：服务端渲染时页面在服务器构建，登录前后的页面内容不同，服务器需要知道你有没有登录——但浏览器只自动发送 cookie，不自动发送 localStorage（首次在地址栏回车更是什么都带不上）。可以解决（比如先引导到一个中转页面再发送），就是麻烦

## 防御二：cookie 的 SameSite 属性

继续用 cookie，但给它加一个 **SameSite** 字段（出现没几年，最早是 Chrome 推的，起初还不是标准）。三个取值：

- **none**：等于没写，无防护
- **strict**（严格）：只有当前站点发起的请求才携带 cookie。用户虽然处在危险页面、请求虽然打向 bank.com，但**当前页面不是 bank.com 的页面**——不是相同站点，cookie 不带。缺点是太严格、有点残酷
- **lax**（宽松，一般用这个）：部分请求带、部分不带。简单说：**get 请求带 cookie，post 请求不带**。而转账这类"对数据有影响"的操作，全行业的共识就是用 post——看得到的用 get 转账的场景几乎没有

**但光改成 post 不够**。攻击者可以不放图片，改放一个隐藏表单自动提交：

```html
<form method="post" action="https://bank.com/transfer">
  <input name="to" value="攻击者账户">
  <input name="money" value="100000">
</form>
<script>
  document.querySelector('form').submit()
</script>
```

再套一层 iframe 把跳转藏起来，用户照样无感知。post 请求 + cookie 照样带过去。

SameSite 的问题：兼容性比方案一还差，而且**容易挡住自己人**——大公司的资源经常跨站（比如百度很多图片在 bdstatic.com 上），严格限制会误伤自家业务。

## 防御三：CSRF token（目前主力）

对转账这类敏感操作，在身份验证之外**多验一层"你是不是从我的网页提交的"**：

1. 用户请求转账表单页面时，服务器**随机生成一个一次性 token**，记录在 session 里，同时发给客户端（放 cookie 或表单的隐藏 input 都行）
2. 用户提交转账时，必须把这个 token 带回来（连同身份信息一起）
3. 服务器比对：token 一致 → 说明请求来自我颁发的那个网页；不一致/没有 → 拒绝

token 一次一用：上一次转账完成后就失效（服务器一般直接删掉），下次转账重新领。所以攻击者的请求即使带上了旧 cookie，也没有有效 token，验证通不过。

**残留的小隐患**：用户领了 token 还没提交的窗口期，去点了危险网站——token 和身份信息都带过去了，攻击成立。概率太低，一般靠补充手段兜底：转账时**重新输入一次密码**，或发手机验证码——攻击者页面拿不到这些。

## 防御四：Referer 检查（已废弃）

任何请求头里都有 **Referer** 字段，告诉服务器请求来源是哪个页面（和 Origin 类似，但页面内请求基本都会带）。服务器检查它不在白名单/不与本站域一致 → 拒绝。过去很常用、简单有效。

**为什么现在不要用了**：它防不了 Base64 编码。把攻击代码 Base64 编码后放进 iframe 的 data:text/html;base64,... 形式的 src 里，请求照样发出去，但**不带 Referer**——防护被绕过。这是浏览器内部实现导致的规则，没得治，所以此方案弃用。

## 面试题答案

**是什么**：跨站请求伪造——利用用户在目标站点的身份信息（cookie），引导用户访问攻击页面，执行用户非本意的操作。

**怎么做**：用户先登录目标站；被引导到危险网站后，页面通过 img 或隐藏 iframe+表单自动提交等方式向目标站发请求；因为请求域与 cookie 域一致，cookie 自动携带，攻击完成。

**怎么防**：①不使用 cookie（localStorage + 手动带头，代价是兼容性和 SSR）②CSRF token（一次性令牌验证请求来源）③cookie SameSite（strict 全禁 / lax 放行 get 拦 post）④服务器检查 Referer（已可被 Base64 绕过，弃用）。防护主要在后端做，前端了解原理即可。最后一句忠告：国内互联网已实名认证，别动歪脑筋。

## 常见疑问

- **CSRF 攻击原理是什么？** 借用你的身份——你登录了 bank.com，浏览器带着 cookie，攻击者诱导你访问恶意页面发起转账请求，这个请求根本不跨域、cookie 自动带上，服务器以为是你在操作。
- **防御有哪些？** 不用 cookie（改用 localStorage 手动带身份）、cookie 的 `SameSite` 属性（lax 时 GET 带 cookie、POST 不带）、CSRF token（目前主力）、Referer 检查（已废弃）。
- **`SameSite` 三个值什么区别？** `none`（都带，需配合 Secure）、`strict`（跨站都不带，最严但 SSR 遇困）、`lax`（宽松，GET 带 POST 不带）——lax 是常见折中。
- **CSRF token 为什么是主力？** 它多验一层「你是不是从我的网页提交的」，攻击者拿不到 token 就无法伪造请求；光把请求改成 POST 不够，还得验 token。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/17. CSRF攻击/2.html`**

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
    <form action="https://www.baidu.com" method="post">
      <input type="text" name="to" value="11111" />
      <input type="text" name="money" value="1000000" />
    </form>

    <script>
      document.querySelector('form').submit();
    </script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/17. CSRF攻击/1.html`**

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
    <iframe
      src="data:text/html;base64,PGZvcm0gYWN0aW9uPSJodHRwczovL3d3dy5iYWlkdS5jb20iIG1ldGhvZD0icG9zdCI+CiAgICAgIDxpbnB1dCB0eXBlPSJ0ZXh0IiBuYW1lPSJ0byIgdmFsdWU9IjExMTExIiAvPgogICAgICA8aW5wdXQgdHlwZT0idGV4dCIgbmFtZT0ibW9uZXkiIHZhbHVlPSIxMDAwMDAwIiAvPgogICAgPC9mb3JtPgoKICAgIDxzY3JpcHQ+CiAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ2Zvcm0nKS5zdWJtaXQoKTsKICAgIDwvc2NyaXB0Pg=="
      frameborder="0"
      style="display: none"
    ></iframe>
  </body>
</html>
```

---

⬅️ 上一篇：[TCP协议](/2026/12/05/duiyi/1757-interview-m06-016/) ｜ 下一篇：[XSS攻击](/2026/12/05/duiyi/1759-interview-m06-018/) ➡️ ｜ 返回模块 ｜ 所属合集
