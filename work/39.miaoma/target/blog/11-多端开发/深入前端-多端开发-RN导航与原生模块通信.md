# 深入前端: 多端开发-RN导航与原生模块通信

## 纲要

移动端的路由比网页复杂。网页有地址栏、有历史记录、有浏览器提供的 `pushState` 与 `popState`，React Router 只需要在这些能力上做一层封装。移动端没有地址栏，也没有浏览器历史，路由状态必须由应用自己在内存里维护，页面切换还要带动画与手势。回到原理看，一个路由库最小要有三样东西：历史记录栈、`push` 与 `pop` 方法、以及一个能被外部订阅的监听函数。

React Navigation 就是把这个最小模型落到原生上。它把路由拆成几个包：核心包提供容器与导航上下文，`native-stack` 提供原生堆栈，`bottom-tabs` 提供底部标签栏，另外还有屏幕管理与安全区两个配套库。典型的结构是 Stack 包住 Tab，Tab 里放具体页面，所有内容被 `NavigationContainer` 包裹。

| 能力 | 网页路由 | React Native 路由 | 差异来源 |
|---|---|---|---|
| 历史记录 | 浏览器维护 | 内存中的栈 | 没有地址栏 |
| 前进后退 | `pushState`、`popState` | 栈的 push 与 pop | 由导航器实现 |
| 路由变化监听 | `popstate`、`hashchange` | 导航状态订阅 | 由容器下发 |
| 页面切换动画 | 无原生动画 | 原生转场 | 平台提供 |
| 深层链接 | URL 直达 | 由导航配置映射 | 需要额外配置 |

本文只讲导航库的结构与原生模块的调用路径，不展开 Metro、Hermes、JS Bridge 与 Fabric 这条底层链路，也不重复新架构的渲染器细节。

## 路由库的最小模型

给判断标准先定一条：不管用什么路由库，核心 API 就三部分。第一部分是历史记录栈，保存访问过的页面；第二部分是 `push` 与 `pop`，负责入栈与出栈；第三部分是订阅函数，让外部能在路由变化时做事情。

这个模型和网页一一对应。网页的历史记录栈由浏览器维护，`pushState` 写入新记录，`popState` 在前进后退时触发，`hashchange` 监听哈希变化。React Navigation 把这套能力搬进内存，再补上原生转场与手势，就成了移动端路由。

```mermaid
flowchart LR
    A[用户点击] --> B[导航器 push]
    B --> C[历史记录栈]
    C --> D[渲染目标 Screen]
    D --> E[订阅者收到变化]
    E --> F[埋点或权限校验]
    C -->|返回| G[导航器 pop]
    G --> D
```

这张图说明导航器不是一个页面切换工具，而是一个状态机。栈是状态，跳转是状态迁移，渲染只是状态的投影。理解这一点，后面 Stack 与 Tab 的嵌套关系就顺了。

还有一个常被低估的事实：路由是应用开发里坑最多的部分。原因在于它同时牵扯三件事：导航结构、页面生命周期、平台手势。任何一件没对齐，表现都是点了没反应或者返回错页。

## React Navigation 的包结构

这四个依赖的分工要拆清楚。核心是 `@react-navigation/native`，提供 `NavigationContainer` 与导航上下文；堆栈用 `@react-navigation/native-stack`，导出 `createNativeStackNavigator`；底部标签用 `@react-navigation/bottom-tabs`，导出 `createBottomTabNavigator`。另外两个是配套库：`react-native-screens` 负责原生屏幕管理，属于性能优化；`react-native-safe-area-context` 提供安全区能力。

```bash
npm install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npm install react-native-screens react-native-safe-area-context
```

安装之后要重新构建原生工程，因为 `react-native-screens` 与 `react-native-safe-area-context` 含原生代码，原生堆栈依赖它们提供的原生视图。依赖没装全时初始化会失败，表现为启动即报错，补装后恢复。

| 包 | 作用 | 主要导出 | 是否含原生代码 |
|---|---|---|---|
| `@react-navigation/native` | 导航容器与上下文 | `NavigationContainer` | 否 |
| `@react-navigation/native-stack` | 原生堆栈 | `createNativeStackNavigator` | 否（原生视图来自 `react-native-screens`） |
| `@react-navigation/bottom-tabs` | 底部标签 | `createBottomTabNavigator` | 否（原生视图来自 `react-native-screens`） |
| `react-native-screens` | 原生屏幕管理 | 屏幕容器 | 是 |
| `react-native-safe-area-context` | 安全区 | 安全区容器与 Hook | 是 |

## Stack 与 Tab 的嵌套关系

搭建顺序通常是先写底部标签，再写堆栈，最后把标签放进堆栈。这个顺序不是随意定的。只要涉及页面，就一定会有一个堆栈型导航器，它是最上层；底部标签、抽屉这些都要放在堆栈下面。

```jsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function Tabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Topics" component={TopicsScreen} />
    </Tab.Navigator>
  );
}

export default function Navigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Detail" component={DetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
```

这段代码对应的结构是：`Stack` 在最外层，`Tabs` 作为一个 Screen 挂在堆栈里，`Detail` 是堆栈里的另一个页面。从 `Home` 进 `Detail` 是堆栈入栈，返回是出栈；在 `Home` 与 `Topics` 之间切换是标签切换，不改变堆栈深度。

```mermaid
flowchart TB
    A[NavigationContainer] --> B[Stack.Navigator]
    B --> C[Stack.Screen Tabs]
    B --> D[Stack.Screen Detail]
    C --> E[Tab.Navigator]
    E --> F[Tab.Screen Home]
    E --> G[Tab.Screen Topics]
```

嵌套顺序反过来会出问题。把 Stack 放进 Tab，每个标签各自维护一套堆栈，跨标签跳转时返回路径会断，用户按返回可能直接退出应用。正确写法把堆栈提到最外层，标签只是堆栈里的一个节点，返回路径始终连续。

`NavigationContainer` 是最容易被漏掉的一层。写完导航器直接渲染，会报错提示缺少容器，补上之后才正常。它的作用是持有导航状态、向下提供上下文、把深层链接与状态变化接进来。没有它，`Screen` 拿不到导航上下文。

## 目录组织：screens 与 navigator

一套常见的目录约定是：页面组件放 `screens`，路由配置放 `navigator`，`App.tsx` 只负责引入导航器并渲染。这个约定解决的是入口文件膨胀的问题，一开始把所有页面写在 `App.tsx` 里，后来拆出去，入口只剩几行。

```text
src/
  screens/
    HomeScreen.tsx
    TopicsScreen.tsx
    DetailScreen.tsx
  navigator/
    index.tsx
  App.tsx
```

```tsx
import Navigator from './navigator';

export default function App() {
  return <Navigator />;
}
```

命名的差异也值得说一句：网页端把页面叫 `views`，移动端叫 `screens`，指的是同一层东西，都是整屏内容。这个命名不是强制的，但团队统一之后，路由配置一眼能看出哪些是整屏页面。

## 跳转与返回

导航结构定好之后，跳转由导航器提供的方法触发。常见做法是在按钮上绑定 `onPress`，在回调里执行跳转，从 `Home` 进 `Detail`，再返回。写法上要注意两点：跳转方法来自导航上下文，不是全局函数；页面必须注册在某个导航器里，否则拿不到上下文。

```tsx
export default function HomeScreen({ navigation }) {
  return (
    <View>
      <Button
        title="查看详情"
        onPress={() => navigation.navigate('Detail', { id: 42 })}
      />
    </View>
  );
}
```

这段示例里的 `navigation.navigate` 是导航器注入的能力，参数一是注册时写的 `name`，参数二是传给目标页的数据。三个页面互相跳转时，`Home`、`Detail`、`Topic` 都在堆栈里注册，跳转时按名字找目标。

返回有两种触发方式：系统手势或返回键，以及代码调用 `goBack`。手势返回由原生堆栈处理，不需要额外代码；代码返回适合在提交成功后自动回退。参数校验与深链映射是另外两块内容，本文不展开。

| 动作 | 触发方式 | 栈变化 | 注意 |
|---|---|---|---|
| 进入详情 | `navigate` | 入栈 | 名字要与注册一致 |
| 返回上一页 | 手势或 `goBack` | 出栈 | 手势由原生处理 |
| 切换标签 | 点击标签 | 堆栈不变 | 标签在堆栈内部 |
| 重置路由 | 重置动作 | 替换栈 | 登录失效场景常用 |

## 原生模块：能力从哪来

导航解决页面之间的跳转，原生模块解决 JS 拿不到的能力。原生能力分成两类：模块与组件。模块提供功能，比如持久化数据、持久化通知、网络事件；组件提供 UI，比如原生小部件与控制器。新架构下前者叫 Turbo Native Module，后者叫 Fabric Native Components。

```mermaid
sequenceDiagram
    participant UI as 页面组件
    participant JS as JS 线程
    participant Bridge as JS Bridge
    participant Native as 原生线程
    UI->>JS: 点击触发调用
    JS->>Bridge: 序列化方法与参数
    Bridge->>Native: 投递消息
    Native->>Native: 执行平台实现
    Native->>Bridge: 返回结果
    Bridge->>JS: 回调或 Promise
    JS->>UI: 更新状态并重渲染
```

这条链路里有两个观察点。第一，调用是异步的，页面不能假设下一行就能拿到结果；第二，返回的数据要经过序列化，复杂对象要么拆成基本类型，要么在原生侧先转成字符串。

以本地存储为例：JS 侧调用一个模块方法写入键值，原生侧 iOS 用 `NSUserDefaults`，Android 用 `SharedPreferences`，读取时再按同一个键取回。这个例子把跨平台抽象讲透了，同一个 JS 接口，两套平台实现。

```ts
// specs/NativeLocalStorage.ts —— 模块的接口声明
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  setItem(key: string, value: string): void;
  // 声明为 Promise：异步方法的返回值只能是 void 或 Promise
  getItem(key: string): Promise<string | null>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeLocalStorage');
```

```ts
import NativeLocalStorage from './specs/NativeLocalStorage';

export function saveToken(token: string) {
  NativeLocalStorage.setItem('token', token);
}

export function readToken(): Promise<string | null> {
  return NativeLocalStorage.getItem('token');
}
```

```tsx
// 页面里消费，注意返回值是 Promise，要等它 resolve
import { useEffect, useState } from 'react';
import { readToken } from '../native/storage';

function useToken() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    readToken().then(setToken);
  }, []);

  return token;
}
```

示例中把模块调用包了一层函数，业务页面不直接依赖模块名。这样做的好处是平台差异与空值处理收在一处，页面只关心有没有令牌。

如果确实要同步返回（比如首屏初始化时读一个极小的配置），原生侧必须显式声明阻塞方法：Android 用 `@ReactMethod(isBlockingSynchronousMethod = true)`，iOS 用 `RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD`。这类方法会阻塞 JS 线程，官方文档明确不推荐，所以本文的示例统一走 Promise，页面用 `useEffect` 加 `setState` 接结果。

## 模块注册与平台差异

原生模块要能被 JS 找到，必须在平台上注册。Android 侧的关键是 `PackageList`，所有自定义模块都要加进去；iOS 侧通过宏把模块暴露给桥。漏掉注册的表现是 JS 侧拿到空值，代码不报语法错，排查时容易误判成接口写错。

```java
// Android 注册示意，模块必须进入 PackageList
public class CustomPackage implements ReactPackage {
  @Override
  public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    List<NativeModule> modules = new ArrayList<>();
    modules.add(new NativeLocalStorageModule(context));
    return modules;
  }
}
```

平台差异不只在存储 API，还在权限与生命周期。通知、相册、定位这类能力需要声明权限，用户拒绝后要有降级路径。权限配置的逐项细节本文只点到为止，避免写出与具体平台版本不符的内容。

| 平台 | 存储实现 | 注册方式 | 常见失败 |
|---|---|---|---|
| iOS | `NSUserDefaults` | 宏暴露模块 | 模块名不一致 |
| Android | `SharedPreferences` | `PackageList` 注册 | 忘记注册 |
| 双端 | 统一 JS 接口 | 由 JS 侧声明 | 返回类型不匹配 |

## API 速览

| API 或组件 | 作用 | 典型场景 | 注意 |
|---|---|---|---|
| `NavigationContainer` | 导航容器 | 包裹整个导航器 | 漏掉会报缺少上下文 |
| `createNativeStackNavigator` | 创建原生堆栈 | 最外层导航 | 负责 push 与 pop |
| `createBottomTabNavigator` | 创建底部标签 | 标签页切换 | 必须嵌在堆栈内 |
| `Stack.Screen` | 注册堆栈页面 | Home、Detail | `name` 是跳转标识 |
| `Tab.Screen` | 注册标签页面 | Home、Topics | 不改变堆栈深度 |
| `navigation.navigate` | 跳转 | 按钮进详情 | 目标必须已注册 |
| `goBack` | 返回 | 提交后回退 | 栈空时无效 |
| `Turbo Native Module` | 原生模块形态 | 本地存储 | 需平台实现与注册 |
| `PackageList` | Android 注册表 | 注册自定义模块 | 漏注册取不到 |
| `NSUserDefaults` | iOS 存储 | 令牌持久化 | 平台专有 |
| `SharedPreferences` | Android 存储 | 令牌持久化 | 平台专有 |

## Demo 简单示例

下面把导航与原生模块串成一个登录后进详情的流程：登录页写入令牌，首页读取令牌决定是否允许跳转，详情页由堆栈管理返回。

```tsx
// navigator/index.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import DetailScreen from '../screens/DetailScreen';

const Stack = createNativeStackNavigator();

export default function Navigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Login">
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Detail" component={DetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
```

```tsx
// screens/LoginScreen.tsx
import { Button, View } from 'react-native';
import { saveToken } from '../native/storage';

export default function LoginScreen({ navigation }) {
  const onLogin = () => {
    saveToken('token-from-server');
    navigation.replace('Home');
  };

  return (
    <View>
      <Button title="登录" onPress={onLogin} />
    </View>
  );
}
```

```tsx
// screens/HomeScreen.tsx
import { useEffect, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { readToken } from '../native/storage';

export default function HomeScreen({ navigation }) {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    readToken().then(setToken);
  }, []);

  return (
    <View>
      <Text>{token ? '已登录' : '未登录'}</Text>
      <Button
        title="查看详情"
        onPress={() => token && navigation.navigate('Detail', { id: 1 })}
      />
    </View>
  );
}
```

三个片段合起来是一条完整链路：容器提供上下文，堆栈注册三个页面，登录页调用原生模块写入令牌并用替换动作进首页，首页在 `useEffect` 里读取令牌后决定是否允许入栈。`replace` 在这里的用途是避免用户返回登录页，和页面栈的语义一致。

## 项目难点与解决方案

### 难点一：导航器渲染报缺少容器

现状是导航器写好了，运行直接报错，提示没有导航上下文。原因是漏了 `NavigationContainer`，或者把容器放在了某个子页面里。解法是把容器固定放在导航入口的最外层，页面组件不自己包容器；同时检查导航器是否只被渲染一次，重复容器会让上下文分裂。

### 难点二：跨标签跳转后返回路径断裂

现状是从某个标签进详情，返回时回到了另一个标签，或者直接退出应用。原因是 Stack 被放进了 Tab 内部，每个标签各自维护堆栈。堆栈要在最外层，标签作为堆栈里的一个 Screen。解法是调整嵌套顺序，让所有页面都在同一个堆栈下，标签只负责一级切换。

### 难点三：原生模块调用拿不到值

现状是 JS 调用返回空，页面逻辑按未登录处理。原因可能是 Android 没在 `PackageList` 注册，iOS 模块名与 JS 声明不一致，或者改完原生代码没有重新构建。注册是整个链路上的关键步骤。解法是按声明、实现、注册、重建四步排查，先用最小调用验证模块可见，再接业务逻辑。

## 面试考点精讲

### 题目一：React Navigation 里 Stack 与 Tab 为什么必须按这个顺序嵌套

**【标准答案】**
> Stack 负责页面栈的入栈与出栈，Tab 只负责一级切换，Stack 必须在外层，否则每个标签各自维护堆栈，返回路径会断。

① **栈是全局的**：只要涉及页面就一定有堆栈型导航器，它是最上层。页面之间的前进后退靠同一个栈记录，栈分裂就失去了统一的返回路径。

② **标签是切换不是入栈**：底部标签之间切换不改变栈深，它替换的是当前显示的一级页面。把 Tab 放进 Stack 的一个 Screen 里，切换标签不会污染页面栈。

③ **顺序反了会断路径**：Stack 放进 Tab 时，每个标签有独立栈，从 A 标签进详情再切到 B 标签，返回会回到 B 的栈顶而不是详情来源。按正确顺序搭建就能避开这个问题。

④ **取舍是结构复杂度**：统一栈让返回行为可预测，代价是标签内的页面也共享同一个栈，需要靠重置动作处理跨标签的深层跳转。这个代价比重写返回逻辑小。

**【机制串联】**
容器持有导航状态，Stack 维护页面栈，Tab 作为 Stack 的一个 Screen 渲染标签栏，标签切换只改当前标签索引，进入详情时 Stack 入栈，返回时出栈回到标签页。

**【场景延伸】**
- 如果要从首页跳到另一个标签的深层页面。答：先在 Stack 里入栈，再切换标签，或使用重置动作直接构造目标栈。
- 如果标签页需要各自保留滚动位置。答：标签切换本身不销毁页面，位置会保留，不需要额外处理。

**【追问】**
- 没有 `NavigationContainer` 会怎样。答：页面拿不到导航上下文，跳转方法不可用，运行时报缺少容器。
- 标签能放在最外层吗。答：能渲染，但页面栈会被拆成多份，返回行为不可预测。

**【易错】** 把 Stack 塞进 Tab，测试时只在一个标签里点，发现不了返回路径断裂。

### 题目二：一个路由库最少需要哪些能力，移动端和网页差在哪

**【标准答案】**
> 最少需要历史记录栈、push 与 pop、以及可被订阅的变化监听，移动端没有浏览器历史，这套能力必须由导航库自己在内存里实现。

① **历史记录栈**：栈保存访问顺序，决定返回去哪一页。网页的栈由浏览器维护，移动端由导航器维护，这是最根本的差异。

② **push 与 pop**：入栈与出栈是仅有的两个基本迁移。网页对应 `pushState` 与 `popState`，移动端对应导航器的跳转与返回方法。

③ **订阅监听**：外部需要知道路由变了，用于埋点、权限校验、标题更新。网页有 `popstate` 与 `hashchange`，移动端由容器向下发状态。

④ **取舍是平台能力**：网页可以直接改地址栏、支持深链直达，移动端需要额外映射 scheme 与路径；换来的是原生转场与手势，体验更接近系统应用。

**【机制串联】**
用户点击触发导航器 push，新页面入栈并渲染，订阅者收到状态变化；返回时 pop 出栈，前一页重新显示，整个过程不依赖浏览器历史。

**【场景延伸】**
- 如果要做分享直达详情。答：配置深链映射到对应 Screen，进入时栈里只有目标页，需要自己补返回首页的逻辑。
- 如果要拦截未登录跳转。答：在导航状态变化时校验，或包一层鉴权组件，不要在每个页面重复判断。

**【追问】**
- 移动端能用 URL 表示路由吗。答：可以用深链 scheme 映射，但不是浏览器地址栏那套机制。
- 为什么路由坑多。答：它同时牵扯导航结构、页面生命周期与平台手势，任一没对齐都表现为跳转异常。

**【易错】** 以为移动端路由和 React Router 一样可以直接操作 history 对象。

### 题目三：原生模块的调用链路是什么，拿不到值怎么排查

**【标准答案】**
> JS 声明接口后经桥把调用序列化到原生线程执行，结果以回调或 Promise 回传，拿不到值优先查注册、命名与是否重新构建。

① **声明与实现分离**：JS 侧在 `specs` 里声明方法签名，iOS 与 Android 各自实现。本地存储案例就是同一接口两套实现，iOS 用 `NSUserDefaults`，Android 用 `SharedPreferences`。

② **注册是可见性开关**：Android 必须在 `PackageList` 里加入模块，iOS 通过宏暴露。注册是关键步骤，漏掉时 JS 侧拿不到模块，表现为空值而不是异常。

③ **调用是异步的**：消息经桥投递到原生线程，结果回传要走回调。bridge 的职责只是消息传递，意味着调用方不能假设同步返回。

④ **取舍是维护成本**：原生模块能拿到系统能力，代价是两套平台代码与重新构建。能用纯 JS 库解决的需求不写原生，这是这块给出的务实态度。

**【机制串联】**
页面触发调用，JS 侧把方法与参数序列化交给 bridge，原生线程找到已注册模块并执行平台实现，结果序列化回传，JS 回调更新状态，页面重新渲染。

**【场景延伸】**
- 如果只有 Android 实现了模块。答：iOS 也要给空实现或降级实现，否则取模块时直接失败。
- 如果模块返回复杂对象。答：拆成基本类型或先转字符串，减少序列化歧义。

**【追问】**
- 改完原生代码热更新能生效吗。答：不能，热更新只替换 JS，原生模块必须重新编译安装。
- 模块名写错的表现是什么。答：取到空值或抛错，命名一致要列为排查重点。

**【易错】** 只在 JS 侧改调用名，忘了同步原生注册名，编译通过但运行取不到模块。

## 参考文档

- https://reactnavigation.org/docs/getting-started
- https://reactnavigation.org/docs/native-stack-navigator
- https://reactnavigation.org/docs/bottom-tab-navigator
- https://reactnavigation.org/docs/nesting-navigators
- https://reactnative.dev/docs/legacy/native-modules-android
- https://reactnative.dev/docs/turbo-native-modules-introduction
- https://reactnative.dev/docs/communication-android

## 总结

React Native 的路由是把网页那套历史模型搬进内存：栈、push 与 pop、订阅监听三件套，React Navigation 在此之上补了原生转场与手势。结构上 Stack 必须在最外层，Tab 作为堆栈里的一个页面，`NavigationContainer` 提供上下文，页面放 `screens`、路由放 `navigator`。原生模块解决 JS 拿不到的能力，调用经桥异步往返，iOS 与 Android 各自实现，Android 要在 `PackageList` 注册，改完原生代码必须重新构建。深链映射与权限细节不在本文范围内，正文停在导航结构与模块调用链路上，不补没有依据的部分。
