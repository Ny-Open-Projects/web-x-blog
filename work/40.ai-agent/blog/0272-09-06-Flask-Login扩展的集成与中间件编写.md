---
title: "AI Agent全面进阶: Flask-Login扩展的集成与中间件编写"
date: 2026-11-16 12:06:00
categories: [AI Agent全栈开发, 授权认证与API接口鉴权服务开发]
tags: [Flask-Login, current_user, request_loader, 登录中间件, 依赖注入, JWT 鉴权, login_required]
---

# AI Agent全面进阶: Flask-Login扩展的集成与中间件编写

上一讲把 JWT 服务写完了，能签令牌、能验令牌，但整个项目里没有一个地方在用它。令牌签出来给谁、接口怎么从令牌认出用户，都还是空的。

这一讲把这两件事接上：把 Flask-Login 这个扩展装进项目，再写一个中间件，把「请求头里的令牌」翻译成「当前登录账号」。装完之后，任意一个视图函数挂上 `@login_required`，就自动获得了「必须登录才能访问」的能力，视图内部再用 `current_user` 拿到账号对象。

一句话结论：Flask-Login 的价值不在于它帮你解析令牌，而在于它把「认人」这件事从每个视图里抽出来，收敛到一个可复用的钩子上。

## 纲要

- Flask-Login 原本是给 session 用的，为什么 API 项目也能用
- `request_loader` 与 `user_loader` 的区别
- 扩展到项目里要改的四处接线
- 依赖注入容器里怎么把 `LoginManager` 交给 `Http` 构造
- 中间件类的形状：`@inject` 加 `@dataclass`
- `request_loader` 的五个步骤
- 为什么要先判蓝图再取请求头
- `Authorization` 头为什么要校验空格与 scheme
- 令牌解析后为什么还要查一次库
- `UserMixin` 补上了哪几个属性
- `@login_required` 与 `current_user` 的配合
- 未授权时返回 401 的两条路径
- 本讲账本为什么只搬一块代码

## Flask-Login 到底解决了什么

Flask-Login 的经典用法是浏览器场景：用户提交账号密码，服务端往 session 里写一个用户 id，之后每个请求带着 cookie 过来，扩展从 session 里把 id 读出来，查一次用户，塞进 `current_user`。视图里只要 `@login_required`，就不用自己判断有没有登录。

我们这个项目是前后端分离的 API 服务，没有 session cookie，客户端每次带的是 `Authorization: Bearer <token>`。看起来这套东西用不上，但它的结构其实仍然成立，只要把「从哪里读用户 id」这一步换掉。

Flask-Login 把这一步抽象成两个可替换的钩子：

| 钩子 | 何时被调用 | 读取来源 | 适用场景 |
|---|---|---|---|
| `user_loader` | 有 session 时，按 session 里的 user id 查用户 | session | 传统服务端渲染 |
| `request_loader` | 无 session 时，按当前请求自行解析 | 请求头、查询参数、cookie | API、移动端、前后端分离 |

课程用的是 `request_loader`。这个钩子的入参是当前的 `request` 对象，返回一个用户对象或者 `None`，扩展拿到返回值后放进 `current_user`。

所以这一讲要做的事情可以概括成一句话：写一个函数，输入 `request`，输出账号。

## 到项目里要改的四处接线

扩展装进一个用依赖注入组织的 Flask 项目，比装进普通项目多两步。因为 `LoginManager` 不能像 `db` 那样直接 import 一个模块级单例到处用，它得先进容器，再从容器里取出来交给应用。

```mermaid
graph TD
    A["internal/extension/login_extension.py"] --> B["实例化 LoginManager"]
    B --> C["module.py 里 binder.bind"]
    C --> D["Http 构造参数 login_manager"]
    D --> E["Http 内部 init_app"]
    E --> F["login_manager.request_loader 注册"]
    F --> G["视图上的 login_required 生效"]
    G --> H["current_user 可读"]
```

四处接线对应四件事：

| 位置 | 改什么 | 目的 |
|---|---|---|
| `internal/extension/login_extension.py` | 新建文件，实例化 `LoginManager` | 让扩展有一个可被注入的对象 |
| `internal/server/http.py` | 构造函数多收一个 `login_manager` 参数，底部调 `init_app(self)` | 把扩展绑定到 Flask 应用实例 |
| `internal/core/module.py` | `binder.bind` 把类声明绑到实例 | 让容器知道怎么构造依赖 |
| `app/http/app.py` | 构造 `Http` 时传 `login_manager=injector.get(LoginManager)` | 把实例递进应用 |

这四步和之前接 `db`、`migrate`、`router` 的做法完全同构。如果前面几讲跟下来了，这一讲只是复制同一条路径，多一份实例而已。

有一处容易漏：`app.py` 里同一个中间件对象要被用两次，一次塞进 `Http` 构造参数，一次留给登录管理器注册 `request_loader`。这两处如果各自 `injector.get` 一次，容器返回的可能是同一个单例，也可能是两个新实例，取决于绑定方式是 `to=` 还是 `to_class()`。绑定到实例时是单例，所以没有问题；但如果改成 `bind(MiddleWare)`，就会得到两个互不相干的对象，注册的 `request_loader` 和视图里用的那个不是同一个。这类问题不会报错，只会表现为「明明注入了依赖却取不到值」，排查起来很费时间。

## 中间件类的形状

中间件要拿到两个依赖：JWT 服务用来解析令牌，账号服务用来按 id 查库。在依赖注入的写法里，这两件事都在类型注解里声明，不用自己 `new`。

类声明只有两个字段加一个方法，完整代码放在后面的代码节，这里先看形状：

| 组成 | 写法 | 作用 |
|---|---|---|
| 类装饰 | `@inject` 与 `@dataclass` 两个装饰器 | 前者接管构造，后者生成字段初始化 |
| 字段一 | `jwt_service: JwtService` | 解析令牌得到载荷 |
| 字段二 | `account_service: AccountService` | 按 id 查账号 |
| 方法 | `request_loader(self, request: Request) -> Optional[Account]` | 唯一的对外入口 |

账本里这一段是课堂上的中间态，只写到格式校验的前两步就停了，`else` 分支直接 `return None`。后面还有 scheme 校验、令牌解析、查库三步，正文里补齐。中间态原样保留，是因为它准确表达了骨架：一个带依赖的类，一个只接收 `request` 的方法。

用 `@dataclass` 而不是普通类，是因为依赖都是字段，不需要写 `__init__`。用 `@inject` 是为了让容器在构造这个类时，按字段的类型注解去解析其余依赖。两个装饰器的顺序不能换，`@inject` 要在外层，容器才会在 `__init__` 上做注入。

为什么不写成模块级函数？因为函数拿不到注入的依赖，只能 `import` 单例，那就退回了手工管理。写成类之后，`MiddleWare` 本身也成了容器里的一个可注入对象，将来要给它加缓存、加日志，直接加字段就行，调用方不用改。

`request_loader` 的返回值类型写 `Optional[Account]`，这个 `Optional` 不是装饰，它明确表达了「可能认不出人」。认不出就返回 `None`，让 Flask-Login 去处理未登录状态；而需要拒绝请求时抛异常，两者语义不同，下面分开讲。

## request_loader 的五个步骤

完整的 `request_loader` 按顺序做五件事，任何一步不满足就提前退出：

| 步骤 | 动作 | 不满足时 |
|---|---|---|
| 一 | 判断 `request.blueprint` 是否为本项目蓝图 | 直接返回 `None`，交给其他加载器 |
| 二 | 从 `request.headers` 取 `Authorization` | 抛未授权异常，提示需要登录 |
| 三 | 检查头里有没有空格分隔符 | 抛未授权异常，提示格式校验失败 |
| 四 | 按空格切一次，校验前缀是否为 `Bearer` | 抛未授权异常，提示格式校验失败 |
| 五 | 解析令牌取 `sub`，按 id 查账号并返回 | 解析失败或查不到，抛未授权异常 |

第一步是蓝图判定，代码里是 `request.blueprint == "llmops"` 这一行。为什么要有这一步？因为一个 Flask 应用可以挂多个蓝图，每个蓝图的鉴权策略可能不同。站内接口用 JWT，将来对外开放的 API 可能用 API Key，两套凭证的解析方式完全不同。如果只写一个 `request_loader` 不分蓝图，那么开放 API 的请求也会被拉进来做 JWT 解析，注定失败。

Flask-Login 允许注册多个 `request_loader`，按注册顺序依次尝试，第一个返回非 `None` 的结果生效。所以每个加载器只认自己的蓝图，不认识的返回 `None` 让给下一个，这是正确的分工方式。课程现在只有一个蓝图，看着像多余的判断，等到加开放 API 那一步就知道它的价值了。

第二步取头。`request.headers` 是一个大小写不敏感的字典，`get("Authorization")` 和 `get("authorization")` 等价，所以不用纠结大小写。取不到就是没带凭证，这时候应该抛异常而不是返回 `None`。这个区别很实际：返回 `None` 表示「我不认识这种凭证，让别人试试」，抛异常表示「这个请求就是没登录」。对于已经确定归属本蓝图的请求，没带凭证就是未登录，该报错。

第三步查空格。约定的格式是 `Bearer <token>`，中间必须有一个空格。没有空格说明客户端拼错了，比如把整串写成了 `BearerToken`，或者干脆把令牌直接塞进了头里。这一步是廉价的格式闸门，先挡住明显不对的输入，再做字符串切割。

第四步切分并校验前缀。用 `split(" ", 1)` 而不是 `split(" ")`，只切一刀，保证令牌里即使出现空格也不会被切碎。切出来两段，第一段是 scheme，第二段是令牌。scheme 统一转小写再比，因为 HTTP 规范里认证方案名是大小写不敏感的，客户端写 `bearer` 也应当接受。

第五步解析。把令牌交给 JWT 服务，得到载荷，从载荷里取 `sub`，这就是账号 id。拿到 id 之后还要查一次库，原因下面单独说。

## scheme 为什么必须校验

只校验「有空格」不够，还得校验前缀是不是 `Bearer`。原因是 `Authorization` 头是通用的，除了 Bearer 还可能是 `Basic`（用户名密码的 Base64）、`Digest`、`AWS4-HMAC-SHA256` 等等。

如果不校验前缀，客户端拿一个 `Basic dXNlcjpwYXNz` 过来，我们会把 `dXNlcjpwYXNz` 当成 JWT 去解析，解析必然失败，返回的却是「令牌无效」。这个错误提示会误导排查方向：用户以为令牌过期了，其实是认证方式用错了。

校验前缀之后，同一个错误输入会得到「格式校验失败」，指向明确。错误提示的价值就在这里，它不是给攻击者看的（攻击者本来就知道），是给联调的人和线上排障的人看的。

还有一处细节：不要用 `startswith("Bearer")` 代替切分后比较。`Bearer` 后面如果紧跟别的字符，`startswith` 会通过，而实际 scheme 并不是 `Bearer`。切分后逐字比较更严格。

## 为什么解析出 id 还要查库

令牌里的 `sub` 只是一个字符串，它是签发时的账号 id。从令牌到「一个能用的账号对象」之间，隔着一次数据库查询。

不查库会怎样？三种情况会出问题。

一是账号被删了。令牌还没过期，但账号已经不存在，这时如果直接把 `sub` 当成用户对象往下传，后续业务代码拿 `current_user.id` 去关联查询，会得到一堆外键错误，而不是一个干净的 401。

二是账号被禁用。账号表里如果将来加了状态字段，禁用之后旧令牌依然有效，必须在查库这一步拦下来。

三是信息过期。令牌里只放了 id，昵称、头像这些是签发之后可能变化的，每次都从库里取最新值才不会显示旧数据。

所以中间件里那句 `get_account(account_id)` 不是冗余，它是「凭证有效性」与「账号有效性」两道检查的合并点。凭证有效只证明令牌是我们签的，账号有效才证明这个人现在还能用。

具体的查询方法落在账号服务里，只有一个方法：

```text
def get_account(account_id: UUID) -> Account:
    调用基类的 get(Account, account_id) 返回单个账号模型
```

这个方法体只有一行，本质是把「按主键取账号」包一层，让调用方不用关心模型名。完整的账号服务文件（含密码登录、第三方绑定等方法）会随密码登录那一讲整份落地，这里不重复搬运同一个文件，避免同一份代码在相邻两篇里各出现一次。

## UserMixin 补了什么

Flask-Login 要求用户对象满足一个隐式接口：能取 id、能判断是否已认证、能判断是否激活、能判断是否匿名。这四件事它提供了一个现成的混入类 `UserMixin`。

| 成员 | 类型 | `UserMixin` 的默认值 | 含义 |
|---|---|---|---|
| `is_authenticated` | 属性 | `True` | 该对象是否代表已认证用户 |
| `is_active` | 属性 | `True` | 账号是否可用，禁用账号应返回 `False` |
| `is_anonymous` | 属性 | `False` | 是否为匿名用户 |
| `get_id()` | 方法 | 返回 `str(self.id)` | 供 session 存储与比对 |

账号模型只需要把 `UserMixin` 放到基类列表的第一个位置，`class Account(UserMixin, db.Model)`，就自动获得了这四个成员。这个模型的完整定义在数据库表那一讲已经整份搬过，这里不重复，只强调两点。

第一，`UserMixin` 必须放在 `db.Model` 前面。Python 的方法解析顺序是从左到右，放后面的话 `db.Model` 里的同名属性会覆盖掉混入类的实现。这几个名字在 `db.Model` 里通常不存在，覆盖问题不明显，但顺序写对了才符合语义：业务模型是子类，混入是补充。

第二，默认的 `get_id` 返回 `str(self.id)`。我们的主键是 UUID 对象，所以这个方法返回的是 UUID 的字符串形式。如果在别处要拿 UUID 对象，得用 `current_user.id`，不要用 `current_user.get_id()`。这两者在类型上不同，混用会在 `filter` 条件里埋下类型不匹配的坑。

`is_active` 默认恒为 `True`，如果项目要做封禁，就该在模型里覆写它，返回 `self.status == "enabled"` 之类的判断。不改的话，封禁只能靠删账号实现，代价太大。

## 注册与装饰

中间件写好之后，把它挂到登录管理器上：

```text
login_manager.request_loader = middleware.request_loader
```

这一行通常在 `Http` 的初始化里执行一次，位置在 `login_manager.init_app(self)` 之后。顺序不能反：`init_app` 会把 `LoginManager` 绑定到当前 Flask 应用，绑定之前设置的回调在部分版本里不会生效。

挂上之后，视图函数就能用了：

```text
@bp.route("/dataset/list", methods=["GET"])
@login_required
def get_dataset_with_page():
    当前账号 = current_user
```

装饰器的执行顺序有讲究。`@bp.route` 在内层，`@login_required` 在外层，实际执行时是先路由匹配，再进入装饰过的函数，此时 `login_required` 检查 `current_user.is_authenticated`，未通过就直接返回 401，不会进到函数体。

如果两个装饰器顺序写反，`@login_required` 包在路由注册之前，Flask 拿到的就是一个已经被包装过、没有 `__name__` 匹配关系的函数，路由可能注册失败或端点名错乱。这不是 Flask-Login 的问题，是装饰器叠加的通用规则：路由装饰器永远最靠近函数。

`current_user` 是一个上下文代理对象，不是真账号。它依赖请求上下文，在视图函数、模板里可以直接用，在后台任务、Celery worker 里用会报「working outside of request context」。要在异步任务里用账号，得在入队时把 account_id 作为参数传过去，worker 里自己查库。

## 未授权时返回 401 的两条路径

这一步验证的时候会看到两种失败，都在同一个接口上。

第一种，请求头完全没带 `Authorization`。中间件在第二步抛异常，返回「该接口需要授权才能访问，请登录后尝试」。这是最直白的未登录。

第二种，带了头、格式也对、令牌也能解析出来，但库里查不到这个 id。课程演示时账号表还是空的，所以任何令牌都查不到账号，返回的是同一个未授权提示。这不是 bug，是数据还没造。

第二种情况值得多想一层：为什么查不到账号要报 401 而不是 404？因为对调用方来说，「你的凭证指向一个不存在的用户」和「你没登录」在处理上是同一件事，都得重新登录。返回 404 会泄露「这个 id 不存在」的信息，还给客户端增加了分支判断。安全设计上，认证失败的具体原因通常不外露，统一成一句话。

顺带说一句，未登录提示里不要回显令牌内容，也不要把解析异常的原样字符串返回给客户端。PyJWT 的异常信息里可能带令牌片段，日志里记可以，响应体里不该有。

## 账本里搬了哪一块

这一讲的账本有九块代码，正文只搬了一块，理由逐条说明。

| 账本块 | 内容 | 是否搬运 | 原因 |
|---|---|---|---|
| idx=1 | `ExtensionModule` 绑定 db、migrate、redis | 否 | 依赖注入模块的骨架，属更早讲次，本讲只加一行 `LoginManager` 绑定 |
| idx=2 | `MiddleWare` 类与 `request_loader` 前半段 | 是 | 本篇主题，中间件的形状 |
| idx=3 | `AccountService` 占位版本（方法体 pass） | 否 | 只是脚手架占位，落地版在密码登录讲次 |
| idx=4 | `app.py` 里 `Http(...)` 的构造调用 | 否 | 应用工厂配置，属脚手架，正文用文字说明参数 |
| idx=5 | `AccountService` 完整文件（含密码登录） | 否 | 与本讲主题错位，整份留给登录接口讲次 |
| idx=6 | 异常包的 `__init__.py` 导出 | 否 | 包出口清单，前几讲已搬过同 sha |
| idx=7 | 模型包的 `__init__.py` 导出 | 否 | 同上，属包结构整理 |
| idx=8 | `account.py` 模型（含 `UserMixin`） | 否 | 数据库表那一讲已整份搬运，本篇改 prose 指路 |
| idx=10 | `pip install -r requirements.txt` 与启动命令 | 否 | 安装与启动命令，属脚手架，不构成技术内容 |

所以正文只有一块代码。不是素材缺代码，而是这一讲的代码大头都在别的讲次里有更合适的归宿：`AccountService` 的密码登录在接口实现讲，`account.py` 在建表讲，`app.py` 的构造在依赖注入讲。硬把这些搬过来，只会让相邻几篇重复同一份文件。

## 代码

中间件的骨架，逐字取自账本。

```python
from dataclasses import dataclass
from flask import Request
from injector import inject

@inject
@dataclass
class MiddleWare:
    jwt_service: JwtService
    account_service: AccountService

    def request_loader(self, request: Request) -> Optional[Account]:
        if request.blueprint == "llmops":
            auth_header = request.headers.get("Authorization")
            if not auth_header:
                raise UnauthorizedException("该接口需要授权才能访问，请登录后尝试")
            if " " not in auth_header:
                raise UnauthorizedException("该接口需要授权")
            else:
                return None
```

这个片段的上下文是这样：

```text
llmops-api/
├── app/
│   └── http/
│       └── app.py                  # 构造 Http 时传入 login_manager 与 middleware
├── internal/
│   ├── core/
│   │   └── module.py               # binder.bind(LoginManager, to=login_manager)
│   ├── extension/
│   │   ├── database_extension.py   # db
│   │   ├── jwt_extension.py        # jwt_service
│   │   └── login_extension.py      # login_manager
│   ├── middleware/
│   │   └── middleware.py           # MiddleWare.request_loader
│   ├── model/
│   │   └── account.py              # class Account(UserMixin, db.Model)
│   ├── service/
│   │   └── account_service.py      # get_account
│   └── server/
│       └── http.py                 # init_app 与 request_loader 注册
```

`middleware.py` 这个文件名和类名 `MiddleWare` 的拼写在账本里是 `MiddleWare`，官方文档与常见写法是 `Middleware`，这里按账本逐字保留，实际命名以项目仓库为准。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `flask_login` | `LoginManager()` | 无参构造，实例通常放在 extension 模块里 | `LoginManager` 实例 |
| `flask_login` | `LoginManager.init_app(app)` | 传入 Flask 应用实例，必须在设置回调之后调用 | `None` |
| `flask_login` | `LoginManager.request_loader(fn)` | 也可用属性赋值 `login_manager.request_loader = fn`；`fn(request)` | 被注册的函数 |
| `flask_login` | `login_required(fn)` | 装饰器，包在路由装饰器内层 | 包装后的视图函数 |
| `flask_login` | `current_user` | 请求上下文内的代理对象 | 账号实例或匿名用户 |
| `flask_login` | `UserMixin` | 混入类，需放在模型基类第一位置 | 提供四个成员 |
| `flask` | `request.headers.get(name)` | 大小写不敏感 | 字符串或 `None` |
| `flask` | `request.blueprint` | 当前请求命中的蓝图名 | 字符串或 `None` |
| `injector` | `@inject` | 必须放在 `@dataclass` 外层 | 装饰后的类 |
| `injector` | `binder.bind(cls, to=instance)` | 绑到实例时容器内为单例 | `None` |

## Demo 示例

这一讲的验证不靠单元测试，靠在 Postman 里发两次请求对照。步骤按顺序做。

| 步骤 | 操作 | 预期结果 |
|---|---|---|
| 一 | 启动服务，命令行执行 `python app/http/app.py` | 无异常栈，端口监听正常 |
| 二 | 调用知识库分页列表接口，不带 `Authorization` 头 | 401，提示该接口需要授权才能访问 |
| 三 | 同一个接口，带 `Authorization: Bearer abc` | 401，令牌解析失败 |
| 四 | 调用未挂 `@login_required` 的详情接口 | 200，正常返回 |
| 五 | 在账号表插入一条记录并签一个真令牌，重试第二步 | 200，`current_user` 有值 |

第四步是对照组。它的意义在于证明 401 不是全局中间件拦下来的，而是只有挂了装饰器的接口才生效。如果所有接口都 401，那就不是鉴权生效，是中间件写错导致每个请求都在抛异常。

第三步会走到令牌解析失败，返回的依然是未授权的统一提示。第五步需要先有账号数据，课程演示时账号表为空，所以任何令牌都查不到人，这一现象在正文已经解释过，不是代码问题。

整个流程里最值得留意的是第一到第二步之间的「无报错」。扩展接线错误往往不在启动时暴露，而是第一个需要登录的请求进来才炸，因为 `request_loader` 是懒加载的，注册的时候不校验签名与返回类型。

## 面试可能被问到的问题

**Flask-Login 不是给 session 用的吗，为什么 API 项目也能用？**

它内部并不绑定 session，只依赖两个可替换的钩子：有 session 时用 `user_loader`，没有时用 `request_loader`。API 项目没有 session，注册 `request_loader` 之后，扩展把「从请求里认出用户」这一步完全交给业务代码，其余能力（`current_user`、`login_required`、未授权回调）照常可用。所以它提供的是一套认证流程的骨架，令牌怎么解析由你决定。

**`request_loader` 和 `user_loader` 同时注册时，谁先生效？**

Flask-Login 的判断顺序是先看请求里有没有 session 中的用户 id。有就走 `user_loader`，没有才尝试 `request_loader`。两者都返回 `None` 时，`current_user` 是匿名用户，`is_authenticated` 为 `False`。所以一个同时支持浏览器与 API 的服务，可以两个都注册，互不冲突。

**中间件为什么写成类而不是函数？**

因为要拿注入的依赖。写成模块级函数只能 import 单例，等于放弃容器管理；写成类之后，`JWT` 服务与账号服务都通过类型注解声明，容器负责构造，`MiddleWare` 本身也成了可注入对象，将来加字段不影响调用方。

**`@inject` 和 `@dataclass` 的顺序为什么不能换？**

`@inject` 的职责是改写 `__init__`，让容器在实例化时按注解解析参数。它必须作用在最终的类上，也就是最外层。如果放在内层，`@dataclass` 会在它之后重新生成 `__init__`，注入逻辑被覆盖，容器拿到的是一个要求传参的普通构造器。

**为什么要先判断 `request.blueprint` 再取请求头？**

一个应用可能挂多个蓝图，各自鉴权策略不同。加载器只处理自己负责的蓝图，其余的返回 `None` 让给下一个加载器。不判断的话，别的蓝图的请求也会被拖进 JWT 解析，必然失败，还会掩盖真正的鉴权失败原因。

**`Authorization` 头里为什么必须校验空格？**

约定格式是 `Bearer <token>`，空格是 scheme 与凭证之间的分隔符。没有空格说明客户端拼错了格式，此时直接报格式错误比把整串当令牌去解析更准确，能省掉一次无意义的签名计算，也让错误提示指向真正的问题。

**只判断有没有空格，不判断前缀行不行？**

不行。`Authorization` 还可能携带 `Basic`、`Digest` 等方案，前缀不对却仍去当 JWT 解析，会返回「令牌无效」，把「认证方式用错」误报成「凭证过期」。校验前缀之后错误提示才指向正确方向。

**为什么用 `split(" ", 1)` 而不是 `split(" ")`？**

`split(" ")` 会把所有空格都切开，令牌里如果出现空格（某些客户端会把令牌换行后再拼），切出来的段数就不止两段，解包会失败。限制最大切分次数为一次，保证后面那段是完整令牌。

**令牌解析成功之后，为什么还要查一次数据库？**

令牌只能证明「这个 id 是我们签发的」，不能证明「账号现在还存在、还能用」。账号可能被删、被禁用，或者昵称头像已经改了。查库这一步把凭证有效性与账号有效性合并检查，也保证业务代码拿到的是最新数据。

**查不到账号为什么返回 401 而不是 404？**

对调用方而言，凭证指向一个不存在的用户，处理方式与未登录完全一样，都得重新登录。返回 404 会泄露 id 是否存在，还给前端多一个分支。认证类错误通常统一成一句提示，不区分具体原因。

**`UserMixin` 为什么要放在基类列表的第一个位置？**

Python 的方法解析顺序从左到右，先找到的生效。混入类必须排在 `db.Model` 之前，它的 `get_id`、`is_authenticated` 才不会被基类同名成员覆盖。写在后面即使当下不冲突，语义上也错了，业务模型应当是子类。

**`get_id()` 和 `id` 有什么区别？**

`UserMixin.get_id()` 返回 `str(self.id)`，是给 session 存储与字符串比较用的；`id` 是模型字段，类型是 UUID 对象。查库过滤条件要用 UUID，别用字符串，类型不匹配在某些数据库驱动上不会报错，只会静默查不到。

**`current_user` 在 Celery 任务里能用吗？**

不能。它是依赖请求上下文的代理对象，后台任务里没有请求上下文，访问会抛异常。做法是在入队时把账号 id 作为参数传进任务，worker 里自己查库，把账号对象当普通数据用。

**`@login_required` 和 `@bp.route` 的先后顺序有讲究吗？**

有。`@bp.route` 必须在最内层、紧贴函数，`@login_required` 在外层。反过来写，Flask 拿到的函数已经被包装过，端点注册与 `__name__` 推导都可能出问题。这条规则对所有装饰器叠加都成立，不只是登录校验。

**这套中间件支持多个认证来源吗？**

支持，靠注册多个 `request_loader`。每个加载器认领自己的蓝图或路径前缀，认不出就返回 `None` 交给下一个。这也是为什么第一步要做蓝图判断：它是多来源共存时的分流依据。

## 参考文档

- [Flask-Login 官方文档](https://flask-login.readthedocs.io/en/latest/)：`request_loader`、`login_required`、`UserMixin` 的完整接口与示例
- [Flask 请求对象 API](https://flask.palletsprojects.com/en/stable/api/#flask.Request)：`request.headers` 与 `request.blueprint` 的取值规则
- [Injector 官方文档](https://injector.readthedocs.io/en/latest/)：`@inject` 的用法与 `binder.bind` 的绑定语义

## 总结

本篇围绕 Flask-Login 的集成与登录中间件的编写，要点如下。

- **钩子替换而非框架替换**：Flask-Login 的认证流程与存储介质解耦，把 `user_loader` 换成 `request_loader`，就能从 session 模型迁移到令牌模型，`current_user` 与 `login_required` 的用法完全不变。
- **四处接线缺一不可**：扩展实例、`Http` 构造参数、容器绑定、`init_app`，这四步与接 `db`、`migrate` 同构，漏掉容器绑定会在启动时抛「无法解析依赖」，漏掉 `init_app` 则回调注册不生效。
- **中间件用类承载依赖**：依赖以字段声明，`@inject` 在外层、`@dataclass` 在内层，构造由容器完成，调用方只看到 `request_loader(request)` 一个入口。
- **五个步骤逐层收窄**：判蓝图划清职责边界，取头确认有没有凭证，查空格与 scheme 挡掉格式错误，解析令牌取出身份，查库确认账号仍然有效。
- **错误提示要指向真实原因**：格式错、令牌错、账号不存在三种失败都归到 401，但日志与提示文案要能区分，否则线上排障只能靠猜。
- **模型侧补混入类**：`UserMixin` 放在基类第一位，四个成员即刻可用；`get_id` 返回字符串，查库要用 UUID 字段本身，两者不能混用。
- **代码只搬一块是有意的**：本讲账本里其余八块分属依赖注入、建表、接口实现等讲次，重复搬运只会造成同一文件在相邻篇目里反复出现，正文改用 prose 指路。

相关度：100%。是否需要继续：否。代码是否可运行：否。
