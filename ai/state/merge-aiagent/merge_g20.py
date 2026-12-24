#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""G20 合并：OAuth鉴权与账号设置接口（v4-M 结构）"""
import re

BLOG = "/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/ai-agent"
OUT = BLOG + "/0274-OAuth鉴权与账号设置接口.md"

MEMBERS = [
    (BLOG + "/0274-09-08-OAuth模块API接口的设计与实现.md", "OAuth模块API接口的设计与实现"),
    (BLOG + "/0275-09-09-账号设置模块API接口的设计与实现.md", "账号设置模块API接口的设计与实现"),
]


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read().splitlines()


def locate(lines):
    h1 = next(i for i, l in enumerate(lines) if l.startswith("# AI Agent全面进阶"))
    code = next(i for i, l in enumerate(lines) if l == "## 代码")
    api = next(i for i, l in enumerate(lines) if l == "## API 速览")
    demo = next(i for i, l in enumerate(lines) if l == "## Demo 示例")
    return h1, code, api, demo


def demote(lines):
    out = []
    for l in lines:
        if re.match(r"^###\s", l):
            out.append(re.sub(r"^###", "####", l, count=1))
        elif re.match(r"^##\s", l):
            out.append(re.sub(r"^##", "###", l, count=1))
        else:
            out.append(l)
    return out


def trim(lines):
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return lines


def extract(path):
    lines = read(path)
    h1, code, api, demo = locate(lines)
    body = trim(demote(lines[h1 + 1:code]))
    code_sec = trim(lines[code + 1:api])
    demo_sec = trim(lines[demo + 1:next(i for i in range(demo + 1, len(lines)) if lines[i].startswith("## "))])
    return body, code_sec, demo_sec


body1, code1, demo1 = extract(MEMBERS[0][0])
body2, code2, demo2 = extract(MEMBERS[1][0])

FM = """---
title: "AI Agent全面进阶: OAuth鉴权与账号设置接口"
date: 2026-11-16 12:18:00
categories: [AI Agent全栈开发, 授权认证与API接口鉴权服务开发]
tags: [OAuth 接口, 注册表模式, 授权码登录, 账号合并, 环境变量, Flask 分层, JWT 签发, current_user, marshmallow 序列化, 密码哈希, 盐值, base64 编码, WTForms 校验, 账号设置]
---
"""

H1 = "# AI Agent全面进阶: OAuth鉴权与账号设置接口"

INTRO = """这一篇承接「授权认证模块」的两讲，解决的是同一个账号从哪里来、怎么管的问题。OAuth 那一讲把上一讲写好的 GithubOAuth 类装配成两个真正可调的 HTTP 接口，打通从浏览器跳转 GitHub、回传 code 到后端建账号并签发自有 JWT 的完整登录链路；账号设置那一讲紧接着处理登录之后的事：GitHub 登录建出的账号是资料残缺的「半成品」，四个设置接口让用户能读自己的账号、改密码、改名字、改头像。两篇合起来读，能看清接口设计中「登录入口免鉴权、登录后操作必须鉴权」这条边界的来历，也能看清身份推导、账号合并、密码哈希与白名单序列化这些决策背后的取舍。读完你将能独立实现一套 OAuth 登录加账号设置的接口层，并且知道每一处简化在生产环境该怎么补齐。"""

GAIYAO = """## 纲要

这一篇的知识主线是「第三方身份换自有账号，再把账号管起来」。前半程是登录链路：注册表把 provider 名字映射成 GithubOAuth 实例，授权登录接口走「换令牌、取用户信息、查授权记录、查邮箱、建账号、刷新登录信息、签 JWT」的十步流程；后半程是账号维护：四个接口全部从 current_user 推导身份，密码走「加盐、慢哈希、base64 编码」三步，名称与头像共用一条通用更新路径。两篇连读能看到同一套鉴权体系的两面：登录入口接口（获取授权地址、授权登录）必须免鉴权，否则要令牌先要登录、要登录先要令牌，流程死锁；登录之后的操作接口（读账号、改资料）必须鉴权，身份一律由服务端从令牌推导，绝不从参数接收。

围绕主线有四个贯穿两篇的决策值得先记住：一是注册表模式解耦第三方 provider，新增第三方只加一行构造；二是账号唯一性靠两条查询，provider 加 openid 定位第三方身份，verified 邮箱做首次登录的合并兜底，保证一个邮箱只有一个账号；三是凭证各有生命周期，第三方令牌加密存储并在每次登录时刷新，自有 JWT 无状态、改密不失效；四是存储规范全局一致，时间字段统一秒级时间戳，响应一律白名单序列化，编解码必须同套。

```mermaid
graph TD
    A["浏览器发起 GitHub 登录"] --> B["OAuthHandler.provider"]
    B --> C["OAuthService.get_oauth_by_provider_name"]
    C --> D["get_all_oauth 注册表"]
    D --> E["GitHubOAuth"]
    B --> F["redirect_url 返回前端"]
    F --> G["前端带 code 回调"]
    G --> H["OAuthHandler.authorize"]
    H --> I["OAuthService.oauth_login"]
    I --> E
    E --> J["account_oauth 授权记录"]
    J --> K["AccountService 建账号或按邮箱复用"]
    K --> L["签发自有 JWT"]
    L --> M["前端携带令牌调用账号设置"]
    M --> N["AccountHandler 四个接口"]
    N --> O["login_required 加 current_user 取账号"]
    N --> P["GetCurrentUserResp 序列化"]
    N --> Q["AccountService.update_password"]
    N --> R["AccountService.update_account"]
```

| 讲次 | 标题 | 解决什么问题 | 关键产物 |
|---|---|---|---|
| 09-08 | OAuth模块API接口的设计与实现 | 把 GithubOAuth 类暴露成两个 HTTP 接口，打通第三方授权码换自有 JWT 的登录链路 | OAuthHandler、OAuthService.get_all_oauth 与 oauth_login、oauth_schema |
| 09-09 | 账号设置模块API接口的设计与实现 | 登录后读取与维护账号资料：改密码、改名字、改头像，身份全部从令牌推导 | AccountHandler、GetCurrentUserResp、update_password、update_account |

两篇的衔接点是「账号」本身：OAuth 篇的 oauth_login 在数据库里建出或复用账号并签发令牌，账号设置篇的全部接口都以这个令牌推导出的账号为操作对象。第一篇解决「怎么登进来」，第二篇解决「登进来之后怎么改自己的资料」；第一篇末尾留下的那个「密码为空、头像为空」的账号，正是第二篇四个接口要补完的对象。两篇合起来，授权认证模块里账号从创建到维护的接口层就完整了。
"""

API_SEC = """## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `flask` | `Blueprint.route(rule, methods=)` | 路径变量用尖括号声明 | 装饰器 |
| `flask_wtf` | `FlaskForm` | 请求体字段按类属性声明 | 表单实例 |
| `wtforms` | `StringField(label, validators=)` | 第二个参数是校验器列表，字段名与标签常写成同名 | 字段 |
| `wtforms.validators` | `DataRequired(message)` | 空值、空串与 `False` 都判为缺失 | 校验器 |
| `marshmallow` | `Schema` 与 `fields` | 声明字段即白名单，`dump` 只输出声明的键 | 序列化器 |
| `marshmallow` | `Schema.dump(obj)` | 按声明字段白名单输出，传入字典或对象 | `dict` |
| `marshmallow` | `fields.UUID()` | 序列化 UUID 对象为字符串 | 字段 |
| `marshmallow` | `fields.Email()` | 序列化时校验邮箱格式 | 字段 |
| `marshmallow` | `fields.Int()` | 整数字段，`None` 输出 `null` | 字段 |
| `injector` | `@inject` 加 `@dataclass` | 处理器按注解注入服务 | 装饰器 |
| `sqlalchemy` | `Query.one_or_none()` | 命中零条返回 `None`，多条抛异常 | 模型或 `None` |
| `sqlalchemy` | `Query.filter(*conditions)` | 多个条件是 AND 关系 | `Query` |
| 内置 | `os.getenv(key)` | 键不存在返回 `None`，不抛异常 | 字符串或 `None` |
| `secrets` | `token_bytes(nbytes)` | 密码学安全随机字节 | `bytes` |
| `base64` | `b64encode(data)` | 返回 `bytes`，需再 `decode()` 才成字符串 | `bytes` |
| `base64` | `b64decode(data)` | 解析 base64 字符串 | `bytes` |
| `wtforms.validators` | `Length(min, max, message)` | 按字符数计，不是字节 | 校验器 |
| `wtforms.validators` | `Regexp(pattern, message)` | 正则匹配失败即报错 | 校验器 |
| `wtforms.validators` | `URL(message)` | 只校验格式，不校验可达性 | 校验器 |
| `flask_login` | `login_required` | 必须贴在路由装饰器内层 | 装饰器 |
| `flask_login` | `current_user` | 请求上下文内的账号代理 | 账号或匿名用户 |
"""

DEMO_TAIL = """两篇串起来验证会更完整：先走完 OAuth 篇的前四步拿到自有 JWT，再把这个令牌配置进 Postman 的集合变量，直接执行账号设置篇的步骤二到步骤八。这样一条链路覆盖「GitHub 登录建账号、令牌签发、读取账号、改密改名改头像」全部接口，任何一步断掉都能立刻定位是签发端还是消费端的问题。例如改密后用密码登录一次，能同时验证哈希写入正确与 `is_password_set` 判断生效；而 OAuth 篇的第八步与账号设置篇的第八步对照，能确认老用户重复登录既不新建账号、登录信息也确实被刷新。
"""

REFS = """## 参考文档

- [GitHub OAuth 应用授权流程](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)（OAuth 篇）：授权 URL 参数与 code 换令牌的规范用法
- [RFC 6749 授权码模式](https://datatracker.ietf.org/doc/html/rfc6749#section-4.1)（OAuth 篇）：授权码流程与 `redirect_uri` 的一致性要求
- [marshmallow 序列化文档](https://marshmallow.readthedocs.io/en/stable/)（OAuth 篇）：`Schema` 字段声明与 `dump` 的输出规则
- [marshmallow 字段参考](https://marshmallow.readthedocs.io/en/stable/marshmallow.fields.html)（账号设置篇）：`UUID`、`Email`、`Int` 等字段的序列化行为
- [WTForms 校验器列表](https://wtforms.readthedocs.io/en/stable/validators/)（账号设置篇）：`DataRequired`、`Length`、`Regexp`、`URL` 的参数与语义
- [Python secrets 模块](https://docs.python.org/3/library/secrets.html)（账号设置篇）：密码学安全随机数的适用场景与 API
"""

QA = [
    ("这两个接口为什么都不需要登录？`provider_name` 为什么用路径参数而不是查询参数？",
     "获取授权地址时用户还没登录，手上没有任何凭证；授权登录时用户只有第三方给的 `code`，还没有我们的令牌。给它们加登录校验会让登录流程死循环：要令牌先要登录，要登录先要令牌。`provider_name` 在语义上是资源标识，`/oauth/github` 读起来是「github 这个授权方式」，符合 REST 的资源定位习惯，路径参数也便于做路由级的前缀匹配与网关转发；查询参数更适合筛选条件。"),
    ("注册表为什么每次调用都新建实例？查不到时为什么抛异常而不是返回 `None`？",
     "配置可能变，缓存实例会让改动延迟生效。构造一个对象只是几次字符串赋值，成本可以忽略，而这个接口的调用频率很低（一次登录一次）；如果将来注册表变大、构造变重，再改成模块级缓存。查不到时返回 `None` 会把错误推迟到调用方，调用方很可能直接 `.get_authorization_url()` 然后抛 `AttributeError`，报错信息毫无意义；抛 `NotFoundException` 能直接告诉前端「这个授权方式不存在」，映射成 404，排查方向立刻明确。"),
    ("时间字段为什么返回整数时间戳而不是 ISO 字符串？`datetime_to_timestamp` 为什么封装成函数？",
     "前端要拿时间做倒计时和相对时间显示（「三分钟前」），整数能直接比较大小、直接运算、直接传给 `Date` 构造。字符串得先解析，解析就牵扯时区与格式，多一层转换就多一处出错的可能，时间戳的唯一歧义是秒还是毫秒，约定清楚即可。秒级与毫秒级的约定必须全局一致，散落各处的 `int(dt.timestamp())` 迟早会出现一处漏乘除一千，而这种错误不会报错，只会让某个时间显示差了几十年。封装一处，改口径时只改一个地方。"),
    ("响应里为什么只输出声明的字段？",
     "用 `Schema` 做白名单序列化，服务层返回的字典里即使带了 `account_id`、`is_new_user` 这类内部字段，`dump` 之后也不会出现在响应体里。认证类接口尤其要防内部字段泄露。"),
    ("`oauth_login` 为什么要先按 `provider` 加 `openid` 查？复合条件为什么必须带 `provider`？",
     "`provider` 加 `openid` 是第三方身份的唯一标识，命中就说明这个 GitHub 账号确实登录过，能直接定位到账号，不需要依赖邮箱。邮箱可能变（用户在 GitHub 上换了主邮箱），所以它只能作为首次用这个第三方登录时的兜底匹配。不同平台的用户 id 可能撞车，单看 `openid` 无法确定是哪个平台的身份；带上 `provider` 之后，`(provider, openid)` 才是全局唯一的第三方身份标识，数据库层面也应该给这两列建复合唯一约束。"),
    ("为什么按邮箱查到账号时要复用它？按邮箱合并有什么安全前提？GitHub 登录后拿不到邮箱怎么办？",
     "同一个人的账号应该只有一个。不复用的话，用户用密码注册后改用 GitHub 登录，会得到第二个空账号，之前建的知识库、应用全都看不见；按邮箱合并实现「一个账号多种登录方式」，这是主流产品的通行做法。前提是邮箱必须被第三方验证过：GitHub 返回的邮箱带 `verified` 标记，可信；如果接了不验证邮箱的 provider，攻击者可以注册一个与受害者同邮箱的账号直接接管对方账号，所以严格实现要判 `verified`，不只判 `primary`。如果 GitHub 登录后拿不到邮箱，实现里会构造一个占位地址，保证 `email` 列非空且唯一约束不被撞，代价是这个账号没法用邮箱找回、也没法用密码登录；更稳的做法是要求用户补填邮箱，或引导其把 GitHub 邮箱设为公开。"),
    ("第三方令牌为什么加密存？为什么每次登录都要刷新它？",
     "这张表泄露时，明文令牌等于把用户在 GitHub 上的身份交出去：能读私有仓库、能看邮箱、能代提交代码。加密后即使库被拖走，没有密钥也解不开；判断有没有做对很简单，库里查出来应该是密文，不是 `gho_` 开头的可读串。刷新的理由是第三方令牌有有效期（GitHub 默认八小时），也可能被用户撤销；只在首次登录存一次，后端后续用它调 GitHub API 就会拿到 401。每次登录顺手更新，令牌新鲜度跟着登录频率走。"),
    ("本地登录 IP 永远是 `127.0.0.1`，是 bug 吗？",
     "不是。请求确实来自本机。上线后如果前面有代理，`remote_addr` 会变成代理地址，需要读 `X-Forwarded-For` 的第一个值，并且要确保这个头只由可信代理写入，否则客户端可以伪造。"),
    ("课堂版那段 `oauth_login` 为什么跑不起来？",
     "至少四处会直接崩：`account` 变量从未赋值就参与判断，抛 `NameError`；`AccountAuth` 模型名错了；`request.id` 不存在，抛 `AttributeError`；`credential` 未定义就放进返回值。另有字段名 `encrypted_tokens` 与 `last_login_id` 写错，以及方法放错了类。"),
    ("签 JWT 时载荷里放哪些声明？",
     "`sub` 放账号 id，`iss` 放平台标识（课程用 `llmops`），`exp` 放三十天后的时间戳。这三个够用：`sub` 用来定位账号，`iss` 用来区分签发方，`exp` 用来控制有效期。昵称、邮箱这些不放，因为它们会变，而且载荷对客户端可见。"),
    ("为什么这些接口不接收 `account_id` 参数？身份是从哪来的？`@login_required` 与路由装饰器的顺序为什么不能换？",
     "身份必须从令牌推导。一旦接口允许传 `account_id`，「改谁的资料」就由客户端决定，攻击者改一个参数就能改别人的账号，这类漏洞（IDOR，越权访问）是 Web 应用最常见的安全问题之一，防范方式就是让服务端自己确定身份，永远不信客户端传来的主体标识。`current_user` 的值来自 Flask-Login 在视图执行前调用注册过的 `request_loader`：把当前 `request` 传进去，拿到返回的账号对象放进上下文，中间件返回 `None` 时它是匿名用户，所以账号是每次请求现查的。装饰器顺序上，路由装饰器必须紧贴函数，`login_required` 在外层；反过来写，Flask 注册的是一个已经被包装过的函数，端点名与 `__name__` 推导都会出问题。这是装饰器叠加的通用规则：改变注册行为的装饰器永远最靠近函数。"),
    ("生成盐为什么用 `secrets`？盐明文存进数据库安全吗？哈希输出是 `bytes`，为什么要编码后存？base64 和 hex 选哪个？",
     "`random` 是可预测的伪随机，知道种子就能复现盐值，盐的作用直接消失；`secrets` 用操作系统的密码学随机源，专为安全场景设计。盐的作用不是保密，是让相同密码产生不同哈希、让彩虹表失效，所以盐可以公开，攻击者拿到盐也只能针对单个用户暴力破解，成本从一次变成每人一次。`varchar` 存的是字符，`bytes` 里可能有不可打印字节，驱动按某种默认编码强转后内容再读回来可能对不上，导致比对永远失败，所以要先编码成纯 ASCII 字符集。选型上 base64 更短（约为原始长度的 1.33 倍），hex 是 2 倍但调试时肉眼可读；只存数据库的话两种都行，关键是编码与解码必须用同一套，这条要写进测试里。"),
    ("改密码为什么不需要输入旧密码？改密之后旧令牌会失效吗？",
     "调用者已持有有效令牌，令牌本身就证明了他拥有这个账号，再要一次密码收益很低；但令牌被盗时攻击者能直接改密把用户锁在外面，所以敏感操作建议加二次验证，比如要求最近三十分钟内重新认证过。改密码不会让已签发的令牌失效：JWT 是无状态的，服务端只验签名与过期时间，不查密码是否变了。要让旧令牌立即失效，得在账号表加一个令牌版本号，签发时写进载荷，验证时比对；或者维护一个令牌黑名单。这是无状态令牌的固有代价。"),
    ("名称和头像为什么能共用一个更新方法？把 `**request.data` 直接展开传给更新方法有什么风险？",
     "两者都是「校验一个字段、更新一列」，逻辑同构，用 `update_account(account, **kwargs)` 承接，新增可改字段时不用动服务层。但 kwargs 必须由服务端显式挑字段，绝不能直接展开请求体：请求体里可能有 `password`、`email`、`id` 这类不该由这个接口改的字段，直接展开就等于允许客户端改任意列，轻则数据错乱，重则账号被接管。安全写法是一个字段一个字段地取，来源是校验过的表单字段。"),
    ("`URL` 校验器能保证头像可用吗？",
     "不能。它只校验字符串符合 URL 格式，不校验域名可达、不校验返回的是图片、不校验内容安全。要保证可用，得走文件上传：先落盘或传到对象存储，再把返回的地址回填，这样地址一定是系统自己生成的。"),
    ("四个接口都用 `POST` 有什么问题？",
     "丢失了幂等语义。改名字这类操作重复执行结果相同，本可以安全重试；标成 `POST` 后，调用方无法从方法语义判断能否重试。另外 `PATCH /account` 更符合 REST 的部分更新语义。工程上选 `POST` 主要是兼容性与实现简单，属于可以接受的妥协。"),
]

SUMMARY = """## 总结

本篇把 OAuth 登录与账号设置两讲合并成一条完整的账号链路，主线、决策与衔接如下。

- **主线是「换身份再管身份」**：OAuth 篇把第三方授权码换成本地账号与自有 JWT，账号设置篇围绕这个令牌推导出的账号做读取与维护。模块边界清晰：一个管入口，一个管日常。
- **鉴权边界一刀切**：登录入口接口（获取授权地址、授权登录）免鉴权，否则流程死锁；登录后的接口必须鉴权，身份只能来自 `current_user`，绝不接收 `account_id` 参数，越权入口从设计上就关掉。
- **账号唯一性靠两条查询**：`provider` 加 `openid` 定位第三方身份，`verified` 邮箱做首次登录的合并兜底；不复用账号会让同一个用户的数据分裂成两套。
- **凭证各有生命周期**：第三方令牌加密存、每次登录刷新；自有 JWT 无状态，改密不失效，要踢下线得引入令牌版本号或黑名单。
- **存储规范全局一致**：密码加盐慢哈希再 base64 编码，编解码必须同套；时间统一秒级时间戳；响应白名单序列化防内部字段泄露。
- **通用能力要有边界**：注册表解耦 provider、`update_account(account, **kwargs)` 提供扩展性，但 kwargs 必须由服务端显式挑选，绝不展开请求体；`POST` 替代 `PATCH` 换兼容性，代价是丢失幂等语义。

相关度：100%。是否需要继续：否。代码是否可运行：否。
"""

parts = [FM, "", H1, "", INTRO, "", GAIYAO]
for (path, title), body in zip(MEMBERS, [body1, body2]):
    parts.append("## " + title)
    parts.append("")
    parts.extend(body)
    parts.append("")

parts.append("## 代码")
parts.append("")
parts.append("第一篇（OAuth 模块）的代码块。其中注册表构造是课堂版，`redirect_url` 参数名与 `GithubOAuth` 字段 `redirect_uri` 不一致，运行时会报 `TypeError`；登录服务是课堂中间版，七处问题的底稿：")
parts.append("")
parts.extend(code1)
parts.append("")
parts.append("第二篇（账号设置模块）的代码块，响应结构与服务层两个方法均从整份文件中截取：")
parts.append("")
parts.extend(code2)
parts.append("")

parts.append(API_SEC)
parts.append("## Demo 示例")
parts.append("")
parts.append("OAuth 篇的验证靠浏览器配合，走完整条登录链路：")
parts.append("")
parts.extend(demo1)
parts.append("")
parts.append("账号设置篇的验证靠 Postman 的四个请求加两次查库：")
parts.append("")
parts.extend(demo2)
parts.append("")
parts.append(DEMO_TAIL)

parts.append("## 面试可能被问到的问题")
parts.append("")
for q, a in QA:
    parts.append("**" + q + "**")
    parts.append("")
    parts.append(a)
    parts.append("")

parts.append(REFS)
parts.append(SUMMARY)

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(parts).rstrip() + "\n")

print("written", OUT)
