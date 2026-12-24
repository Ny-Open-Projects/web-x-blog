---
title: "AI Agent全面进阶: LLMOps项目前端发布模块API与UI开发"
date: 2026-11-17 08:54:00
categories: [AI Agent全栈开发, Agent集成第三方社交媒体平台]
tags: [微信公众号, wechat-config, Flask, Vue3, Arco Design, 组合式函数, 状态派生, 前端发布模块]
---

# AI Agent全面进阶: LLMOps项目前端发布模块API与UI开发

上一讲把微信公众号的开发底座铺好了：消息协议、被动回复的五秒窗口、access_token 的两小时有效期，以及 wechatpy 的接入方式。本讲把视角切回平台自身，回答一个更具体的问题：用户在 LLMOps 平台上发布了一个 Agent 应用之后，如何把「这个应用要接到哪个公众号上」这件事管理起来。

本讲要交付的是一组读写的配置接口，加上发布配置页上对应的配置弹窗。后端负责把微信的三项凭据、应用自身的发布状态派生成一个统一的配置状态；前端负责采集凭据、展示状态、并且在打开弹窗前主动刷新一次数据。接口本身不复杂，复杂度全部藏在状态派生规则里。

一句话结论：配置状态不是前端传进来的，而是服务端根据「应用状态」和「凭据完整性」算出来的，前端只负责展示与提交凭据。

## 纲要

- 模块定位与调用链：从发布配置页到配置落库的完整路径
- 接口契约与字段口径：两个接口的路径、入参、返回与鉴权
- 分层职责：处理器、服务层、模型属性与路由注册
- 配置读取与状态派生：只读属性如何兜底创建与修正状态
- 更新配置的写入路径：权限校验、状态计算与落库
- 前端数据模型与服务层约定：类型定义与请求封装
- 组合式函数的封装：加载态、数据体与处理器的组织方式
- 发布配置页的组件结构：表格、标签、图标与弹窗的层级
- 模态框表单与交互闭环：打开、取消、保存三条路径
- 同项目依赖与页面级装配：应用域钩子与平台域钩子的协作
- 公众平台凭据与服务器配置：AppID、AppSecret、令牌与白名单
- 本地运行与环境变量：前端工程的启动前置

## 模块定位与调用链

这一讲的落点在「发布配置」页面。页面上本来只有一条发布渠道，是网页版 WebApp，它有访问链接、有 token 重新生成能力。本讲在同一张表格里追加第二行，表示微信公众号渠道。这行数据只有三个可填写项，全部来自微信公众号公众平台后台，平台自身不生成这些值，只是替用户保管。

调用链从页面开始。用户点击「立即配置」，页面先发一次读请求拿到当前配置，填进弹窗表单，用户改完点保存，再发一次写请求把三项凭据提交上去。读请求和写请求都带应用的 UUID，服务端用这个 UUID 反查应用，再做权限校验。

写请求落地之后，服务端不会把用户提交的状态原样存起来，而是重新算一遍。为什么？因为配置的可用性同时取决于两件事：凭据本身填全了没有，以及这个应用当前是不是已发布状态。这两个条件的交集才是「这个公众号渠道真的能用」。

| 环节 | 触发方式 | 责任方 | 关键产物 |
|---|---|---|---|
| 打开配置弹窗 | 点击立即配置按钮 | 前端组件 | 弹窗可见状态为真，表单已回填 |
| 读取配置 | 组件挂载时与打开弹窗时各一次 | 前端组合式函数 | 微信配置对象，含状态与三项凭据 |
| 填写凭据 | 用户在弹窗表单中输入 | 用户 | 开发者 ID、开发者密钥、令牌三个字符串 |
| 保存配置 | 点击保存按钮 | 前端组合式函数 | 写请求发出，弹窗关闭并重新拉取配置 |
| 权限校验 | 每次读写请求 | 服务层 | 通过应用服务取应用，越权则拒绝 |
| 状态派生 | 读取与写入时各算一次 | 服务层与模型属性 | 配置状态为已配置或未配置 |

这条链路有一个容易被忽略的细节：读请求不只发生在打开弹窗时，组件挂载完成时也会触发一次。这样页面上的状态标签才能在用户不点按钮的情况下就显示正确。打开弹窗时再读一次，是为了让用户看到自己离开页面期间可能已经变化的配置。

## 接口契约与字段口径

两个接口共用一条路径，靠 HTTP 方法区分。路径形态是 platform 加应用 UUID 加 wechat-config，读用 GET，写用 POST。

读接口的返回体是完整的微信配置对象。字段可以分成四组：应用维度、服务器维度、凭据维度、状态维度。应用维度只有一个 app_id，回显当前操作的是哪个应用；服务器维度是 ip 与 url，前者是当前服务所在主机地址，后者是微信服务器回调时要访问的完整地址；凭据维度是三项微信侧的字符串；状态维度是 status，外加 update_time 与 query_time 两个时间字段，分别记录配置最后一次写入时间与最后一次读取时间。

写接口的请求体只有三项凭据，全部是字符串，且全部可选。这一点很关键，后文「状态派生」一节会展开它的含义。

| 字段 | 方向 | 类型 | 含义与口径 |
|---|---|---|---|
| app_id | 响应 | UUID | 被配置的应用标识，与路径参数一致 |
| ip | 响应 | 字符串 | 当前服务实例所在主机的对外地址 |
| url | 响应 | 字符串 | 微信服务器回调时应访问的完整地址 |
| wechat_app_id | 响应与请求 | 字符串 | 公众平台后台的开发者 ID，即 AppID |
| wechat_app_secret | 响应与请求 | 字符串 | 公众平台后台的开发者密钥，即 AppSecret |
| wechat_token | 响应与请求 | 字符串 | 公众平台后台自定义的令牌，参与签名校验 |
| status | 响应 | 字符串 | 配置状态，取值为 configured 或 unconfigured |
| update_time | 响应 | 时间 | 配置最后一次写入的时间 |
| query_time | 响应 | 时间 | 配置最后一次被读取的时间 |

两个接口都需要登录态，并且都要做应用维度的权限校验。这里存在一处刻意的偏差：读接口把密钥原样返回给了前端。这在生产环境里是需要收敛的，本讲保持底本实现，重点在于让读者看清数据流。

写接口的语义是「整单覆盖」而不是「局部合并」。前端提交什么，服务端就按什么写，不会去猜用户想改哪一项。这也是三项凭据都能被置空的原因。

## 分层职责：处理器、服务层与路由注册

后端这条链路分成四层，每层只做一件事。

处理器层放在 internal/handler 目录下，是一个用 dataclass 声明依赖、用 inject 装饰器完成注入的类。它只有两个方法，分别对应读与写两个接口，职责是取参数、调服务、拼响应结构。处理器不做业务判断，也不碰数据库。

服务层放在 internal/service 目录下，类名 PlatformService，继承自工程统一的服务基类。它注入两个依赖：db 用于数据库会话，app_service 用于取应用。服务层是权限校验的落点，两个方法的第一行都是先调用应用服务拿到应用对象，这个调用同时完成了两件事：确认应用存在，确认当前账号对它有权限。

模型层给应用实体加了一个只读属性。这个属性的名字是 wechat_config，类型是那条配置记录。它自己不缓存，每次访问都走一次查询，并且顺手承担了状态修正的职责。之所以把它做成属性而不是独立的服务方法，是因为微信配置与应用是一对一的关系，绝大多数使用场景都是「我要这个应用的微信配置」。

路由层在路由文件底部注册。工程用模块化的方式组织路由，每个模块对应一个前缀。这里新增的模块把两条路由挂到同一个处理器类上，读路由用 GET 方法，写路由用 POST 方法，路径参数是应用的 UUID 类型。

| 层次 | 位置 | 承担什么 | 不承担什么 |
|---|---|---|---|
| 处理器 | internal/handler 下的平台处理器 | 取路径参数与请求体，调用服务，组装响应结构 | 不做状态判断，不直接访问数据库 |
| 服务层 | internal/service 下的平台服务 | 权限校验、状态计算、落库与返回 | 不关心 HTTP 协议细节 |
| 模型 | 应用实体的只读属性 | 查询或创建配置记录，派生并修正配置状态 | 不接收外部输入 |
| 路由 | 路由文件底部新增模块 | 把方法与路径绑定到处理器 | 不写业务逻辑 |

这个分层带来一个直接好处：状态派生规则只写了一份。读接口走服务层拿属性，写接口走服务层自己算，两条路径的判定条件一致，前端看到的 status 不会出现「刚读是已配置，保存完变未配置」这种前后不一致。

## 配置读取与状态派生

现在看配置读取这条路径上的核心逻辑，也就是应用实体上的那个只读属性。它做四件事。

第一件是查配置。按应用 ID 过滤，配置表与应用表是一对一，所以这里取的是唯一一条而不是一条列表。第二件是兜底创建。如果查不到记录，说明这个应用从来没有配过公众号，此时新建一条状态为未配置的记录并立刻提交。这一步让读取接口永远有东西可返回，前端不需要区分「没有配置」和「配置是空的」。

第三件是凭据完整性检查。三个凭据字段里只要有一个是空的，配置状态就被判为未配置。注意这里的判断是「非空」，而不是「长度够」或者「格式对」，服务端在配置阶段不做格式校验，格式校验交给公众平台。

第四件是与应用状态对齐。这一步是整段逻辑里最容易写出边界错误的地方，一共有三条修正规则。

| 应用状态 | 凭据是否齐全 | 派生出的配置状态 | 理由 |
|---|---|---|---|
| 草稿 | 齐全 | 未配置 | 应用没发布，渠道对外不可用 |
| 草稿 | 不齐全 | 未配置 | 两个条件都不满足 |
| 已发布 | 齐全 | 已配置 | 渠道具备对外服务能力 |
| 已发布 | 不齐全 | 未配置 | 凭据缺失，渠道实际不可用 |

这三条规则对应三种现实场景。第一种是应用被退回草稿，但配置还是旧的已配置状态，这时渠道标签必须显示未配置，否则用户会以为渠道还活着。第二种是凭据被清空了，比如 AppSecret 重置后没填回来，配置状态必须跟着掉下来。第三种是应用发布了但还没配公众号，配置记录刚创建，状态天然是未配置。

下面这段就是属性内部的完整判定逻辑。

```python
# 1. 获取当前应用的微信配置信息
config = db.session.query(WechatConfig).filter(
    WechatConfig.app_id == self.id,
).one_or_none()
# 2. 检测配置是否存在，不存在则创建
if not config:
    config = WechatConfig(app_id=self.id, status=WechatConfigStatus.UNCONFIGURED)
    db.session.add(config)
    db.session.commit()
# 3. 检查 wechat_config 中的 app_id, app_secret 和 token 是否有一个没填则更新状态
if not config.wechat_app_id or not config.wechat_app_secret or not config.wechat_token:
    config.status = WechatConfigStatus.UNCONFIGURED
    db.session.commit()
# 4. 检测应用发布状态与配置信息是否匹配，不匹配则更新
if self.status == AppStatus.DRAFT:
    if config.status == WechatConfigStatus.CONFIGURED:
        config.status = WechatConfigStatus.UNCONFIGURED
        db.session.commit()
elif self.status == AppStatus.PUBLISHED:
    # ... (省略部分逻辑)
```

有一个细节值得单独指出：这段逻辑在读取路径上就会写库。它不是纯函数，属性访问会触发数据库提交。这在工程上是可以接受的，因为修正的是本该一致却漂移的状态，但它意味着「读取接口」并不纯粹，调用频次高的时候要留意提交次数。真正的解决方式是把修正逻辑收敛到写入路径，读取路径只做兜底创建，这是本讲之后可以继续演进的方向。

## 更新配置的写入路径

写接口的请求体是一个请求结构体，包含三项凭据，全部声明为字符串类型，全部可选，并且都带默认值。这里的「可选」不是随便定的，而是有明确的产品语义：清空某一项，等于告诉服务端「用户不再提供这一项了」，服务端据此把这项写成空值，配置状态随之重新计算。

服务层的更新方法分四步。

第一步取应用并校验权限，和读接口完全一致。第二步计算配置状态：先无条件置为未配置，只有当三项凭据全部非空时才置为已配置。第三步是草稿守卫，如果应用当前是草稿状态，即便刚算出来是已配置，也要强制改回未配置。第四步才是落库：从应用对象上取出配置记录，用四个字段覆盖写入，分别是三项凭据和一个状态。

```python
def update_wechat_config(self, app_id: UUID, req: UpdateWechatConfigReq, account: Account):
    # 1. 获取应用信息并校验权限
    app = self.app_service.get_app(app_id, account)
    # 2. 校验请求中的 app_id/app_secret/token 是否齐全并计算状态
    status = WechatConfigStatus.UNCONFIGURED
    if req.wechat_app_id_data and req.wechat_app_secret.data and req.wechat_token.data:
        status = WechatConfigStatus.CONFIGURED
    # 3. 根据应用的发布状态修正状态数据
    if app.status == AppStatus.DRAFT and status == WechatConfigStatus.CONFIGURED:
        status = WechatConfigStatus.UNCONFIGURED
    # 4. 更新微信配置信息
    wechat_config = app.wechat_config
    self.update(wechat_config, {
        "wechat_app_id": req.wechat_app_id_data,
        "wechat_app_secret": req.wechat_app_secret.data,
        "wechat_token": req.wechat_token.data,
        "status": status,
    })
```

这段代码里最值得注意的是第三步。第一步的「三项齐全则已配置」是一条独立规则，第三步的「草稿则强制未配置」是另一条规则，两条规则都要执行，缺一不可。常见的错误写法是把它们写成互斥分支，也就是草稿时只走草稿分支不再看凭据是否齐全，那样反而是对的；真正的坑是写成「草稿时不处理」，让草稿应用配上完整凭据后显示成已配置。

第四步的字段覆盖也值得看一眼。更新写的是四个字段，其中状态字段是服务端算出来的，不是前端传的。这意味着前端无论传什么，都不能直接把状态改成已配置，绕过凭据完整性检查。

还有一个一致性设计：写完之后返回的是被更新过的那条配置记录，而不是重新查一次。调用方拿到的对象和数据库里的状态天然一致，前端拿到响应后关掉弹窗再拉一次列表，两次数据不会打架。

## 前端数据模型与服务层约定

前端这一侧沿用了工程里既有的三层结构：模型层放类型，服务层放请求，钩子层放状态与处理器。

模型层的文件名与平台模块对齐，里面放两个类型定义。第一个是读取接口的响应类型，字段与后端返回体一一对应，包括三项凭据、状态、服务器地址与主机地址。第二个是更新接口的请求类型，字段就是三项凭据，而且全部是可选字段。类型定义是这一层存在的唯一理由，它把接口契约固化下来，让组件里拼请求体的时候有编译期检查。

服务层的文件名同样与平台模块对齐，里面定义两个请求函数，分别对应两个接口。请求函数只做一件事：发请求、返回响应。它不持有状态，也不做错误分支，错误统一交给上层。

| 文件 | 位置 | 内容 | 关键约束 |
|---|---|---|---|
| 平台模型 | src/models 下的 platform 文件 | 读取响应类型与更新请求类型 | 响应类型字段与后端返回体一致 |
| 平台服务 | src/services 下的 platform 文件 | 两个 HTTP 请求函数 | 不持有状态，只负责发请求 |
| 平台钩子 | src/hooks 下的 use-platform 文件 | 两个组合式函数 | 持有状态，负责 loading 与提示 |

三层之间是单向依赖：组件依赖钩子，钩子依赖服务，服务依赖模型。模型层不依赖任何上层，服务层不认识钩子。这个约束保证了同一个平台模块的另一个组件想复用时，直接调钩子就行，不会出现两个组件各自维护一份状态的情况。

写接口的错误处理策略是「钩子层统一弹提示」。请求成功时弹出后端返回的消息，失败时由请求层抛出，组件不单独写错误分支。本讲两个接口都不涉及复杂错误码，所以提示逻辑集中在钩子里就够了。

## 组合式函数的封装

平台模块的钩子文件里定义了两个组合式函数，分别封装读与写两条链路。这两个函数是本讲前端部分的全部对外接口，组件不需要知道请求长什么样。

读取钩子返回三样东西：一个加载态标记、一份配置数据、一个加载函数。加载函数接收应用标识，先把加载态置为真，发出读请求，把响应数据写进配置数据，最后在 finally 里把加载态复位。这里有两个刻意的设计：配置数据初始值是一个空对象而不是 null，这样模板里访问属性时不必到处判空；加载态用 finally 复位，请求抛错时也不会卡在转圈状态。

```typescript
import { ref } from 'vue'
import { getWechatConfig, updateWechatConfig } from '@/services/platform'
import type { UpdateWechatConfigRequest } from '@/models/platform'
import { Message } from '@arco-design/web-vue'

export const useGetWechatConfig = () => {
  // 1.定义自定义hooks所需数据
  const loading = ref(false)
  const wechat_config = ref<Record<string, any>>({})

  // 2.定义加载数据处理器
  const loadWechatConfig = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await getWechatConfig(app_id)
      wechat_config.value = resp.data
    } finally {
      loading.value = false
    }
  }

  return { loading, wechat_config, loadWechatConfig }
}

export const useUpdateWechatConfig = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新微信配置处理器
  const handleUpdateWechatConfig = async (app_id: string, req: UpdateWechatConfigRequest) => {
    try {
      loading.value = true
      const resp = await updateWechatConfig(app_id, req)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateWechatConfig }
}
```

更新钩子返回两样东西：一个加载态标记和一个更新处理器。更新处理器接收应用标识与请求体，发出写请求，成功后弹一条成功提示。它不返回业务数据，因为写操作的响应由调用方决定要不要用，本讲的场景里不需要。

两个钩子的共同点是加载态各自独立。读操作的转圈绑在「立即配置」按钮上，写操作的转圈绑在弹窗里的「保存」按钮上。这样用户点保存时，按钮外的立即配置按钮不会跟着转圈，交互语义更准确。

这里也解释了为什么组件不直接持有配置数据。如果把配置数据写在组件里，同一份数据在「表格里的状态标签」和「弹窗里的表单」两个位置都要用，组件就得负责在打开弹窗时同步、关闭弹窗时判断是否脏数据。放进钩子之后，组件只要在正确时机调用加载函数，数据同步就变成钩子内部的事。

## 发布配置页的组件结构

配置页组件是发布配置页面，文件名沿用发布配置的既有命名。组件本身承接了两条渠道的数据：网页版渠道是原有实现，公众号渠道是本讲新增。

新增的方式是复制网页版那一行再改。这是这个工程里最省事也最稳的做法：表格的表头、列宽、行样式都已经对齐了，复制过来之后只需要改三处。图标从指南针换成微信图标，底色从浅蓝换成浅绿，标题与副标题换成公众号渠道的文案，操作列从「立即访问」换成「立即配置」。

页面用到的组件分成两类。展示类组件负责把状态画出来，加载类组件负责把异步过程表达出来。表格本身用原生标签，状态标签用标签组件加图标组件，渠道图标用方形头像组件，整张表外面套一层加载容器。

```mermaid
flowchart LR
    V["发布配置页组件"]
    subgraph T["模板里用到的组件"]
        T0["顶部提示条"]
        T1["加载容器"]
        T2["方形头像图标"]
        T3["状态标签"]
        T4["配置弹窗"]
        T5["输入框"]
        V --> T0
        V --> T1
        V --> T2
        V --> T3
        V --> T4
        V --> T5
    end
    subgraph S["组件状态"]
        S0["弹窗可见标记"]
        S1["配置表单引用"]
        S2["网页链接计算值"]
        V --> S0
        V --> S1
        V --> S2
    end
```

组件内部有三个关键状态。弹窗可见标记控制配置弹窗的显隐。配置表单引用保存用户正在编辑的三项凭据，它与后端返回的配置对象是两个独立对象，这一点在「模态框表单」一节展开。网页链接计算值是原有实现，它根据发布状态决定返回完整访问链接还是空串。

状态标签的判定逻辑只有一行：配置对象的 status 不等于 configured 就渲染未配置标签，否则渲染已配置标签。两个标签在颜色和图标上都不同，未配置是灰色配减号圈，已配置是蓝色配对勾圈。

## 模态框表单与交互闭环

配置弹窗是本讲前端的核心交互，宽度固定，内部从上到下分标题区、表单区、按钮区三块。

表单区有五个字段。前两个是只读的：服务器 IP 与服务器地址，都从配置对象上直接取值渲染，用普通文本节点展示，不放进输入控件。第三个到第五个才是输入框，分别是开发者 ID、开发者密钥、令牌，各自双向绑定到表单引用上的同名字段，并给出行内的占位提示。

| 表单区域 | 控件类型 | 数据来源 | 是否可编辑 |
|---|---|---|---|
| 服务器 IP | 纯文本展示 | 配置对象的 ip 字段 | 不可编辑 |
| 服务器地址 | 纯文本展示 | 配置对象的 url 字段 | 不可编辑 |
| 开发者 ID | 输入框 | 配置对象的 wechat_app_id 字段 | 可编辑 |
| 开发者密钥 | 输入框 | 配置对象的 wechat_app_secret 字段 | 可编辑 |
| 令牌 | 输入框 | 配置对象的 wechat_token 字段 | 可编辑 |

三个处理器构成完整的交互闭环。

打开处理器是异步的，顺序有讲究：先发读请求，再把返回的三项凭据同步进表单，最后才把弹窗可见标记置为真。这个顺序保证用户不会看到一个空表单闪一下再被填充。取消处理器只做一件事，把弹窗可见标记置为假，不碰表单内容。保存处理器发出写请求，成功后先关闭弹窗，再重新拉一次配置。

最后一步「重新拉取配置」容易被当成冗余，其实不是。写接口的响应虽然也返回配置对象，但服务端做了一次状态派生，派生结果与前端本地状态可能存在差异，尤其是草稿守卫那一步。让服务端返回什么就展示什么，是最不容易出错的做法。

表单引用与配置对象分离还有一个副作用好处：用户在弹窗里改了一半想放弃，直接关掉弹窗即可，配置对象不受影响，下次打开时重新读一遍就行，不需要额外的脏数据判断。

## 同项目依赖与页面级装配

配置页同时依赖两个钩子文件。同项目的应用域钩子文件是原有实现，提供了发布配置数据的读取、网页访问令牌的重新生成、应用的删除与取消发布等能力。平台域钩子文件是本讲新增的，提供了公众号配置的读取与更新。

两个文件的组织方式完全一致，都是按能力拆成一个个组合式函数，每个函数自带加载态与处理器，用命名前缀区分归属。这种命名约定让组件里一行导入就能看出拿到的是哪一族能力。

```typescript
import { ref } from 'vue'
import {
  cancelPublish,
  copyApp,
  createApp,
  debugChat,
  deleteApp,
  deleteDebugConversation,
  fallbackHistoryToDraft,
  getApp,
  getAppsWithPage,
  getDebugConversationMessagesWithPage,
  getDebugConversationSummary,
  getDraftAppConfig,
  getPublishedConfig,
  getPublishHistoriesWithPage,
  publish,
  regenerateWebAppToken,
  stopDebugChat,
  updateApp,
  updateDebugConversationSummary,
  updateDraftAppConfig,
} from '@/services/app'
import { Message, Modal } from '@arco-design/web-vue'
import type {
  CreateAppRequest,
  GetAppsWithPageResponse,
  GetDebugConversationMessagesWithPageResponse,
  UpdateAppRequest,
  UpdateDraftAppConfigRequest,
} from '@/models/app'
import { useRouter } from 'vue-router'

export const useGetApp = () => {
  // 1.定义hooks所需的基础数据
  const loading = ref(false)
  const app = ref<Record<string, any>>({})

  // 2.定义加载数据所需的函数
  const loadApp = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await getApp(app_id)
      app.value = resp.data
    } finally {
      loading.value = false
    }
  }

  return { loading, app, loadApp }
}

export const useGetAppsWithPage = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const apps = ref<GetAppsWithPageResponse['data']['list']>([])
  const defaultPaginator = {
    current_page: 1,
    page_size: 20,
    total_page: 0,
    total_record: 0,
  }
  const paginator = ref({ ...defaultPaginator })

  // 2.定义加载数据函数
  const loadApps = async (init: boolean = false, search_word: string = '') => {
    // 2.1 判断是否是初始化，如果是的话则先初始化分页器
    if (init) {
      paginator.value = defaultPaginator
    } else if (paginator.value.current_page > paginator.value.total_page) {
      return
    }

    // 2.2 加载数据并更新
    try {
      // 2.3 将loading值改为true并调用api接口获取数据
      loading.value = true
      const resp = await getAppsWithPage({
        current_page: paginator.value.current_page,
        page_size: paginator.value.page_size,
        search_word: search_word,
      })
      const data = resp.data

      // 2.4 更新分页器
      paginator.value = data.paginator

      // 2.5 判断是否存在更多数据
      if (paginator.value.current_page <= paginator.value.total_page) {
        paginator.value.current_page += 1
      }

      // 2.6 追加或者是覆盖数据
      if (init) {
        apps.value = data.list
      } else {
        apps.value.push(...data.list)
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, apps, paginator, loadApps }
}

export const useCreateApp = () => {
  // 1.定义hooks所需数据
  const router = useRouter()
  const loading = ref(false)

  // 2.定义新增应用处理器
  const handleCreateApp = async (req: CreateAppRequest) => {
    try {
      loading.value = true
      const resp = await createApp(req)
      Message.success('新增Agent应用成功')
      await router.push({
        name: 'space-apps-detail',
        params: { app_id: resp.data.id },
      })
    } finally {
      loading.value = false
    }
  }

  return { loading, handleCreateApp }
}

export const useUpdateApp = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新数据处理器
  const handleUpdateApp = async (app_id: string, req: UpdateAppRequest) => {
    try {
      loading.value = true
      const resp = await updateApp(app_id, req)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateApp }
}

export const useCopyApp = () => {
  // 1.定义hooks所需数据
  const router = useRouter()
  const loading = ref(false)

  // 2.定义拷贝应用副本处理器
  const handleCopyApp = async (app_id: string) => {
    try {
      // 2.1 修改loading并发起请求
      loading.value = true
      const resp = await copyApp(app_id)

      // 2.2 成功修改则进行提示并跳转页面
      Message.success('创建应用副本成功')
      await router.push({ name: 'space-apps-detail', params: { app_id: resp.data.id } })
    } finally {
      loading.value = false
    }
  }

  return { loading, handleCopyApp }
}

export const useDeleteApp = () => {
  const handleDeleteApp = async (app_id: string, callback?: () => void) => {
    Modal.warning({
      title: '要删除该应用吗?',
      content:
        '删除应用后，发布的WebApp、开放API以及关联的社交媒体平台均无法使用该Agent应用，如果需要暂停应用，可使用取消发布功能。',
      hideCancel: false,
      onOk: async () => {
        try {
          // 1.点击确定后向API接口发起请求
          const resp = await deleteApp(app_id)
          Message.success(resp.message)
        } finally {
          // 2.调用callback函数指定回调功能
          callback && callback()
        }
      },
    })
  }

  return { handleDeleteApp }
}

export const usePublish = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义更新发布处理器
  const handlePublish = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await publish(app_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handlePublish }
}

export const useCancelPublish = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义取消发布处理器
  const handleCancelPublish = async (app_id: string, callback?: () => void) => {
    // 2.1打开弹窗提示
    Modal.warning({
      title: '要取消发布该Agent应用吗?',
      content:
        '取消发布后，WebApp以及发布的社交平台均无法使用该Agent，如需更新WebApp地址，请使用地址重新生成功能',
      hideCancel: false,
      onOk: async () => {
        try {
          // 2.2 点击确定后向API接口发起请求
          loading.value = true
          const resp = await cancelPublish(app_id)
          Message.success(resp.message)
        } finally {
          // 2.3 调用callback函数指定回调功能
          loading.value = false
          callback && callback()
        }
      },
    })
  }

  return { loading, handleCancelPublish }
}

export const useGetPublishHistoriesWithPage = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)
  const defaultPaginator = {
    current_page: 1,
    page_size: 20,
    total_page: 0,
    total_record: 0,
  }
  const publishHistories = ref<Record<string, any>[]>([])
  const paginator = ref(defaultPaginator)

  // 2.定义加载数据函数
  const loadPublishHistories = async (app_id: string, init: boolean = false) => {
    try {
      // 2.1 判断是否为初始化，如果是则先初始化分页器
      if (init) {
        paginator.value = defaultPaginator
      } else if (paginator.value.current_page > paginator.value.total_page) {
        return
      }

      // 2.2 调用API接口获取数据
      loading.value = true
      const resp = await getPublishHistoriesWithPage(app_id, {
        current_page: paginator.value.current_page,
        page_size: paginator.value.page_size,
      })
      const data = resp.data

      // 2.3 更新分页器数据
      paginator.value = data.paginator

      // 2.4 是否存在更多数据
      if (paginator.value.current_page <= paginator.value.total_page) {
        paginator.value.current_page += 1
      }

      // 2.5 检测是追加数据还是覆盖数据
      if (init) {
        publishHistories.value = data.list
      } else {
        publishHistories.value.push(...data.list)
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, publishHistories, paginator, loadPublishHistories }
}

export const useFallbackHistoryToDraft = () => {
  // 1.定义hooks所需的数据
  const loading = ref(false)

  // 2.定义回退处理器
  const handleFallbackHistoryToDraft = async (
    app_id: string,
    app_config_version_id: string,
    callback?: () => void,
  ) => {
    try {
      loading.value = true
      const resp = await fallbackHistoryToDraft(app_id, app_config_version_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
      callback && callback()
    }
  }

  return { loading, handleFallbackHistoryToDraft }
}

export const useGetDraftAppConfig = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const draftAppConfigForm = ref<Record<string, any>>({})

  // 2.定义加载数据函数
  const loadDraftAppConfig = async (app_id: string) => {
    try {
      // 2.1 修改loading状态并获取数据
      loading.value = true
      const resp = await getDraftAppConfig(app_id)
      const data = resp.data

      // 2.2 将数据同步到表单中
      draftAppConfigForm.value = {
        dialog_round: data.dialog_round,
        model_config: data.model_config,
        preset_prompt: data.preset_prompt,
        long_term_memory: data.long_term_memory,
        opening_statement: data.opening_statement,
        opening_questions: data.opening_questions,
        suggested_after_answer: data.suggested_after_answer,
        review_config: data.review_config,
        datasets: data.datasets,
        retrieval_config: data.retrieval_config,
        tools: data.tools,
        workflows: data.workflows,
        speech_to_text: data.speech_to_text,
        text_to_speech: data.text_to_speech,
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, draftAppConfigForm, loadDraftAppConfig }
}

export const useUpdateDraftAppConfig = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新草稿配置处理器
  const handleUpdateDraftAppConfig = async (
    app_id: string,
    draft_app_config: UpdateDraftAppConfigRequest,
  ) => {
    try {
      loading.value = true
      const resp = await updateDraftAppConfig(app_id, draft_app_config)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateDraftAppConfig }
}

export const useGetDebugConversationSummary = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const debug_conversation_summary = ref('')

  // 2.定义数据加载函数
  const loadDebugConversationSummary = async (app_id: string) => {
    try {
      // 2.1 调用API获取记忆
      loading.value = true
      const resp = await getDebugConversationSummary(app_id)
      const data = resp.data

      debug_conversation_summary.value = data.summary
    } finally {
      loading.value = false
    }
  }

  return { loading, debug_conversation_summary, loadDebugConversationSummary }
}

export const useUpdateDebugConversationSummary = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义更新处理器
  const handleUpdateDebugConversationSummary = async (app_id: string, summary: string) => {
    try {
      loading.value = true
      const resp = await updateDebugConversationSummary(app_id, summary)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateDebugConversationSummary }
}

export const useDeleteDebugConversation = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义删除调试会话处理器
  const handleDeleteDebugConversation = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await deleteDebugConversation(app_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleDeleteDebugConversation }
}

export const useGetDebugConversationMessagesWithPage = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const messages = ref<GetDebugConversationMessagesWithPageResponse['data']['list']>([])
  const created_at = ref(0)
  const defaultPaginator = {
    current_page: 1,
    page_size: 5,
    total_page: 0,
    total_record: 0,
  }
  const paginator = ref({ ...defaultPaginator })

  // 2.定义加载数据函数
  const loadDebugConversationMessages = async (app_id: string, init: boolean = false) => {
    // 2.1 判断是否是初始化，如果是则先初始化分页器
    if (init) {
      paginator.value = { ...defaultPaginator }
      created_at.value = 0
    } else if (paginator.value.current_page > paginator.value.total_page) {
      return
    }

    // 2.2 加载更多数据
    try {
      loading.value = true
      const resp = await getDebugConversationMessagesWithPage(app_id, {
        current_page: paginator.value.current_page,
        page_size: paginator.value.page_size,
        created_at: created_at.value,
      })
      const data = resp.data

      // 2.3 更新分页器
      paginator.value = data.paginator

      // 2.4 判断是否存在更多数据
      if (paginator.value.current_page <= paginator.value.total_page) {
        paginator.value.current_page += 1
      }

      // 2.5 追加或者覆盖数据
      if (init) {
        messages.value = data.list
      } else {
        messages.value.push(...data.list)
        created_at.value = data.list[0]?.created_at ?? 0
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, messages, paginator, loadDebugConversationMessages }
}

export const useDebugChat = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义调试会话处理器
  const handleDebugChat = async (
    app_id: string,
    query: string,
    image_urls: string[] = [],
    onData: (event_response: Record<string, any>) => void,
  ) => {
    try {
      loading.value = true
      await debugChat(app_id, query, image_urls, onData)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleDebugChat }
}

export const useStopDebugChat = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)

  // 2.定义停止调试会话处理器
  const handleStopDebugChat = async (app_id: string, task_id: string) => {
    try {
      loading.value = true
      await stopDebugChat(app_id, task_id)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleStopDebugChat }
}

export const useGetPublishedConfig = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const published_config = ref<Record<string, any>>({})

  // 2.定义加载数据函数
  const loadPublishedConfig = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await getPublishedConfig(app_id)
      published_config.value = resp.data
    } finally {
      loading.value = false
    }
  }

  return { loading, published_config, loadPublishedConfig }
}

export const useRegenerateWebAppToken = () => {
  // 1.定义hooks所需数据
  const loading = ref(false)
  const token = ref<string>('')

  // 2.定义重生成WebAppToken函数
  const handleRegenerateWebAppToken = async (app_id: string) => {
    try {
      loading.value = true
      const resp = await regenerateWebAppToken(app_id)
      Message.success('重新生成WebApp访问链接成功')
      token.value = resp.data.token
    } finally {
      loading.value = false
    }
  }

  return { loading, token, handleRegenerateWebAppToken }
}
```

应用域钩子文件里有一个模式值得注意，本讲的平台域钩子是照着它写的：删除应用与取消发布这类危险操作不直接发请求，而是先弹一个二次确认框，确认框的确定回调里才发请求并执行回调函数。请求放在确定回调里而不是外层，是为了让「用户点了取消」这个分支完全不发请求。

页面装配的时序是：组件挂载完成后，先加载发布配置，再加载微信配置，两个调用都传路由参数里的应用标识。加载发布配置在前，是因为它决定网页渠道那一行的链接与按钮可用状态；加载微信配置在后，是因为弹窗打开时还要再读一次。

两条渠道的加载互相独立，各自的转圈状态也独立。这样即使微信配置接口失败，网页渠道那一行仍然能正常渲染和操作，不会出现整张表卡住的情况。

## 公众平台凭据与服务器配置

三项凭据都来自微信公众号公众平台后台，不是本平台生成的。获取路径是后台的「设置与开发」下的开发设置管理页面。

开发者 ID 直接显示在页面上，复制即可。开发者密钥默认是掩码，需要点重置，然后由注册该公众号的管理员扫码，扫码后输入登录密码与验证码，最后页面才会明文显示一次密钥。重置密钥会让旧的密钥立刻失效，这是官方设计，目的是保证密钥只在确实需要它的人手里看到。

令牌是开发者自己填的一段随机字符串，长度要求三到三十二位。后台提供随机生成按钮，也可以手工输入。令牌的作用是参与签名计算，用来证明请求确实来自微信服务器。

| 后台配置项 | 获取方式 | 是否必须 | 在本讲链路中的作用 |
|---|---|---|---|
| 开发者 ID | 页面上直接复制 | 是 | 标识公众号主体，调用后台接口时使用 |
| 开发者密钥 | 重置后由管理员扫码查看 | 是 | 换取接口调用凭据时使用 |
| 令牌 | 自定义三到三十二位字符串 | 是 | 参与消息与事件推送的签名计算 |
| IP 白名单 | 填入服务器出口 IP | 视接口而定 | 调用后台接口时校验来源 IP |
| 服务器地址 | 填入本平台回调地址 | 是 | 微信服务器推送消息与事件的落点 |

IP 白名单是很多接入方卡住的地方。调用公众号后台接口时，微信会校验请求来源的出口 IP，不在白名单里会直接拒掉。本讲的服务暂时用不到凭据去换令牌，但白名单配置建议一并做完，后面接第三方应用时这两项都是前置条件。

服务器地址那一栏填的就是配置接口返回的 url 字段。填完之后点提交，微信服务器会向这个地址发一次 GET 请求做校验，只有服务端正确处理这次校验并原样回传校验串，后台才会提示配置成功。本讲的服务端还没有实现这个校验接口，所以此时提交会提示校验失败，这是预期内的结果。

## 本地运行与环境变量

前端工程的启动前置与本讲新增的功能无关，但成稿需要交代清楚，避免读者在跑起来之前就被环境问题卡住。

工程的环境变量取自同目录下的环境变量文件，把占位值换成自己的。

```bash
VITE_TITLE=<你的值>
VITE_DESCRIPTION=<你的值>
```

装好依赖之后启动开发服务器。

```bash
npm install && npm run dev
```

这两个键位分别对应应用标题与应用描述，属于工程级的静态配置，不是本讲新增的。公众号渠道的凭据不放在环境变量里，而是走数据库按应用存储，原因是凭据与公众号是一对一绑定关系，不同应用要连不同的公众号，用环境变量表达不了这个维度。

启动之后进入任意一个应用的发布配置页，表格里应该出现两行渠道，第二行是公众号渠道，状态为未配置。点「立即配置」，弹窗里应该能看到服务器的 IP 与服务器地址两项已由后端填充，剩下三项凭据留空等待填写。这一屏状态都对上，说明读写两个接口的链路已经通了。

## 代码

本讲涉及的代码分两段：后端的两个 Python 片段负责配置状态的派生与写入，前端的两个 TypeScript 片段负责组合式函数的封装，另外两段 bash 是前端工程的启动前置。这些块在正文里都已经逐段出现过，这里不重复贴出，只标注位置与作用。

```text
project-root/
├── frontend/
│   ├── src/
│   │   ├── models/
│   │   │   └── platform.ts              # 读取响应类型与更新请求类型
│   │   ├── services/
│   │   │   └── platform.ts              # 两个接口的请求封装
│   │   ├── hooks/
│   │   │   ├── use-app.ts               # 应用域组合式函数集合
│   │   │   └── use-platform.ts          # 平台域组合式函数集合
│   │   └── views/
│   │       └── space/
│   │           └── apps/
│   │               └── PublishedView.vue # 发布配置页组件
│   ├── .env
│   ├── .env.development
│   ├── .env.production
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   └── http/
│   │       └── app.py                    # HTTP 服务入口
│   ├── internal/
│   │   ├── handler/
│   │   │   └── platform_handler.py       # 读写两个接口的处理器
│   │   ├── schema/
│   │   │   └── platform_schema.py        # 请求与响应结构定义
│   │   ├── model/
│   │   │   ├── app.py                    # 应用实体与微信配置只读属性
│   │   │   └── wechat_config.py          # 微信配置表模型
│   │   └── service/
│   │       └── platform_service.py       # 平台服务，权限校验与状态计算
│   └── config/
├── docs/
├── storage/
├── test/
└── requirements.txt
```

| 账本块 | 语言 | 所在小节 | 作用 |
|---|---|---|---|
| idx=1 | python | 更新配置的写入路径 | 写接口的服务实现，状态计算与字段覆盖 |
| idx=2 | python | 配置读取与状态派生 | 应用实体上的只读属性，兜底创建与状态修正 |
| idx=5 | typescript | 同项目依赖与页面级装配 | 应用域组合式函数集合，页面另一半依赖 |
| idx=6 | typescript | 组合式函数的封装 | 平台域两个组合式函数，加载与更新 |
| idx=8 | bash | 本地运行与环境变量 | 环境变量键位模板 |
| idx=9 | bash | 本地运行与环境变量 | 依赖安装与开发服务器启动命令 |

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| Flask 处理器 | 读取微信配置 | GET platform 加应用 UUID 加 wechat-config，需登录态 | 微信配置对象，含凭据、状态与服务器地址 |
| Flask 处理器 | 更新微信配置 | POST 同一路径，请求体为三项可选凭据 | 更新后的微信配置对象 |
| 平台服务 | 获取微信配置 | 传入应用标识与当前账号，内部先做应用权限校验 | 应用实体上的微信配置记录 |
| 平台服务 | 更新微信配置 | 传入应用标识、请求体与当前账号 | 落库后的微信配置记录 |
| 应用模型 | 微信配置只读属性 | 无参属性访问，内部查询或创建记录并派生状态 | 微信配置记录 |
| Vue 组合式函数 | useGetWechatConfig | 无参调用，返回加载态、配置数据与加载函数 | 三个引用值 |
| Vue 组合式函数 | useUpdateWechatConfig | 无参调用，返回加载态与更新处理器 | 两个引用值 |

## Demo 示例

下面这套步骤按「先跑通链路、再验证状态」的顺序走，每一步都对应本讲的一个技术点。

| 步骤 | 操作 | 预期结果 | 校验点 |
|---|---|---|---|
| 1 | 启动前端开发服务器，进入某个应用的发布配置页 | 表格出现两行渠道，第二行是公众号渠道 | 页面装配与路由参数取值 |
| 2 | 观察公众号渠道那一行的状态标签 | 显示未配置，灰色配减号图标 | 兜底创建后派生出的状态 |
| 3 | 点击立即配置 | 弹窗打开，服务器 IP 与服务器地址已填充 | 读接口与只读属性生效 |
| 4 | 在公众平台后台复制开发者 ID，粘贴进开发者 ID 输入框 | 输入框显示刚粘贴的值 | 双向绑定到表单引用 |
| 5 | 三项凭据都留空，直接点保存 | 保存成功，状态标签仍为未配置 | 凭据不齐全时状态不置为已配置 |
| 6 | 填齐开发者 ID、开发者密钥、令牌三项，点保存 | 弹窗关闭，状态标签变为已配置 | 三项齐全才派生为已配置 |
| 7 | 重新打开弹窗 | 三项凭据都被正确回填 | 打开前先读一次并同步表单 |
| 8 | 清空其中任意一项，再点保存 | 状态标签回落到未配置 | 整单覆盖语义与状态重算 |
| 9 | 把该应用退回草稿，再看公众号渠道状态 | 状态变为未配置 | 草稿守卫规则生效 |
| 10 | 用另一个账号登录，打开同一应用的配置弹窗 | 请求被拒绝，无法读到配置 | 应用维度的权限校验 |
| 11 | 在公众平台后台配置服务器地址并提交 | 提示校验失败 | 本讲未实现 URL 校验接口，属预期结果 |

第 6 步与第 8 步建议连着做。填齐三项看到状态变成已配置，再清空一项看到状态回落，一次就把「三项齐全」这个判定条件和「整单覆盖」这个写入语义都验证掉了。

第 9 步是本讲最容易漏的验证点。很多实现只在写入路径上做状态派生，读取路径上只做兜底创建，结果应用退回草稿之后，公众号渠道的状态标签还显示已配置，直到有人手动点一次保存才纠正过来。

第 10 步的权限校验发生在服务层，两次调用都经过同一个应用服务，所以读取和写入的越权表现是一致的。

第 11 步的失败是预期结果，不是环境问题。微信服务器提交配置时会向服务器地址发一次 GET 校验请求，服务端必须正确处理并原样回传校验串，本讲的服务端还没有实现这个接口，因此后台提示校验失败。

## 面试可能被问到的问题

**为什么读取和更新微信配置都要先调用应用服务取应用？**

因为这个接口是在应用发布配置页面里被调用的，配置归属于某个具体应用。取应用这个动作同时完成两件事：确认应用存在，确认当前登录账号对它有权限。少做权限校验就等于任何登录用户都能读改任意应用的公众号凭据，接口再普通也是越权入口。

**更新接口的三项凭据为什么都声明为可选？**

因为清空某一项是有明确语义的，用户想收回某项凭据时，就把该字段传空串或直接不传，服务端按空值写入。服务端据此重新判定状态，任一项为空则整个配置退回未配置。如果三项都改成必填，用户就没法表达「只要这一项，不要那一项」。

**服务端为什么不直接用前端传来的状态，而要自己算？**

因为配置的可用性取决于凭据完整性与应用发布状态两个条件，而应用状态是服务端的数据，前端传上来的状态没有可信度。如果状态由前端传入，用户只要在请求体里塞一个已配置就能让平台显示渠道正常，实际却收不到任何消息。服务端算一次、前端只展示，是唯一可靠的分工。

**草稿应用配齐了三项凭据，配置状态应该是什么？**

应该是未配置。这由状态派生里的草稿守卫规则决定：草稿应用对外没有服务能力，公众号渠道即使凭据齐全也没有接收消息的对象。实现上要注意这条规则和「三项齐全则已配置」是两条并列规则，不能写成互斥分支，否则草稿应用配齐凭据会被错误地显示成已配置。

**应用实体上为什么把微信配置做成只读属性而不是普通字段？**

因为它是一对一派生出来的数据，不应该被直接赋值。做成属性之后，每次访问都会走一次查询并在必要时修正状态，调用方拿到的永远是当前真实状态。普通字段需要在应用创建、更新、发布等每个写入口都记得同步一次，漏一处就漂移。

**读取配置时如果数据库里根本没有这条记录怎么办？**

兜底创建一条未配置状态的记录再返回。这样读接口永远返回完整的配置对象，前端不需要区分「没有配置」和「配置是空的」，弹窗里的三项输入框也能正常显示空值而不是报错。

**读接口会把开发者密钥返回给前端，这在生产上有什么风险？**

密钥会随网络响应离开服务端，浏览器端的日志、代理、录屏都可能把它记录下来。更稳妥的做法是响应里只返回掩码串，让用户确认时输入完整值做校验，或者把更新接口拆成「设置」与「修改」两条，后者不返回原值。本讲保持底本实现，重点是让读者看清数据流。

**前端为什么在打开配置弹窗之前要重新读一次接口？**

因为用户可能在这个页面停留了较长时间，期间配置可能因为别的标签页操作而变化。每次打开都先读一次，保证用户看到的是当前真实值而不是打开页面那一刻的快照。读请求是异步的，所以处理器要先等它完成再把数据同步进表单。

**保存成功后为什么还要再拉一次配置？**

因为写接口返回的对象与列表里展示的数据可能不同步，尤其是服务端有状态派生规则的时候。让服务端返回什么就展示什么最稳妥，关掉弹窗后再拉一次列表，状态标签与服务端状态天然一致，不需要在前端复刻一遍派生逻辑。

**组合式函数里为什么用 finally 复位加载态？**

请求可能抛错，如果把复位写在成功分支里，出错时加载态会永远停在转圈，用户会以为页面卡死。放在 finally 里能保证无论成功还是失败都复位。配合请求层统一弹错误提示，用户能拿到明确反馈。

**配置表单引用和后端返回的配置对象为什么分成两个？**

因为一个是被编辑的草稿，一个是已保存的真实数据。分离之后，用户在弹窗里改了一半直接关闭，保存的数据不受影响，下次打开重新读一次即可。如果共用一个对象，用户的一次输入就可能直接污染列表上的状态展示。

**在公众号后台保存服务器地址时提示校验失败，应该怎么排查？**

先确认服务端是否实现了那个校验接口。提交配置时微信服务器会向服务器地址发一次 GET 请求，服务端必须校验签名并原样回传校验串才会提示成功。如果接口还没实现，必然失败，这是预期状态而不是配置填错。

**这三项凭据能不能放进环境变量管理？**

不能按应用区分的形态放进去。凭据与公众号是一对一绑定，而一个平台服务里会有多个应用，每个应用连不同的公众号。环境变量表达不了这个维度，也不利于轮换。正解是按应用存库，必要时再叠加一层密钥管理服务做加密存储。

**读取接口的返回体里为什么把凭据和状态放在一起返回，而不是拆成两个接口？**

因为它们总是一起被消费。前端打开弹窗时既需要三项凭据回填表单，也需要 status 渲染列表上的状态标签，拆成两个接口就多一次往返，还可能出现两次读取之间状态已经变化的不一致。合成一个接口之后，读一次就够，返回体里的状态与凭据保证来自同一时刻的同一份数据。

**为什么页面表格里的状态标签要按配置对象的状态来渲染，而不是按应用状态？**

两者含义不同。应用状态说的是这个 Agent 本身有没有发布，配置状态说的是公众号渠道的凭据齐不齐、能不能用。渠道是否可用是这两个条件的交集，服务端派生出的配置状态已经把交集算好了。前端再自己算一遍就会重复实现派生逻辑，而且两边规则一旦不同步就会出现界面与后端不一致。

**组合式函数为什么返回普通的对象而不是响应式对象？**

因为组件里最常见的用法是解构。返回普通对象时，解构出来的每一个值都还是引用，响应性保持完整；返回响应式对象时，解构会丢失与内部状态的连接，读到的是一次性的快照。工程里应用域与平台域两套钩子都遵循这个约定，写法统一，也避免了后来者踩解构丢响应性的坑。

## 参考文档

- Vue 官方文档《组合式函数》：https://vuejs.org/guide/reusability/composables.html 。对应本讲「组合式函数的封装」与「同项目依赖与页面级装配」两节，说明 use 前缀命名约定、返回普通对象以便解构、以及组件内调用组合式函数的时机限制。
- 微信开放平台《消息与事件推送介绍》：https://developers.weixin.qq.com/doc/service/guide/dev/push/ 。对应本讲「公众平台凭据与服务器配置」一节，给出服务器地址、令牌、加解密方式的填写口径，以及提交配置时微信服务器发起 GET 校验并要求原样回传校验串的流程。
- Arco Design Vue 官方文档：https://arco.design/vue/docs/start 。对应本讲「发布配置页的组件结构」与「模态框表单与交互闭环」两节，给出标签、头像、加载容器、模态框与输入框这些组件的用法。

## 总结

- 配置状态由服务端派生，不由前端提交：服务端根据凭据完整性与应用发布状态算出已配置或未配置。
- 三项凭据全部可选，这是清空语义的前提：整单覆盖写入，任一项为空则整个配置退回未配置。
- 读取路径也会写库：只读属性在兜底创建之后还要修正状态一致性，这是本讲最需要留意的实现细节。
- 草稿守卫与三项齐全是两条并列规则：草稿应用即便配齐凭据也显示未配置，实现时不能写成互斥分支。
- 权限校验统一落在服务层：读取与更新都先取应用，越权表现一致。
- 前端把状态放在钩子里而不是组件里：配置数据、加载态、处理器三件套，组件只负责在正确的时机调用。
- 打开弹窗前先读一次、保存后再读一次：两处刷新让界面始终以服务端返回为准，省掉前端复刻派生逻辑的负担。

相关度：100%。是否需要继续：否。代码是否可运行：否。
