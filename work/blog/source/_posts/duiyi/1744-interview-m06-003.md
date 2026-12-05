---
disableNunjucks: true
title: "cookie"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# cookie
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 42 分钟 ｜ **篇目**：1744 / 2037


# Cookie 详解（面试全面版）

Cookie 与登录关系最大，但不止于登录。从一个问题出发：服务器提供"添加管理员"接口，只有登录过的管理员才有权限——**服务器怎么知道请求的人有权限？**

## 为什么需要 Cookie：HTTP 无状态

HTTP 协议是**无状态**的——请求和响应完成后连接就断开，服务器不记得上一次请求的人是谁（银行取钱："我刚才来过"——"我不记得，请重新提供账号密码"）。每次请求都附带账号密码？太麻烦。

**方案：认证不认人**。登录成功后，服务器不只告诉你"成功"，还要发给你一个**证件**（会员卡）。浏览器把证件存进"卡包"，之后每次请求把**对应的证件**带给服务器——服务器不知道你是谁，但知道这证是我发的，所以你有权限。

**这个"卡包"的要求**：能存多张不同网站的证件、能**自动出示**（访问谁就带谁的证）、能正确区分（不能把肯德基的证发给麦当劳）、能管理有效期。localStorage 做不到自动附带（H5 才有，且要手写代码）；**cookie 全部满足**——它就是一个卡包，里面每张卡片叫一个 cookie。

## 每个 cookie 的信息

- **键值对（核心）**：key=value；
- **domain（域）**：这个 cookie 属于哪个网站（肯德基的会员卡只能肯德基用）；
- **path（路径）**：同一公司不同部门发不同的证——同域下不同路径权限不同；
- **secure**：是否仅限 HTTPS 传输；
- **expires（过期时间）**：证件有效期。

## 附带规则（面试高频）

浏览器请求时，从卡包里翻出**同时满足以下条件**的 cookie 附带到请求头：

1. **未过期**；
2. **域匹配**：cookie 的域是 `.baidu.com`（前面带点=通配主域）→ www.baidu.com、tieba.baidu.com 等主域和子域都能匹配；cookie 的域是 `www.baidu.com`（具体子域）→ 只有该子域能匹配（前边可加，不能改主域部分）；**cookie 不在乎端口**；
3. **路径匹配**：path 是基路径 `/` → 任何路径都匹配；
4. **secure 匹配**：设置了 secure 的 cookie 只有 HTTPS 请求才附带。

**怎么附带？** 请求头加一个 **Cookie 字段**，多个键值对用**分号**分隔：`Cookie: a=1; b=2; c=3`（不是 & 符号！）。服务器拿到后怎么处理是后端的事。

**安全提醒**：cookie 里包含重要身份信息，**千万不要泄露**——别人拿到你的 cookie 存进他的浏览器，就能用你的身份做任何事。

## Cookie 的两种来源

**1. 服务器响应**：响应头加 **Set-Cookie** 字段（多个 cookie 就多个 Set-Cookie）：

```
Set-Cookie: token=加密串; path=/; max-age=3600; httpOnly
```

- **path 不写**：默认当前请求的路径；**domain 不写**：默认当前请求的域（最多设到主域，不可能给你设成别的公司的域）；
- **expires**（绝对，GMT 格式字符串）与 **max-age**（相对秒数）二选一；**都不写 = 会话结束（浏览器关闭）时过期**；
- **secure**：带上即只随 HTTPS 发送；
- **httpOnly**：**只能用于传输，不允许客户端 JS 读取**（网络安全常用）。

**2. 客户端自己设置**：`document.cookie = 'a=1; max-age=3600'`——赋值一次加一个，格式与 Set-Cookie 一致；不写 domain/path 就用当前页面的。**读取**：`document.cookie` 返回当前域下所有可读 cookie 的字符串（格式同请求头，分号分隔），自己 split/正则解析。**删除**：同名同域同 path 再赋值一次，**max-age=-1**（上一秒过期 = 立即失效），浏览器自动移除。**修改/删除的细节**：**域和 path 必须与原 cookie 一致**——不同域可以有同名 key（肯德基和麦当劳都有 token），同域不同 path 也可以同名（/news 和 /blogs 各有 token），**无法仅通过 key 唯一定位一个 cookie**。

## 登录流程串起来

浏览器带账号密码请求登录 → 服务器验证成功 → **Set-Cookie: token=加密串**（JWT 等，加密由服务端处理）→ 浏览器自动记录 → 后续请求自动附带 → 服务器验证编号确实是自己发的 → 认为已登录。

## 面试出题方式

1. **给一批 cookie（键值/域/path/httpOnly 全告诉你）+ 一个网址，问哪些会被附带**——按四条附带规则逐条匹配；
2. **为什么需要 cookie**——HTTP 无状态，需要"证件"机制；
3. **cookie 与 session 的区别**——单独一节讲。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，本篇，来详细的说一下这个 cookie ，可能时间稍微有点长。 但是通过本篇，可以对 cookie 这个东西呢有一个非常全面的认识，将来遇到任何的 cookie 的面试题，都不会有任何问题了。 ，说清楚这个 cookie 的话，首先从一个问题出发吧。 实际上， cookie 跟的很多时候跟的登录是。
有极大的关系的，但是它不一定只限于登录这个场景，一些别的场景呢也可以使用它。 它到底是一个什么东西？ 来先看一个问题。 比方说服务器呢提供了一个接口，你请求一个地址，然后，比方说是POST请求，就可以添加一个管理员。
但是不是任何人都有权利做做这个事儿？ 比方说，你是一个普通的用户，你不可能去添加淘宝的管理员？ 不可能去添加一个京东的管理员。 那么服务器它是如何知道请求这个接口的人是有这个权利的？
那么，比方说的常见的场景就是，只有登录过的管理员才能去添加别的管理员。 那问题来了，客户端就是浏览器跟服务器之间传输的时候使用的是 ATP 协议，而这个 ATP 协议，它是没有状态的。 什么叫没有状态？ 就是说这个服务器，它不知道你这一次过来请求的人。
就是上一次请求的人，他不知道的，就好比说你到银行里边去办一办业务，你跟银行说，我取点钱，银行问你要账号密码，你说不用，我刚刚才来过。 银行说，我忘了，我不知道你刚刚才来过，我怎么能确定你刚刚才来过？ 所以你还是得给我重新给我账号密码。 那么下面一张图，就可以很容易说说清楚这个问题。
比方说这个浏览器，它把这个账号密码呢负载给服务器登录，然后服务器告诉他，你登录成功了，你这一次OK了。
然后客户端走了，离开了
过了一会儿，客户端又跑过来说：“我要添加一个管理员。 ”这个服务器就懵了：“你是谁？ 你有没有这个权利？ ”，你说我刚刚才登录成功的服务器我不知道，因为 HTTP 协议是无状态的，它一旦完成请求和响应之后，这个连接就被断开了，给它断开掉了。
而连接一断开，服务器又不知道之前来过那个人到底是谁了。 因此，你后边再请求的时候，服务器就不知道你这个客户端是之前请求登录成功那个客户端吗？ 不知道了，这就是无状态。 那么这个时候咋办？
你不可能说我要去做这些操作的时候，我每一次都要附带账号密码。 那这样子行不行？ 理论上是可以的。 那这样子是不是太麻烦了？
每一次都要附带一个账号密码，你做任何操作都要去重新登录账号密码一次，这太麻烦了。 所以说这个时候就要想办法了。 那具体怎么办？ 于是，服务器可以想出这么一个办法。
其实这个办法，平时你做一些项目的时候也遇到过？ ，看一下怎么做的。 怎么办？ 当你在登录成功之后，服务器，他知道你登录成功了。
这个时候，他不不但要告诉你登录成功了，同时要给你一个证件，给你一个证儿，相当于是在银行里边办事儿的时候认证。 不认人？ 你去办一些业务的时候，是不是要带很多的证儿？ 包括你去注册一些商家的会员？
一些会员卡，你只要只需要提供卡号就行了。 他不知道你这个人是谁，但是，他知道这个卡是真的，是我发出来的，所以他会把一个证儿呢发给这个客户端。 那么这个客户端，要想一些办法把这个证儿保存下来，比方说保存到自己的卡包里边。 将来的这个客户端浏览器再去请求服务器的时候，他会把这个卡包里边的证儿。
给服务器带过去，服务器一看你要添加一个管理员，但是，这个时候，我不知道你是谁，但是你有一个字儿，这个字儿，只是肯定是由之前服务器发给你的，因此，他就知道了，你是有这个权利的，因为你有字儿，所以说他这个管理员就可以添加了。 他是用这么一种模式，认证不认人。 那么这个时候，就涉及到另外一个问题：客户端这边用什么东西来保存这个字儿？ ，可以非常容易想到，我用学过的 local storage？
但是，我跟说的一个问题就是，以前是没有这个东西的。 local storage ，也是 HTML5 才带过来的。 在 HTML5 这个版本之前是没有这个东西的。 所以你到了 H5 之后，你确确实可以使用 local storage，完全不考虑 cookie 的问题，你可以完成。
但是，不可避免的，你将来去到公司里边去做一些项目的时候，那些网站，可能还是用以前的一些方式来去处理的。 因此，cookie还是要学习的。 那么以前在没有 local storage 的时候，用什么客户端这边用什么东西来保存这个证件，就是一个问题。 那么他就要求客户端那边要类似于有有一个卡包的东西来装这个证件，因为浏览器你想一想，一天下来得访问多少个网站，每个网站它都有可能给你发证儿？
而且这个证儿，它不一定是登录成功过后才给你发，它有可能一些别的证儿，比方说你有没有？ 察觉到有些网站，它第一次进去的时候有一些教程？ 有一些像像特特别像一些移动端的网页，它会有一些教程教你怎么去用。 那么它后来就不显示了，只有第一次进去就显才显示，后来就不显示了，那是为什么？
它就有有一种方式，就是服务器它第发现你来请求我的网页的时候，我给你一个教程，同时给你一个证儿，表示你这个这一次，你就已经学习过教程了。 那么将来？ 你在访问服务器的时候，你把那个证儿给带过去，服务器一看，你之前学习过这个教程了，那我就不用再给你发这个教程了？ 就这么一个方式，还有很多类似的方式，都可以。
它也就是说，这个卡包，它不一定是保存登录状态，它有可能是一些别的一些临时状态。 那么就要求这个卡包，它要能够存放多个出入证儿，它不是一个，因为不同的有很多网站，每个网站。 它有都有自己的出入证儿，而且，它还要能够自动的出示出入证儿。 比方说，客户端在访问百度的时候，它会把百度给我颁颁发的证件一起发给百度的服务器，能够自动的把对应的出入证附带过去。
这个是能够 store 一起完成不了的？ ，它能够 store 一起的发送的话，必须要手动写写代码。
然后，还要能够正确的出示出入证儿
比方说，客客户端去访问那个肯德基的网站之后，有一个出入证儿。
然后去访问麦当劳的时候，他不能把肯德基的数字发给麦当劳
然后管理出入证的有效期，每个证件呢它是有有效期的啊
比方你登录成功之后有这么一个证件，但是，将来呢过了一也过了一周？ 平时登录时是不是保保持登录状态七天？ 七天过后，你这个证就失效了，要从卡包里边把它移除掉，它就有类似于这么一些问题要需要管理。 那么能够满足以上所有要求的，那就是Q P。
你看，local storage还不能满足所有的要求，但cookie有cookie的好处，local storage呢有local storage的好处。 cookie的好，然后下面看吧。 cookie类似于它一个卡包，专门用于存放各种输入证，并且呢还有自己的一套自动的机制来管理这些证件。 那么卡包里边的每一张卡片，就称为一个cookie这是先先从感性的方式。
去简单的认识一下，这 cookie 它到底是一个什么东西？ 就是一个卡片儿其实可以在网站上看，可以给观察一下。 你可以看到这个百度的网站，这里点这儿，这里有一个 cookie，你看百度给发了五十八个 cookie，说明百度给颁发了五十八个出入证儿。 当然，不同的你那边呢可能又不太一样啊找找到这里，你看这里边就有很多的 cookie。
其实你从这里可以看出，cookie 里边的每个 cookie 的信息就是一个简单的键值对。 这是属性名、属性值？ 键、键值一个键的键值对，它给你颁发了很多。 当然你要问我这些 cookie 是干嘛用的，那我不知道，你要去问百度。
总之，给你颁发了很多证件。
然后将来在请求百度的时候，他会把这些证件给带过去
OK，这就是关于 cookie 的一个感性认识接下来来详细来说每个 cookie，就是每一张卡片里边有什么样的一个信息。
## 首先最重要的就是它一个键值对，键，比方说呃身份证号、编号，就是它的键的名字
value呢就键的值，比方说一个身份证号就是这么一长串。 当然，这是举个例子。 你看这里边，这里的cookie每个cookie它都是一个键值对，键值，这里键值这是关于这个cookie它里边核心的一种键值对。
然后，其除了键值对之外，其实它还包含一些别的东西，比方说这个domain表示域，它啥意思？
说这个cookie它是属于哪一个网站的？ 那么这个东西有什么用？ 比方说你在肯德基里边去注册个会员，那么肯德基会给你发一个证？ 那个证上面他肯定给你写上这是肯德基的那个会员卡。
那么这个会员卡是不是只能肯德基用？ 别的公司里是用不了的？ 那么这个就相当于是域。 这个域是什么意思？
比方说这里访问百度，看，看这个 cookie，这里边 cookie 你会发现它的域是不是这个东西？ 这个就表示，我这是百度的 com。 你这个你这个证件呢是，是在百度点com下面是有效的。 将来你去请求这样的一个网站的时候，他会把这个cookie给带过去，就这么个意思。
它表示这个cookie是属于哪一个网站的。 那么看这边的cookie，那么它是属于这个域的？ ，一会儿会详细说。
然后，path路径表示因为域有了这个域呢还不够，还要可以详细的规定一下这个cookie是属于哪个网站的哪个机路径
这又是啥意思？ 就好比说，不同的公一同一家公司，它可能会为不同的部门颁发不同的出入证儿。 你以后到公司里上上班？ 你那个员工卡上边儿不就是有不同一个部门编号吗？
都是同一个公司，你的域是一样的，但是，是不同的部门，那你可能你的权限是不一样的。 你能进这个房间，有些部门能能进那个房间，就这么个意思。 那么在这里，就表现为它的路径。 ，比方说这个 cookie 的路径呢是斜杠 news，就表示呢 cookie 是属于这个路径的。
先简单认识一下，可以在这里的先看一下。 干脆我在这里截个图得了。 你看下边是一个路径，它路径呢是根路径。 看一下有没有别的？
有没有别的？ 好像没有别的，没有别的。 我现在还没有访问这个其他地址，好像还没看到别的都是路径。
然后，还有两个，一个是 secure secure
它表示是否用于安全传输这个玩意？ 先暂时放一放，一会儿来解释。
然后还有一个就是 expire 过期时间
说每个证件它都有一个时间限制？ 在什么时间内是有效的？ 比方说你看这个 cookie，再换一个吧。 看这里是个到期时间？
它表示，是星期二，然，创建时间是去年的十二月二十二号，到期时间呢是今年的。 ，二零二一年的十二月二十二号星期三下午，它一个到期时间叫 expire这就是 cookie 里边所包含的所有信息了，就这么一些信息那么这个东西现在卡包里边假设啊就已经有了这些卡片了。 先不着急去搞清楚这个卡片哪来的，怎么来的。 先说这么一个问题：有了这些卡片之后，不是说你要请求服务器的时候，它要能够自动的把卡片出示给服务器吗？
那么它是怎么出事的？ 先把这个问题说清楚。 当浏览器向服务器发一个请求的时候，它就会从自己的卡包里边翻一翻，找到那些符合条件的卡片儿，把这些卡片呢会附带的捎给服务器。 那么哪些卡片儿会附带给服务器？
同时满足以下条件，注意，是同时满足以下条件的卡片儿，它会被附带到服务器。 第一个。 它没有过期。 比方说，现在这个 cookie 呢是二零二一年十二月二十二号，这个 cookie。
那假如说我目前的时间是二零二一年十月二十三号，是不是这个 cookie 已经过期了？ 那过期了，它不会被发到服务器说必须前提条件是没有过期，这个好理解吧下一个 cookie 中的域啊和这一次请求的域是匹配的，这是啥意思？ 每个 cookie 不就是一个卡片吗？ 卡片里边不是要记录这是哪家公司的吗？
那么这里就是一个域，那么就是域。 你看这，是每个 cookie 都有一个域，就这个东西。 他要找到匹配的域，就是你这一次请求，比方你请求这个网站，这个 cookie 要不要带过去？ 那么他要看这个 cookie 的域跟这个网站是不是匹配的，这样就可以避免我把这我把那个肯德基的 cookie 发送给了麦当劳的网站，他要避免这个问题。
那你肯德基的cookie你只能发送给肯德基那么这个域是它是怎么来进行匹配的？ 它是看这么几点：cookie里边的域，如果是比方说是这样的一个域，那么它可以匹匹配的请求域是这是主域名？ 主域，那么它可以匹配的匹配的是主域，还有子域，就前面加了什么三w，加了一些blogs，加了一些这些东西，它都可以匹配。 那么这些都是匹配的。
比方说下面分析这个cookie。 它的域是什么？ 百度点 com？ ，它这里显示的前面一个点儿，表示前面是通配的。
这是啥意思？ 如果说是这样的一个域的话，你访问三 w 点百度点 com 这个 cookie 它会发过去。
然后比方说下一个，下一个好像都是一样的啊
这就是这种情况，就是如果说前面访问的是三 w 点百度点 com 可以发过去，访问六十？ 百度点 com 也可以发过去，就这么个意思，这是这种情况。 如果说你的 cookie 里边的域不是这样的一个域，是一个子域。 就前面有什么三W啊这些东西，那么这些cookie呢要不要发？
那比方说看这儿，这个cookie，这个cookie，我访问三W点百度点com的时候，会不会把这个cookie也发过去？ 它就不会，因为匹配不上。 你访问这个子域，那么你只能这个子域能发访问这个子域的时候能发过去。 那比方说，那如果说那你这样访问？
比方说A B C，你访问这个地址，假设有啊MB D点百度点com。 如果说你访问这个地址，那可以没问题？ 那前边你可以加，但是，你不能改这一坨，懂我的意思吧？ 就是它前边可以随便加，好，这是这么个意思。
这是匹配域，域必须要匹配，匹不匹配的域，cookie是不会发过去的cookie这一块呢是不在乎端口的，端口号无所谓，只要域匹配就行这是关于域的匹配，就是第一没有过期，第二域要匹配，第三路径要匹配。 那么路径，就相当于是你哪个部门儿？ 那么这个路径匹配的时候是怎么匹配的？ Cookie里边记录的是基路径，基础路径，不叫做基路径，叫base，把它或者叫base path。
比方说，Cookie里边记录的路径是这个一个斜杠，那么随便什么路径它都可以匹配。 比方说这样子可以匹配没问题，这样子可以匹配没问题，这样子。 没问题，都没有问题，都可以发过去。 所以看一下百度这里的cookie，然后这边，表示它的路径就是一个基路径？
那么也就说，你这里访问任何一个后续的路径，它都可以把这个cookie发过去这是三个条件了啊：没有过期，域要匹配，路径要匹配，然后还要验证它的安全传输。 有些cookie，它的设置是设置为secure为true，那么在这里，哪里可以看得到？ 有，如果说你设置了这些，会都没有设置。 有些不给它设置了，它设置的是安全，下面会有个安全。
你看看这，这里没有设置。 看看这，那这里没设置了。 ，如果说它设置了这个 secure 为 true 的话，那么你请求的时候必须是 HTTPS 协议，否则的话它是不会发这个 cookie 的，懂我意思吧？ 因为知道 HTTPS 协议呢是安全传输。
这一块呢是有单独的一节课，去的这就是关于这个 cookie 里边，首先 cookie 里边包含哪些东西？ 第二，浏览器请求服务器的时候会自动的附带 cookie，那么它会哪些 cookie 会被附带过去？ 这是它的匹配原则那么接下来继续来聊。 假设这些 cookie 呢有有好几个 cookie 都匹配了，匹配了这些条件了，那么浏览器在请求的时候会把它自动加入到请求中。
它怎么加入的？ 就是非常简单。 它怎么加入的？ 当你在请求网页的时候，它会把 cookie 附带到请求头里边。
怎么覆盖的呢来看一下。
## 首先讲讲它逻辑覆盖的就覆盖的时候，它非常简单，在请求头里边增加一个字段叫做 cookie
那么比方说有哪些 cookie 要覆盖附带的时候？ 它就会把键值对全部给它传过去。 比方说有三个 cookie a b c。 a等于一，b等于二，c等于三，这三个cookie都是满足条件的，都没有过期，域也匹配，路径也匹配，安全，安全规则也匹配，那么它就附带这样的附带的a等于一，b等于二，c等于三，是不是有点像地址栏参数？
它就这样子给它带过去了。 那么服务器那边是不是可以拿到这个cookie？ 那么至于服务器拿到这个cookie过后干？ 那就是后端程序要做的事儿，跟你没关系了来看一下，百度。
刚才说百度里边不是有很多cookie吗？ 这cookie很多都满足规则？ ，它预也匹配，它过期时间也匹配，啊都没有问题，你看这些都没有问题。 其实能够显示到这儿的都没有过期，过期的话就会被这在这里就会被移除掉那么这些？
当要请求这个百度的时候，它就会发过去来试一下，刷新一下看一下请求百度这个网页。 看，request是不是有个cookie？ ，是不是太多很多？ ，百度搞了很多 cookie 出来！
你要说这些 cookie 有什么用，我不知道。 ，那是他们服务器程序写出来的啊那看是不是键值对？ 这个键值，我刚刚写错了，不是 and 符号，不好意思，不是 and 符号，应该是什么？ 应该是分号，是用分号分割，记错了你看键值，好，第一个 cookie，第二个键值。
第三个键值，那么这些信息就会附带发给服务器那么也可以想象得到，那如果说要做登录的话，是不是很简单？ 那我只要记录一个 cookie ，登录成功过后，我有个 cookie，那记来记录什么？ 记录我的，比方说我的用户 ID ，比方说这是用 user ID，然后等于一个啥，记录下来。 那我以后每次请求服务器的时候，是不是就会都会把这个 cookie 啊带到带给服务器？
都会带给他那么这是关于这个 cookie，它如何是被发送的？ 那么这里有一点，要知道，cookie 里边呢是包含了重要的身份信息的。 别看它是保存在浏览器端，所以千万不要把你的 cookie 泄露给别人。 比方说你登录成功过后，你的 cookie 就标识了你的身份，因为浏览服务器它也不知道你这你的到底是谁，它只知道你有没有带这个 cookie 过去，带过去了，它一验证，OK，那么它就认为你具有这样的权限。
一旦你把 cookie 分享过去了，那么别人只要把你分享的 cookie 发保存到他自己的浏览器卡包，那就不得了。 那他就可以用你的身份去做任何事情这是关于这个 cookie 啊第二个下面这个问题来了，哪来的？ 你说了半天这个 cookie 我知道，它有这么一些信息可以发，可以自动附带到浏览服务器。 那么它哪来的？
它的来源有两种。 第一种来源，是由服务器响应的，就是你登录成功之后，比方说你登录成功之后，服务器就会把这个 cookie，这个出证就是个 cookie，发到客户端，发给你。 这是它第一个来源。 第二个来源，是你自己添加进去了，就是服务器服务器压根就没给你，然后你再自己在这边通过某种方式加到卡包，就自己做了一张卡放进去了？
这两种方式都可以。 那么是一个看，首先是服务器响应。 服务器是怎么来响应 cookie 的？ 也很简单，它只需要在响应头里边加上这么一些东西就行了。
响应的就是头这里边字段名叫 set cookie 设置 cookie，后面就是第一个 cookie 设置。 如果说你要加多个 cookie 的话，就是两个 cookie，三个 cookie来看一下，其实百度你访问百度首页的时候，百度就给加了很多 cookie下面分析百度首页，它给在响应的时候，你看我这现在没有登录？ 它有些 cookie 它不是说只有登录的时候才用 cookie ，别的地有的时候别的。 信息，也可能用cookie来记录一下。
他给发了三个cookie，你看第一个cookie，set cookie，第二个cookie，第三个cookie他通过这种方式来发的。 那么这个每一个cookie里面不是有很多信息吗？ 你每个cookie里面不是有键值域什么这乱七八糟的玩意儿？ 那么他是怎么把这些信息告诉你的？
也很简单，每一个cookie这里的写法，有一个完整的写法，键等于值分号。 这个 cookie 的路径是什么？ 这个 cookie 的键、cookie 的值、cookie 的路径、cookie 的域、cookie 的过期时间，这是相对过期时间，这是绝对过期时间，两个设置一个就行了。 是否是必须要安全传输？
是不是对应 cookie 里边的那这些信息？ 还有个 ATP only，我一会儿再说啊一个看，键和值就没有什么问题了吧？ 很简单，就是 cookie 的本质就是个键对，所以说，你要把键和值写好，然后？ ，路径是什么？
你可以去设置。 如果说你这里不设置，后边都是可都是可选的，都是可以不用写的。 如果说你路径不设置，就兼职必须要写路径，可以不写。 路径不设置的话，那么他会用什么路径？
他会默认用你当前网页的路径，就当当前请求的路径？ 比方说你请求的是三w点百度点com，请求这个地址。 ，服务器给你发送的 cookie 里边也，你看这里给你写的 cookie 里边有路径？ 如果说它这里没有给你写路径，那么路径也就是默认是根路径，因为你访问的就是根路径？
那如果说你访问别的路径？ ，我访问一些别的路径吧，我看一下能不能找不到得到别的路径。 ，我找个百度快照。 ，不对，它域都不一样了。
那比方就请求这个域吧，这个域后边是不是还有很长段路径？ ，不。 还有一个斜杠 c？ 是一个斜杠 c 这样的一个路径。
那么如果说这个服务器给你发的 cookie 它没有设置路径的话，那么它的路径就是斜杠 c。 总之，它路径不写的话，就是默认是当前的路径，就是当前你请求的路径。 第二是域，这一块呢是设置 cookie 的域，讲过了？ 不再赘述了。
那么这个域，如果说你不设置，它就默认为你当前请求的域。 比方说，你请求这个地址，你请求这个地址，它的域没有设置，那么这个域，它就默认是三w点儿百度点儿com。 来试一下，b d s v r t m，你看它没有设置domain？ 它没有设置域，下面分析这个cookie是不是这个域，你在这里边找肯定能找到？
b d s v r t m是不是就这个域三w点儿百度点儿com？ 就这么个意思，你看这个 cookie b d home 等于一，那么这个 cookie 的域是什么？ 看一下 b d home 是不是也是三 w 点百度点 com？
然后再看下边儿， h p s p s s i d，那么它的域是点儿百度点 com，那么就应该在上边儿，在哪里？
p s，呦，在哪儿？ h。 p s p s s i d，你看它这个cookie的域，就是点儿百度点儿com，因为它这里给你设置了这个域？ 其实这里的设置域，它是也是有限制的。
你可以最多设置到主域，比方你想访问三w三w点百度点儿com，那么它给你发的cookie，最多能设置到主域，就是你访问百你访问肯德基的时候，它不可能把域给你设置成麦当劳，它是这是做不到的。 你比方说你这里换成淘宝点儿com，那肯定不行了，它就不认了总之，他就把这些 cookie 通过这些每一个 cookie 的信息发给浏览器。 比方说，那么这个场景，就是在将来在服务器开发的时候，一般是后端人员处理。 当你登录成功之后，他就会给你一个出给你一个证件，就是 cookie。
那么这个 cookie ，他就会把域、 path 、过期时间那些东西全给你设置好，发给浏览器，从通过响应头给浏览器，然后还有啥？ 还有就是 expire 和 max age。 这两个，一个是 expire，这两个呢其实都是设置过期时间的。 expire呢表示绝对过期时间，那么它使用的是格林威治时间，就是 GMT 的是标准时间命名，就这种方式来命来写一个字符串，通过这种方式来设置过期时间，那么它就会在绝对的时间进行过期。
还有另另一种是叫做相对过期时间，就 max age，那么这个东西，你设置为。 max-age，比方说你设置为max-age为一千，这里为什么换行了？ 等一下啊max-age，如果说你设置max-age为一千，那么什么意思？ 就告诉浏览器你在添加cookie的时候，把用当前时间加上一千秒来作为它的过期时间，就是相对的，一个是绝对的，一个是相对的那么这两个东西，一般只设置一个。
如果说你既没有设置 expire，也没有设置 max age，这两个都没有设置，那么表示 cookie 它没有过期时间。 没有过期时间是什么时候过期？ 表示会话结束后过期。 那么什么叫会话结束过期？
就是你把那个浏览器一关，它就过期了。 ，就是会话过期，你没有关这个浏览器，它就一直没过期。 ，有些 cookie ，你看。 这两个 cookie 都是没有设置过期时间的？
那么说明这两个 cookie ，它都是绘画时过期。 下面分析， BD home，来看一下 BD home 吧。 你看下面的过期时间，绘画结束时过期有些 cookie 的设置，过期时间，我看一下这里好像没有，应该是我之前在登录的时候，登录的时候有些 cookie 设置了过期时间，这个应该是记录的是用户的 ID ，百。 百度ID，应该是，应该是我这也是只能猜这些东西，只有服务器那边才认识。
你看这里就是记录了过期时间这是 expire 和 max age，另外一个 secure，这个 secure ，你只要带上就行了。 如果说服务器给你响应了一个 secure，就表示这个 cookie 呢只能是必须是什么，必须是那个安 ATPS，下一次 ATPS 请求的时候，这个 cookie 才能附带过去，否则的话不会附带过去。 还有一个是 ATP Only，这个是什么东西？ 在这儿，这个表示这个 Cookie ，它只能用于传输。
如果说设置了这个值，这个 Cookie 它不允许在客户端通过 JS 来获取，啥意思？ 就是刚才说了，这个 Cookie 的设置其是不是只能有有两种方式，一种是服务器响应，一种是客户端自行设置。 客户端自行设置的话，就可以使用 JS 来控制。 就是在浏览器端运行一段 JS 代码，在这一端运行一段 JS 代码来管理这个 Cookie，可以读，也可以加，也可以删，也可以写。
但是，如果说你服务器响应的 Cookie 它设置了 HTTP only 的话，那么这个 Cookie 它只能用于传输，没划拉去，只能用传输。 你 JS 是没有权利去设置的。 这个属性，其实在一些网络安全的时候，的安考虑到网络安全的时候，还是比较常见的。 APP only那么下面来举一个例子，比方说客户端通过 POST 请求去请求一个登录的地址，并且，我现在要登录了，然后，给他一个账号和密码。
服务器那边验证了，登录成功了。 于是，服务器在响应的时候就会加入以下内容，就在这个时候，就在这个时候，会加入一个 Cookie。 比方说这里，set cookie token 给你一个就是令牌，这个令牌呢相当于是个证件，证件相当于是里边一个编号。 这个编号呢一般来说啊是加加密过后的，可以服务端那这是都是服务端处理的，给你加密好的，你都不用去管那个到底是怎么加密的，你都不用去管总之呢给你一一串东西，其实你做以前登录的时候，你可以看到？
你保存 local storage 里边那个东西是不是也是经过加密过后的？ 总之，它去加密过后，给你发过来了，然后呢告诉你 pass 等于斜杠 max age 等于三千六，http only，啥意思呢你现在的登录成功了，我给你发一个证件，证件里边有个编号，你把浏览器你去把它记录一下，浏览器会自动记录的，你不用管。
然后给你一个 pass，表示，你将来去请求基路径或者是这个基路径后续的路径都会把这个 cookie 带过来
这个 cookie 的过期时间呢是。 当前时间的三千六百秒之后，也相当于是一个小时过后过期。 而且这个 cookie ，你在客户端是不能直接访问的，不能用 js 来控制，只能用于传输就把这个响应头给带过来了。 带过来之后，浏览器它就会自动的把这个 cookie 呢加入到自己的卡包里边，它就会记录一下，我这里有个键 cookie 值是这个，domain 是这个，path 是这个，然后过期时间它就会算出来，你这个相对日期三千六百毫秒三千六百秒。
然后当前日期去加上三千六百秒，那么比方说，假设当前日期是零四月十七号，下午五点五十五分，加上三千六过后，就变成了十六点，十八点五十五分
然后，它不适用于安全的，不是用安呃，就是你任何 HTTP 请求和 HTTPS 请求都可以发过去
HTTP only 表示只能用于传输，不允许 JS 来获取这个 Cookie。 浏览器就会把这个 Cookie 记录到缓存里边。 于是你将来这个同一个浏览器。 你要去做一些别的事儿，比方说访问同样的一个网站，我要去增加一个管理员。
那么这个时候，浏览器去匹配，这个域是匹配的，path也是匹配的，过期时间还没有过期，这些都是OK的。 于是它就会把这个cookie啊直接带到请求头里边。 请求头，你看，这边，你看，它就会把这个cookie直接带到请求头里边，发给服务器。 ，服务器那边一看，你把这个 cookie 发给我了。
服务器那边只要通过一段程序一判断，你有这个 cookie，我一验证这个编号，确实是我发的？ 我是加密过后了，你也做不了假。 ，那么这确实是我颁发的，因此，服务器就认为你有权限，可以去增加一个管理员，可以操作这就是 cookie 的逻辑那么剩下还剩下最后一个问题就是什么？ 如何删除 cookie ？
删除 cookie 有种最狠的方式就是在这儿。 你直接给它干掉了，百度UI D，这个应该是我登录的ID吧？ 我试一下，我现在登录了，然后，我把这个库给删删掉，移出掉，多多个移出掉，多多移出几个，好完成。
然后，这里再刷新，它还是认为我是登录的，那说明那个玩意儿就全部删，？
这库品全部删完了。
然后在现在看，是不是就没有登录了？
因为这个时候再去请求，我一个证件都没有发给服务器，服务器那边就懵了。 你肯定是一个新的人过来？ 肯定是没有登录的。 你不然的话怎么会没有证件？
我之前颁发的证件一个都没有过带过来，那他认为你没有登录这就是这一块儿。 那么怎么来删除cookie？ 除了用刚才这种方式，但是普通用户可不能去指望他用这种方式删除cookie，其实非常简单。 第一个就是让它时间自动到期，到期过后浏览器自动给它干掉了。
如果说你要没有到期之前你就想删除cookie的话，其实也很简单，你就再给它发一次这个cookie。 比方说服务器想让突然，你做了，比方说你修改了账号，你修改了密码，这个时候你之前登录过的，但是你修改了密码，我希望你重新登录一次，我怎么办？ 我就让把你的cookie给干掉，那cookie干掉是不是就相当于没有登录了？ 那怎么给你干掉了？
服务器给你响应这么一个，你修改密码之后就给你响应这么一个，响应头就 set cookie，键保持一样。 比方你跟登录相关的 cookie 的键是 token，假设是这个，那么键保持一致，值的话无所谓。 关其他的其他的域啊这些 path 要跟之前的 cookie 匹配。 比方之前的 cookie 它是这个域，你要写这个域； 之前的 path 是这个地址，你要写这个地址。
关键在这儿，给它加一个 max age 等于负一。 max h 等于负一，你知道这个是相对时间？ 相当于是不是在过去的一秒，就是上一秒过期？ 上一秒过期，浏览器一看，那你啥意思？
你让我在上一秒过期，那我只能过期，马上过期了？ ，就这么个意思。 给他发一个同样的名称的 cookie 过去，把之前的 cookie 它覆盖掉。 这一覆盖，因为它的上一秒过期，那么这个 cookie 立即失效了，那浏览器就会自动删除，这里呢有一个小的细节要注意，就是 cookie 里边，无论是修改还是删除，都要注意 cookie 的域和路径，一定要跟之前那个要打算删除和打算修改那个 cookie 修改是一样的，你重新改个值就行了。
一定要保证跟这个域和 path 跟之前那个 cookie 是一样的，因为它可能会存在不同的域，比方说你肯德基里边有个 token，麦当劳里边也有个 token，它会不同的域里边可能会有相同的 key 值，都没问题的。 ，那么 path 也是一样。 都是肯德基，但是，新闻这一部分的 cookie，比方说你这里写个 news 这部分有个 token ，还有个 blogs 有个 token，那么它们也可以同名的，同时存在的。 因此，无法仅通过 key 来确定是哪一个头 cookie这是关于如何设置 cookie。
## 最后总结，哦对，还有一个，客户端设置 cookie 没讲
刚才说了，服务器响应的时候，可以在消息头里边、响应头里边去设置 cookie。 那么除此之外？ 客户端里边也可以添加 cookie 的，也可以加的。 ，比方说吧，我关键是我百度不知道哪一个是跟登录相关的 cookie，我不知道。
我再试一下吧。 ，他要放验证码，我现在还不好登录了。 那我用我的账号登录吧。 ，我的操！
我又忘了。 那这样吧，那这样吧，用我的网站吧。 ，账号是OK。 这里边我用了我的Cookie不多，我就用了三个，就是这一个我把这个。
哦呦，我这个能不能暴露？ 算了，我还是不想用这个。 ，cookie如果要暴露了，有些大部分是好的，但有些我怕出问题。 算了，不暴露了，就说这个没意思。
我在客户端也可以加加cookie，本来想给你演示一下，我在那边等把cookie删了过后，我用客户端用JS把cookie加上。 那它仍然是可以保持登录状态的。 那么其实就是把个值加进去就行了。 那客户端怎么加？
其实也很简单，你要加一个 cookie 的话，就给它赋值就行了。 document 叫 cookie，给它直接赋值，赋值一次就加一次。 那么赋什么值？ 你之前服务器响应那个 set cookie 是怎么写法，这里就怎么写法。
举个例子，比方说我去百度吧，现在我给百度里边加个 cookie。
 Documents. So, why don't you not expose cookies? You expose cookies, and then people just one line of code. For example, you expose your Baidu cookie, people just one line of code. If people know which cookie is related to the user's login status, then even if they don't know, they can try one by one. Then add the cookie, just add the value of the cookie you exposed. For example, write a equals one. Press Enter again. Let's see if there is a cookie here. 是不是多多了一个a等于一把这些全部移除掉，因为我这些访问又全部重来了如果说我当然这个a等于一，加这个cookie呢是没有写，其他都是保持默认的，就是它没有写域，没有写那个path，因此它就跟当前的网页是一样的。
 当前的网页是这个域，它就是这个域。
当前的网页的路径是这个，那么就是这个。 那么过期时间没有写，它就是会话结束？ 跟之前是一样的。 那如果说你要去设置过期时间怎么办？
document cookie，比如a等于再来一个b等于二，然后，max age 等于三千六，一回事。 来看一下，重新打开一下，你发现这个b了，这个b，它的过期时间是不是一个小时之后？ 下午三点过期，三点三十三过期，看到没？ 当然，你还同样的方式，你可以去设置。
来设置一下。 cookie，把 a 的值改一下，改成三，然后给加上一个 secure再看，a 的值等于三了。 ，它这里没有写，它这里没有写，上面又给自动加了。 ，没有写，它其实这里是有一个那个就是安全的，它只有 HTTPS 请求的时候才会发送。
在这儿？ 为何发送仅限同一网站的安全连接？ 就这个？ 你看B就不是仅限同一网站的连接，它可以不用安全连接，不用HTTPS，就是它区别然后的话，也除了可以设置cookie，比方说我要删除cookie怎么办？
一样的，比方说我要删除A，那我给A重新赋个值，赋的值无所谓，随便赋什么值都可以，当然我最好就完全可以不写。 max A，给它赋值为一个负一。 你看这样子一搞，cookie，是不是没了？ 没那种了？
你现在还能看得到？ 这里没那种了，你现在还能看得到？ 一会儿我只要一刷新页面，它就没了。 等我刷新页面，再去看那个A，还能看得到吗？
是没了，只有个B了这是如何来设通过JS设置cookie？ 那么如何来？ ，读取cookie？ 你读这个属性就完事儿了。
cookie，他会把目前能读到的cookie，它不是所有的，能读到的全部读给你，不能读的他就不会给你的。 比方说你在这个网站上你要去读那个，你在肯德基的网站你要去读麦当劳的cookie，那肯定是读不到。 你只有跑到麦当劳的网站里边打开控制台，你才能读到麦麦当劳的cookie，这么个意思。 他会把你现在能读到的什么样能读到的，就是你下下一次请求这个地址，它能够把 cookie 发送过去的，那么这些 cookie 它全部给你，那么给你的是一个字符串，那么这个字符串的格式跟请求头里边的格式是一样的。
你要去读读的话，你可以自己去分割字符串？ 自己去处理，或者用正则表达式去切割都可以。 ，有一些网上有一些第三方库，还专门来通过 JS 来读这个东西的。 OK，这就是关于这个 cookie 如何设置，如何发送。
它的整个过程最后来总结一下。 在登录场，通常把 Cookie 用于登录场景。 浏览器，请求登录的整个登录的流程是：浏览器发送请求到服务器，附带账号密码。 服务器，验证账号密码正确，如果不正确的话就不说了。
如果说正确的话，那么它就会在 Cookie 里边带一个证件。 一般来说，会给你一个加密的认证信息。 那么带带到底带什么证件？ 可以是 JWT ，这个 JWT ？
是以之前做登录的时候，在项目里面做登录的时候都是用的它。 关于这个东西又是啥？ 有需要单独开一节课来解释客户端收到这个 cookie 之后，浏览器会自动记记录下来。 那么后续请求的时候，浏览器会把自动的把这个 cookie 附带过去。
那么服务器一看，你有这个 cookie，说明呢你之前肯定登录过了。 你没有登录，它肯定没有这个 cookie。 登录成功了才有这个 cookie？ 而且，你能够发过来，那我那边再验证一下是不是 OK 的，一切 OK，那我那就没问题了。
OK。 这就是整个的 cookie 它的作用与流程。 那么这一块它会怎么来出面试题？ 它的面试题它出法是非常灵活的。
它通常会这样子问你：就是我告诉你我现在有哪些 cookie，每个 cookie 的键值是啥，域是啥，派是啥，这些东西这些属性有没有？ 有没有 HTTP only only？ ，就是之前附带的时候给你设置 cookie 的时候有没有带这个东西？ 他把每一个 cookie 全部告诉你，问你现在去访问某一个网站，他把网址给你。
请问哪些 cookie 会被附带过去？ ，还会用这种方式来考你。 那么这里就全要用这边的逻辑去匹配。 那么你要哪些网站能够访问这个地址的时候，哪些 cookie 能发送过去？
要去看这个，看这个条件，就这些条件是否满足这是它的第一种考法。 ，第二种考法，就是问你，就是因为一些基本逻辑了，就是为什么需要 cookie？ 为什么？ 因为 HTTP 协议无状态。
没有状态，他就不知道你每一个请求的这一次请求的客户端到底是谁，所以他需要有一个东西能够保存，相当于是证件的证件的这么一个逻辑，他需要有个东西来保存这个证件。 ，其他还能问cookie这一块还能问的，那么就是cookie跟C型的区别了。 那个C型东西又需要单独的去开一节课，大概就这样子这是关于这个cookie，就应该全部讲完了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
          <input type="file" id="fileUploader" style="display: none" />
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>

    <script>
      const doms = {
        username: document.querySelector('#username'),
        password: document.querySelector('#password'),
        btnUpload: document.querySelector('#btnupload'),
        fileUploader: document.querySelector('#fileUploader'),
        submit: document.querySelector('.submit'),
        avatar: document.querySelector('#avatar'),
      };

      doms.btnUpload.onclick = function () {
        doms.fileUploader.click();
      };
      doms.fileUploader.onchange = async function () {
        // 一般先会在这里对文件进行验证
        // console.log(doms.fileUploader.files);

        // 上传文件
        const formData = new FormData();
        formData.append('file', doms.fileUploader.files[0]); // 添加一个键值对

        const resp = await fetch('http://localhost:8000/api/upload', {
          method: 'POST',
          body: formData,
        }).then((resp) => resp.json());
        doms.avatar.src = resp.data;
      };

      doms.submit.onclick = async function () {
        const resp = await fetch('http://localhost:8000/api/user/reg', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            username: doms.username.value,
            password: doms.password.value,
            avatar: doms.avatar.src,
          }),
        }).then((resp) => resp.json());
        console.log(resp);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/示例服务器/uploader.js`**

```javascript
const express = require('express');
const router = express.Router();
const file = require('./file');
const config = {
  fieldName: 'file',
  port: require('./config').port,
};
const multer = require('multer');
const storage = multer.memoryStorage();

const upload = multer({
  storage,
}).single(config.fieldName);

router.post('/', upload, async (req, res) => {
  if (!req.body.chunkId) {
    res.send({
      code: 403,
      msg: '请携带分片编号',
      data: null,
    });
    return;
  }
  if (!req.body.fileId) {
    res.send({
      code: 403,
      msg: '请携带文件编号',
      data: null,
    });
    return;
  }
  try {
    const needs = await file.handleChunk(
      req.body.chunkId,
      req.body.fileId,
      req.file.buffer
    );
    res.send({
      code: 0,
      msg: '',
      data: needs,
    });
  } catch (err) {
    res.send({
      code: 403,
      msg: err.message,
      data: null,
    });
  }
});

router.post('/handshake', async (req, res) => {
  if (!req.body.fileId) {
    res.send({
      code: 403,
      msg: '请携带文件编号',
      data: null,
    });
    return;
  }
  if (!req.body.ext) {
    res.send({
      code: 403,
      msg: '请携带文件后缀，例如 .mp4',
      data: null,
    });
    return;
  }
  if (!req.body.chunkIds) {
    res.send({
      code: 403,
      msg: '请按顺序设置文件的分片编号数组',
      data: null,
    });
    return;
  }
  const result = await file.getFileInfo(req.body.fileId, req.body.ext);
  if (result === true) {
    // 不用上传了
    res.send({
      code: 0,
      msg: '',
      data: `${req.protocol}://${req.hostname}:${config.port}/upload/${req.body.fileId}${req.body.ext}`,
    });
    return;
  }
  if (result) {
    // 已经有文件了
    res.send({
      code: 0,
      msg: '',
      data: result.needs,
    });
    return;
  }

  const info = await file.createFileInfo(
    req.body.fileId,
    req.body.ext,
    req.body.chunkIds
  );
  res.send({
    code: 0,
    msg: '',
    data: info.needs,
  });
});

module.exports = router;
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/后端服务器/upload-handler.js`**

```javascript
const express = require('express');
const router = express.Router();
const path = require('path');
const config = {
  fieldName: 'file',
  sizeLimit: 1 * 1024 * 1024,
  extends: ['.jpg', '.jpeg', '.gif', '.png', '.bmp', '.webp'],
  saveDir: path.resolve(__dirname, './public/upload'),
  createFilename(ext) {
    if (!ext.startsWith('.')) {
      ext = '.' + ext;
    }
    const rad = Math.random().toString(36).substr(2);
    const time = new Date().getTime().toString(36);
    return rad + time + ext;
  },
};

const multer = require('multer');
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, config.saveDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, config.createFilename(ext));
  },
});
class ExtendNameError extends Error {}
const upload = multer({
  storage,
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname);
    if (config.extends.includes(ext)) {
      cb(null, true);
    } else {
      cb(new ExtendNameError('无效的文件类型'));
    }
  },
  limits: {
    fileSize: config.sizeLimit,
  },
}).single(config.fieldName);

router.post('/', (req, res) => {
  upload(req, res, function (err) {
    if (err) {
      let msg;
      switch (err.message) {
        case 'File too large':
          msg = '文件大小超过了限制';
          break;
        case 'Unexpected field':
          msg = `无法找到${fieldName}字段`;
          break;
      }
      if (err instanceof ExtendNameError) {
        msg = err.message;
      }
      res.send({
        code: 403,
        msg,
        data: null,
      });
    } else {
      res.send({
        code: 0,
        msg: '',
        data: `${req.protocol}://${req.hostname}:${
          require('./config').port
        }/upload/${req.file.filename}`,
      });
    }
  });
});

module.exports = router;
```

**`frontend-interview-network-master/frontend-interview-network-master/10. 跨域-JSONP/示例服务器/index.js`**

```javascript
const express = require('express');

const app = express();
const path = '/api/user';
const users = [
  { name: 'monica', age: 17, sex: 'female' },
  { name: '姬成', age: 27, sex: 'male' },
  { name: '邓旭明', age: 37, sex: 'male' },
];
app.get(path, (req, res) => {
  res.setHeader('content-type', 'text/javascript');
  res.send(`callback(${JSON.stringify(users)})`);
});

const port = 8000;
app.listen(port, () => {
  console.log(`server listen on ${port}`);
  console.log(`request for users: http://localhost:${port}${path}`);
});
```

## 相关资料

- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[常见请求方法](/2026/12/05/duiyi/1743-interview-m06-002/) ｜ 下一篇：[cookie和storage](/2026/12/05/duiyi/1745-interview-m06-004/) ➡️ ｜ 返回模块 ｜ 所属合集
