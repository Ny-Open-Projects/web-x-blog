# 深入前端: 多端开发-RN桥接机制与新架构

## 纲要

React Native 的运行链路可以压缩成一句话：JS 代码先被 Metro 打成 bundle，交给 Hermes 执行，执行结果经 JS Bridge 送到原生线程，原生线程按 render、commit、mount 三个阶段更新视图。这条链路可以用一张图讲完，配套三个必须记住的术语：Metro 是专属打包器，Hermes 是 JS 引擎，JS Bridge 是线程之间的桥。

新架构的改动集中在两处。渲染器换成 Fabric，原生模块与原生组件分别换成 Turbo Native Module 与 Fabric Native Components，旧的 Native Modules 写法被替代。这三件事要反复强调，因为面试里问新架构，答不到模块与渲染器这两个重构点，基本等于没答。

| 环节 | 角色 | 关键描述 | 关键产物 |
|---|---|---|---|
| 编写 | 业务代码 | 本质是字符串 | JS 与 JSX 源码 |
| 打包 | Metro | 专属打包器，转译交给 Babel | 单个 bundle，产物为 `index.android.bundle` / `index.ios.bundle` |
| 执行 | Hermes | 为原生运行优化的 JS 引擎 | 执行字节与调用指令 |
| 通信 | JS Bridge | 连接 JS 线程与原生线程 | 异步消息 |
| 渲染 | Fabric | 新渲染系统 | 原生视图更新 |
| 原生能力 | Turbo Native Module | 替代旧 Native Modules | 平台能力封装 |

本文只讲桥接与新架构，样式与导航不在范围内。JSI 的内部实现与 Fabric 的 C++ 层细节同样不展开，正文严格停在这条链路与两个重构点上，不补没有依据的机制。

## 为什么需要一座桥

React 负责描述界面，真正画像素的是平台。网页里这一层是 React DOM，移动端里这一层是 React Native。这件事讲得直白一点：React 和 React DOM 分家之后，上层是 React 的抽象，下层可以换宿主，React Native 就是移动端的宿主适配层。项目依赖里只有 React 与 React Native，没有 React DOM，原因就在这里。

既然上层是 JS，下层是原生，两者之间必须有通信通道。答案就是 JS Bridge：JS 线程负责执行逻辑与发起网络请求，UI 线程负责渲染与手势，两个线程通过 bridge 传递消息。这个模型决定了 React Native 的两个基本特征：跨平台复用 JS 逻辑，以及通信本身有成本。

```mermaid
flowchart LR
    A[JS 源码] --> B[Metro 打包]
    B --> C[bundle index.js]
    C --> D[Hermes 执行]
    D --> E[JS Bridge 消息]
    E --> F[原生线程]
    F --> G[render commit mount]
    G --> H[原生视图更新]
    H -->|事件回传| E
```

这张图里有两个方向。向下是渲染指令，向上是用户事件与原生回调。可以把它概括成事件触发后走三个阶段再更新视图，实际上每次交互都在这条环路上跑一圈。

通信成本来自序列化与线程切换。JS 侧的数据结构要变成 bridge 能传的形态，原生侧再还原；跨线程要排队，不能同步返回。序列化的具体格式不属于本文范围，但消息传递是 bridge 的职责，这一点足以解释为什么频繁跨线程调用会卡。

## Metro：从源码到单个 bundle

Metro 是 React Native 专属的 JS 打包器。它和 Babel 常被放在一起提，但两者不在同一层：Babel 是语法转换器，负责把源码转成源码；Metro 是打包器，负责模块解析、打包、增量构建，转译这一步是它内部通过 `babelTransformerPath` 调 Babel 完成的。另外它还带热更新能力。

启动开发服务时，Metro 监听 8081 端口。执行启动命令后控制台会打印出服务端口，用浏览器打开根路径看到的是一段提示，说明这是 React Native 的包服务，不能当网页用。原因是根路径只是 Metro 的开发服务落地页，不是页面本身；而请求 `/index.bundle?platform=ios` 拿到的虽然是纯 JS 文本，浏览器也能解析，但这份 bundle 运行时依赖原生注入的全局对象（`__fbBatchedBridge`、`NativeModules` 等）以及 Hermes 提供的宿主能力，脱离 App 就执行不下去。

```bash
# 启动 Metro 开发服务，默认监听 8081
npm start
```

```js
// metro.config.js 决定入口与转换规则
const { getDefaultConfig } = require('metro-config');

module.exports = (async () => {
  const config = await getDefaultConfig();
  return {
    ...config,
    resolver: {
      ...config.resolver,
      sourceExts: [...config.resolver.sourceExts, 'mjs']
    }
  };
})();
```

打包的结果是一个 JS 文件。翻构建产物能看到，每个平台最终只产出一个 bundle，所有模块都被打进去，再由原生壳子加载：开发期是 `index.bundle`，正式构建的产物名是 `index.android.bundle` 与 `index.ios.bundle`。这一点和 Webpack 的多 chunk 思路不同：移动端没有浏览器按需加载 HTML 的机制，bundle 通常整体下发，靠增量更新与热更新降低传输成本。

| 能力 | Metro | 说明 |
|---|---|---|
| 模块解析 | 支持 | 按 Node 解析规则找依赖 |
| 打包 | 支持 | 产出单个 bundle |
| 增量构建 | 支持 | 只重编变化模块 |
| 热更新 | 支持 | 开发期替换模块 |
| 代码分割 | 非重点 | 按需加载未展开 |

## Hermes：换掉 JS 引擎意味着什么

Hermes 是 React Native 使用的 JS 引擎。把它和 V8、SpiderMonkey 放在一类里比较时，差别在定位：它是为原生运行优化的引擎，不是浏览器引擎。引擎负责执行 bundle，桥接负责把执行结果送到原生。

换引擎带来的直接变化是启动路径。浏览器引擎通常要在运行时解析源码再执行，移动端更在意冷启动时间，所以需要一个启动更快的执行模型。字节码预编译的细节不在本文范围内，只说明 Hermes 是优化过的引擎，这个边界要守住，不能把 V8 的优化手段直接套过来讲。

```mermaid
flowchart TD
    A[Metro 产出 bundle] --> B[Hermes 加载]
    B --> C[执行 JS 逻辑]
    C --> D{需要原生能力}
    D -->|是| E[经 bridge 调用原生模块]
    D -->|否| F[纯 JS 计算]
    E --> G[原生返回结果]
    G --> C
    F --> H[生成视图描述]
    H --> I[Fabric 渲染]
```

这张图把纯 JS 与跨桥两条路径分开。纯计算不需要过桥，代价只是 JS 执行时间；一旦碰原生能力，就要付序列化与线程切换的成本。性能优化的大部分工作，本质是减少第二条路径的次数与数据量。

## JS Bridge 的实际形态

讲开发服务时有个容易误解的细节：Metro 跑在 8081，看起来像一个网页服务，但直接用浏览器打不开。原因不是端口错，也不是什么「协议解析器」缺失，而是根路径返回的是开发服务落地页；bundle 虽然是纯 JS，却依赖原生注入的全局对象与宿主环境，离开 App 就跑不起来。这个现象说明的是 JS 代码与原生宿主之间的耦合，而不是某种私有协议。

在 iOS 侧，壳子加载开发服务上的 bundle，拿到后交给引擎执行；在 Android 侧同理。发布时 bundle 随安装包一起下发，开发时从 8081 拉取，两条路径共用同一套加载逻辑。

```ts
// 原生模块在 JS 侧的调用形态，方法名由模块定义决定
NativeLocalStorage.setItem('token', 'abc123');

const token = await NativeLocalStorage.getItem('token');
```

这段示例的模块名与方法名对应本地存储案例。它说明桥接的消费方式：JS 侧看起来是普通函数调用，实际是一次跨线程消息，返回值不是同步的，所以方法声明成 Promise、调用处用 `await`。

| 维度 | 开发期 | 发布期 |
|---|---|---|
| bundle 来源 | Metro 服务 8081 | 安装包内置 |
| 更新方式 | 热更新替换模块 | 增量更新或整包 |
| 调试 | 开发者工具与日志 | 崩溃与埋点 |
| 失败表现 | 白屏、连不上服务 | 启动崩溃、模块缺失 |

## 新架构的两个重构点

新架构的第一处是渲染器。Fabric 是 React Native 新的渲染系统，把渲染拆成 render、commit、mount 三个阶段做优化，并提供跨平台组件来抹平平台差异。旧的渲染链路依赖桥做 UI 指令传递，新渲染器把这一步收得更紧。

第二处是原生能力的接入方式。旧写法叫 Native Modules，新写法分两类：原生模块叫 Turbo Native Module，原生组件叫 Fabric Native Components。这两个名字要分开记，因为它们解决的是不同问题：前者提供能力，比如持久化、通知、网络事件；后者提供 UI，比如原生小部件与控制器。

```mermaid
flowchart TB
    subgraph 旧架构
        A1[JS] --> B1[Bridge] --> C1[Native Modules]
        A1 --> D1[Bridge] --> E1[UI Manager]
    end
    subgraph 新架构
        A2[JS] --> B2[Turbo Native Module]
        A2 --> C2[Fabric 渲染器]
        C2 --> D2[Fabric Native Components]
    end
```

这张对比图只表达结构变化，不表达性能数字。这里没有量化数据，也不编造倍数。能确定的结论是：模块与组件被拆成两条明确的接入路径，渲染器独立成层，桥不再是唯一通道。

## 原生模块怎么接进来

以本地存储为例，一条完整的接入链是这样的。JS 侧先定义类型，放在 `specs` 目录下的 TypeScript 文件里；然后运行生成脚本，把类型定义变成各平台可实现的接口；接着在 iOS 与 Android 各自实现，最后注册到平台。

```ts
// specs/NativeLocalStorage.ts
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  setItem(key: string, value: string): void;
  // 异步方法的返回值只能是 void 或 Promise，不能直接写 string
  getItem(key: string): Promise<string | null>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeLocalStorage');
```

这段类型声明对应两步：先写 `specs`，再生成代码。生成工具的具体命令依版本而变，这里只写流程，不硬写命令参数，避免与装到的版本不匹配。

iOS 侧用 Objective-C 实现，方法通过运行时暴露给桥。过程是创建类、实现方法、在头文件里声明，再通过宏把模块注册出去。Android 侧可以用 Java 或 Kotlin，实现后要在 `PackageList` 里注册，否则 JS 侧拿不到模块。

```java
// Android 侧实现示意，注册到 PackageList 后才可见
public class NativeLocalStorageModule extends ReactContextBaseJavaModule {
  private final SharedPreferences prefs;

  public NativeLocalStorageModule(ReactApplicationContext context) {
    super(context);
    this.prefs = context.getSharedPreferences("storage", Context.MODE_PRIVATE);
  }

  @Override
  public String getName() {
    return "NativeLocalStorage";
  }

  @ReactMethod
  public void setItem(String key, String value) {
    prefs.edit().putString(key, value).apply();
  }

  // 异步方法必须是 void 返回值，结果通过 Promise 回传
  @ReactMethod
  public void getItem(String key, Promise promise) {
    promise.resolve(prefs.getString(key, null));
  }
}
```

平台差异落在存储实现上：iOS 用 `NSUserDefaults`，Android 用 `SharedPreferences`。这两个 API 点明了同一个 JS 接口背后可以是完全不同的原生实现，这正是模块化的价值。

| 步骤 | 产物 | 所在位置 | 失败表现 |
|---|---|---|---|
| 定义类型 | `specs` 下的 TS 文件 | JS 工程 | 生成脚本找不到接口 |
| 生成代码 | 平台接口骨架 | 生成目录 | 编译报缺方法 |
| iOS 实现 | Objective-C 类 | iOS 工程 | 模块未注册 |
| Android 实现 | Java 或 Kotlin 类 | Android 工程 | `PackageList` 未注册 |
| 安装依赖 | Pods 与 Gradle 依赖 | 平台工程 | 链接失败 |

这块给的态度是务实的：没有原生基础的开发者先了解流程即可，真实项目里通常由 iOS 与 Android 团队提供模块，前端负责调用与封装。这个分工比让前端硬写 Objective-C 更常见。

## API 速览

| API 或术语 | 作用 | 典型场景 | 注意 |
|---|---|---|---|
| Metro | JS 打包器 | 产出单个 bundle | 默认监听 8081 |
| `metro.config.js` | 打包配置 | 入口与解析规则 | 改完要重启服务 |
| Hermes | JS 引擎 | 执行 bundle | 不是浏览器引擎 |
| JS Bridge | 线程通信 | JS 与原生互调 | 异步且有序列化成本 |
| Fabric | 新渲染系统 | render、commit、mount | 与旧渲染链路不同层 |
| Turbo Native Module | 新原生模块形态 | 持久化、通知 | 替代旧 Native Modules |
| Fabric Native Components | 新原生组件形态 | 原生小部件 | 与模块分开讨论 |
| `TurboModuleRegistry` | 模块注册入口 | JS 侧取模块 | 名字要与原生一致 |
| `PackageList` | Android 模块注册 | 注册自定义模块 | 漏注册则取不到 |
| `NSUserDefaults` | iOS 存储 | 本地存储实现 | 平台专有 |
| `SharedPreferences` | Android 存储 | 本地存储实现 | 平台专有 |
| `Platform.OS` | 平台判断 | 分支逻辑 | 运行期取值 |

## Demo 简单示例

下面用一个最小闭环串起桥接链路：JS 侧定义模块接口，调用写入与读取，原生侧用平台存储实现，最后在界面里展示结果。

```ts
// specs/NativeLocalStorage.ts
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  setItem(key: string, value: string): void;
  getItem(key: string): Promise<string | null>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeLocalStorage');
```

```tsx
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import NativeLocalStorage from './specs/NativeLocalStorage';

export default function App() {
  const [token, setToken] = useState('');

  useEffect(() => {
    NativeLocalStorage.setItem('token', 'abc123');
    NativeLocalStorage.getItem('token').then(value => setToken(value ?? ''));
  }, []);

  return (
    <View>
      <Text>token: {token}</Text>
    </View>
  );
}
```

```objc
// iOS 侧实现的关键片段
@implementation NativeLocalStorage
RCT_EXPORT_MODULE()

RCT_EXPORT_METHOD(setItem:(NSString *)key value:(NSString *)value)
{
  [[NSUserDefaults standardUserDefaults] setObject:value forKey:key];
}

RCT_EXPORT_METHOD(getItem:(NSString *)key
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *value = [[NSUserDefaults standardUserDefaults] stringForKey:key];
  resolve(value);
}
@end
```

三个片段合起来看，JS 侧只关心接口，原生侧只关心平台能力，中间的序列化与线程调度由 bridge 完成。这套流程可以概括为「桥接后暴露给外部使用」，这个说法准确地描述了职责划分：接口声明在 JS，实现在原生，通道由 bridge 负责。

## 项目难点与解决方案

### 难点一：开发服务能起但页面白屏

现状是 Metro 启动成功，端口也打印出来了，模拟器打开却是白屏或提示连不上。原因是 bundle 没有正确加载，可能是 8081 被占用，也可能是客户端没有连到同一台机器。用浏览器访问 8081 看到的是开发服务提示，这说明服务本身正常，问题在客户端取包链路。解法是先确认端口占用，再确认设备与开发机在同一网段，最后看客户端日志里的加载报错。

### 难点二：自定义模块在 JS 侧拿不到

现状是原生代码写完了，JS 调用时报模块为空。原因通常有两个：Android 忘记在 `PackageList` 注册，或者模块名与 JS 侧声明不一致。注册这一步要反复强调，因为它是运行时发现模块的唯一入口。解法是把注册、命名、重新编译三件事按顺序检查，改完原生代码必须重新构建，热更新不会带上新的原生模块。

### 难点三：跨线程调用把列表滚动拖卡

现状是列表滚动时卡顿，日志显示每帧都在调原生方法。原因是 bridge 调用是异步且要序列化，高频调用会排队。这里没有量化方案，但 JS 线程与 UI 线程的分工是明确的。解法是把多次调用合并成一次批量接口，把能放 JS 侧的计算留在 JS 侧，滚动过程中避免同步取原生数据。

## 面试考点精讲

### 题目一：React Native 为什么需要 JS Bridge，它带来的代价是什么

**【标准答案】**
> React Native 的 JS 逻辑跑在 JS 线程，界面由原生线程渲染，两者必须通过 JS Bridge 传递消息，代价是序列化与线程切换带来的延迟。

① **宿主不同**：React 只负责描述界面，真正渲染的是平台。项目里没有 React DOM，只有 React 与 React Native，说明移动端换了一个宿主，JS 与原生是两套运行时。

② **线程分工**：JS 线程执行逻辑与网络请求，UI 线程负责界面与手势。bridge 连接这两个线程，所有跨线程动作都要过桥。

③ **通信是异步的**：bridge 传消息不能同步返回，调用方要等回调。消息传递是 bridge 的唯一职责，这解释了为什么原生方法在 JS 侧看起来像异步函数。

④ **代价换来复用**：过桥有成本，但一套 JS 逻辑可以同时跑 iOS 与 Android，省掉两套业务实现。取舍在于把跨桥调用控制在必要范围，高频小调用合并成批量接口。

**【机制串联】**
JS 代码由 Hermes 执行，遇到原生能力时把调用序列化成消息交给 bridge，原生线程处理后把结果回传，JS 收到回调继续执行，界面更新再由渲染器下发到原生视图。

**【场景延伸】**
- 如果列表滚动要读原生数据。答：不要在滚动回调里逐次过桥，先批量取回再在 JS 侧计算。
- 如果只是纯计算。答：留在 JS 线程，不触发 bridge，避免无谓的序列化。

**【追问】**
- bridge 是同步还是异步。答：异步，消息排队后由另一线程处理，所以不能当同步函数用。
- 没有 bridge 行不行。答：新架构减少了桥的参与，但跨语言调用仍需通道，目前讲到的只是模块与渲染器重构，没有说桥被完全移除。

**【易错】** 把 bridge 当成零成本函数调用，在动画或滚动回调里高频调用原生方法。

### 题目二：新架构改了什么，Turbo Native Module 与 Fabric 分别解决什么

**【标准答案】**
> 新架构重构了渲染器与原生能力接入：Fabric 接管渲染，Turbo Native Module 接管原生模块，Fabric Native Components 接管原生组件。

① **渲染器换层**：Fabric 是新的渲染系统，按 render、commit、mount 三个阶段组织更新，并提供跨平台组件抹平差异。它替代的是旧的 UI 指令链路。

② **模块换形态**：旧的 Native Modules 被 Turbo Native Module 取代，用于持久化、通知、网络事件这类能力。模块与组件要分开讲，因为两者的消费方式不同。

③ **组件换形态**：原生 UI 部件走 Fabric Native Components，比如原生小部件与控制器。它和模块不是一回事，混着答会显得没分清层次。

④ **取舍是改造成本**：新架构带来更明确的接入协议，但已有原生模块要按新接口重写，类型定义、生成、注册三步都不能少。可行的路径是先把新项目按新写法搭起来，老项目按模块逐步迁移。

**【机制串联】**
JS 侧在 `specs` 里声明接口，生成脚本产出平台骨架，iOS 与 Android 各自实现并注册，运行时 JS 通过注册名拿到模块；渲染侧由 Fabric 接管组件树，按三阶段把变更落到原生视图。

**【场景延伸】**
- 如果团队要接一个扫码能力。答：按 Turbo Native Module 写，JS 只声明接口，原生实现扫码并回传结果。
- 如果要嵌一个原生地图控件。答：走 Fabric Native Components，属于组件而不是模块。

**【追问】**
- 旧 Native Modules 还能用吗。答：新写法已经替代旧写法，迁移期可能共存，但新项目应按新形态组织。
- Fabric 和 Hermes 是一回事吗。答：不是，Fabric 管渲染，Hermes 管 JS 执行，一个在渲染层一个在引擎层。

**【易错】** 把 Turbo Native Module 说成渲染器，把 Fabric 说成 JS 引擎，两个重构点直接错位。

### 题目三：一个自定义原生模块从声明到可调用要经过哪些步骤

**【标准答案】**
> 先在 `specs` 里用 TypeScript 声明接口，再生成平台骨架，iOS 与 Android 分别实现并注册，最后重新构建让 JS 侧按名字取到模块。

① **声明接口**：JS 侧建 `specs` 目录，写类型定义，方法签名要完整。这一步放在最前面，因为后续生成与实现都以它为准。

② **生成骨架**：运行生成脚本，把类型定义变成平台可实现的接口。生成、安装依赖、构建三步的顺序不能颠倒。

③ **平台实现**：iOS 用 Objective-C 或 Swift 实现并通过宏暴露，Android 用 Java 或 Kotlin 实现并在 `PackageList` 注册。注册是运行时发现模块的入口。

④ **取舍是维护成本**：原生模块能力强但要多维护两套平台代码，能用纯 JS 库解决的需求不该写原生。务实的做法是前端先了解流程，真实项目由原生团队提供模块。

**【机制串联】**
TypeScript 声明生成接口骨架，iOS 与 Android 各自实现方法并注册模块名，构建时把原生代码编进安装包，运行时 JS 通过注册名取得模块实例，调用经 bridge 到达原生实现。

**【场景延伸】**
- 如果模块要返回异步结果。答：用 Promise 形态暴露，JS 侧 await 结果，避免回调地狱。
- 如果只在 Android 需要该能力。答：仍要提供 iOS 的空实现或降级实现，否则 iOS 侧取模块会失败。

**【追问】**
- 改完原生代码为什么热更新没生效。答：热更新只换 JS，原生模块必须重新编译安装。
- 模块名写错会怎样。答：JS 侧取到空值或直接抛错，命名一致要列为排查重点。

**【易错】** 只写了原生实现却忘了在 `PackageList` 注册，代码编译通过但运行时找不到模块。

## 参考文档

- https://reactnative.dev/docs/architecture-overview
- https://reactnative.dev/docs/turbo-native-modules-introduction
- https://reactnative.dev/docs/fabric-native-components-introduction
- https://metrobundler.dev/docs/configuration
- https://reactnative.dev/docs/hermes
- https://reactnative.dev/docs/native-platform
- https://reactnative.dev/docs/performance

## 总结

React Native 的运行链路是三段：Metro 把源码打成单个 bundle，Hermes 执行这个 bundle，JS Bridge 把执行结果送到原生线程，原生线程按 render、commit、mount 更新视图。桥的存在是跨平台复用的前提，也是性能成本的主要来源，减少过桥次数比优化单次调用更有效。新架构把渲染器换成 Fabric，把原生能力拆成 Turbo Native Module 与 Fabric Native Components，接入一个模块要走声明、生成、实现、注册四步，缺一步就在运行时报错。JSI 与 Fabric 的内部实现不在本文范围内，结论收在这条链路和两个重构点上。
