# 深入前端: 多端开发-RN样式体系与跨端适配

## 纲要

React Native 没有 CSS。写样式时先要回答一个问题：网页里可以写内联 `style`，也可以写 `className`，为什么 React Native 里绝对没有 `className`。答案很直接，它没有 CSS 处理系统，没有层叠、没有选择器、没有样式表文件的解析链路。它给的是另一套东西：`StyleSheet`，通过 `StyleSheet.create` 创建样式对象，通过 `StyleSheet.compose` 合并样式。

这套体系有三个必须掌握的点。第一是创建与引用，`create` 返回一个样式表，用 `styles.xxx` 取；第二是合并与覆盖，`compose` 把两份样式合成一份，后者覆盖同名字段，前者独有的字段保留；第三是平台分支，`Platform.OS` 判断当前平台，`Platform.select` 按平台返回不同的值。

| 能力 | 网页 | React Native | 影响 |
|---|---|---|---|
| 样式载体 | CSS 文件与选择器 | `StyleSheet.create` 对象 | 没有层叠（`Text` 嵌套继承除外） |
| 类名 | `className` | 无 | 只能按对象引用 |
| 合并 | 多个 class 叠加 | `StyleSheet.compose` | 覆盖顺序明确 |
| 平台差异 | 媒体查询与特性检测 | `Platform.OS`、`Platform.select` | 运行期分支 |
| 安全区 | CSS 环境变量 | 安全区组件与库 | iOS 与 Android 不同 |

本文按样式体系与平台适配两条线写，标题中的布局引擎内部实现不在范围内，因此不展开 Yoga 的算法细节，只讲真实会用到的 `flex` 用法与尺寸约束。这样处理的原因是宁可少写，也不把没有依据的机制写成结论。

## 为什么没有 className

网页的样式系统建立在 CSS 之上：选择器负责匹配，层叠负责优先级，继承负责传递。React Native 的渲染目标不是 DOM，而是原生视图，原生视图没有 CSS 引擎，所以这套机制整体不存在。

把这句话说得更准确一点：React Native 里没有 CSS 的处理系统，没办法写 CSS 的变体，于是它抽象了一个 `StyleSheet`。这解释了为什么样式要写成对象：对象是 JS 能直接传递的结构，跨过 bridge 后原生侧按字段解析，不需要解析文本样式表。

```jsx
import { StyleSheet, Text, View } from 'react-native';

const styles = StyleSheet.create({
  header: {
    fontSize: 24,
    color: 'red'
  },
  container: {
    flex: 1,
    backgroundColor: 'yellow'
  }
});

export default function Header() {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>标题</Text>
    </View>
  );
}
```

开发体验上也有个明显的优点：在 `styles.header` 上可以直接跳到定义处，比在 CSS 文件里找类名快。这个细节说明 `StyleSheet` 不是 CSS 的简化版，而是一等公民的 JS 对象。

```mermaid
flowchart LR
    A[样式对象] --> B[StyleSheet.create]
    B --> C[styles.header]
    C --> D[style 属性绑定]
    D --> E[bridge 传字段]
    E --> F[原生视图按字段设置]
```

这张图里没有选择器匹配，也没有层叠计算。样式从对象直接变成原生属性，路径短，代价是失去 CSS 的表达力：没有伪类、没有媒体查询、没有后代选择器。

## StyleSheet.create 与引用

`create` 接收一个对象，键是样式名，值是样式描述。返回的对象可以按名字取用。这一步看起来简单，但有两个容易忽略的点。

第一个点是命名。样式名是开发者自己取的，`header`、`container`、`highlight` 都行，没有语义约束。一旦把 `header` 改成别的名字，引用处也要跟着改，因为它是普通对象属性，不是可被全局匹配的类名。

第二个点是复用。多个组件可以共用一份样式表，也可以各自建一份。最常见的写法是把所有样式放在一个 `styles` 对象里，再分发给不同节点，小项目尤其常见。

```js
const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16
  },
  title: {
    fontSize: 18,
    color: '#333333'
  }
});
```

`flex: 1` 是示例里反复出现的写法。它的语义是让节点在主轴方向占满可用空间，页面根容器通常这样写，否则内容高度由子节点决定，背景色与安全区会露底。这个字段不需要配合 `display`，React Native 的布局默认就是 flex 模型，没有 `block` 与 `inline` 的区分。要注意默认方向是 `flexDirection: 'column'`，和 Web 默认的 `row` 相反，从 Web 迁移过来的人容易把主轴理解反；另外 `flex: 1` 等价于 `flexGrow: 1` + `flexShrink: 1` + `flexBasis: 0`，不是一个单独的缩放系数。

## compose：合并与覆盖顺序

样式合并用 `StyleSheet.compose`。拿两份样式试一次：一份是公共样式，包含背景色与字号；另一份是标题样式，包含颜色与字号。合并之后，后一份的同名字段覆盖前一份，前一份独有的字段保留。

```js
const commonStyles = StyleSheet.create({
  header: {
    fontSize: 32,
    backgroundColor: 'yellow'
  }
});

const headerStyles = StyleSheet.create({
  header: {
    fontSize: 24,
    color: 'red'
  }
});

const merged = StyleSheet.compose(commonStyles.header, headerStyles.header);
```

结果很直观：背景色保留为黄色，字号被覆盖成 24，颜色取红色。这条现象可以总结成一句话，下面没有的会保留，同名的会被覆盖。这个规则和对象展开的语义一致，但 `compose` 是官方入口，读起来比手写展开更清楚。

| 字段 | 公共样式 | 标题样式 | 合并结果 |
|---|---|---|---|
| `fontSize` | 32 | 24 | 24 |
| `color` | 未定义 | red | red |
| `backgroundColor` | yellow | 未定义 | yellow |

合并顺序决定最终效果，这一点在主题化时很关键。基础样式放前面，主题覆盖放后面；如果顺序反了，主题色会被基础色顶掉，表现为改了配置不生效。主题系统本身不在本文范围内，但这条规则同样适用于按场景覆盖。

```mermaid
flowchart TD
    A[基础样式] --> C[StyleSheet.compose]
    B[覆盖样式] --> C
    C --> D{同名字段}
    D -->|有| E[取后者]
    D -->|无| F[保留前者]
    E --> G[最终样式对象]
    F --> G
```

## Platform：跨端样式的分支点

同一份样式在 iOS 与 Android 上经常需要不同取值。入口是 `Platform` API：`Platform.OS` 返回当前平台，可以直接做相等判断；`Platform.select` 接收一个按平台分组对象，返回对应平台的值。

```js
import { Platform, StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  badge: Platform.select({
    ios: {
      backgroundColor: 'pink'
    },
    android: {
      backgroundColor: 'green'
    },
    default: {
      backgroundColor: 'gray'
    }
  })
});
```

`Platform.OS` 与 `Platform.select` 两种都可用，结论是后者更适合样式，因为它把分支收在一个对象里，不用在样式表里写 `if`。`default` 分支的作用是兜底，遇到未列出的平台不会拿到 `undefined`。

```js
import { Platform } from 'react-native';

const isIOS = Platform.OS === 'ios';
const horizontalPadding = isIOS ? 20 : 16;
```

两种写法各有场景。判断布尔值时用 `Platform.OS`，返回具体样式或配置时用 `Platform.select`。这里只写这两个入口，不扩写版本号、设备型号这类判断。

## 安全区：一个不能靠样式解决的差异

样式能抹平颜色与间距，抹不平物理结构。带刘海的 iPhone 顶部有安全区，Android 的挖孔与手势条位置不同，页面内容如果贴边就会被遮挡。React Native 内置的安全区组件能用，但它只对 iOS 生效，在 Android 上有问题。

```jsx
import { SafeAreaView, Text } from 'react-native';

export default function Page() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Text>内容区域</Text>
    </SafeAreaView>
  );
}
```

结论是，这个组件在 iOS 上能顶开安全区，Android 上表现不一致，于是业界普遍再引入专门的库来统一处理。示例里不写库的具体调用，因为这里只讲安装与「特性更多」这层定位，没有可靠依据给出 API 名称，就不虚构。

| 方案 | 覆盖平台 | 评价 | 适用场景 |
|---|---|---|---|
| `SafeAreaView` | 主要 iOS | Android 有问题 | 纯 iOS 页面 |
| 安全区库 | 双端 | 特性更多 | 需要统一处理的页面 |
| 手动留白 | 双端 | 不推荐 | 临时兜底 |

这条差异说明跨端样式不是把所有值都写成平台分支，而是先判断哪些差异来自物理结构。物理结构差异要靠组件与库解决，颜色与间距差异才交给 `Platform.select`。

## 尺寸、状态栏与样式边界

状态栏同样需要单独处理。React Native 提供状态栏 API，可以改文字颜色，实测改完之后再还原，用来对比效果。状态栏属于原生能力，不是 CSS 能覆盖的区域，样式表写再多也改不了它。

```jsx
import { StatusBar } from 'react-native';

export default function App() {
  return (
    <>
      <StatusBar barStyle="dark-content" />
    </>
  );
}
```

需要说明的是，`backgroundColor` 这个属性在现行文档里已经不再列出，Android 走 edge-to-edge 之后它也不再生效，所以这里只保留 `barStyle`。要控制状态栏背景，得走 edge-to-edge 相关方案（比如 `react-native-edge-to-edge` 一类库），而不是指望这个属性。

尺寸方面，页面布局时节点上有高度配置。React Native 的宽高是数字，单位由平台换算成设备无关像素，不存在 `px`、`rem`、`vw` 这些单位。写样式时直接给数字，需要按屏幕比例计算时用运行期拿到的窗口宽度，而不是媒体查询。

```js
const styles = StyleSheet.create({
  banner: {
    width: '100%',
    height: 180
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24
  }
});
```

百分比宽度是支持的，示例里出现过 `width: '100%'` 这类写法。固定高度适合横幅与头像，列表项高度最好由内容撑开，写死高度在字体放大时会截断文字。

## API 速览

| API 或字段 | 作用 | 典型场景 | 注意 |
|---|---|---|---|
| `StyleSheet.create` | 创建样式表 | 定义 header、container | 返回按名取用的对象 |
| `styles.xxx` | 引用样式 | 绑定到 `style` | 名字改了引用也要改 |
| `StyleSheet.compose` | 合并两份样式 | 公共样式加标题样式 | 后者覆盖同名字段 |
| `style` 属性 | 绑定样式 | 节点设置样式 | 只接受对象 |
| `flex` | 主轴占满 | 根容器 `flex: 1` | 默认方向是 column |
| `Platform.OS` | 平台判断 | 布尔分支 | 运行期取值 |
| `Platform.select` | 按平台取值 | 背景色分支 | 建议带 `default` |
| `SafeAreaView` | 安全区 | iOS 页面顶部 | Android 表现不一致 |
| `StatusBar` | 状态栏 | 文字颜色（`barStyle`） | 原生能力，非样式 |
| `width` 与 `height` | 尺寸 | 横幅、头像 | 数字单位，无 `px` |

## Demo 简单示例

下面把一份样式表、一次合并、一个平台分支和一个安全区组合成可运行的最小页面。

```jsx
import { Platform, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';

const base = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#ffffff'
  },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#f5f5f5'
  },
  title: {
    fontSize: 20,
    color: '#111111'
  }
});

const accent = StyleSheet.create({
  title: {
    color: Platform.select({
      ios: '#c2185b',
      android: '#2e7d32',
      default: '#424242'
    })
  }
});

const styles = StyleSheet.create({
  screen: base.screen,
  card: base.card,
  title: StyleSheet.compose(base.title, accent.title)
});

export default function Demo() {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.card}>
        <Text style={styles.title}>跨端样式示例</Text>
      </View>
    </SafeAreaView>
  );
}
```

这段示例的重点不是样式好不好看，而是三条规则同时生效：根容器用 `flex: 1` 占满，标题用 `compose` 合并出平台色，外层用安全区避开刘海。搭建顺序同样如此，先写基础样式，再补平台差异，最后处理安全区。

## 项目难点与解决方案

### 难点一：样式写了但页面没变化

现状是改了 `StyleSheet.create` 里的字段，模拟器上没反应。常见原因是引用处写的是另一份样式，或者合并顺序反了，被后面的样式覆盖。用点击 `styles.header` 跳到定义处确认引用关系，比盲改快得多。解法是先用跳转确认引用链，再检查 `compose` 的参数顺序，最后确认热更新是否生效。

### 难点二：iOS 正常 Android 错位

现状是同一份样式在 iOS 上排版正常，Android 上顶部被状态栏压住或底部被手势条遮住。原因是安全区处理只考虑了 iOS，`SafeAreaView` 在 Android 上行为不一致。这一点在正文里已经点明，解法是把安全区从页面样式里抽出来，用跨端方案统一处理，样式表只负责颜色、间距、圆角这类与物理结构无关的部分。

### 难点三：主题色覆盖不生效

现状是基础样式里写死了颜色，主题配置改了但界面不变。原因是基础样式在合并时排在后面，把主题值覆盖掉了。合并规则是后者覆盖前者，顺序决定结果。解法是把基础样式放前、主题样式放后，颜色值集中在一处管理，业务组件只引用合并后的结果，不在组件里再写死颜色。

## 面试考点精讲

### 题目一：React Native 为什么没有 className，样式体系是怎样的

**【标准答案】**
> React Native 的渲染目标是原生视图，没有 CSS 引擎，所以样式以 JS 对象承载，通过 `StyleSheet.create` 创建、按名引用，不存在类名与层叠。

① **没有 CSS 处理系统**：React Native 里绝对没有 `className`，因为它没有 CSS 的解析与层叠机制。网页的样式依赖选择器匹配 DOM，原生视图没有这套东西。

② **对象即样式**：`StyleSheet.create` 接收对象，返回可按名取用的样式表，节点通过 `style` 属性绑定。把 `styles.header` 绑到文本上，颜色立刻生效，路径比 CSS 短。

③ **没有层叠与伪类**：`View` 层不会从父节点继承样式，样式也不层叠，同样不存在 `:hover`、`:focus` 这类状态选择器。唯一的例外是 `Text` 嵌套：外层 `Text` 上的 `fontFamily`、`fontSize`、`color` 这类文字样式会被内层文本继承，官方文档的示例正是靠这一点省掉重复声明。需要状态样式时在 JS 里按状态切换样式对象，这是运行期分支而不是选择器匹配。

④ **取舍是表达力**：对象样式失去 CSS 的选择器与媒体查询，换来跨端一致与类型友好。示例直接用常量与平台分支替代媒体查询，代价是复杂主题要自己搭一层合并逻辑。

**【机制串联】**
组件渲染时把 `style` 对象交给渲染器，渲染器把字段转成原生视图属性，原生侧按属性设置外观；状态变化时重新计算样式对象并再次下发，没有样式表重算与选择器匹配。

**【场景延伸】**
- 如果要做暗色主题。答：把颜色抽成两组对象，按当前主题选择后传入 `style`，不要依赖 CSS 变量。
- 如果要做响应式字号。答：运行期读取窗口宽度计算后传入样式，React Native 没有媒体查询。

**【追问】**
- 能用内联对象写样式吗。答：可以传对象，但复用与维护不如 `create` 出来的样式表，示例以样式表为主。
- 样式会继承吗。答：`View` 层不继承，文本样式不会往下传；`Text` 嵌套是例外，内层文本会继承外层文字类样式。

**【易错】** 照搬 CSS 思维写 `className` 或试图用后代选择器，运行后完全没有效果。

### 题目二：StyleSheet.compose 的合并规则是什么，顺序为什么重要

**【标准答案】**
> `compose` 把两份样式合成一份，同名字段取后者，前者独有的字段保留，顺序决定谁覆盖谁。

① **同名字段覆盖**：把字号 32 与字号 24 合并，结果是 24；颜色只在后者定义，结果取后者的红色。规则与对象合并一致，后传的优先。

② **独有字段保留**：前者定义的背景色在后者里没有，合并后仍然保留为黄色。这一点保证了基础样式不会被局部样式整体替换。

③ **顺序决定结果**：基础样式放前、覆盖样式放后，才能让主题生效；反过来写会把主题值顶掉。合并规则本身就是主题化的基础。

④ **取舍是显式合并**：`compose` 需要手动写出合并关系，比 CSS 的多类名叠加啰嗦，但覆盖顺序一目了然。团队样式层数多时，显式合并反而更容易排查。

**【机制串联】**
两份样式对象进入 `compose`，按字段逐项比较，后者有值则取后者，后者没有则保留前者，产出一份新对象，最终绑定到节点的 `style` 属性。

**【场景延伸】**
- 如果基础样式与业务样式冲突。答：确认 `compose` 的参数顺序，业务样式放第二个参数。
- 如果只想覆盖一个颜色。答：单独建一份只含该字段的样式再合并，避免整份复制。

**【追问】**
- `compose` 会修改原对象吗。答：不会，它产出合并后的新对象，原样式表保持不变。
- 能合并三份吗。答：可以嵌套调用，按需要的覆盖顺序从基础到具体排列。

**【易错】** 把覆盖样式放在第一个参数，结果基础样式反把主题值覆盖，表现为配置不生效。

### 题目三：跨端样式差异应该怎么治理

**【标准答案】**
> 颜色与间距差异交给 `Platform.select`，物理结构差异交给安全区方案，业务层只消费合并后的样式，不在各处写平台判断。

① **运行期分支**：`Platform.OS` 返回当前平台，`Platform.select` 按平台返回不同值。两种都试过之后，结论是 `select` 更适合样式，因为它把分支集中在一个对象里。

② **安全区单独处理**：`SafeAreaView` 主要对 iOS 生效，Android 上表现不一致，业界通常因此再引入统一处理的库。物理遮挡不是样式能解决的，必须由组件层处理。

③ **集中而不是分散**：平台判断写在一处，业务组件只拿最终样式。分散写会让同一个差异在多个文件里重复，改一处漏一处。

④ **取舍是可维护性**：集中分支多一层封装，但把平台知识收在样式层；分散判断写起来快，后期排查要全局搜索。把 `Platform.select` 放在样式表里，正是集中思路。

**【机制串联】**
运行期读取 `Platform.OS`，`Platform.select` 选出对应平台的样式值，与基础样式合并后绑定到节点；安全区由外层组件处理，业务节点不重复计算边距。

**【场景延伸】**
- 如果只有 Android 需要额外内边距。答：用 `Platform.select` 在样式表里给 Android 单独的值，其他平台走默认。
- 如果页面要兼容平板与手机。答：按窗口宽度在运行期计算，不引入平台判断。

**【追问】**
- 为什么 `SafeAreaView` 在 Android 有问题。答：它主要对 iOS 生效，Android 上的表现不一致。
- 平台判断应该写在哪里。答：集中在样式层或配置层，业务组件只消费结果。

**【易错】** 在每个组件里散写 `Platform.OS` 判断，同一条差异在多个文件里各写一遍。

## 参考文档

- https://reactnative.dev/docs/stylesheet
- https://reactnative.dev/docs/style
- https://reactnative.dev/docs/platform-specific-code
- https://reactnative.dev/docs/safeareaview
- https://reactnative.dev/docs/statusbar
- https://reactnative.dev/docs/flexbox
- https://reactnative.dev/docs/layout-props

## 总结

React Native 的样式是对象而不是样式表：`StyleSheet.create` 创建，`styles.xxx` 引用，`StyleSheet.compose` 合并，后者覆盖同名字段，前者独有的字段保留。跨端差异分两类处理，颜色与间距用 `Platform.OS` 或 `Platform.select` 在运行期分支，物理结构差异用安全区组件与库解决，`SafeAreaView` 主要覆盖 iOS，Android 需要另一套方案。根容器用 `flex: 1` 占满（默认主轴是 column，与 Web 相反），尺寸写数字，没有 CSS 单位与媒体查询。布局引擎的内部算法不在本文范围内，正文停在样式 API 与适配策略上，不补没有依据的机制细节。
