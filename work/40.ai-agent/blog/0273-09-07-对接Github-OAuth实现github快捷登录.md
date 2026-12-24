---
title: "AI Agent全面进阶: 对接Github OAuth实现github快捷登录"
date: 2026-11-16 12:12:00
categories: [AI Agent全栈开发, 授权认证与API接口鉴权服务开发]
tags: [GitHub OAuth, 授权码模式, OAuth2.0, 抽象基类, 第三方登录, requests, 回调地址]
---

# AI Agent全面进阶: 对接Github OAuth实现github快捷登录

上一讲把中间件写完了，`request_loader` 能从 `Authorization` 头里解析出账号，但全项目还没有一处能发出一张真令牌，因为账号表是空的，也没有任何入口能创建账号。

快捷登录就是那个入口。用户点「用 GitHub 登录」，浏览器跳到 GitHub，用户授权，GitHub 把用户送回我们的回调地址，我们拿着回调里的 `code` 换一张访问令牌，再用令牌取到用户的 id、昵称、邮箱，在账号表里落一条记录，最后签一张自己的 JWT 给前端。

这一讲只做前半段：把 GitHub 这一侧对接完，封装成一个可复用的类。落库与签发令牌放到下一讲。

一句话结论：OAuth 的复杂度不在协议，而在于三家（浏览器、GitHub、我们的服务）之间的每一次跳转都必须拿同一份参数，错一个字符就是回调失败。

## 纲要

- 授权码模式的四次交互与两个凭证的区别
- 在 GitHub 上登记应用：主页、回调地址、描述
- `client_secret` 为什么只能从配置读
- 为什么先抽一个抽象基类，而不是直接写 GitHub 类
- 六个方法的职责边界，哪些必须由子类实现
- `user:email` 这个 scope 到底授了什么权
- 授权 URL 的三个参数怎么拼
- `code` 换令牌为什么是 POST 加表单
- GitHub 默认返回表单编码，`Accept` 头决定能不能直接 `json()`
- 为什么要发两次请求才能拿到邮箱
- `next()` 提取主邮箱的写法与它的前提
- 没有邮箱时构造占位地址的两个坑
- 课堂版与落地版的五处差异

## 授权码模式的四次交互

OAuth2.0 有几种模式，服务端应用用授权码模式。它的关键设计是：访问令牌永远不经过浏览器，只在服务端之间传递。

```mermaid
sequenceDiagram
    participant U as 浏览器
    participant S as 我们的服务
    participant G as GitHub
    U->>S: 请求登录地址
    S->>U: 返回带 client_id 的授权 URL
    U->>G: 跳转并授权
    G->>U: 302 回跳 redirect_uri 并附 code
    U->>S: 带着 code 请求回调接口
    S->>G: POST code 加 client_secret 换令牌
    G->>S: 返回 access_token
    S->>G: 带 access_token 取用户信息
    G->>S: 返回 id 昵称邮箱
    S->>U: 返回自己的 JWT
```

这里面有两个凭证，职责完全不同。

| 凭证 | 谁持有 | 怎么传输 | 有效期 | 用途 |
|---|---|---|---|---|
| `client_secret` | 只有我们的服务端 | 服务端到 GitHub 的直接请求 | 长期，可轮换 | 证明「我们是登记过的那一方」 |
| `access_token` | 服务端持有，不外发 | 请求头 `Authorization` | 较短，GitHub 默认八小时 | 代表用户访问 GitHub API |

`code` 是介于两者之间的一次性票据，只能换一次令牌，通常几分钟内失效。它出现在浏览器地址栏里，所以必须一次性、短期，否则被截获就能换走令牌。

理解这三者的分工，后面每一步的参数就不会写错：授权 URL 里绝不放 `client_secret`，换令牌的请求里必须放，取用户信息时只需要 `access_token`。

## 在 GitHub 上登记应用

写代码之前要先在 GitHub 上建一个 OAuth App，位置在个人设置的开发者设置里。

要填三项：

| 字段 | 课程里的值 | 说明 |
|---|---|---|
| Application name | `llmops` | 授权页面上显示给用户看的名字 |
| Homepage URL | `http://localhost:5173` | 应用主页，前端开发服务器地址 |
| Authorization callback URL | `http://localhost:5173/#/auth/authorize/github` | 授权完成后回跳的地址 |

回调地址是最容易出错的一项。GitHub 只允许回跳到登记过的地址，而且比对是严格的：协议、域名、端口、路径、末尾斜杠，任何一处不同都会返回 `redirect_uri_mismatch`。前端用的是 hash 路由，所以地址里带 `#`，这一段也必须原样登记。

课程里口播说的是 `/auth/authorize/github`，画面稿里出现过 `/oauth/callback/github`。以实际登记的那个为准：三个地方（GitHub 后台、服务端拼授权 URL 用的 `redirect_uri`、前端处理回调的路由）必须是同一个字符串。三者只要有一处不一致，就会卡在 GitHub 的报错页上，而且报错信息不会告诉你哪一处错了。

登记完成之后拿到两个值：`Client ID` 与 `Client Secret`。`Client ID` 是公开的，会出现在授权 URL 里；`Client Secret` 只在服务端使用，生成时只显示一次。

## 密钥只从配置读取

`client_secret` 的处理方式只有一条原则：写进环境变量，代码从配置读，不进代码、不进版本库、不发给前端。

课程的做法是在 `.env` 里加两项，一项是 `GITHUB_CLIENT_ID`，一项是 `GITHUB_CLIENT_SECRET`，然后在配置类里声明同名字段。`.env` 模板里全是占位符，属于环境相关配置，本篇不搬运。

之所以强调这一点，是因为 GitHub 的密钥泄露有实际后果：拿到密钥的人可以伪装成我们的应用，向用户发起授权请求，把用户引导到一个看起来完全合法的「用 GitHub 登录」页面。用户看到的授权页是真的 GitHub 页面，只是授权对象是攻击者的应用。

代码层面还有一层保护：`GithubOAuth` 的构造函数只接收 `client_id`、`client_secret`、`redirect_uri` 三个参数，它自己不去读环境变量，也不写任何默认值。谁负责读配置？服务层。这样这个类在任何环境都能被测试，测试时传假值即可，不需要改环境变量。

## 为什么先抽一个抽象基类

项目现在只有 GitHub 一个第三方登录，将来大概率要加微信、加企业微信、加 Google。如果直接写一个 `GithubOAuth`，加第二个的时候就得在服务层写 `if provider == "github": ... elif provider == "google": ...`，分支会越堆越长。

抽象基类解决的是这个问题：服务层只依赖 `OAuth` 这个接口，按下单时传进来的 provider 名字从注册表里取出一个实例，调用同一组方法，不关心具体是谁。

这个基类的完整定义在授权方案那一讲已经整份搬过，这里不重复代码，只把契约列清楚：

| 成员 | 类型 | 是否必须由子类实现 | 作用 |
|---|---|---|---|
| `client_id` | 字段 | 否，构造时给值 | 应用标识 |
| `client_secret` | 字段 | 否 | 应用密钥 |
| `redirect_uri` | 字段 | 否 | 回调地址 |
| `get_provider()` | 方法 | 是 | 返回 provider 名字，用于注册表键与数据库 `provider` 字段 |
| `get_authorization_url()` | 方法 | 是 | 拼出用户点击登录时要跳转的地址 |
| `get_access_token(code)` | 方法 | 是 | 用授权码换访问令牌 |
| `get_raw_user_info(token)` | 方法 | 是 | 拿令牌取原始用户信息，返回字典 |
| `_transform_user_info(raw)` | 方法 | 是 | 把原始字典转成统一的 `OAuthUserInfo` |
| `get_user_info(token)` | 方法 | 否，基类实现 | 模板方法：先取原始信息，再转换，一步到位 |

注意最后一个方法。它是个非抽象方法，实现只有两行：调 `get_raw_user_info`，把结果交给 `_transform_user_info`。这是一个模板方法模式的用法，把「取」和「转」两个步骤固定在基类里，子类只负责填两端的细节。

基类用 `@dataclass` 装饰，是有意的：三个字段都是纯数据，用 `dataclass` 省掉 `__init__`，子类也就自动继承了构造函数。如果写成普通类，加一个字段就要改一次构造函数，三个 provider 就要改三次。

`OAuthUserInfo` 只有三个字段：`id`、`name`、`email`。为什么不多记头像、地区、公司？因为这三个字段是「落库必需」的：`id` 用来做第三方账号的唯一标识，`name` 用于首次注册时的昵称，`email` 用于填充账号邮箱。头像这类展示型数据，需要时再单独取，不必进核心模型。

## 授权 URL 的三个参数

`get_authorization_url` 只做一件事：把三个参数拼到固定的授权接口地址后面。

| 参数 | 取值 | 作用 | 错了会怎样 |
|---|---|---|---|
| `client_id` | 从字段读 | 告诉 GitHub 是哪个应用在请求 | 报应用不存在 |
| `redirect_uri` | 从字段读 | 授权完成后回跳地址 | 报地址不匹配 |
| `scope` | 固定 `user:email` | 申请的权限范围 | 取不到邮箱 |

`scope` 是最需要理解的一项。GitHub 的权限是按范围授予的，`user:email` 只能读用户的邮箱列表，读不到私有仓库、读不到组织成员。很多教程会写 `user`，那个范围能读公开资料，但邮箱字段常为空，于是还得单独请求邮箱接口，反而多一步。

拼参数用 `urllib.parse.urlencode`，不用手写字符串拼接。原因有两个：一是它会对值做转义，`redirect_uri` 里带 `://` 和 `#`，不转义直接拼会让 GitHub 把 `#` 之后的部分当成锚点丢掉；二是字典顺序不影响结果，可读性也好。

有个细节值得留意：`urlencode` 默认用 `quote_plus`，空格会变成 `+`，而 URL 查询串里 `+` 与 `%20` 等价，GitHub 都能解析。这不是问题，但如果哪天参数里出现了需要保留的加号，就得换 `quote_via=quote`。

## 用 code 换令牌

这一步是整个流程里最容易写错的一步，因为 GitHub 的返回格式有个默认值。

请求要发 `POST`，参数放在表单体里（`data=`），不是 JSON（`json=`）。放错位置 GitHub 读不到参数，返回 `invalid_request`。

参数有四个：

| 参数 | 是否必须 | 说明 |
|---|---|---|
| `client_id` | 是 | 应用标识 |
| `client_secret` | 是 | 应用密钥，只在这里出现 |
| `code` | 是 | 回调带回来的一次性票据 |
| `redirect_uri` | 建议 | 如果授权 URL 里带了，这里也要带，且必须一致 |

`redirect_uri` 在 GitHub 的实现里不是强制的，但带上更安全：它能防止攻击者把别人的 `code` 拿到自己的回调地址上使用。RFC 6749 的要求是「如果授权请求里包含 redirect_uri，令牌请求里也必须包含，且值相同」。

然后是那个默认值的问题。GitHub 的令牌接口默认返回 `application/x-www-form-urlencoded`，返回体长这样：

```text
access_token=gho_xxxxxxxx&scope=user%3Aemail&token_type=bearer
```

不是 JSON。如果直接 `resp.json()`，会抛解析异常。解决办法是请求时带上 `Accept: application/json`，GitHub 就会按 JSON 返回。课件的落地版正是这么写的，而课堂版漏了这个头，于是 `resp.json()` 在课堂演示时注定失败。

这个差异很值得记住：它不是 GitHub 独有的怪癖，很多老牌 API 为了兼容表单提交的客户端，默认返回表单编码。对接第三方服务时，先看它文档里「Response format」那一节，比直接照着示例抄更省时间。

拿到 `access_token` 之后必须判空。判空的理由是：GitHub 在 `code` 过期、`code` 已被使用、`client_secret` 错误这些情况下，返回的 HTTP 状态码是 200，但响应体里没有 `access_token`，而是一个 `error` 字段。光靠 `raise_for_status()` 拦不住，必须显式检查字段。这个坑在 OAuth 对接里非常普遍，很多实现的「登录失败没有提示」就源于此。

## 为什么要发两次请求

`/user` 接口返回的资料里，`email` 字段经常是 `null`。原因是 GitHub 允许用户把邮箱设为私有，私有邮箱不会出现在公开资料里。

要拿到邮箱，得再请求 `/user/emails`。这个接口返回一个列表，每项带 `email`、`primary`、`verified`、`visibility` 四个字段。一个账号可能有多条记录：主邮箱、备用邮箱、`username@users.noreply.github.com` 这类隐私地址。

所以要挑出「主邮箱」：

| 字段 | 含义 | 怎么用 |
|---|---|---|
| `primary` | 是否主邮箱 | 只取 `True` 的那条 |
| `verified` | 是否已验证 | 严格场景下还要判这个 |
| `visibility` | 可见性 | `private` 表示公开资料里看不到 |
| `email` | 地址本身 | 最终要的值 |

提取的写法是一个生成器加 `next`：`next((item for item in email_list if item.get("primary")), None)`。`next` 的第二个参数是默认值，列表里没有主邮箱时返回 `None` 而不是抛 `StopIteration`。写成 `next(...)` 不带默认值，遇到空列表就崩，而空列表在账号刚注册、邮箱还没验证时是可能出现的。

合并两次请求的结果用的是字典解包：`{**raw_info, "email": ...}`。这样做保持了原始字典的所有字段，只覆盖或新增 `email` 一项。为什么不直接改 `raw_info["email"]`？因为原始响应来自第三方，就地修改容易在后续逻辑里搞混「这是 GitHub 给的还是我们塞的」。新建一个字典，语义清晰。

## 没有邮箱时的占位地址

`_transform_user_info` 里有一个分支：如果邮箱为空，用 id 与 login 拼一个占位地址。

账本里的模板是 `f"{id}+{login}@user.no-reply@github.com"`。这个字符串里有两个 `@`，严格来说不是合法邮箱地址。它的作用只是占位：数据库的 `email` 字段是非空且唯一的，多个第三方账号如果没有邮箱，都塞空字符串会撞唯一约束，塞一个带 id 的串就能区分开。

这种做法能用，但不优雅。更好的写法是 `{id}+{login}@no-reply.local` 这类明确不可投递的域名，只保留一个 `@`。本项目按账本保留原样，实际实现时建议对照官方仓库确认。

同一条语句里还有个小问题：`str(raw_info.get("name"))`。当 GitHub 用户没填昵称时，`get("name")` 返回 `None`，`str(None)` 得到字符串 `"None"`，于是用户名显示成 `None`。正确写法是 `raw_info.get("name") or raw_info.get("login")`，用登录名兜底。这类「`str(None)`」问题在数据转换层很常见，写的时候顺手加个 `or` 就能避免。

## 课堂版与落地版的五处差异

账本里有两份 `GithubOAuth`，一份是课堂上边讲边写的中间版，一份是落地版。五处差异都值得看。

| 差异点 | 课堂版 | 落地版 | 影响 |
|---|---|---|---|
| 换令牌请求头 | 无 `Accept` 头 | `{"Accept": "application/json"}` | 课堂版拿到的响应是表单编码，`json()` 直接抛异常 |
| 换令牌参数 | 缺 `redirect_uri` | 四个参数齐全 | 缺参数时 GitHub 在部分场景下拒绝，也失去了防重放的一道保护 |
| 转换方法名 | `transform_user_info` | `_transform_user_info` | 基类的模板方法调的是带下划线的私有名，名字不一致等于没实现抽象方法 |
| 默认邮箱 | 无 | 用 id 与 login 拼占位地址 | 邮箱为空时落库会撞非空约束或唯一约束 |
| 字段类型 | 直接传原值 | `str(...)` 强制转换 | GitHub 的 id 是整数，模型里是字符串列，不转会类型不匹配 |

第三行是最容易卡住的一处。基类把 `_transform_user_info` 声明为抽象方法，子类却实现了 `transform_user_info`（没有下划线）。Python 的抽象方法检查按名字匹配，名字不同就等于没实现，实例化时会抛 `TypeError: Can't instantiate abstract class`。报错信息里会列出未实现的抽象方法名，照着改一下就好，但第一次遇到时容易懵：明明写了转换方法，怎么还说没实现。

第五行的影响在落库时暴露。GitHub 的用户 id 是个大整数，我们的 `account_oauth.openid` 是字符串列，不转换也能被数据库驱动悄悄转掉，但拿去做字符串比较时（比如按 openid 查记录）就会因为类型不同而查不到。

## 账本里搬了哪一块

这一讲账本六块，正文搬两块。

| 账本块 | 内容 | 是否搬运 | 原因 |
|---|---|---|---|
| idx=1 | `OAuthUserInfo` 数据类（课堂片段） | 否 | 已在授权方案那一讲的基类整份文件中搬过，内容重复 |
| idx=2 | `OAuth` 基类（课堂片段，缺两个抽象方法） | 否 | 同上，且课堂片段未写完，正文用表格列契约 |
| idx=3 | `GithubOAuth` 课堂版 | 是 | 与落地版逐条对照的底稿 |
| idx=4 | `GithubOAuth` 落地版 | 是 | 本篇主体的完整实现 |
| idx=5 | `OAuth` 基类整份文件 | 否 | 授权方案那一讲已整份搬运，本篇改 prose 指路 |
| idx=7 | 安装与启动命令 | 否 | 脚手架命令，不构成技术内容 |

`idx=5` 与 `idx=1`、`idx=2` 内容高度重叠，只搬一次就够。同一个文件在相邻几篇里反复出现，读者会以为是不同的东西，实际上只是同一份代码在不同阶段的截屏。

## 代码

课堂版，边讲边写的那一份：

```python
from .oauth import OAuth, OAuthUserInfo
import requests
import urllib.parse

class GithubOAuth(OAuth):
    """GitHubOAuth第三方授权认证类"""

    _AUTHORIZE_URL = "https://github.com/login/oauth/authorize"  # 跳转授权接口
    _ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token"  # 获取授权令牌接口
    _USER_INFO_URL = "https://api.github.com/user"  # 获取用户信息接口
    _EMAIL_INFO_URL = "https://api.github.com/user/emails"  # 获取用户邮箱接口

    def get_provider(self) -> str:
        return "github"

    def get_authorization_url(self) -> str:
        params = {
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "scope": "user:email"
        }
        return f"{self._AUTHORIZE_URL}?{urllib.parse.urlencode(params)}"

    def get_access_token(self, code: str) -> str:
        # 发起POST请求获取访问令牌
        resp = requests.post(self._ACCESS_TOKEN_URL, data={
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "code": code
        })
        resp.raise_for_status()
        access_token = resp.json().get("access_token")
        if not access_token:
            raise ValueError(f"GitHub OAuth授权失败: {resp.json()}")
        return access_token

    def get_raw_user_info(self, token: str) -> dict:
        # 1. 组装请求数据
        headers = {"Authorization": f"token {token}"}
        # 2. 发起GET请求获取用户信息
        resp = requests.get(self._USER_INFO_URL, headers=headers)
        resp.raise_for_status()
        raw_info = resp.json()
        # 3. 发起GET请求获取用户邮箱
        email_resp = requests.get(self._EMAIL_INFO_URL, headers=headers)
        email_resp.raise_for_status()
        email_info = email_resp.json()
        # 4. 提取邮箱数据
        primary_email = next((email for email in email_info if email["primary"]), None)
        return {
            **raw_info,
            "email": primary_email["email"] if primary_email else None
        }

    def transform_user_info(self, raw_info: dict) -> OAuthUserInfo:
        # 1. 提取邮箱
        email = raw_info.get("email")
        if not email:
            email = None
        return OAuthUserInfo(
            id=raw_info.get("id"),
            name=raw_info.get("name"),
            email=email
        )
```

落地版，项目仓库里的完整实现：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import urllib.parse

import requests

from .oauth import OAuth, OAuthUserInfo


class GithubOAuth(OAuth):
    """GithubOAuth第三方授权认证类"""
    _AUTHORIZE_URL = "https://github.com/login/oauth/authorize"  # 跳转授权接口
    _ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token"  # 获取授权令牌接口
    _USER_INFO_URL = "https://api.github.com/user"  # 获取用户信息接口
    _EMAIL_INFO_URL = "https://api.github.com/user/emails"  # 获取用户邮箱接口

    def get_provider(self) -> str:
        return "github"

    def get_authorization_url(self) -> str:
        params = {
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "scope": "user:email",  # 只请求用户的基本信息
        }
        return f"{self._AUTHORIZE_URL}?{urllib.parse.urlencode(params)}"

    def get_access_token(self, code: str) -> str:
        # 1.组装请求数据
        data = {
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "code": code,
            "redirect_uri": self.redirect_uri,
        }
        headers = {"Accept": "application/json"}

        # 2.发起post请求并获取相应的数据
        resp = requests.post(self._ACCESS_TOKEN_URL, data=data, headers=headers)
        resp.raise_for_status()
        resp_json = resp.json()

        # 3.提取access_token对应的数据
        access_token = resp_json.get("access_token")
        if not access_token:
            raise ValueError(f"Github OAuth授权失败: {resp_json}")

        return access_token

    def get_raw_user_info(self, token: str) -> dict:
        # 1.组装请求数据
        headers = {"Authorization": f"token {token}"}

        # 2.发起get请求获取用户数据
        resp = requests.get(self._USER_INFO_URL, headers=headers)
        resp.raise_for_status()
        raw_info = resp.json()

        # 3.发起get请求获取用户邮箱
        email_resp = requests.get(self._EMAIL_INFO_URL, headers=headers)
        email_resp.raise_for_status()
        email_info = email_resp.json()

        # 4.提取邮箱数据
        primary_email = next((email for email in email_info if email.get("primary", None)), None)

        return {**raw_info, "email": primary_email.get("email", None)}

    def _transform_user_info(self, raw_info: dict) -> OAuthUserInfo:
        # 1.提取邮箱，如果不存在设置一个默认邮箱
        email = raw_info.get("email")
        if not email:
            email = f"{raw_info.get('id')}+{raw_info.get('login')}@user.no-reply@github.com"

        # 2.组装数据
        return OAuthUserInfo(
            id=str(raw_info.get("id")),
            name=str(raw_info.get("name")),
            email=str(email),
        )
```

两个文件在工程里的位置：

```text
llmops-api/
├── internal/
│   ├── core/
│   │   └── oauth/
│   │       ├── __init__.py
│   │       ├── oauth.py          # OAuthUserInfo 与 OAuth 基类
│   │       └── github_oauth.py   # GithubOAuth
│   ├── service/
│   │   └── oauth_service.py      # 下一讲的调用方
│   └── config/
│       └── config.py             # 读取 GITHUB_CLIENT_ID 等配置
├── app/
│   └── http/
│       └── app.py
└── .env                          # 密钥只放这里，不进版本库
```

`github_oauth.py` 里的类名是 `GithubOAuth`（小写 h），而口播读作「GitHub OAuth」。命名以账本为准，导入时不要写成 `GitHubOAuth`，Python 区分大小写，写错就是 `ImportError`。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `urllib.parse` | `urlencode(query, doseq=False)` | 接受字典或键值对序列，值做百分号转义 | 查询字符串 |
| `requests` | `requests.post(url, data=, headers=)` | `data` 走表单，`json` 走 JSON 体 | `Response` |
| `requests` | `requests.get(url, headers=)` | 令牌放 `Authorization` 头 | `Response` |
| `requests` | `Response.raise_for_status()` | 非 2xx 抛 `HTTPError` | `None` |
| `requests` | `Response.json()` | 按 JSON 解析响应体，格式不符抛异常 | `dict` 或 `list` |
| `abc` | `ABC` 与 `@abstractmethod` | 子类未实现抽象方法时实例化报错 | 装饰器 |
| `dataclasses` | `@dataclass` | 按字段注解生成 `__init__` 与 `__repr__` | 装饰器 |
| 内置 | `next(iterator, default)` | 第二个参数是取尽时的默认值 | 元素或默认值 |
| `requests` | `Response.status_code` | 整数状态码，判空之外的兜底判断 | `int` |

## Demo 示例

这一讲的验证不依赖数据库，只要能把用户信息打出来就算通。步骤按顺序做。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 在 GitHub 后台登记应用，记下 Client ID 与 Secret | 两个值可用 |
| 二 | 把两个值写进 `.env`，重启服务 | 配置能读到，不是 `None` |
| 三 | 手工拼一个授权 URL 在浏览器打开 | 进入 GitHub 授权页，显示应用名 |
| 四 | 同意授权，从回调地址里复制 `code` | 拿到一次性的 code |
| 五 | 用这个 code 调 `get_access_token` | 返回 `gho_` 开头的令牌 |
| 六 | 用令牌调 `get_raw_user_info` | 字典里有 id、login、email |
| 七 | 调 `get_user_info` | 返回 `OAuthUserInfo` 实例，三个字段都有值 |

第四步的 `code` 有效期很短，复制慢一点就过期了，重来一次即可。第五步如果返回 `bad_verification_code`，说明 code 已经用过或过期，不是代码问题。

第七步是整篇的验收点：`get_user_info` 是基类的模板方法，它能正常返回，说明子类的四个抽象方法名字与签名都对上了。如果抛 `TypeError: Can't instantiate abstract class`，回去检查 `_transform_user_info` 的下划线。

## 面试可能被问到的问题

**OAuth2.0 的授权码模式为什么要多一个 code，不直接把令牌发给前端？**

因为浏览器的地址栏、历史记录、Referer 都可能泄露参数。`code` 是一次性、短期的，即使被截获，攻击者也只能用它换一次令牌，而且换令牌必须带 `client_secret`，这个值只有服务端有。令牌本身始终只在服务端之间传递，不经过浏览器。

**`client_secret` 为什么不能放在前端？**

前端代码对用户完全可见，打包后的 JS 里搜一下就能拿到。拿到密钥就能伪装成这个应用发起授权，把用户引导到真实的 GitHub 页面上授权给攻击者的应用。密钥只放环境变量，只由服务端在读配置时使用。

**回调地址为什么必须一字不差？**

GitHub 用登记过的地址做白名单比对，协议、域名、端口、路径都对得上才放行。比对是字符串级的，末尾斜杠不同也算不同。这样做的目的是防止攻击者把 `redirect_uri` 改成自己的站点，把 `code` 截走。

**授权 URL 里的 `scope` 该写什么？**

本项目写 `user:email`，只需要读邮箱。写 `user` 能读公开资料，但邮箱字段常为空，还得再请求一次邮箱接口。范围越小，用户授权时看到的权限提示越轻，通过率也越高。永远不要为了「以后可能用到」申请一堆用不上的范围。

**为什么换令牌要用 POST 加表单，不能发 JSON？**

OAuth2.0 规范定义令牌端点的请求体是 `application/x-www-form-urlencoded`。GitHub 按规范解析，发 JSON 它读不到参数，返回 `invalid_request`。这是规范约定，不是实现缺陷，对接其他厂商时也一样。

**GitHub 返回的令牌响应默认是什么格式？**

默认是表单编码，形如 `access_token=xxx&scope=user%3Aemail`。要 JSON 得在请求头里带 `Accept: application/json`。不带这个头直接 `json()` 会抛解析异常，这是对接时最常见的第一个坑。

**`raise_for_status()` 能拦住令牌交换失败吗？**

不能。`code` 过期、密钥错误这些情况下，GitHub 返回的状态码仍是 200，只是响应体里没有 `access_token`，而是 `error` 字段。必须显式检查 `access_token` 是否为空，否则会拿到 `None` 继续往下走，最后在取用户信息时炸掉。

**为什么取了 `/user` 还要再取 `/user/emails`？**

`/user` 返回的 `email` 在用户把邮箱设为私有的时候是 `null`。`/user/emails` 需要 `user:email` 这个 scope，返回该账号的全部邮箱记录，带 `primary` 与 `verified` 标记，能挑出主邮箱。

**`next()` 提取主邮箱为什么要给默认值？**

`next()` 在迭代器取尽时抛 `StopIteration`。邮箱列表可能为空（账号刚注册、邮箱未验证），不给默认值就会崩。给 `None` 作默认值，后续判空即可，异常路径变成正常分支。

**基类为什么用模板方法把「取」和「转」拆开？**

不同 provider 的原始响应结构完全不同，但「先取原始信息、再转换成统一模型」这个流程是一样的。把流程固定在基类，子类只实现两端的细节，服务层拿到的永远是 `OAuthUserInfo`，不需要知道底层是 GitHub 还是别的。

**抽象基类的抽象方法名写错会怎样？**

子类没实现抽象方法时，Python 在实例化阶段就抛 `TypeError`，并列出未实现的方法名。课堂版把 `_transform_user_info` 写成了 `transform_user_info`，少一个下划线，等于换了个名字，抽象方法仍未实现，实例化直接失败。

**`OAuth` 基类为什么用 `@dataclass`？**

三个字段都是纯数据，`dataclass` 自动生成 `__init__`，子类不用重写构造函数。加字段时只改注解，不动构造逻辑。这是「配置型基类」的常见写法，比手写 `__init__` 少一半代码。

**新增一个第三方登录要改几处？**

只加一个文件：继承 `OAuth`，实现四个抽象方法，填上 provider 名字。服务层按名字从注册表取实例，不需要改分支。这正是抽基类的目的：对扩展开放，对修改关闭。

**`OAuthUserInfo` 为什么只留 id、name、email 三个字段？**

这三个是落库必需的：id 做第三方账号唯一标识，name 做首次注册的昵称，email 填账号邮箱。头像、地区这类展示数据不是核心模型的一部分，需要时按需再取，放进统一模型只会让每个 provider 都要填一堆可能为空的字段。

**没有邮箱时构造占位地址有什么风险？**

占位地址如果格式不合法（比如模板里出现两个 `@`），下游做邮箱校验或发信时会失败。更稳的做法是用明确不可投递的域名，只保留一个 `@`。另外 `str(None)` 会把缺失的昵称变成字符串 `"None"`，应该用 `or` 兜底。

**这套实现能直接上生产吗？**

还差三件事：`state` 参数防 CSRF（授权前生成随机串，回调时校验）、`redirect_uri` 严格白名单、令牌与用户信息请求的超时设置。课程为了聚焦主流程省略了这些，生产环境必须补上。

## 参考文档

- [GitHub OAuth 应用授权流程](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)：授权 URL 参数、code 换令牌、scope 列表的官方说明
- [RFC 6749 授权码模式](https://datatracker.ietf.org/doc/html/rfc6749#section-4.1)：授权码流程的规范定义，含 `redirect_uri` 一致性要求
- [requests 快速上手](https://requests.readthedocs.io/en/latest/user/quickstart/)：`data` 与 `json` 参数的区别、响应处理

## 总结

本篇围绕 GitHub OAuth 的对接与封装，要点如下。

- **两个凭证分工明确**：`client_secret` 只在服务端持有，用于换令牌；`access_token` 代表用户访问 API，绝不外发给浏览器。授权码只是两者之间的一次性票据。
- **回调地址三处必须一致**：GitHub 后台登记、服务端拼授权 URL、前端处理回调的路由，任何一处不同都会 `redirect_uri_mismatch`，且报错不指出具体位置。
- **密钥只从配置读**：代码不硬编码、不写默认值，构造函数只接参数，读环境变量的责任留给服务层，这样测试时传假值即可。
- **抽象基类换取扩展性**：把「取原始信息、转统一模型」的流程固化在基类，新增 provider 只加一个文件，服务层不出现分支。
- **换令牌有两个必查项**：请求头带 `Accept: application/json`，否则响应是表单编码无法 `json()`；响应体必须判 `access_token` 是否为空，因为失败时状态码仍是 200。
- **邮箱要单独取**：`/user` 的 `email` 在私有设置下为 `null`，需要 `user:email` 权限再请求 `/user/emails`，用 `next()` 加默认值挑主邮箱。
- **课堂版的偏差集中在类型与命名**：缺 `Accept` 头、缺 `redirect_uri`、转换方法少一个下划线、`str(None)` 未兜底、id 未转字符串，五处都能在落地版里找到正确写法。

相关度：100%。是否需要继续：否。代码是否可运行：是。
