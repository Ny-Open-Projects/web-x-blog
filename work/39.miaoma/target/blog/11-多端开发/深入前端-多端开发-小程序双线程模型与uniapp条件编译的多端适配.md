# 深入前端: 多端开发-小程序双线程模型与uniapp条件编译的多端适配

> 从 `Page({})` 的 `onLoad`、`onShow` 一路写到 uniapp 的 `#ifdef MP-WEIXIN`，本篇讲清小程序为什么要把逻辑层和渲染层分开、`setData` 的成本从哪来、以及一套代码跑多端时差异到底该在编译期处理还是运行期处理。

## 纲要

- 问题背景：一套代码跑多端的真实成本
- 小程序的双线程模型
  - 逻辑层与渲染层的职责切分
  - `setData` 的通信成本与批量策略
- 页面生命周期与数据流
  - `onLoad` / `onShow` / `onHide` 的触发时机差异
  - 页面栈与 `navigateTo` 的层级限制
- uniapp 的编译期多端策略
  - `#ifdef` 条件编译的分支粒度
  - `manifest.json` 的平台配置
- 差异治理：编译期、运行期、抽象层
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：一套代码跑多端的真实成本

多端方案的谱系铺得很宽：小程序原生、uni-app、React Native、桌面端。选型的核心问题不是「哪个能跑更多端」，而是「差异成本落在谁身上」。

差异分三层：

- **能力差异**。小程序没有 DOM，RN 没有 CSS 级联，桌面端没有触摸。
- **性能模型差异**。小程序是双线程 + 序列化通信，RN 是 JS 线程 + 原生桥，Web 是单线程 + DOM。
- **发布链路差异**。小程序要审核，App 要签名与商店，H5 直接部署。

抽象层能抹平 API 调用形式，抹不平性能模型。这就是为什么「一套代码」在实际项目里通常是「一套业务逻辑 + N 套适配层」。

## 小程序的双线程模型

### 逻辑层与渲染层的职责切分

```mermaid
flowchart LR
    subgraph 逻辑层
        A[Page / App 实例]
        B[业务 JS]
        C[wx API 调用]
    end
    subgraph 渲染层
        D[WebView / 原生渲染]
        E[WXML 结构]
        F[WXSS 样式]
    end
    B -->|setData 序列化| D
    D -->|事件 序列化| B
    C -->|Native 桥| G[原生能力]
```

两层的运行环境不同：逻辑层跑在独立的 JSCore 里，渲染层是 WebView（或原生渲染器）。两者不共享内存，所有数据往来都要序列化。

这个设计带来的收益是安全（逻辑层拿不到 DOM，无法注入脚本）与稳定（一层崩溃不必然拖垮另一层）。代价是每一次数据更新都要走一次序列化 + 跨线程通信。

### `setData` 的通信成本与批量策略

`setData` 的成本由三部分组成：序列化、跨线程传输、渲染层 diff 与视图更新。数据量越大、调用越频繁，成本越高。

三条实践准则：

- **只传变化的部分**。`this.setData({ list: newList })` 传整个列表，序列化成本与列表长度成正比。能传 `'list[3].title'` 这样的路径就别传整个对象。
- **合并调用**。连续多次 `setData` 会触发多次通信，合并成一次。
- **避免把大对象挂在 data 上**。data 里的每个字段都可能参与序列化，不参与渲染的数据放在页面实例的普通属性上。

```javascript
Page({
  data: { list: [] },

  onLoad() {
    // 不参与渲染的数据挂在实例上，不进 data
    this.rawCache = [];
  },

  updateTitle(index, title) {
    // 只更新一个字段，避免整表序列化
    this.setData({ [`list[${index}].title`]: title });
  },
});
```

### 页面生命周期与数据流

页面生命周期里绕不开的是 `onLoad`、`onShow`、`onHide` 三个钩子。它们的触发时机与 Web 的 `mounted` 有本质差异：

- `onLoad` 只在页面首次创建时触发一次，接收路由参数。
- `onShow` 每次页面显示都触发，包括从其他页面返回。
- `onHide` 页面被遮挡时触发，页面实例仍然存在。

关键差异：**小程序没有「组件销毁」的明确时机对应 Web 的 `unmount`**，页面返回时可能只是 `onHide` 而非销毁。这导致「返回后数据没刷新」成为高频问题，因为依赖 `onLoad` 的逻辑不会再执行。

修法是把刷新逻辑放在 `onShow` 里，或者在 `onHide` 时清标记、`onShow` 时按标记拉取。

页面栈有层级限制，微信小程序默认最多 10 层。`navigateTo` 会不断压栈，深层跳转后返回要按十次。`redirectTo` 替换当前页，`reLaunch` 清空栈，`switchTab` 只能跳 tabBar 页。

## uniapp 的编译期多端策略

### `#ifdef` 条件编译的分支粒度

条件编译认平台标识，常用的是三个：`H5`、`APP-PLUS`、`MP-WEIXIN`，另有取反写法 `#ifndef`。

```vue
<template>
  <view>
    <!-- #ifdef H5 -->
    <div class="web-only">Web 端内容</div>
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN -->
    <button open-type="share">分享</button>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
// #ifdef APP-PLUS
import { plusBridge } from '@/platform/app';
// #endif
</script>
```

条件编译发生在构建阶段，不满足条件的代码**根本不进入产物**。这与运行期的 `if (process.env.UNI_PLATFORM === 'h5')` 有本质区别：后者会把所有分支都打进包里，再在运行时判断。

这个差异直接决定体积。多端项目里大量平台专属逻辑如果都用运行期判断，每个端的包里都会带上其他端的代码。

### `manifest.json` 的平台配置

先看 `manifest.json` 的根级结构：`name`、`appid`、`description`、`versionName`、`versionCode` 这些字段，平台差异则写在 `h5`、`app-plus`、`mp-weixin` 这些以平台为名的对象里。

```json
{
  "name": "basic",
  "appid": "xxx",
  "description": "多端示例",
  "versionName": "1.0.0",
  "versionCode": 100,
  "mp-weixin": {
    "appid": "wx0000000000000000",
    "permission": {
      "scope.userLocation": {
        "desc": "用于获取用户位置"
      }
    }
  }
}
```

两个细节：

- `appid` 在小程序端是微信分配的应用标识，在 App 端是不同的体系，一份配置无法通用，需要按平台分文件或用构建变量注入。
- `mp-weixin.permission["scope.userLocation"].desc` 是授权弹窗的文案，微信审核会检查这段文字是否说明了用途。写「获取用户位置」这种笼统描述容易被拒。

## 差异治理：编译期、运行期、抽象层

三种策略各有适用面：

| 策略 | 机制 | 适用差异 | 代价 |
|---|---|---|---|
| 编译期条件编译 | 不满足条件的代码不进产物 | 平台专属 API、组件、样式 | 分支增多后模板可读性下降 |
| 运行期判断 | 都打包，运行时分支 | 轻量行为差异（如埋点参数） | 包体积包含全部分支 |
| 抽象层封装 | 统一接口 + 各端实现 | 高频能力（请求、存储、路由） | 需要维护多份实现 |

粗略的决策依据：**涉及平台 API 或组件的用编译期，纯逻辑差异用运行期，跨多处复用的能力做抽象层**。

uniapp 的 `picker` 组件就是个典型：它在小程序端映射为原生选择器，在 H5 端映射为 uniapp 自己的实现。这种映射由框架的抽象层完成，业务代码不需要写条件编译。

## API 速览

| API / 配置 | 所属 | 作用 | 关键细节 |
|---|---|---|---|
| `Page({})` | 小程序 | 注册页面 | 生命周期写在配置对象里 |
| `onLoad` | 小程序 | 页面首次加载 | 只触发一次，含路由参数 |
| `onShow` | 小程序 | 页面显示 | 每次显示都触发，含返回 |
| `onHide` | 小程序 | 页面隐藏 | 实例未销毁 |
| `setData` | 小程序 | 更新视图数据 | 走序列化跨线程 |
| `wx.request` | 小程序 | 网络请求 | 需配置合法域名 |
| `wx.cloud.callFunction` | 小程序 | 调用云函数 | 需开通云开发 |
| `wx.requestPayment` | 小程序 | 发起支付 | 参数由服务端签名 |
| `navigateTo` | 小程序 | 保留当前页跳转 | 页面栈上限 10 层 |
| `#ifdef` / `#ifndef` | uniapp | 条件编译 | 构建期裁剪 |
| `manifest.json` | uniapp | 平台配置 | appid 需按端区分 |
| `rpx` | 小程序 / uniapp | 响应式单位 | 750rpx 等于屏宽 |

## Demo 简单示例

一个同时处理「页面返回刷新」与「多端分享」的页面：

```vue
<template>
  <view class="page">
    <text class="title">{{ title }}</text>

    <!-- #ifdef MP-WEIXIN -->
    <button open-type="share">分享给好友</button>
    <!-- #endif -->

    <!-- #ifdef H5 -->
    <button @click="copyLink">复制链接</button>
    <!-- #endif -->

    <button @click="goEdit">去编辑</button>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';

const title = ref('详情页');
let needRefresh = false;

onLoad((query) => {
  title.value = query?.title ?? '详情页';
  fetchDetail();
});

onShow(() => {
  if (needRefresh) {
    fetchDetail();
    needRefresh = false;
  }
});

function fetchDetail() {
  // 拉取详情
}

function goEdit() {
  // 去编辑页前先把标记打开，返回时 onShow 读到它再刷新
  needRefresh = true;
  uni.navigateTo({ url: '/pages/edit/index' });
}

// #ifdef H5
function copyLink() {
  navigator.clipboard.writeText(location.href);
}
// #endif

// #ifdef MP-WEIXIN
import { onShareAppMessage } from '@dcloudio/uni-app';
onShareAppMessage(() => ({ title: title.value, path: '/pages/detail/index' }));
// #endif
</script>
```

`onShow` 配合 `needRefresh` 标记是处理「返回刷新」的标准模式：`goEdit` 往编辑页跳之前把标记置 `true`，返回时 `onShow` 看到标记就重新拉数据。标记只由这一处置位，其他进入页面的路径不会被误触发。

## 项目难点与解决方案

**难点：列表滚动卡顿，`setData` 是瓶颈。**

排查方式是在 `setData` 前后打时间戳，统计单次耗时与调用次数。常见问题是「每次滚动都 `setData` 整个列表」。修法是只更新可见区间、或者用 `recycle-view` 这类虚拟列表组件。

**难点：H5 正常，小程序白屏。**

小程序不支持部分 DOM/BOM API，也不支持某些 CSS 选择器（如 `*`）。构建产物里如果用了 `document`、`window`，逻辑层直接报错。用条件编译隔离，或者用 uniapp 的抽象 API（`uni.getSystemInfo` 替代 `window.navigator`）。

**难点：样式在小程序端尺寸不对。**

`px` 在小程序里不会自适应，需要 `rpx`。但 `rpx` 在 H5 端又需要框架转换，混用容易出现「一端正常一端偏大」。统一用 `rpx` 并确认构建配置开启了转换。

**难点：App 端白屏但 H5 正常。**

App 端是独立的 JS 引擎与原生渲染，某些语法（如可选链在低版本引擎）不被支持。检查 `manifest.json` 的编译目标版本，或升级基础库。

## 面试考点精讲

### 题目1：小程序为什么采用双线程模型

**【标准答案】**
> 双线程是用性能换安全与稳定的架构选择：逻辑层跑独立 JSCore，渲染层跑 WebView，两层不共享内存，逻辑层永远拿不到 DOM。

① **职责切分**：`Page({})` 注册的页面实例、业务 JS、`wx` 系列 API 全部跑在逻辑层，WXML 结构与 WXSS 样式由渲染层解析。两层运行环境不同，逻辑层连 `document` 都不存在，脚本注入改页面这条路被物理切断。

② **安全收益**：因为拿不到 DOM，第三方脚本即使被执行也改不了页面结构，只能通过 `setData` 走受控的数据通道。这是小程序敢开放大量第三方组件的底气，Web 端要靠 iframe 或 Shadow DOM 才能勉强做到的隔离，这里由运行时兜底。

③ **稳定收益**：两层是独立运行环境，渲染层 WebView 崩了逻辑层的页面栈还在，逻辑层报错也不必然白屏。反过来也一样，一层异常不会立刻把另一层拖下水，故障面被限制在半边。

④ **代价**：所有数据更新都要序列化后跨线程传输，`setData` 因此成为性能瓶颈的唯一入口，事件回传同样要序列化，滚动与输入这类高频交互的成本比 Web 高一个量级。之所以不采用 Web 的单线程加 DOM，是因为那样等于放弃对第三方脚本的隔离，安全性无法向平台方交代。

**【机制串联】**
业务 JS 调 `this.setData({...})` → 逻辑层把对象序列化 → 跨线程投递给渲染层 → 渲染层按 keyPath 合并数据后 diff 节点 → 更新 WXML → 触发 `setData` 的 callback。整条链路没有一步可以省略。

**【场景延伸】**
- 面试官追问为什么不能直接操作 DOM 来提性能。答：逻辑层根本没有 DOM，能做的只有削减 `setData` 的数据量与调用频次，或者把渲染压力交给 `recycle-view` 这类回收式列表组件。
- 面试官追问双线程是不是等于多进程。答：不等于，iOS 上逻辑层是独立 JSCore、渲染层是 WebView，Android 上逻辑层跑在独立 V8 线程，隔离级别按平台不同，不能一概说成多进程。

**【追问】**
- 逻辑层能不能拿到 `window`。答：不能，小程序没有 BOM，取设备信息要用 `wx.getSystemInfoSync`，跨端代码用 `uni.getSystemInfo`。
- 双线程下定时器准不准。答：`setTimeout` 在逻辑层执行，视图更新还要再跨一次线程，定时器到点不等于画面已更新，动画要用 CSS 过渡或 `wx.createAnimation`。

**【易错】** 把双线程说成「为了性能」。它恰恰是牺牲性能换安全与稳定，`setData` 的序列化开销就是这个选择的账单。

### 题目2：`setData` 为什么慢，怎么优化

**【标准答案】**
> `setData` 慢在三段开销：数据序列化、跨线程传输、渲染层 diff 与节点更新，三段成本都随数据量线性增长，优化只能从减少数据量和调用次数入手。

① **序列化**：`this.setData({ list: newList })` 会把整个 `list` 深拷贝成可跨线程传递的结构，列表长度 N 就是 N 份成本。改成按 keyPath 只传一个字段，例如 `this.setData({ 'list[3].title': title })`，成本从 O(N) 降到 O(1)。

② **传输**：跨线程投递要经过一次结构化传递，数据越大延迟越高，且无法与渲染并行。连续多次 `setData` 会排成多次通信，合并成一次能省掉中间排队的时间。

③ **渲染 diff**：渲染层拿到新数据后要对比 WXML 里绑定的字段并更新节点。传了模板里没用到的字段，序列化与传输照付，diff 阶段却完全用不上，等于白掏一次跨线程带宽。

④ **结构取舍**：不参与渲染的数据挂在页面实例上，如 `this.rawCache = []`，不进 `data`。之所以不图省事全塞 `data`，是因为 `data` 里每个字段都可能被序列化，省下的几行代码要用每次更新的带宽来还。边界是 `setData` 的 callback 在视图更新后才触发，不能当同步赋值用。

**【机制串联】**
调用 `setData` → 逻辑层按 keyPath 取值并序列化 → 跨线程投递 → 渲染层把值合并回数据源 → diff 出变更节点 → 更新视图 → 触发 callback。

**【场景延伸】**
- 长列表滚动时每帧都在 `setData`。答：只更新可见区间的数据，或换 `recycle-view` 这类回收式列表，滚动过程中不碰 `data` 里的全量数组。
- 一次交互要改十几个字段。答：先在 JS 里拼成一个对象，一次 `setData` 提交，不要写十几个连续调用。

**【追问】**
- 传了模板里没用到的字段会怎样。答：序列化与传输照付，diff 阶段被忽略，纯浪费，字段越多越明显。
- `setData` 之后立刻读 `this.data` 是新值吗。答：逻辑层的 `this.data` 同步更新，视图没有，所以读值可以、读渲染结果不行。

**【易错】** 把 `setData` 的 callback 当渲染完成的同步点去量布局，实际回调与首帧绘制之间仍有间隔。

### 题目3：条件编译和运行期判断的本质区别

**【标准答案】**
> 条件编译在构建期裁剪，不满足条件的代码根本不进产物；运行期判断把所有分支都打包，靠变量在运行时选一条走。前者省体积，后者省代码分支。

① **裁剪时机**：`#ifdef MP-WEIXIN` 由编译器在打包阶段求值，条件不成立的整段被移除，产物里搜不到对应字符串。`process.env.UNI_PLATFORM === 'h5'` 是普通 JS 表达式，两个分支都进包。

② **体积后果**：多端项目里每个端都带上一份其他端的代码，分支越多重复体积越大，首屏解析与编译时间一起涨。这是运行期判断在多端场景下最直接的账单。

③ **能力差异必须编译期**：平台专属组件在别端不存在，写进运行期分支即使不执行，编译或运行也可能直接报错。凡是 API 与组件级别的差异，只能用 `#ifdef` 与 `#ifndef`。

④ **轻量差异用运行期更划算**：埋点参数、文案这类不涉及 API 的差异，用运行期判断能少一堆重复模板，可读性更好。之所以不全都用编译期，是因为分支多了模板会碎成片段，维护成本反超体积收益。

**【机制串联】**
源码里的 `#ifdef` 注释块 → 编译器按目标平台求值 → 不匹配的整段剔除 → 进入 tree-shaking 与压缩 → 产出该平台专属包。运行期判断则原样进包，只在执行时走另一分支。

**【场景延伸】**
- 三端共用一段逻辑只差一个参数。答：抽成函数，参数在调用处用 `#ifdef` 分别赋值，函数体不带任何条件。
- 想让 `manifest.json` 按端写不同配置。答：配置文件里同样支持条件编译注释，按平台分别写 `appid` 与 `permissions`，别指望运行期改配置。

**【追问】**
- 条件编译的代码会不会被 tree-shaking 二次处理。答：不会，它在 tree-shaking 之前就被编译器删了，产物里连注释都不剩。
- 运行期判断能不能被 tree-shaking 救回来。答：只有条件表达式能静态求值时才可能，跨平台变量通常求不出来。

**【易错】** 以为 `#ifdef` 是运行时特性，在块里写有副作用的初始化，该端不执行导致状态缺失。

### 题目4：多端项目里「一套代码」到底能覆盖多少

**【标准答案】**
> 一套代码能覆盖业务逻辑、状态管理与页面结构，覆盖不了性能模型与平台能力，所以真实交付里它总是「一套逻辑加 N 套适配」。

① **能覆盖的部分**：基础视图标签、路由与页面栈操作、状态管理、请求封装，这些由 uniapp 统一，业务代码确实只写一遍。

② **覆盖不了的部分**：性能模型差异是硬边界。小程序走 `setData` 序列化，RN 走原生桥，Web 走 DOM，同一段渲染逻辑在三端的开销结构完全不同，优化手段无法共用。

③ **差异处理三层**：编译期 `#ifdef` 处理 API 与组件差异；运行期判断处理埋点参数这类轻量差异；抽象层封装高频能力，例如用 `uni.getSystemInfo` 替代 `window.navigator`，`picker` 在小程序端映射原生选择器、H5 端映射框架实现。

④ **成本要前置**：适配层维护成本必须在选型时算进工期。之所以不宣称一套代码全端跑，是因为适配层代码量在多端项目里通常占两到三成，且每次平台升级都要跟着改。

**【机制串联】**
选型 → 按能力差异、性能模型差异、发布链路差异三层拆解 → 编译期裁剪掉不可用的 API → 抽象层兜住高频调用 → 剩余差异写成适配层并登记文档。

**【场景延伸】**
- 只覆盖 H5 与小程序两端。答：值得，两端生态接近、`#ifdef` 分支少，收益主要来自路由与组件复用。
- 要加 App 端且要求原生体验。答：把渲染密集的页面单独用原生或 `renderjs` 写，其余页面继续复用，不要强行一套渲染到底。

**【追问】**
- 抽象层能不能抹平性能差异。答：不能，它只统一调用形式，`setData` 的序列化成本不会因为换了个函数名就消失。
- 多端适配工作量怎么估。答：按平台 API 调用点、平台专属组件、样式单位三类清点，每类单独估。

**【易错】** 把「一套代码」理解成「一份产物」。每个端都要独立构建、独立发布，产物天然是多份。

## 验证与边界

- `setData` 的耗时可以用 `wx.getPerformance()` 或真机调试的性能面板测，模拟器数据不可信。
- 条件编译是否真的裁剪，直接看构建产物里有没有对应代码，比读文档可靠。
- 小程序的域名白名单在开发工具里可以关闭校验，真机必须配好，否则请求全部失败。
- 本文的页面结构与 API 按上面的示例组织，微信小程序的基础库版本差异会影响部分 API 可用性，接入前查官方兼容性表。

## 参考文档

**标准 API**

- 微信小程序页面生命周期：https://developers.weixin.qq.com/miniprogram/dev/framework/app-service/page.html
- 微信小程序 `setData`：https://developers.weixin.qq.com/miniprogram/dev/reference/api/Page.html#setData
- 微信小程序路由：https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html
- uni-app 条件编译：https://uniapp.dcloud.net.cn/tutorial/platform.html
- uni-app `manifest.json`：https://uniapp.dcloud.net.cn/collocation/manifest.html

**第三方库**

- `@dcloudio/uni-app`：https://www.npmjs.com/package/@dcloudio/uni-app

**验证工具链**

- 微信开发者工具：https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html
- HBuilderX：https://www.dcloud.io/hbuilderx.html

## 总结

小程序的性能问题九成出在 `setData`，跨端项目的维护问题九成出在差异治理。前者是架构决定的，后者是工程决策决定的。

判断一个多端项目是否健康，看两件事：`setData` 的调用频率与数据量，以及构建产物里有没有混进其他端的代码。
