# 深入前端: 服务端开发-CookieSession与JWT三种会话

## 纲要

登录态怎么存，是前后端协作里绕不开的问题。Cookie、Session、JWT 三种方案被反复拿来比较，但很多答案停留在「一个在前端、一个在后端、一个无状态」的口号，讲不清状态到底存在哪、请求头里带的是什么、服务端怎么认出你是谁。本文用一条判据贯穿全文：会话状态放在哪一端，以及每次请求靠什么把它带回来。

真实出现的内容包括 express-session 中间件、secret 签名密钥、cookie 的 secure 参数、req.session 读写、connect.sid 这一会话标识、响应头的 set cookie 与请求头的携带过程、cookie-session 的处理函数、跨域时的 credentials、以及 JWT、access token、双 token 与 OAuth 这些认证方式的名称。代码里的项目名与命令名一律通用化，不写入任何品牌词。

全文分六层。第一层从一次真实请求看会话标识如何在前后端往返。第二层讲 Cookie 本体：写、读、带回去的三个动作。第三层讲 Session：服务端状态、会话标识与 express-session 的配置。第四层讲 JWT 与双 token 的定位。第五层给三种方案的对照表与选型判据，并展开三个工程坑点。最后用三道标准答案题收尾。

需要先说明边界。本文对 Cookie 与 Session 有完整的中间件代码与抓包过程，对 JWT 则只讲到它是登录态持久化相关方案、与 Cookie 一起作为身份认证基础，并列出 token 认证、双 token、单点登录与 OAuth 等方向，不展开签名校验的代码。因此 JWT 部分只讲定位、状态归属与取舍，不虚构签名算法实现细节。

## 问题背景：一次请求里会话标识怎么往返

浏览器抓包能把整条链路看清，这段现场是理解会话的最佳入口。流程是这样的：浏览器请求 user 接口，服务端在响应里写下一个 cookie，浏览器保存下来；下一次发请求时，请求头自动带上这串内容，服务端据此认出当前会话。

抓包里能看到几个关键现象。响应头出现 set cookie，这是服务端把会话标识写给浏览器；请求头携带了 connect.sid，这是浏览器把会话标识带回服务端；在服务端用 req.session 可以取到会话对象，并能往里写用户名一类的字段；写入之后再次请求，打印出来就能看到之前写进去的值。

这套往返机制解决的是 HTTP 无状态的问题。HTTP 本身不记得上一次请求是谁发的，会话方案就是在每次请求上附加一个可识别的标记，让服务端把这一串请求串成同一个人的操作序列。三种方案的差别，就在于这个标记里装了什么、状态放在哪。

还有一个容易忽略的细节：cookie 的配置里有 secure 参数，设为 true 时必须在 HTTPS 且带证书的环境下才行，本地演示时为了跑通设为 false。这个参数直接决定会话标识会不会在明文连接上传输，是安全配置里最常被忽略的一条。

会话 Cookie 其实有三道防线，secure 只挡住其中一段：它管传输，防明文链路上被窃听；`httpOnly` 管读取，让页面脚本拿不到这个 Cookie，挡住 XSS 直接偷走会话标识；`SameSite` 管发送，限制跨站请求是否自动带上它，挡住 CSRF 借用户身份发请求。三者缺一段就有一个对应的洞——只配 secure，XSS 照样能把标识读走；配了 httpOnly 却没有 SameSite，第三方站点的一个表单提交照样能带上 Cookie。跨域带凭证时还有个硬约束：`SameSite=None` 必须同时配 `Secure`，否则浏览器会直接丢掉这个 Cookie。

## Cookie：写、读与自动带回

Cookie 是浏览器提供的一种存储机制，由服务端通过响应头写入，浏览器按域与路径保存，之后匹配到范围的请求会自动带上。常见有两种处理中间件：cookie parser 用来处理普通 Cookie，cookie-session 用来把会话信息放进 Cookie。

普通 Cookie 的最小闭环有三个动作。第一，服务端写：res.cookie 设置一个键值对。第二，服务端读：req.cookies 取出浏览器带回来的值。第三，浏览器带：不需要前端代码干预，只要域、路径与安全属性匹配，请求头就会自动携带。

Cookie 的关键属性出现过两处。secure 决定仅在 HTTPS 下传输；本地调试设为 false，实际生产应设为 true。还有 secret 这个签名密钥，会话里常用的说法是「一定要加盐」，但准确说它是 HMAC 签名密钥：服务端对 Cookie 内容签名，收到后重新算一遍对不上就拒收，作用是不让内容被随意篡改。salt 只参与哈希、不参与校验，密钥参与校验，这两个概念在评审里要分清。

把状态放进 Cookie 有一个直接后果：浏览器每次请求都要把内容带给服务端，所以 Cookie 不能太大，也不该放敏感信息。这就是 cookie-session 这条路线的前提，会话数据放在客户端，服务端只负责验证与解析。

看一段最小用法。片段，省略 app 初始化。

```javascript
app.use(cookieParser());

app.get('/user', (req, res) => {
  const visited = req.cookies.visited;
  res.cookie('visited', '1');
  res.json({ visited });
});
```

这段代码体现了写与读的对称：req.cookies 读，res.cookie 写。前端不需要做任何事，下一次请求浏览器自动把 visited 带回来。抓包里看到的那串内容，本质就是这个机制。

## Session：服务端状态加会话标识

Session 把状态留在服务端，只把一个标识交给浏览器。服务端最常用的是 express-session 中间件，它在安装与配置上有几个必须讲清的字段。

secret 是签名密钥，用来对会话标识做 HMAC 签名，防止伪造。口语里常说「加盐」，但机制是签名：密钥参与校验，不是哈希里那种只混入、不验证的 salt。saveUninitialized 与 resave 是 express-session 的两个常见配置，演示时给了明确的取值；前者决定是否把未初始化的会话写回存储，后者决定会话未被修改时是否也重新保存。把这两个字段配错，会出现每次请求都生成新会话、或者存储被大量空会话挤满的问题。

cookie 对象里的 secure 参数与前面一致，生产环境要用 HTTPS；同一个对象里还能设 httpOnly 与 sameSite，前者挡脚本读取，后者挡跨站携带，express-session 默认给的 httpOnly 就是 true，不要顺手关掉。会话标识最终以 connect.sid 这样的名字出现在请求头里，服务端拿到它，查到对应的 session 对象，挂到 req.session 上，业务代码就能读写。

完整链路是这样的：在响应时给 req.session 写一个字段，下一次请求打印 req.session 就能看到这个值；浏览器请求头里带的是 connect.sid，不是会话内容本身。这两句话是区别 Session 与 Cookie 方案的关键：Session 的方案里，浏览器只拿标识，内容在服务端。

看一段配置示例。片段，省略 app 初始化。

```javascript
import session from 'express-session';

app.use(
  session({
    name: 'connect.sid',
    secret: 'a-random-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false },
  })
);

app.get('/user', (req, res) => {
  req.session.username = 'demo-user';
  res.json({ username: req.session.username });
});
```

这里的 req.session.username 就是读写会话的真实形态：会话对象挂在请求上，像普通对象一样赋值和读取。生产环境把 secure 改为 true，并配合 HTTPS 使用。

## JWT：把状态放进令牌本身

JWT 的定位要先说清楚：它跟登录相关，与用户登录态信息的持久化有关，身份认证可以基于 cookie 或 JWT 来做。常见的认证方案还包括 token 认证、双 token、单点登录，以及基于 OAuth 协议的第三方认证。

JWT 的核心思路是把会话状态放进令牌里交给客户端保存，服务端每次请求只需验证令牌，不必查会话存储。这与 Session 形成鲜明对照：Session 是「标识在客户端、状态在服务端」，JWT 是「状态跟着令牌走、服务端无状态」。

无状态带来的好处是水平扩展方便。多台服务实例不需要共享会话存储，任何一台拿到令牌都能验证。代价是令牌一旦签发就很难主动失效，因为服务端不保留状态；要退出登录或强制下线，就得靠短过期时间加刷新机制。access token 与双 token，正是应对这类问题的常见设计方向。

还有一个现实约束：令牌放在哪。放 Cookie 里可以借助浏览器的自动携带，以及 httpOnly、SameSite 这些属性，但要处理跨域时的 credentials 配置——跨域时允许携带 token 的 cookie 方式需要指定 credentials。放本地存储则由前端代码管理，注入风险与过期管理都要自己处理，而且 httpOnly 那道防线就没了。这里只讲定位与取舍，不编造签名校验代码。

## 三种方案的对照

把状态位置、携带方式、失效能力与适用场景列成一张表，面试时按行讲即可。

| 维度 | Cookie | Session | JWT |
|---|---|---|---|
| 状态位置 | 客户端 | 服务端 | 令牌中，随客户端 |
| 每次请求带什么 | Cookie 内容 | 会话标识，如 connect.sid | 令牌 |
| 服务端是否存状态 | 不存 | 存 | 不存 |
| 主动失效 | 无，清本机只影响本机；轮换签名密钥可批量失效 | 删服务端会话 | 困难，靠短过期与刷新 |
| 水平扩展 | 容易 | 需共享会话存储 | 容易 |
| 本文的落点 | res.cookie 与 req.cookies | express-session 与 req.session | access token 与双 token |

一句话判据：要服务端能随时踢人下线，选 Session；要无状态易扩展，选 JWT；只是保存少量非敏感偏好，用 Cookie 就够。

三种方案的失效面不一样，这比「谁更安全」这类空话说得清。Cookie 路线里服务端手里只有一串签名过的数据，想让某一串提前作废，只有两条路：轮换签名密钥，让所有旧签名一起失效；或者等它自己过期。客户端「删 Cookie」只是本机清空，换个浏览器、或者把旧值重放回来照样能用，那不叫失效，这也是原先把「改 Cookie」写成主动失效的错处。Session 路线里删掉服务端那条记录，下一次请求带着 connect.sid 也查不到东西，即时生效，这是三种方案里唯一能「随时踢人」的。JWT 路线里令牌自带有效期，服务端不存记录，签出去就收不回来，要做强制下线，只能把过期时间压短，配一个刷新令牌在服务端留一条可吊销的记录，或者在令牌里带一个用户维度的版本号，校验时比对版本与有效期。

这三种失效面又都建立在同一层之上：承载凭证的 Cookie 自身要过 secure、httpOnly、SameSite 三道关。失效面决定「多久内旧凭证还有效」，三道防线决定「凭证会不会被别人拿走」，两件事不能互相替代——Session 能秒删会话，但标识一旦被 XSS 读走并重放，在删除之前它照样有效。

还要补一条取舍的边界。Session 的扩展成本不是必然的，是否要共享会话存储取决于部署形态：单实例部署时本地存储足够，多实例才需要集中存储。JWT 的无状态也不是免费的，令牌里放了太多信息会让请求变大，且敏感信息不该放进去。任何方案都要落到具体约束上，不能只背口号。

## 处理链路示意

下面这张图把 Session 方案的完整往返画出来，重点看标识与状态分离的结构，以及 JWT 方案里状态随令牌走的对比。

```mermaid
flowchart TD
    A[浏览器首次请求] --> B[服务端创建会话并设置 secret 签名]
    B --> C[响应头 set cookie 写入 connect.sid]
    C --> D[浏览器保存 cookie]
    D --> E[后续请求自动携带 connect.sid]
    E --> F[服务端按标识找到 session 对象]
    F --> G[业务代码读写 req.session]
    H[JWT 方案] --> I[服务端签发带状态的令牌]
    I --> J[客户端保存并每次携带]
    J --> K[服务端验证令牌而不查会话存储]
```

## 三个高频坑点与边界

第一个坑是 secure 配错导致本地或线上不通。现状是本地把 secure 设为 true 后 Cookie 写不进去，或线上用 false 导致标识明文传输。原因是 secure 决定仅在 HTTPS 下传输。解法是本地调试设 false、生产设 true 并强制 HTTPS，用环境变量区分，不把调试值带上线。跨域场景还要连带检查 SameSite：设成 None 就必须同时有 Secure，否则浏览器直接丢弃。

第二个坑是会话存储被空会话挤满。现状是每次请求都生成一个新的 session，存储很快膨胀。原因是 saveUninitialized 与 resave 配置不当。解法是显式设置 saveUninitialized 为 false、resave 为 false，让未初始化与未修改的会话不落盘。

第三个坑是跨域场景忘记带凭证。现状是前端请求能发出去，但 Cookie 始终没带到服务端，登录态丢失。原因是跨域请求默认不携带凭证。解法是在跨域配置里允许携带 token 的 cookie 方式，并指定 credentials；服务端同时设置合适的响应头，两端必须配合。

还有一个边界值得写清：Cookie 的 secret 签名与 JWT 的令牌签名是两回事。前者保护的是 Cookie 里的会话标识不被篡改，后者保护的是令牌内容本身；两者失效手段也不同，前者能靠轮换密钥批量作废，后者只能靠过期与吊销名单。把它们混为一谈，会在方案评审里说不清安全边界在哪。

## API 速览

下表是本文出现的标识符与配置项。

| 标识符 | 语义 |
|---|---|
| cookie parser | 处理普通 Cookie 的中间件 |
| cookie-session | 把会话信息放进 Cookie 的处理方式 |
| express-session | 服务端会话中间件 |
| secret | 签名密钥（HMAC），参与会话标识的签名与校验 |
| resave | 未修改的会话是否重新保存 |
| saveUninitialized | 未初始化的会话是否写入存储 |
| secure | Cookie 是否仅在 HTTPS 下传输 |
| httpOnly | Cookie 是否禁止页面脚本读取 |
| sameSite | Cookie 是否随跨站请求发送 |
| req.session | 请求上挂载的会话对象 |
| req.cookies | 请求里携带的 Cookie 集合 |
| res.cookie | 响应里写入 Cookie 的方法 |
| connect.sid | 会话标识在请求头里的名字 |
| set cookie | 响应头里写 Cookie 的字段 |
| credentials | 跨域时允许携带凭证的配置 |
| access token | 令牌认证中的访问令牌 |
| OAuth | 第三方认证协议 |

## Demo 简单示例

下面用一段完整可启动的代码把 Cookie 与 Session 的读写放在同一个服务里，观察响应头与请求头的变化。启动后访问 `/user` 即可。

```javascript
import express from 'express';
import cookieParser from 'cookie-parser';
import session from 'express-session';

const app = express();

app.use(cookieParser());

app.use(
  session({
    name: 'connect.sid',
    secret: 'a-random-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false },
  })
);

app.get('/user', (req, res) => {
  const theme = req.cookies.theme;
  req.session.username = 'demo-user';
  res.cookie('theme', 'light');
  res.json({
    theme,
    username: req.session.username,
  });
});

app.listen(3000, () => console.log('http://localhost:3000/user'));
```

这段代码的观察点有四个。第一，req.cookies.theme 读到的是浏览器上次带回来的普通 Cookie。第二，req.session.username 读写的是服务端会话对象。第三，res.cookie 会在响应头里写下一个 set cookie。第四，express-session 会自动把 connect.sid 写进 Cookie，浏览器下次请求自动带上，服务端据此还原 req.session。

把 secure 改成 true 并用 HTTPS 访问，可以在抓包里看到 Cookie 的安全属性变化；把 saveUninitialized 改成 true，会看到存储里出现大量空会话。这两个开关的效果，比任何文字解释都直观。

## 项目难点与解决方案

### 难点一：Cookie 写了但下次请求读不到

现状是 res.cookie 执行了，抓包也能看到响应头，但下一次请求 req.cookies 里没有值。常见原因是域、路径或 secure 与环境不匹配，也可能是跨域请求没带凭证，或者 SameSite 把跨站请求拦掉了。解法是先抓包确认响应头里确实有 set cookie，再看请求头有没有携带；跨域场景补上 credentials 配置与服务端响应头，本地调试确认 secure 取值，跨站场景确认 SameSite 与 Secure 的搭配。

### 难点二：会话存储膨胀

现状是服务跑一段时间后会话存储里堆满几乎无用的记录。原因是 saveUninitialized 与 resave 没配好，未初始化或未修改的会话也被保存。解法是两项都设为 false，并给会话设置合理的过期时间，让长期不访问的记录自动清理。

### 难点三：多实例部署登录态时有时无

现状是请求打到不同实例时登录态时有时无，单实例部署没有这个问题。原因是会话状态存在各自实例本地，实例之间不共享。解法是引入集中式会话存储让各实例读到同一份状态，或改用无状态的 JWT，让每台实例都能独立验证令牌。

## 面试考点精讲

### 题目1：Cookie、Session、JWT 的本质区别是什么？

**【标准答案】**
> 区别在于会话状态放在哪一端：Cookie 放客户端，Session 放服务端只把标识给客户端，JWT 把状态放进令牌交给客户端，服务端不存状态。

① **Cookie 的状态位置**：会话数据本身以键值对存在浏览器，服务端通过 res.cookie 写入，浏览器后续请求自动携带，服务端用 req.cookies 读取。它不依赖服务端存储，但内容会随每次请求传输，不适合放敏感信息或大量数据。

② **Session 的状态位置**：状态留在服务端，浏览器只拿一个会话标识，抓包里看到的是 connect.sid。服务端按标识找到 session 对象并挂到 req.session 上，业务代码像操作普通对象一样读写。主动失效简单，删掉服务端会话即可。

③ **JWT 的状态位置**：状态跟着令牌走，服务端每次只验证令牌，不查会话存储，因此天然适合多实例水平扩展。代价是签发后难以主动失效，要靠短过期时间与双 token 这类刷新机制补偿；它属于登录态持久化与 access token 这一类方案。

④ **选型要双向**：要服务端随时踢人下线选 Session，代价是要管理会话存储；要无状态易扩展选 JWT，代价是失效困难与令牌体积；只是保存少量非敏感偏好用 Cookie 就够。只背「JWT 更先进」而不讲代价，答案不完整。

**【机制串联】**
Cookie 是写 res.cookie 到浏览器 → 请求自动带回 → req.cookies 读；Session 是服务端建会话 → set cookie 写标识 → 请求带 connect.sid → req.session 读写；JWT 是签发令牌 → 客户端携带 → 服务端验证不查存储。

**【场景延伸】**
- 多实例部署且要水平扩展。答：选 JWT 无状态验证，或给 Session 引入集中式会话存储，两种方向都能解决实例间状态不一致。
- 后台管理系统要求管理员能强制下线某用户。答：选 Session，删除服务端会话即可立即生效，JWT 只能靠短过期加吊销名单逼近。

**【追问】**
- Session 方案里浏览器拿到的是会话内容吗？答：不是，只有会话标识，例如 connect.sid，内容在服务端。
- JWT 为什么说服务端无状态？答：因为验证令牌所需信息都在令牌里，服务端不必保存会话记录。

**【易错】** 把 Cookie 与 Session 说成同一个东西，忽略一个传内容、一个传标识，是这类题最常见的失分点。

### 题目2：express-session 的关键配置有哪些，配错会怎样？

**【标准答案】**
> 关键是 secret 签名密钥、resave 与 saveUninitialized 两个存储开关，以及 cookie 的 secure；配错会导致会话膨胀或 Cookie 无法传输。

① **secret 是签名密钥**：会话标识由它做 HMAC 签名，服务端收到后重新算一遍，对得上才认。口语里常说「加盐」，但 salt 不参与校验，参与校验的是这把密钥。缺少它或长期用一个弱值，会话标识就容易被伪造，等于把登录态直接交出去。

② **resave 与 saveUninitialized**：resave 控制未修改的会话是否重新保存，saveUninitialized 控制未初始化的会话是否写入存储。演示里给了明确取值，两者都设为 false，避免每次请求都生成新会话、也避免存储被空会话挤满。

③ **cookie 的 secure**：它决定 Cookie 是否仅在 HTTPS 下传输。演示时为了本地跑通设为 false；生产必须设为 true 并强制 HTTPS，否则会话标识会在明文连接上暴露。同一层还有 httpOnly 与 sameSite：前者挡住 XSS 读取，后者挡住 CSRF 借用，安全属性从来不是单独一项就够。

④ **name 与会话标识**：可以指定会话标识在 Cookie 里的名字，抓包里看到的是 connect.sid。服务端拿到标识后还原出 req.session，业务代码通过它读写状态。理解标识与状态分离，才能解释为什么 Cookie 很小而服务端能存很多。

**【机制串联】**
请求进入 → express-session 读取 Cookie 里的 connect.sid → 按标识找到会话对象 → 挂到 req.session → 响应时按配置决定是否写回 set cookie。

**【场景延伸】**
- 会话存储很快膨胀。答：检查 saveUninitialized 与 resave 是否为 false，并给会话设置过期时间。
- 本地登录态总是失效。答：检查 secure 是否被设成 true 而没有 HTTPS，以及 secret 是否每次启动都变化导致签名失效。

**【追问】**
- saveUninitialized 设成 true 会怎样？答：未初始化的会话也会被写入存储，产生大量空记录。
- secret 每次启动随机生成有什么后果？答：旧会话标识的签名校验失败，用户全部被迫重新登录。

**【易错】** 只记住 secret 一个字段，忽略两个存储开关与 secure 的作用，答不出配置错误对应的具体故障现象。

### 题目3：跨端与跨域场景下，Cookie 和 token 要怎么处理？

**【标准答案】**
> 跨域请求默认不携带凭证，用 Cookie 承载登录态要显式允许 credentials，用 token 则由客户端在请求里携带，服务端按约定校验。

① **凭证不会自动跨越源边界**：跨域时允许携带 token 的 cookie 方式需要指定 credentials。这说明同源下的自动携带在跨域里不再成立，前后端必须同时配合，前端声明携带凭证、服务端返回对应的响应头，缺一方都会导致登录态丢失。

② **Cookie 方案的处理**：用 Cookie 承载会话标识时，跨域要配置 credentials，并注意 secure、域与 SameSite 的设置。跨域带凭证意味着 `SameSite=None` 加 `Secure`，服务端仍按 connect.sid 还原 req.session，链路与同源一致，只是多了一层跨域约束。

③ **token 方案的处理**：access token 由客户端保存在合适的位置，每次请求按约定带上去，服务端验证令牌而不查会话存储。access token 与双 token 这类机制用来处理令牌过期与刷新。

④ **认证方式不止一种**：认证方式还包括单点登录、token 认证、cookie 认证、双 token 以及基于 OAuth 协议的第三方认证。它们解决的是不同规模的身份问题：单系统内选 Cookie 或 Session 或 JWT，跨系统用单点登录，接第三方用 OAuth。面试里能点出这个范围，说明不是只会一种方案。

**【机制串联】**
前端发起跨域请求 → 声明携带凭证或带上 token → 服务端校验 Cookie 标识或令牌 → 还原用户身份 → 返回业务数据。

**【场景延伸】**
- 前后端分离部署在不同域，用 Session 方案。答：配置 credentials 与服务端响应头，确保 connect.sid 能跨域携带，同时把 secure 设为 true、SameSite 设为 None 并配 Secure。
- 需要接入第三方登录。答：走 OAuth 协议，本系统只处理自己签发的令牌或会话。

**【追问】**
- 跨域时只改前端配置够吗？答：不够，服务端也要返回允许携带凭证的响应头，两端必须配合。
- 双 token 解决什么问题？答：用长效令牌换取短效 access token，缩短令牌暴露窗口，同时避免频繁重新登录。

**【易错】** 把跨域登录态丢失归因于后端接口错误，忽略凭证默认不跨源、需要 credentials 与响应头配合这条基本规则。

## 参考文档

- https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie
- https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials
- https://nodejs.org/api/http.html#http_class_http_incomingmessage
- https://expressjs.com/en/api.html#req.cookies
- https://expressjs.com/en/api.html#req.session
- https://jwt.io/introduction
- https://oauth.net/2/

## 总结

三种会话方案的判据是状态放在哪一端。Cookie 把内容放浏览器，靠 res.cookie 写、req.cookies 读、请求自动带回；Session 把状态留服务端，只把 connect.sid 这类标识交给浏览器，服务端用 express-session 的 secret 签名、resave 与 saveUninitialized 控制存储、secure 控制传输，业务通过 req.session 读写；JWT 把状态放进令牌交给客户端，服务端无状态验证，适合水平扩展，代价是主动失效困难，要靠短过期与双 token 补偿。失效面也各有边界：Cookie 只能靠轮换签名密钥或等过期，Session 能删记录即失效，JWT 只能压短有效期再加吊销名单。工程上最常见的三类故障分别是 secure 与环境不匹配、存储开关配错导致空会话膨胀、跨域请求没带凭证导致登录态丢失。先确定状态归属，再谈具体中间件，会话问题就不会停留在口号层面。
