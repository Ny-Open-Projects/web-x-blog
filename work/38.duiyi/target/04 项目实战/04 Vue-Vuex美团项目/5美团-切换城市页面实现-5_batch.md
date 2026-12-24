# 5美团-切换城市页面实现-5_batch
> **合集**：项目实战 ｜ **模块**：04 Vue-Vuex美团项目 ｜ **阅读**：约 61 分钟 ｜ **篇目**：1879 / 2037


# Vue-Vuex 美团项目（五）：切换城市页面实现

首页已完成，本篇实现切换城市页面。它同样使用 default 模板（上导航条 / 中间内容区 / 下底部），只需实现中间部分。

## 一、页面结构与路由

新建 `pages/changeCity.vue`，配置为 default 模板的**子路由**（name: changeCity）。踩坑记录：组件路径/文件名拼错（ChangeCity 拼错）会导致"模块没有找到"，路由不生效跳转不过去——对照报错逐一排查。

页面分成四行（`el-row` × 4，最外层 div.page-changeCity）：**① 省份选择 ② 热门城市 ③ 最近访问 ④ 全部城市列表**。组件统一放 `components/changeCity/` 目录。

## 二、第一行：MSelect 封装 + document 点击指令 + 兄弟组件互斥

**两个下拉列表（省份/城市）结构相同 → 封装一个组件 MSelect**（名称 span + 三角 i 图标 + choice 选项区 + mtContent 下拉内容区）。下拉内容区的省份列表**按列排列**（每列最多 12 个，最后一列不满——不是按行排的）。

- **props 传参**：`title`（点击 span 时它要跟着变）和 `value`（当前值，初始"省份"/"城市"）区分开；`list` 为选项数据；
- **点击展示/消失**：mtContent 默认 display:none，加 active 类才显示 → `showWrapper` 状态控制动态 class；
- **点击外部关闭**：需要给 document 绑事件——Vue 中用**自定义指令**（`Vue.directive("document-click", {...})`，入口文件绑定，模板上 `v-document-click="fn"`）。指令对象三个钩子：**bind**（绑定调用一次）、inserted（元素插入父节点）、update（节点变化）；钩子参数 `(el, binding, vnode)`——**binding.value 就是你传的那个函数**，钩子里原生 `document.addEventListener("click", binding.value, false)`；
- **事件冒泡**：点击选择框时同时触发了自身 handler 和 document 事件 → 面板刚打开就被关掉 → `e.stopPropagation()` 阻止冒泡；
- **兄弟互斥（点开一个另一个消失）**：两个组件相互独立，靠父级通信——showWrapper 改为 prop（provinceActive / cityActive），组件 change 时 `$emit("change_active", true)` 通知父级；父级 handler 里**若 flag 为 true 则把另一个设为 false**，实现互斥。⚠️ 自定义事件名**必须小写**（change_active），驼峰不生效。

**ESLint 警告太多** → 安装 `eslint-plugin-vuefix`（npm i -D），.eslintrc.js 的 plugins 里把 vue 换成 vuefix，警告就没了。

**直接搜索框**：Element UI 的 el-select 配 `filterable remote`（远程搜索）——删除 multiple（不要多选）；`remote-method` 在输入时触发（参数就是输入的值，发给后端拿地理位置列表）；loading 状态：请求前置 true、拿到数据置 false。

## 三、第二/三行：Hot 组件复用

热门城市和最近访问**结构一样** → 一个组件 Hot 复用两次：dl > dt（标题，props.title 动态传入）+ dd（v-for 循环 list 渲染城市 span）。分别传 `热门城市/hotList`、`最近访问/recentList`。样式 import hot.scss，dd 字号调成 14px 与原型一致。

## 四、第四行：Category 字母导航 + 城市列表

**字母索引**：26 个字母 `"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")` 写成数据循环渲染（span 外套 a 标签，href = `#city-` + 大写字母，实现**锚点跳转**）。⚠️ 项目路由是 hash 模式，自己写的 `#xxx` 会被当成哈希地址干扰路由；改用 history 模式（router 配 mode: "history"）后点击会刷新页面但锚点可用。a 标签要 text-decoration: none 去下划线。

**城市数据分组**：接口返回的城市列表有 id/name/pinyin/firstChar（firstChar 就是首字母）。created 里**按首字母分组**：

```js
const obj = {};
data.forEach((item) => {
  if (!obj[item.firstChar]) obj[item.firstChar] = [];   // 没有该字母的组就建一个空数组
  obj[item.firstChar].push(item);                        // 压入
});
this.cityGroup = obj;
```

渲染：外层 v-for="(item, index) in cityGroup"（遍历**对象**时 index 是键名——先打印确认它就是字母 b、c……），dl 上 `:id="'city-' + index.toUpperCase()"`（与字母导航锚点对应，大小写要转统一）；dd 里再嵌套一层 v-for="(city) in item" 渲染 `city.name`。⚠️ 结构要与预写样式匹配：dd 里还要包一层 span 做每一项，否则样式错位。

## 五、点选联动（省份 → 城市）

- 每个 span 绑 `changeValue(item)`：**props.value 与 item.name 相同的项显示 active 类**（动态 class 对象写法）；`$emit("change", item)` 通知父级——父级 changeProvince 里 `this.province = item.name` 并**把 cityList 换成该省份的 cityInfoList**；
- ⚠️ 单引号/双引号混用会导致语法报错，保持统一。

切换城市页面到此完成（数据均为本地假数据），下一阶段与后端接口串联。本篇完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

现在这个首页已经完成了？ 那完成这个首页之后，接下来来实现一下这个切换城市的这个页面。 那先来看一下切换城市这个页面，分析一下。 ，切换城市这个页面，它也是用到默认的那个模板？
就是那个 default 模板，分成上面这个导航条的一个区域？
## 然后中间内容区，然后下面一个底部一个显示区？
那是不是只要接下来来实现中间这一部分就可以了？ 实现中间这一部分可以了。 来，先写一下。 来，那实现中间那部分，那是一个切换城市的页面？
那就写在这个配置里面。 来个 change city . view。 那既然有这个页面，是不是就应该配一下路由？ 一会儿？
先写这么多。 script，先把它。 这个结构写出来，这个页面的一个结构写出来然后这个可以写点，change city。
## 然后我需要配置一下路由？
配一下路由。 那路由我应该配在哪儿？ ，我这个 change city 这个页面是不是应该是依附于我这个模板的？ 依附于我这个默认的模板的。
那我应该把我这个 change city 写在这儿？ 它属于我这个模板下面的子路由？ ，里面的 change city，把个 name change city, city.好，然后 component 引进来，把那个页面？ change city.然后在这里要引一下这个 change city 这个页面？
Change city from page page下面的，change city？ 再接着点view先来看一下。 ，好像报个错。 Change city，我没拼错吧？
模块没有找到，他说。 看一下。 我这个 change city， C H A N G E，这呀， E，好，这回是不是可以？ 这回没报错？
现在看一下，我访问一下切换城市，它没有跳过来？ 刷新一下，看一下，切换城市没有跳过来，那是不是我这个切换城市这个路由没有配置好？ 可以去看一下我这个 header 里面。 ，这里有个 change city？
这个 name 值我要切换到这个 change city 这个下面去。 看一下路由，我配的是不对的？ 来， change change city 写错了？ 把它保存一下。
这回下面分析，再切换城市，跳过来了吧？ 这个过来了。
## 然后下面分析这个切换城市中间这一部分，它分成哪哪些部分？
是不是分成四个部分？ ，四行？ 第一行应该是一个选择区，第二行应该是热门城市的一个选择区？
## 然后还有这个访呃最近访问的一个城市列表，然后还有下面所有城市展示？
那就要给它写成四行。 那最开始在这里 change city 里面，我要写成四行？ l杠row。 来个乘以四，四行？
## 然后每一行，我给这个 DIV 要先给最外层一个 DIV 起个 class 类名，叫 page 干 change city，可以吧？
## 然后每一行，第一行应该是什么？
第一行是不是应该是我这个省份选择？ 省份选择，然后第二行是。 热门城市，三行最近访问？ 第四行应该是城市列表。
## 然后一个来写，一个区域一个区域来实现
先来实现那个省份选择这个区域。 那省份选择它，也把它写在一个组件里，可以把它一行，占一行完成一个功能？ 来，也写在一个组件里。 那写在这个 component 下面，我再新建一个目录 change city，用来存储我 change city 里面的所有的组件，可以吧？
这样重一下名。 ，然后这里面下面应该有个选择省份的？ 来个 province 吧，p r o v i n c e，province w，省份？ 省份的选择。
## 然后 P R A T 初始化一下，来一个啊 Province P R O VI N C. 好，然后最后让它输出？
## 然后我在这块儿是不是应该引入一下？
P R O P R O VI N C from add components下面的？ Components下面的 Change City下面的。 ，province p r o v i v i n c e. 点 view？ 那我引进来的话，我是不是应该放在这个 components 下面？
province，然后在这里就可以用到这个 province现在来看一下。 ，引没引进来？ ，引进来了吧？ 这个 province 都出来了。
## 然后接下来来实现这个
第一行的一个功能？ 来先来分析一下第一行都有哪些。 ，首先第一行应该有个名称？ 这一行要做一件什么事儿？
这块儿有个名称，是一个按省份选择。 那先给它来一个名称？ 来个name，来个span吧。 ，他们都占一行的？
来个span，来个name，按省份选择？ 是这样的吧？
## 然后接下来，是不是两个？
下拉列表？ 两个下拉列表，然后可以看一下这下拉列表怎么来实现？ ，先看一下这个组件库里有没有？ 找一下这个 Select 这个组件库，这个 Element UI 这个组件库，然后里头有个 Select 选择器，这就是下拉框。
## 然后点点一下，看一下符不符合要求？
发现它的下拉框是不是就是一行只能展示一条数据？ 那希望要的是什么样子？ 希望要的是不是？ 整整个把所有的数据全都给我排列在这个区域？
那也就是说，一行我不想只要一个，我希望一行有多个的？ 那这应该怎么来做？ 是不是就需要自己来封装了？ 自己来封装了。
那看一下它，下面分析它，它的一个结构是什么样子？ 你看，它有两个下拉，两个选选择器？ 两个选择器，一个选择省份的，一个选择城市的。 那它们的一个结构是不是都一样的？
它们的结构一样的，只不过它们这块展示的一个里面的内容还有这个标题是不一样的？ 那就可以把它单独拿出来封装。 把它单独拿出来封装一个 select 选择器， select 选择器。 ，那怎么来封装？
来给它起先起个 class 类名，叫这个 choice wrap 选择器？ 选择区。
## 然后下面分析怎么来封装
我这个首先我看到的是不是这个最外层有一个这个名称？ 这个名称上面这块有个文字，然后这还有一个三角号？ 那它俩肯定是在一个里面的？ 一个区域里面的。
那下面这块？ 下面这是不是又一个DIV了？ 这又一个DIV了。 那可以怎么来做？
可以接着往下写。
## 首先，发现这块儿应该是属于一个区域的？
那先把它先实现，可以吧？ 刷新一下这个页面，那个下拉框是不是先没有出来？ 那它先没有出来，先实现这样的一个效果，可以吧？ 这样的一个效果，那应该首先有个 span？
有个 span，那这个 span 是不是就是那个省省份？ 省份，然后再接着，是不是应该有一个 i 标签儿？ i 标签儿就是我那个左。 右边的那个三角形？
## 然后这个 i 标签的一个样式，你可以在这个 element ui 这个组件库里面来找，是自己图标里面都有
在这里，是不是可以拿这个？ 给它去 class 这边，把它拿过来？ 把它拿过来。
## 然后这块是不是就写完了？
先导出一下，看一下它的样式。 现在先来看一下它的样式，好像。 没有看到任何东西？ 因为我没有引入？
需要引入一下，import select e c t。 ，这个不能叫 select ，叫这个 m select 吧，r e c t。 当前路径下的 select 点 view，然后 components？ components。
把它拿过来，然后在这里需要用到它？ m杠，m杠select现在来看一下，现在是不是出来这样的了？ 出来这样的。 那希望它有一点样式？
那引一下样式。 这个样式我之前写完了，可以看一下，在这儿，在这个a s s e t s下面的change city下面。 有个 selector .dot s c s s，那可以把它引进来，引到这个 select 里面？ 了等于 s c s s import，然后 a s s e t s 下面的 c s s 下面 change state？
下面的 selector .dot s c s s现在来看一下这个样式，做没作用上？ 好像还没有作用上？ ，但是它确实，它已经给我变成这个一行了？ 它有一点样式了，我看一下。
它已经给我变成了这个样式，已经作用上了？
## 然后可以看一下，为什么它这个效果，跟那个效果不一样？
发现这个，wrap下面还有个choice？ 这个choice是什么？ 可以看一下，这个choice其实就是这个。 还需要有div，就是你的选择选项框、下拉框，就是这个选择器的这一部分。
那可以在这里，这里，你可以再给它加上一层，给它起class叫choice。 这个样式，这个样式是我之前提前写好的。 那这个样式是我最开始备课的时候给写的。 那现在，现在写的这个结构可能跟那个结构有一点区别，所以样式没有作用上。
那现在如果想要用那个样式的话，你就必须要有那样的一个结构？ 那我就先这样来写。 现在是不是出来了？ 这不也出来了吧？
## 然后我再把这个 change city ，你看我这个 change city 下面是不是还有一些样式？
这个 i， select 这个样式也需要作用上，这个样式应该作用在我这个 province 这儿。 style，然后把它引进来。 下面的 query city，下面的 I select？ 点 view，点 SC S现在来看一下。
现在是这样的一个效果，看到了吧？ 这样的一个效果。 ，我这块儿是不是已经写出来了？ 这个效果我已经写出来了。
## 接下来是不是应该写这个呃它的下拉列表？
我点击它能出来那个下拉列表？ 那个下拉列表应该怎么来写？ 应该写在哪儿？ 思考一下，可以思考一下。
我这个下拉列表是不是也是我这个选项里面的？ 那它是不是应该跟我这个跟它俩应该是一级的？ 可以写在这儿。 接着往下写，来个 div class。
给它起个 class 叫 m t content 内容区域？
## 然后再接着，这个是我这个下拉列表？
## 然后这接着有个省份？
这个省份你可以写个标题，可以用 h 二试一下 h 二省份。
## 然后再接着下面那个区域？
再给它来个 div，里面所有的 wrapper 区容器的一个区？ 所有省份的一个区。
## 然后这个所有省份的区域，刚才是不是也是呃看一下？
这个省份的区域，那这个省份区域我应该怎么来写？ 我是要把它所有都列在这儿吗？ 让它自己排列吗？ 我给这个宽度固定一个宽度吗？
下面分析它的一个特点。 发现它的，如果你要是想这么把所有的这些。 ，省份都放在这儿，用 span 标签给它包裹？ 用 span 标签给它包裹，那然后你给它固定一个宽度，那这样的话它是按行来排列？
那排列到最后的时候，是不是应该是倒数第二行应该占满，最后一行没有占满？ 但是发现是，最后两行它都没有占满吧？ 那这是为什么？ 这是因为，它是现在还有一个特点，这个什么特点？
你看它每一列。 它的每一列是不是都已经占满了？ 前两列都占满了，只有最后一列没有占满。 那也就是说，它这个排列啊是按列来排的。
可以看一下这个城市也是一样的，你看城市是不是一样的？ 它是每一列都已经占满了，前面几列都占满，只有最后一列没有占满。 那也就是说，它是一列来渲染的？ 一列来渲染的。
那这块就可以来再来一个div，不要。 写它的列数？ 那个 COL 第一列，第一列应该有几个值？ 二、四、六、八、十、十二个值？
每一列都有十二个值，最多。 那你就可以给它，往里写 span 标签了？ 那个都有什么？ ，山东、甘肃、江苏、北京。
那这些，这些是不是可以动态来渲染？ 它这些肯定不是写死的吧？ 那既然说把这个 select。 下拉框给它写成一个组件了，那这个城市一会儿也要用这个组件？
那所以，这块儿必须要动态的传过来？ 组件里面传过来，那可以这样 props 通过它的父级给它传过来？ 那应该传过来一个 list，这个 list 代表就是我这个里面的这个数据，可以吧？ 这个 list 代表我这个里面数据。
那我刚刚 for 一下。 item,，循环一下，item,逗号index,一list,逗号key, index,好，然后把这个list里面的item拿过来吧？
## 然后要用到它的时候，就必须要传这个list？
就可以在这province里面给它传一个list，province, province list？
## 然后在这里应该有这个数据，有这个 province list？
p r o v i n c e list， p r o v i n c e list，然后这里头是不是就应该有那些省份，什么山东？ 甘肃？ ，黑龙江，什么浙江，沈阳，这就自己随便写，就是这些，就是这些省份？
## 然后现在来看一下它的一个效果啊
好像没有展示出来？ 没有展示出来，那为什么没有展示出来？ 可以看一下样式，样式里面，在这个 select 里面？ select 点 s c s s 是不是我那里，名称写错了？
choice p wrapper。 ，发现这个，这个。 MT bar item, it is not? There is also MT bar item. What is this MT bar item?
It is actually the class name of this select, uh, this span tag. MT bar item. Now let's look at it again. Hey, this province hasn't come out yet, right? We can look at it. Is it there? Is it rendered? It is indeed rendered, right?
Then this, ah, we find that this MT bar content. 它是一个，这个 choice，看一下， wrapper choice m t杠 content，它这个是 display none 的一个属性，看到了吗？ 那我把它去掉，它是不是就展示出来了？ 展示出来，但是这个标题的样式是不是有点丑？ 可以看一下我这个样式，是不是哪块又写错了？
样式的样式的名称是不是我又写错了？ 这块用的是 p 标签，我这用的是 p 标签，不是用的是 h 二，那我这块也改一下吧。 那你可以用 H2 ，然后你把那个样式写一下就行了，或者你这块用 H2，然后你在这块儿给它改成 H2 就可以，都是可以的。 现在来看一下，然后把这个 content，我再把这个 mt content display none 注释掉？
可以吧？ 现在是不是展示出来了？ 那这个效果是不是跟我这个效果是差不多的？ 只不过我当前这个列没有它的列多？
我可以多写几个数据，是不是就可以？ 现在是不是也就出来了？
## 然后，再接着往下写啊
你看我这块是不是这个省份这俩字已经写死了？ 那我如果要想给它，写一个组件的话，我这块是不是应该给它传过来？ 你看我这块是省份，那我下一个列表我希望是一个城市？ 那这块啊也可以动态的给它传过来，可以用一个 title 或者这个这块用 value，这个 value 代表的是你这个。
这块的一个数据？ 那我为什么这块用 value？ 这块跟它还不一样？ 就是用 title ？
就是因为，因为这块你在点击我下面 span 的时候，这块是不是也得相应的变化？ 这里也要相应的变化。 所以，我把它俩给区分开了？ 来，把这两个都拿过来，title，还有一个是 value？
value这样，然后我把这两个值是不是也要传回来？ 那个 title 应该是什么？ title 是不是应该是我的省份？ 当前应该是什么？
还有个 value 吧？ value 我就给它动态的传过去，province？ p r o v i n c e，然后在这里再声明一个变量 p r o v i n c e，最开始让它为省份然后，接下来那个城市是不是也是一样的？ 再复制一下城市，我只需要把这个列表改成 city 列子，是不是就可以？
city list，然后这块改成城市，然后这里改成 city？
## 然后下面需要有对应的一些数据？
like city list。 ，你可以写几个，哈尔滨、佳木斯、牡丹江、鹤岗。 可以吧？
## 然后还有一个是 city？
city 最开始也是城市，默认值它就是城市？ city 城市现在来看一下，是不是都出来了？ ，发现是不是都出来了？ 都出来了吧？
## 然后接下来是不是就给它加动作了？
点击的时候让它展示？ 我这报了一个错？ 看一下这是什么错？ ，city，east，看一下，我这块 city east？
l i s t，这块好了。 OK，现在没有错了，对。 但是我这块是不是这么多警告？ 来，先把这个警告去掉。
这个警告，我之前是不是也说了，是 ES Lint 的一个一些语法规范？ 你配置的一些语法规范，它刚开始建立这个环境的时候，让它有一个默认的一个配置？ 全都是默认配置。 那它全都默认配置，你看它有什么问题？
它给我提说，我这个代码说这块不希望，这是这后面，这个后面不希望有这个引分号？
## 然后这块还有不需要
不希望那个多一行？ 有一个空白行，那这些，你看它警告是不是特别多？ 报了错很多警告。 那如果你不想一个去改的话，怎么办？
可以用一个插件，ESlint有一个插件叫 Vue Fix，就可以在这个 ESLint 的 rc 点 js 这个配置文件里面改一下这个 plugins，它默认。 默认给你拿过来的是这个 view ，然后给它改成 view e fix 就可以了。 那用这个 view e fix 这个插件，你还需要你需要下载一下这个插件。 那这个插件它与它对应的是哪个？
那个插件名称叫什么？ 那个插件名称啊叫 e s lint plugin e s lint 杠 p l u g i n plugin 杠啊 fix。 杠 Vue Fix ， Vue Fix 是这个，可以把它下一下。 先下载一下， NPM install，把这个 ES lint 杠 plugin 杠 Vue Fix 杠打 D 一下那先下一会儿。
写完了，然后现在再跑一下，run一下ND M run DA V DA V。 ，现在看，现在已经成功了？ 现在已经成功了，你看这回是不是就没有那些那个警告了？ 刷新一下页面，看一下，这回应该就没有那么多警告了吧？
## 然后这些警告是你根本就不存在没有这个路由？
你没有这个路由，那这个路由后续会配置。 这个警告就不多说了，接着往下。
## 接下来要实现就是点击让它展示出来？
点击展示出来怎么来写？ 是不是就需要添加点击事件了？ 给谁添加？ 是不是 select 这块上面这个 wrap 这个区域来添加？
来给它来一个点击事件。 ，click？ 来个click，等于那给它添加一个点击事件。 点击的时候，让它相应的展示出我这个rapper？
那我这个，当前给它添加一个点击事件，这个点击事件叫什么？ Show rapper吧，可以吧？ Show rapper。
## 然后把这个拿过来，my third me
p h o d s.，我现在点击它了？ 点击它了，那我怎么样让它展示出来？ 可以看一下样式。 通过一个 class 类名，可以看一下 m t content，默认是 display none？
那它只有给它加上这个 active 的时候，它才展示，看到了吗？ 那就可以动态给它添加这个 class 类名？ 那这个 class 类名是不是由动态添加进来的？ 那这里，你可以给它这样来写。
这，这里这么来写，这里可以写个对象，这个 class 类名你可以写个对象，然后第一个这个 mt content 它是必须有的？
## 然后就给它它的值，这个代表是这个类名，它为 true，就是你要作用这个类名
## 然后第二个是 active？
a c t i v e，那你是否要作用这个 active 这个类名？ 是不是就要进行一个判断，判断它是不是展示我这个 wrapper 区域？ 那这样，再给它来个数据？ 来一个数据，就是告诉你是否要展示当前这个类名的？
来个 show rapper p p e r show rapper w r a p p p e r active a c t i v 可以吧？ 最开始分为 false？
## 然后这块就可以把它传过来了传过来了
## 然后现在来看，默认它应该是不展示的？
默认不展示。 那我如果给它改成处，它是不是应该展示？ 可以看一下，它是不是就展示出来了？ 看到了吧？
那这块，先给它来 force。 那什么时候展示？ 是不是点击的时候让它展示？ 点击的时候我把它支撑，说 wrapper active 等于一个处？
True。
## 然后现在来看一下，刷新，点击它，展示了？
## 然后我再点击外面，它是不消失？
那我什么时候消失？ 是不是希望让它点击出出来的时候让它消失？ 点击外面的时候消消失？ 那这应该怎么办？
我是不是就希望给我这个 document 身上绑定一个事件？ 那怎么给 document 绑定事件？ 之前是不是没有学过？ ，view给document上绑定事件？
那可以看一下，怎么来给document上绑定事件？ 可以查一下view的官方文档。 那在这个view里面，有一个自定义指令，可以通过自定义指令来绑定这个document的事件，用原生的方法来绑定。 那看一下它这个怎么来用？
说如果你要是想要自定义一个指令的话，就直接用这个view directive这个方法来。 来写就可以了。 那可以先把它复制过来，然后再一个来说。 这个应该在哪绑定？
可以在这个入口文件里面来绑定。 入口文件里面来绑定。
## 然后我这块需要绑定的是这个呃 document 的 click 事件？
DOC U M EN T 啊 click。
## 然后这个啊 directive ，它身上可以看一下，看一下它的文档怎么写的啊 directive
这个方法第一个参数代表是你这个自定义指定的一个名称。 那我如果要是这么来写的话，我怎么来用它？ 我可以在我这个组件上，我当前是不是希望我在这个上面来绑定我这个，给 document 绑定我那个点击事件？ 那我就可以直接 v-杠 document 那个我的指令名，我的 document，我的指令名是不是 document click？
## 然后等于一个什么东西，这个你可以自己来传啊
例如，此处传一个函数吧。 这个函数来写一个吧，例如 document click c r i c k 可以吧？
## 然后这个从通过我这个 methods 里面来声明一下这个方法，console 点 log document 干 click 可以吧？
## 然后在这里哎，先保存一下啊
## 然后可以看一下
这个方法身上怎么来绑定？ 它这个方法第二个参数是一个对象，就是这个配置。
## 然后这个对象里面它有几个值，第一个是半的这个属性，这个半的属性是代表的是你在嗯绑定的时候它会调用一次，能理解吧？
绑定的是有调用一次，可以写一下看一下。 ，这是一个方法，这是一个方法。
## 然后可以打印一下，你只有绑定的时候它会调用一次啊
## 然后再来，然后除了这个之外，还有一个 in uh inserted，代表是被绑定元素插入到父节点时调用
也就是说，你当你这个元素你绑定这个指令这个元素插入到父节点的时候，它才会调用，能理解吧？ ，这个可以也给它拿过来看一下，看一下它是什么时候被调用的？ insert。 一二t，拜拜。
## 然后这块儿来个ban先看这两个，人这两个是最常用的啊
还有这个update，update也是比较常用的，就是在你这个，当你这个DOM元素，这个节点发生变化的时候，它会给你触发这个update，触发这update方法，你可以都写上update。 那么，先现在先来看一下，它现在应该已经触发了。 看这儿，你看它是不是触发了两遍？ 触发两遍，为什么触发两遍？
是不是我这有两个音色的这个数这个下拉列表？ 这个选择框我引了两遍，所以它被创建了两遍？ 被创建了，被绑定了两遍，所以它就是。 会输出两遍这个半的，输出两遍颜色的？
## 然后再接着，往下，再往下就是这个每一个，每一个钩子，这是一个生命钩子啊
这个钩子函数，然后这每一个函数，每个方法它都有它都有几个参数的。 第一个参数，第一个参数是你当前绑定的一个DOM元素，第二个参数是你这个啊view对象，然后第三个参数。 是你这个虚拟的一个节点，可以看一下，都打印一下。 e l binding v node，可以看一下，出来了？
你看这个第一个 e l 打印的是这个我这个节点？ 当前这个 DOM 元素。 第二个绑定它绑它打印的是什么？ 是我绑定了这个事件的一些信息？
是这个，view对象上的一些信息吧？ 你看它有这个，这个value，这个value代表就是你传过来的一个值。 我这块传过来是不是一个函数？ 我这块传过来一个函数，那这个value它就是一个函数。
那我是不是只需要拿到这个函数就可以了？ 我要拿到这个函数，要给这个最外层这个。 document绑定这个click事件？ 那应该怎么来绑定？
直接来个document，用原生的绑定方式addEventListener来绑定这个click事件？ click事件，然后再接上就是事件处理函数。 事件处理函数刚才是不是就是我传过来那个函数？ 来value里面？
## 然后最后一个来force是否补课不补货？
现在是不是就可以了？ 现在就可以了，这样就可以写完了。
## 然后现在来看一下，现在来看一下，我在这里，我现在这里是有打印的？
现在来看一下，点击它，我点击它，发现它也触发了 document 这个事件？ 这个事件，那我再点击一下它，你看也触发了吧？ 也触发了吧？ 那就可以给它，来，就可以在这里来个 this 点 set wrapper active 等于一个 false，这样就可以了，明白吧？
现在来看一下。 点击它，发现它都不展示了？ 为什么不展示了？ 是不是就因为我点击的时候，它既触发了我这个手 wrapper，又触发了我这个 document .dot document .dot click？
是我 document 的什么 click 事件出，是不是出现了一个事件冒泡？ 事件冒泡。 那我不想要这个事件冒泡怎么办？ 我是不是就应该阻止一下事件冒泡？
点 stop propagation。 一点 stuff propagation, P R O P A G A T IO N,？ 没有拼错吧？ 现在下面分析，再刷新一下。
这回再来看，点击它展示出来了？ 我在这点击没有用，再点击外面是不是可以？ 它没了？ 是这样的吧？
## 然后你看跟它的效果一不一样？
好像还有一点区别？ 我要点击一个，另一个是不是应该消失？ 我要点击一个，另一个应该消失。 那这应该怎么来做？
可以思考一下。 如果我要想要这样，点击一个让另一个消失，那这样是不是就是这两个组件之间，应该有一个通信了？ 怎么样能让它俩有一个联系？ 现在它俩这两个组件是相互独立的？
相互独立的。 那如果想要让它俩有个联系的话，一种方式你可以通过就是父组件来传递？ 用通过父组件来传递。 就是我把这两个组件都往跟父组件进行一个通信？
通过父组件来动态的给我传递这个是否是展示的。 那先来实现这种效果，可以吧？ ，先用这种方式来实现一下。 那也就是说，这个 show wrapper active 应该是父级给我传过来的。
我把这个删掉，应该是父级给我传过来的。
## 然后我在这块儿来，在父级是不是应该传一下这个 show？
rapper这个属性？ 这个属性，然后这个属性我应该传的值，它俩的传的值是不是应该是不一样的？ 那第一个应该是 city，第一个是 province active？ P R O V N CA C T I V？
## 然后第二个是不是应该是城市的？
我把这个也拿过来，也复制过来。 也复制过来，active，active，然后这两个都要有声明？ 这两个都要有声明。 第一个为 force，第二个 province，active，v，也为 force。
最开始他俩都为 force？ 那改变的时候，我是不是以 不，这回改变不能在子组件里改变了吧？ 这块儿不能在子组件里改变了，我需要在父这个父级里面改变？ 那我就应该还有一个，有一个事件？
自定义事件，这个叫 change，那我这块儿就叫 change 吧，change active，下划线 active ，注意，这块儿必须要是小写，不能写驼峰的形式，你写驼峰的形式是不好使的。 自定义事件可以吧？ 那这块 change active a c t i v。 那下面这个也是一样的，这也是一样的。
## 然后这块儿，它俩是不是还是不一样的名称？
这个是 change city active，那这个应该是 province p r o v i n c？ 那么，有它的话，是不是就应该有一个方法？ 有个方法叫 methods，来把它拿过来。
## 然后还有个 change city active
那每次改的是不是要接收一个值？ 是 true 还是 false？ 每次改的时候你都需要接收一下。
## 然后这个 this dot pro province
active等于这个 flag？
## 然后下面也是一样的？
flag this点 state active等于一个 flag， flag？
## 然后现在来看一下，这个效果跟刚才那个效果是不是一样的？
那我这块儿，子组件里面这块儿是不是就应该调用一下我的父组件的那个事件？ 自定义的那个事件，this点 emit？ 用这个 emit。 来触发，触发哪个事件？
change，change active事件？ a c t i v，然后把这个处传过去？ 当前我应该让它展示的。
## 然后下面这个呢也是一样的吧？
只不过传过来的应该是false？ 那现在来看一下，刷新没有问题？ 现在应该是没有什么问题。
## 然后点击展示？
展示没有问题？
## 然后点击没了
把它俩都展示出来？ 那我是不是希望一个展示，另一个不展示？ 那我就要在这个判断，在这个副组件里面改变的时候，要判断一下？ 我要判断一下 if flag 是不是处？
如果它要是处的话，flag 如果它要是处的话，我是不是应该希望我这个 this 点 c t active 变成一个 false？
## 然后下面的是也是一样的吧？
如果这个 flag 为 true 的话，我希望这个 province active 变成一个 false？ 这回是不是就可以了？ 现在来看一下？ 现在是不是就这样了？
互斥的了？
## 然后点击，都可以吧？
那是不是就实现了这个效果了？ 那这面是不是也写完了？ 这面也写完了。
## 接下来来写一下
在写什么？ 是不是写下面左边这个直接搜索这一部分？ 直接搜索，那这个就是一个搜索框？ 那这个直接搜索，它是一个远程搜索，可以看到吗？
我输入完了之后，它会给我一个下拉列表？ 那可以在这个 Element UI 这个组件库里面啊找一下，看看一下它的搜索框里头有没有？ ，看一下，有个远程搜索，看到了吗？ 可以搜索出来？
它会给我出来这些数据？ 那可以把这个复制过来。 可以用它的这个直接拿过来，然后你看它这是不是还有一些数据？ 我可以先拿过来。
先拿过来，然后再来写？ ，那在这个搜索这个搜索框之前，是不是还有一个东西？ 还有个文字？ 直接搜索，再来个span吧。
直接搜索，可以吧？ ，好，先这样。
## 然后我在后面再接着把这个搜索框拿过来？
搜索框拿过来，这看着有点别扭，格式化一下现在来看一下这块，e l select？ 是这里。
## 然后你发现它的搜索框在这儿？
这个搜索框里数据，那搜索框里面的数据是不是我应该动态的传过来？ 动态传过来。 那可以再来一个变量叫 search，再来一个数据 search list，搜索框的 list 列表？ 那你可以把这些数据，你可以自己往里放，或者直接把这个城市放进来了。
你看它搜索出来的应该是什么？ 搜索出来的，我看看，好像搜索出来都是这个。 城市？ 搜索出来都是城市，那我这块就可以把城市都放这儿。
## 然后这块传一下这个 search list，是不是就可以？
## 然后这个值就直接拿 item 就可以了？
label 也是 item，value 也是 item？
## 然后上面这块，这个 select，你看它有个 view model？
动态的改变当前的一个值。 那这个是不是应该改变的是我这个城市？ 我看一下。 我这块如果选择这个常州了，它没有改变我这里的值？
那这可以怎么样？ 我可以来个 search word？ 关键字，search word，来个空的，然后我可以最开始给它来个 search word？
## 然后这块应该是这个 multiple ，这个 multiple 代表是多选啊
我不想让它多选，我就可以把它删掉？ 我就想让它单选。
## 然后这边可过滤这个可
过滤就是可以过滤？
## 然后 remote remote 远程可以远程搜索啊
那现在先来看一下现在的一个效果。 ，好像报错了？ 它说 value two is not deep。 保存一下，现在这回看一下。
这个 remote method 是不是也没有？ 这个 remote method 代表什么意思？ 代表远程搜索的时候你要执行那个方法。 先把这些都注释掉，可以吧？
先把它都删掉。 可以看一下现在的一个效果，现在我在这里，现在是不是可以过滤？ 可以过滤。 我只是需要动态的去把这个数据传过去就行了？
看到了吧？ 我现在这样，这个搜索框是不是也写完了？ 那我是不是希望这块是一个远程搜索？ 我输入完了之后，我需要从后端把这个关键字传给后端，然后后端返回给我相应的一个地理位置信息？
那我这块就需要用用到我刚才这删除的这两个方法，这两个属性。 第一个属性 remote matcher 的代表的是当你输入的时候，它会进行一个远程的一个搜索。 这个 remote matcher 的可以把它写在这儿。 那在这里先打印一下我这个 this. search word 的吧，可以吧？
## 然后还有这个 loading？
还有这个 loading， loading 代表是不是加载中？ 先给它 loading。 最开始可以给它来个 false。
## 然后在进行这个 AJAX，请求数据的时候，再给它
至尾处，然后让它进行一个加载中，然后获取到数据之后，我再给它取消掉，是不是就可以？ 你可以看一下它的这个示例，它的这个示例其实就是这样的：最开始我可以随随便搜索点东西，它会有一个缓冲？ 它有一个加载中的一个样式，看到了吗？ 有个文字？
看到了吧？ 那个就是那个加载中了。 最开始给它设置为 false？ 现在我是不是写的差不多了？
应该没有啥了吧？ 这个 state ，它的 state 没有用啊那现在你看一下它这个方法 remote method 方法，就是你输入的时候，它会触发这个方法。 可以在这里打印一下，这是不是打印 this search word 了？ 可以看一下，报了一个错，看一下这个错误是啥？
loading is not fun？ 现在好了。 来，我输入一个“孩儿呀”，“哈”，“哈”，看一下，它打印的这个“search word”。 我这个y六值，这个y六值，你随便输入的一个时候，它这个，我这个是。
Search word是不是没有给它设置值？ 那这块，我不打印search word，我打印一下这个e。 你看它触发这个事件的时候，这个e里面都有啥？ 它有没有我输入的这个值？
它是不是有？ 这个e其实就是我输入的这个值，看到了吗？ 它会拿到你输入的这个值。
## 然后拿到你这个输入的值之后，再通过把这个值哎发给后端就可以了
能理解吧？ 把这个值发给后端，然后后端返回给我一个列表就好了，明白吧？ ，那这是这个，这块儿我也写个注释。 这块儿要请求后端接口，可以吧？
现在已经完事儿了？ 第一行已经完事儿了，接下来是不是要写这个热门城市了？ 热门城市是不是就是一个列表，让它展示出来就可以了？ 可以看一下这个热门城市和。
最近访问，发现这个热门城市和最近访问它的结构是不是一样的？ 那是不是就可以写一个组件就可以了？ 一个组件就可以了，那就是这个城，这个热门城市这样的一个组件？
## 然后直接把这个动态的这个题目，还有这个呃里面的这个城市的一个列表啊传过去就可以了？
那这里，再接着，这回需要写一个。 什么组件？ 需要写一个城市的一个组件？ ，提示城市的一个组件叫，hot，就叫hot吧，热门城市？
来个热门城市的一个组件。 那这个热门城市的组件里面是不是就应该，就应该，给它来一个，就应该有这样的一个结构？ 就应该有这样的一个结构。
## 然后看一下这个结构怎么来写？
这个结构是不是也是一个标题，然后里面的一些？ ，列表？ 这样城市的一个列表，那是不是还可以用这个 DL DTD D 来做？ 来，先给它初始化一下，写个 class 类名叫 M 杠 H City，然后再来用 DL D T 加 DD 的一个形式？
## 然后这个 D T 这个 D T 是不是应该动态的传过来？
因为我这两行？ 两行一个热门城市，一个最近访问？ 那应该是动态传过来的。 那这个动态传过来的，我先写一下下面吧，先把这个数据先传过来？
来个 props，来个 title？ 一个题目，然后还有一些城市的列表？ 来个 list 的吧。 那 dt dt 就是我这个 title？
## 然后 dd ，是不是就是我这个 dd 应该就是我这些循环？
先循环一下。 v杠 four，item 点号 index in list，我是不是应该展示我所有的这个城市？ 几个 key 值，index，这里面的值是不是应该就是我这个每一个 item 的值？ 每个 item 的值，如果这个 item 这个数组里面就有这个名称，你就可以用这个 item 值，能理解吧？
那可以这样。 在这里，不是这个吧？ 应该是在主页里？ 这里引一下我刚才那个 hot hot，这个 hot from f f r o m？
c o m components 下面的。 Change city下面的 hot .view，然后把这个 hot 引进来引进来，引进来之后，我要在这个热门城市这块用用到这个组件？
## 然后我需要传递什么？
我是不是首先需要传递一个 title？ 这个叫热门城市。
## 然后是不是还有一个 list？
这个 list 应该是一个数组？ 那我就拉一个 list 。 hot h o t hot list？ 热门城市的一个列表。
## 然后这块儿你需要有它声明？
有这个数据的一个声明，有个定义？ 来，然后这个数组里面是不是就是我这些城市？ 可以复制一些城市，把这几个城市复制过来？
## 然后最近访问应该也是这样的一个结构？
也是这样的一个结构，就是最近访问，然后这块儿应该是 recent list，然后这里也是可以一样的，可以把这个城市也复制过来，可以吧？ 现在再来看一下，好像又报了一个错？ 报的什么错？ ，看一下，是不是我哪块儿没有闭合？
好，这些都没有闭合？ 这个标签儿，这个组件没有闭合。 这个下面分析，现在是不是出来了？ 但是样式没有作用上？
那可能是因为我没有引样式。 这还有个 hot s c s s，我要引一下这个 script。 ，这个 style？ style。
import。 a a s s e t s下面的c s s下面的c change city下面的hot点s c s s来看一下，这回是不是可以了？ 但是字体有点大，字体有点大，一会儿可以改一改，可以吧？ ，一会儿可以改一改。
那看一下这个结构是不是已经写完了？ 结构已经写完了，这个标题再完善一下。 这个标题写写的好看一点，哪写了？ 我的 Change City 这里，来，然后看一下这个字体大小。
我用一下这个字体大小，这字体大小是多少像素？ 十四像素？
## 然后我看一下我的这个是多多少像素的
我这十六？ 我直接把这十六改成十四，是不是就可以？ 十四像素，好。 现在来看一下，改错位置了吧？
D T不改？ 这个改，DD改，Font Size 十四像素，好。 这看一下，这回是不是可以了？ 这回是不是一样了？
现在是一样的了，没有什么问题吧接下来是不是就是我这个城市列表了？ 城市列表发现它有一个第一行有个这个字母展示？ 这二十六个字母吧，那就给它写一个二十六个字母展示。 六个字母怎么来展示？
可以这样，再来写一个组件。 再写一个组件，来展示一下这二十六个字母，然后还有这一部分的一个区域？ ，来个组件，这个组件叫 category 吧，c a t e g o r y来写个 template div，点 c a t e g o r y，先把最外层写出来？ 先把最外层写出来。
## 然后接下来是不是就是我这个标题？
这个标题的一个部分，来写这个标题的一部分。 那这个标题可以怎么来做？ 这两部分是不是又又拆成两部分了？ 一个上面这一部分，还有一个下面这一部分？
那这个这块上面这一部分用什么做的？ 是不是用DL DTD D来做的？ 那这一部分也可以用DL DTD D来做，那也就是DL下面D T加上DD。 那这个DD T里面写的是不是应该是我这个？
按拼音首字母选择？ 应该是它把它拿过来，然后再接着，我这个DD里面是不是就是这些A B CD EF G？ 那我可以先写几个，看一下好不好使？ 我这个样式写的？
A B C。 D,我就先写这几个，然后我给它导出一下然后我再引一下？ 我需要在主页这块儿，这个 Change City 这个页面里面引入我当前的那个组件 Category？ CA T E GO R Y at components. 下面的 change city, change city, city 下面的 category, c o r y .点 view. 然后在这里引一下它？
OK. 然后在这里调用一下 category.，看一下它的一个样式，现在是这样的？ 我没有给它作用任何样式。
## 然后现在此处把这个样式作用上，因为这个 category 也需要引一个样式
引一下这个样式，在这个。 Change city下面，Change city下面应该还有一个 category？ CA T E GO R Y.点SCSS.现在来看一下，报错了？ SCSS，没错吧？
看一下，它报的是什么错？ 这模块加载失败？ 那可能是我这个模块写的不对。 ，我看，change city a s s e t s下面的 c s s下面的 change city category，然后 g r o y名称写错了，它没有找到这个模块嘛刷新一下，好像还没有作用上？
那可能是我这个结构名称写的不对？ 可以看一下样式里面的结构名称。 ，我这有一个 M category？ 没有起这个名字。
那这这块儿给它改成 M category ？ 看一下，还是没有作用上。 再来看一下这个样式，这个样式应该是写在这个 DL 身上的，这个。 这个还是叫 CA T 这个 R Y 吧，然后这个 class 这名写在这个 DL 身上。
## 然后下面分析，这回是不是可以了？
这回可以了。 那这个 A B CD 一定要给它写写，把这二十六个字母都写在这儿吗？ 并不。 可以怎么来做？
是不是可以把它写成数据，把 A B CD 都写成数据？ 都写在数据里面，然后在这里面进行一个循环展示？ 可以这样？ number来一个，来唱。
## 然后index list，在这里来个data list？
这个list可以怎么来写？ 可以直接这样来写。 但这样是不是很麻烦？ 怎么来写？
最好来写，可以这样a b c d，这是一个技巧。 EF G H I J K L M N O P Q，可以这样来写。
## 然后再点 split 一下，让它俩让这个字符串进行一个拆分，是不是就比较好一点？
这样比较好写一点？
## 然后可以用这个 list？
## 然后来个 key
## 然后这里你就可以把这个 item 拿进来了，可以吧？
现在来看一下，它是不是都展示出来了？ 都展示出来了。 现在就是我点击一个让它展示出来？ ，点击一个跳转到相应的一个地点？
相应的一个位置，你看这个是不是就相当于一个锚点的一个功能了？ 那这块是不是就可以给它来一个 a 标签儿？ 给它加个外标外层 a 标签儿，然后。 这个井号再加上，我当那个位置就可以了？
给它来个井号，再加上一个位置，那个位置应该给它叫什么？ ，动态的添加进去的？ 因为我点击A，它会跳转到A的那个位置，看到了吧？ 它会跳转到A N的那个位置。
点击A，它会跳转到A的位置； 点击Z，它会跳转Z的位置？ 那这块，就要动态的添，动态的来写这个。 地址，井号，来个 city 吧，然后杠，然后再加上我这个 title？ 这回下面分析，现在，好像没有跳过去？
为什么没有跳过去？ 你看我点击它，确实这个给我改变了？ 就是因为，你，现在路由是用这个哈希值来写的？ 哈希值，所以你这块写的。
你自己写的这些地址，全都是哈希值，能理解吧？ 你这写的其实都是哈希值，明白吧？ 那如果不想要这个哈希值，可以用这个 history ，把这个 router 这块配置的时候，给它配置一个 mode 叫 history o r y，这样的话，它会每次你在跳转的时候，它都会给你刷新页面的。 例如，我当前这是这样 index？
看一下，city，看到了吗？ 它会给你刷新页面？ 你看，我再转换到我这个index下面。 你看它 index 自动勾起，看到了吗？
它会给你刷新页面？ 我点击这个 change city，然后这回我点击它，你看它会给我拼接这个哈希值吧？ 就可以用这个形式。
## 然后这个样式是不是还有点问题？
这个样式，你看它这是没有这个颜色的？ 那这应该怎么来做？ 可以给它，可以看一下，我可以给它改一下样式？ 就可以？
这个样式，这个里面。 有个 A 标签儿？ 我记得，这里面没有写这个 A 标签儿？ 那这块儿，可以给这个 A 标签儿进行一个初始化？
A 标签儿最开始让它没有这个样式？ 所有的标签儿来个 text text decoration 来个 none？ 来这回下面分析，它是不是就没了？ 这回就没了。
我点击哪一个，路由又给我跳转到哪一个？ 这块儿是不是也实现完了？ 那这里实现完了之后，接下来是不是实现下面这个列表了？ 这个列表了，这个列表我是不是希望后端返回给我？
后端返回给我的一个格式是什么样子的？ ，出来的是一个什么样子？ ，我这块有个API，是我之前给后端提提出这个需求的时候，我让他按照那个需求进行一个开发的。 来看一下，在这儿。
把这个打开吧，可以看一下这个 city 这个列表，这是城市的一个列表，这是城市的一个列表，是这样的一个格式。
## 然后，这个才是我这个城市所有的城市那个列表，这是我所有的城市列表
那我让它是这么开发的，就是这个城市都有哪些信息？
## 首先，城市的 ID，还有城市的名称？
还有它的一个拼音，然后还有它的这个首字母？ 中间这些，你都可以不要的，这些都可以不要的，因为这些现在都没有用到。 那这个数据，我是在我是看这个美团的它的一个数据，这就是美团的一个数据，我直接拿过来了。 ，可以看一下它的这个数据，它的历史其实就是这样的，看到了吗？
它历史的就是这样的。
## 然后直接拿到这个数据之后，发现是不是可以根据这个数据进行一个分组？
通过这个首字母进行一个分组，那就要对这个数据进行一个处理了？ 先把这个数据拿过来，先把这个数据拿过来。 在跟后端进行一个那个接口调试之前。 先自己直接拿过来这么用，可以吧？
先自己直接拿过来这么用。 来个 city list，就是这个数据，这是一个假数据，可以吧？
## 然后拿过来之后怎么来用？
我首先是不是应该对这个数据进行一个处理？ 进行一个处理。
## 然后我怎么来处理这个数据？
我是不是应该进行一个分组？ 按照这首字母进行分组？
## 然后每一个字母它的啊所有的数据在一块儿？
那我先给它处理一下，拿到这个数，不是这个，是这个。 拿到这个数据之后，我要进行一个处理？ ，那这样吧，这个我先拿过来，这个 list 我不让它是这样的，可以吧？ 我在这个 method 里面，然后还有这 create 里面，我在 created 里面来做，可以吧？
或一个这个 data 等于我这个数据。
## 然后我现在要对这个数据里面的这些所有的数据进行一个分组？
那我就首先我需要遍历一下我这个数据？ 我要遍历一下我这个 for 一个。 我一个i等于零，或者是直接调用data点for each是不可以？ data点for each？
我应该怎么来分组？ 思考一下，我应该怎么来分组？ ，我应该根据我这个首字母字进行一个分组？ 那分组完，我是不是应该保存到一个位置？
此处保存到一个obj里面吧。 ，保存到一个obj里面。
## 然后我在这儿分组的时候，我是不是要判断一下我这个 OBJ 里面有没有我这个啊 item 点 first 差？
如果它要是没有的话，我要给它创建一个数组？ 每一个每个首字母它都是一个数组？ ，创建一个，这个来一个 OBJ，它的 item 点 first 差等于一个空数组。
## 然后如果存在，我就给它往这个数组里面压？
压数据就可以了。 它的 item 点 first 差 first 差点 push 我这个 item 是不是就可以了？
## 然后现在我这个现在我这个 obj 是不是就等就是我这个所有的我这个数据的一个集合？
可以打印一下这个 obj，就是分完组之后的一个集合，可以看一下。 ，我刷新一下。 ，可以看一下，在那儿，在这儿？ 你看它是不是就分成了这么多组？
分成这么多组，那我分成这么多组有什么用？ 我是不是希望让它展示到我页面上面去？ 展示到我页面上面去。 那我页面展示怎么来展示？
我是不是可以遍历？ 那我遍历，循环来展示？ 因为每一块它的一个样式都是一样的。 那每一块的样式我应该怎么来做？
看一下这个每一块儿，这个每一块儿，每一块儿是不是也是分为这个标签儿，这个A标签儿，这个A B C这个标题？ 还有我的内容区是不是跟上面都是一样的？ 那这块儿是不是也可以用这个DL DTD D？ 这块儿也可以用DL DTD D。
那这个DL是不是也是是根据我这个数据里面的，是根据我这个OBJ这个数据里面的？ ，这些值来进行一个展示的？ 一共有多少个 DL？ 一共有多少行？
那这个 DL DL 下面 D T 加 DD DL D T 加 DD 可以吧？
## 然后这个 DL 是循环出现的？
We go for. Like item 等号 index in.，我这应该把我这个 obj obj 保存下来？ 应该是 this . city o city group？ g r o u p group 等于一个 obj。 ，然后把这 city group 拿过来，city group 最开始那？
## 然后循环这个 city group？
那这里，你就要给它这个对象或者数组都可以。
## 然后再来一个 key 值？
给它来个 key 值，有循环就要有 key 值，index。
## 然后这个 d t 应该是什么？
d t 是不是应该是我这个 at ？ 这个当前的我这个名称？ ，我这个名称，那这个名称怎么来写？ 我这个是现在我这个便利的是一个对象？
那如果你这块要不知道它怎么拿到这个 item 啊和这个 prop 的话，先来打印一下，看一下它俩都是啥，可以吧？ 先来打印一下它俩都是啥？ 这样，我先打印这个 item，然后再打印这个 index，可以看一下它都是啥。 ，发现这个 index 代表是这个 b？
那可以这样， index 代表 b。 那就这个 D T 里面是不是就是音段子？
## 然后我下面是不是应该是循环我这个 item 里面的每一项了？
item 里面的每一项，那我就再接着循环。 begin for city city 号号 i 回 in 这 item？
## 然后给它来个 key 值等于 city
第二，i d，这个 i 没有用到？ 那我就不用这个 i 了，直接 city？
## 然后这个里面应该有什么？
是不是就是我这每个城市？ 每个城市，那我这个循环，呦，对我这个循环是写在这个 d d 里面，还是写在哪里面？
## 然后我写在这个 d d 里面啊
现在看一下，可不可以？ 应该是可以的。 来，item 点 name 展示出来。 现在来看一下。
发现没有这个？ ，不是 item 点 name 吧？ 我这是不是写错了？ 应该是 city 点 name 吧？
city 点 name 这看一下，它展示出来了？ 展示出来了，但是样式没有作用上？ 样式没有作用上，那可能是我哪块写的不对？ 那个没有起 class 类名？
可以看一下我这个 class 类名叫什么？ ，这个样式都是在 CSS 里面写的。 class列名就是这个？ m c l category selection可以给它起class列名，可以吧？
## 然后再来看，现在，现在是这样的？
那我发现它俩距离有点大，是这个d d的原因？ 因为你这个d d，我看一下我这个d d，我给它的样式是什么样子？ d t d d，然后flex等于一了？ 那我这块儿，我这下面是不是还有个 span？
那如果我要想要这个样式的话，我这块儿必须要加一个 span，在这里必须要再加个 span 标签儿。
## 然后我这个循环要循环在这个 span 上啊
来，这回下面分析，这个是不是可以了？ 这个可以了。 那这个样式，你可以自己随便写。 我这个之前写的这个结构就是。
当前我之前写的结构其实就是这样的，就是 DL 下面有个 D T， D T 下面 D T 跟它同级有个 DD，这个 DD 代表是我这一块儿，能理解吧？ 代表是我这一块儿，整个这一块儿就是一个 DD，然后里面的每一项它就是一个 span 标签，它就是一个 span 标签。 那现在是不是就出来了？ 那你看这回我要点击一个，例如 W，它没有给我跳转过去？
为什么没有给我跳转过去？ 是不是没有找到这个 ID？ 那我是不是就应该给它起一个ID名？ 我应该给当前这个，这个DL起一个ID名？
是DL还是D T都可以。 这个来个DL吧，给DL起个ID值，冒号ID应该等于什么？ 刚才，看到这个City杠加？ City杠加杠。
## 然后加上我这个 item 点儿，我这个 index 吧，加上 index，可以吧？
那我这个 index，你看这个 index 应该是都是小写的吧？ 那这个 index 它都是大写的。 那我把这个大小写给它转换一下，是不是可以？ 大小写可以转换一下？
这大小写怎么来转换？ 可以在这里做一个转换，这个叉，它点儿。 to uppercase？
## 然后下面这个也是一样的，都调用一下这个to uppercase，是不是可以？
现在来看一下？ 现在是不是都变成大写了？
## 然后这回点击一下W，它是不是跳转过来了？
这回是可以的吧？ 那这个页面是不是也实现完了？ 这个页面也实现完了。 那这些页面是不是现在就剩这个跟后端进行一个交互的一个效果了？
跟后端进行一个交互的效果了。 ，那，这块还有一点小问题吧，就是这个搜索框，这个下拉列表是不是点击每一项没有添加这个事件？ 我点击这个城市的话，应该让它先变化我这个省份？ 先让它变化我这个省份，那先来实现一下这个功能。
把这个功能完善一下。 那个 select 里面，我应该给每一个 span 都加一个 click 点击事件？ 叫 change city，可以吧？ 或者直接叫 change，这叫 change value 吧？
value change value 吧。
## 然后这个 change value 是不是应该传的是我当前这个 item？
current item，i t e m，可以吧？ i t e m m，然后在这里 change， change， change value，那个 item。 那我这个每次 change 的时候，我是不是需要改变我这个当前的这个省份？ 刚当前的这个值，我这个如果是城市的话，我改变城市的值； 省份的话，我改变省份的值？
那我应该需要在。 传过来一个事件？ 一个自定义一个事件。 那这个自定义事件，可以在这个父元素上。
这个父元素应该在哪？ province里面吧？ 在这里，再传一个事件，at change，就叫change事件吧。
## 然后这个change，这个叫city？
这个切换城市。
## 然后上面那个叫change province？
切换这个p r o v i n c，切换这个省份？ 那切换这些城市成分，我是不是也应该给它拿过来？ Value, value.然后我直接让this点province，this点province等于，我这个value是不是就可以？
## 然后我那个city是不是也是一样的？
Change city, city. CITY？ 现在是不是就可以了？ 可以看一下。 来，我点击山东，好，有没有不好使？
有点击上吗？ 点击山东。 来，我看一下啊，我是不是没有添加这个点击事件？ 这个 change value 没有添加这个点击事件，倒是 emit？
手动触发富集的这个事件叫什么？ Change,？ 这叫change事件，然后把这个item传进去？ 这个下面分析，点击，这是不是变化了？
但我这个样式是不是也需要变化？ 这个样式是不是通过class类名来变化的？ class类名来变化的。 那看一下这个class类名，应该是给它加一个active，我记得，看看？
Choice wrapper，这块加个active？ 给当前这个mt item。 加上 active，那我就在这里。 这个 class 里面也是动态的？
把它拿过来，它是一直有的？
## 然后再有一个 active a c t i v，它应该是根据我这个当前的这个属性 item 是不是等于我这个我这个什么？
是不是它是不是等于我这个 this 点 value ？ 这个 z 四点 y 六是什么？ 是不是用户传过来的这个值？ 你是城市，还是省份？
这个是 y 六值？ ，这个不用写 this ，直接等于 value 就可以了。 ，看一下我哪里？ 这块是单引号，这都是单引号，报错了？
因为我这全都是双引号，所以它报错了，报错了现在是不是可以了？
## 然后现在来看一下它是不是变了？
点击山东。 是不是可以？ 可以吧？ 那我每次change它的时候，是不是都需要相应的改变我这个列表的一个值？
你看，我这当前我选中一个城市，然后我再切换城市，切换城市，它是不是又变成这种形式了？ 可以吧？ ，这个是不是可以？ 现在我这个。
页面完成的也差不多了？ 完成差不多了，现在就剩跟后端进行一个交互的一个效果了那这个页面就先到这儿，好吧？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-xiaomi-master/frontend-xiaomi-master/最终效果/index.html`**（共 251 行，截取前 250 行）

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>小米商城</title>
    <link rel="shortcut icon" href="./img/favicon.ico" type="image/x-icon" />
    <link
      rel="stylesheet"
      href="https://at.alicdn.com/t/font_2960521_rqz39d8moo.css"
    />
    <link rel="stylesheet" href="./css/common.css" />
    <link rel="stylesheet" href="./css/topnav.css" />
    <link rel="stylesheet" href="./css/header.css" />
    <link rel="stylesheet" href="./css/banner.css" />
    <link rel="stylesheet" href="./css/banner2.css" />
    <link rel="stylesheet" href="./css/main.css" />
    <link rel="stylesheet" href="./css/footer.css" />
    <link rel="stylesheet" href="./css/rm.css" />
  </head>
  <body>
    <!-- 顶部导航 开始 -->
    <div class="topnav">
      <div class="container clearfix">
        <ul class="fl topnav-menu">
          <li class="fl"><a href="">小米商城</a></li>
          <li class="fl"><a href="">MIUI</a></li>
          <li class="fl"><a href="">IoT</a></li>
          <li class="fl"><a href="">云服务</a></li>
          <li class="fl"><a href="">天星数科</a></li>
          <li class="fl"><a href="">有品</a></li>
          <li class="fl"><a href="">小爱开放平台</a></li>
          <li class="fl"><a href="">企业团购</a></li>
          <li class="fl"><a href="">资质证照</a></li>
          <li class="fl"><a href="">协议规则</a></li>
          <li class="fl"><a href="">下载app</a></li>
          <li class="fl"><a href="">智能生活</a></li>
          <li class="fl"><a href="">Select Location</a></li>
        </ul>
        <div class="fr">
          <!-- 登录、注册、消息通知 -->
          <ul class="topnav-menu fl">
            <li class="fl"><a href="">登录</a></li>
            <li class="fl"><a href="">注册</a></li>
            <li class="fl"><a href="">消息通知</a></li>
          </ul>
          <!-- 购物车 -->
          <div class="fl topnav-car">
            <a class="topnav-link" href="">
              <i class="iconfont i-car"></i>
              <span>购物车（0）</span>
            </a>
            <div class="topnav-detail">购物车中还没有商品，赶紧选购吧！</div>
          </div>
        </div>
      </div>
    </div>
    <!-- 顶部导航 结束 -->

    <!-- 页头 开始 -->
    <div class="header">
      <div class="container clearfix">
        <a href="" class="header-logo fl">
          <h1>小米商城</h1>
        </a>
        <div class="header-menu fl">
          <a class="fl" href="">小米手机</a>
          <a class="fl" href="">红米手机</a>
          <a class="fl" href="">电视</a>
          <a class="fl" href="">笔记本</a>
          <a class="fl" href="">平板</a>
          <a class="fl" href="">家电</a>
          <a class="fl" href="">路由器</a>
          <a class="fl" href="">服务</a>
          <a class="fl" href="">社区</a>
          <!-- 二级菜单 -->
          <div class="header-submenu">
            <div class="container clearfix">
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
              <a href="" class="fl">
                <div class="header-cover">
                  <img src="./img/product.webp" alt="" />
                </div>
                <div class="header-name">Redmi Note 11 5G</div>
                <div class="header-price">1199元起</div>
              </a>
            </div>
          </div>
        </div>
        <!-- 搜索区域 -->
        <form class="header-search fr">
          <input class="fl" type="text" placeholder="手机" />
          <button class="header-searchicon fl">
            <i class="iconfont i-fangdajing"></i>
          </button>
          <div class="header-suggest">
            <a href="">全部商品</a>
            <a href="">手机</a>
            <a href="">耳机</a>
            <a href="">小米平板5 Pro</a>
            <a href="">加湿器</a>
            <a href="">笔记本</a>
          </div>
        </form>
      </div>
    </div>
    <!-- 页头 结束 -->

    <!-- 横幅 开始 -->
    <div class="banner container">
      <a href="" class="banner-cover">
        <img src="./img/banner.jpeg" alt="" />
      </a>
      <div class="banner-pointer banner-pointer-left">
        <i class="iconfont i-left"></i>
      </div>
      <div class="banner-pointer banner-pointer-right">
        <i class="iconfont i-right"></i>
      </div>
      <div class="banner-dots">
        <span class="fl"></span>
        <span class="banner-dots-selected fl"></span>
        <span class="fl"></span>
      </div>
      <!-- 横幅-菜单 -->
      <ul class="banner-menu">
        <li>
          <div class="banner-menu-item clearfix">
            <span class="fl">手机</span>
            <i class="iconfont i-right fr"></i>
          </div>
          <div class="banner-sub-menu">
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
            </a>
            <a href="" class="fl">
              <img src="./img/mobile.webp" alt="" class="fl" />
              <span class="fl">Note 11 Pro 系列</span>
…（源文件过长，已截断展示）
```

**`frontend-xiaomi-master/frontend-xiaomi-master/最终效果/css/common.css`**

```css
/* 通用的css代码 */
* {
  margin: 0;
  padding: 0;
  list-style: none;
  box-sizing: border-box;
}
*::before,
*::after {
  box-sizing: border-box;
}
a {
  text-decoration: none;
  color: inherit;
}
a:hover {
  color: #ff6700;
}
html {
  color: #333;
  min-width: 1226px;
  font: 14px/1.5 'Helvetica Neue', Helvetica, Arial, 'Microsoft Yahei',
    'Hiragino Sans GB', 'Heiti SC', 'WenQuanYi Micro Hei', sans-serif;
}

/* 浮动处理 */
.fl {
  float: left;
}
.fr {
  float: right;
}
.clearfix::after {
  content: '';
  display: block;
  clear: both;
}

/* 通用容器 */
.container {
  width: 1226px;
  margin-left: auto;
  margin-right: auto;
}
```

**`frontend-xiaomi-master/frontend-xiaomi-master/14. 右侧二维码弹出/字体图标.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>字体图标类样式</title>
    <link
      rel="stylesheet"
      href="https://at.alicdn.com/t/font_2960521_rqz39d8moo.css"
    />
    <style>
      .grid {
        display: grid;
        width: 900px;
        border: 1px solid #ddd;
        border-radius: 10px;
        margin: 0 auto;
        padding: 20px;
        text-align: center;
        grid-template-columns: repeat(6, 1fr);
        overflow: hidden;
      }
      .grid > div {
        line-height: 70px;
        height: 70px;
      }
      .iconfont {
        font-size: 30px;
        color: #f40;
      }
      .name {
        text-align: left;
        font-size: 12px;
      }
    </style>
  </head>
  <body>
    <div class="grid">
      <div class="icon">
        <i class="iconfont i-dingbu"></i>
      </div>
      <div class="name">i-dingbu</div>
      <div class="icon">
        <i class="iconfont i-tel"></i>
      </div>
      <div class="name">i-tel</div>
      <div class="icon">
        <i class="iconfont i-yonghu"></i>
      </div>
      <div class="name">i-yonghu</div>
      <div class="icon">
        <i class="iconfont i-kefu"></i>
      </div>
      <div class="name">i-kefu</div>
      <div class="icon">
        <i class="iconfont i-xinlang"></i>
      </div>
      <div class="name">i-xinlang</div>
      <div class="icon">
        <i class="iconfont i-weixin"></i>
      </div>
      <div class="name">i-weixin</div>
      <div class="icon">
        <i class="iconfont i-didian"></i>
      </div>
      <div class="name">i-didian</div>
      <div class="icon">
        <i class="iconfont i-tian"></i>
      </div>
      <div class="name">i-tian</div>
      <div class="icon">
        <i class="iconfont i-liaotian"></i>
      </div>
      <div class="name">i-liaotian</div>
      <div class="icon">
        <i class="iconfont i-youjiantou"></i>
      </div>
      <div class="name">i-youjiantou</div>
      <div class="icon">
        <i class="iconfont i-Sim-Card"></i>
      </div>
      <div class="name">i-Sim-Card</div>
      <div class="icon">
        <i class="iconfont i-yijiuhuanxin"></i>
      </div>
      <div class="name">i-yijiuhuanxin</div>
      <div class="icon">
        <i class="iconfont i-qiye"></i>
      </div>
      <div class="name">i-qiye</div>
      <div class="icon">
        <i class="iconfont i-left"></i>
      </div>
      <div class="name">i-left</div>
      <div class="icon">
        <i class="iconfont i-right"></i>
      </div>
      <div class="name">i-right</div>
      <div class="icon">
        <i class="iconfont i-liwu"></i>
      </div>
      <div class="name">i-liwu</div>
      <div class="icon">
        <i class="iconfont i-7tianwuliyoutuihuo"></i>
      </div>
      <div class="name">i-7tianwuliyoutuihuo</div>
      <div class="icon">
        <i class="iconfont i-weixiu1"></i>
      </div>
      <div class="name">i-weixiu1</div>
      <div class="icon">
        <i class="iconfont i-chongzhi"></i>
      </div>
      <div class="name">i-chongzhi</div>
      <div class="icon">
        <i class="iconfont i-shijian"></i>
      </div>
      <div class="name">i-shijian</div>
      <div class="icon">
        <i class="iconfont i-Fma"></i>
      </div>
      <div class="name">i-Fma</div>
      <div class="icon">
        <i class="iconfont i-fangdajing"></i>
      </div>
      <div class="name">i-fangdajing</div>
      <div class="icon">
        <i class="iconfont i-car"></i>
      </div>
      <div class="name">i-car</div>
    </div>
  </body>
</html>
```

**`frontend-xiaomi-master/frontend-xiaomi-master/13. 右侧固定菜单/字体图标.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>字体图标类样式</title>
    <link
      rel="stylesheet"
      href="https://at.alicdn.com/t/font_2960521_rqz39d8moo.css"
    />
    <style>
      .grid {
        display: grid;
        width: 900px;
        border: 1px solid #ddd;
        border-radius: 10px;
        margin: 0 auto;
        padding: 20px;
        text-align: center;
        grid-template-columns: repeat(6, 1fr);
        overflow: hidden;
      }
      .grid > div {
        line-height: 70px;
        height: 70px;
      }
      .iconfont {
        font-size: 30px;
        color: #f40;
      }
      .name {
        text-align: left;
        font-size: 12px;
      }
    </style>
  </head>
  <body>
    <div class="grid">
      <div class="icon">
        <i class="iconfont i-dingbu"></i>
      </div>
      <div class="name">i-dingbu</div>
      <div class="icon">
        <i class="iconfont i-tel"></i>
      </div>
      <div class="name">i-tel</div>
      <div class="icon">
        <i class="iconfont i-yonghu"></i>
      </div>
      <div class="name">i-yonghu</div>
      <div class="icon">
        <i class="iconfont i-kefu"></i>
      </div>
      <div class="name">i-kefu</div>
      <div class="icon">
        <i class="iconfont i-xinlang"></i>
      </div>
      <div class="name">i-xinlang</div>
      <div class="icon">
        <i class="iconfont i-weixin"></i>
      </div>
      <div class="name">i-weixin</div>
      <div class="icon">
        <i class="iconfont i-didian"></i>
      </div>
      <div class="name">i-didian</div>
      <div class="icon">
        <i class="iconfont i-tian"></i>
      </div>
      <div class="name">i-tian</div>
      <div class="icon">
        <i class="iconfont i-liaotian"></i>
      </div>
      <div class="name">i-liaotian</div>
      <div class="icon">
        <i class="iconfont i-youjiantou"></i>
      </div>
      <div class="name">i-youjiantou</div>
      <div class="icon">
        <i class="iconfont i-Sim-Card"></i>
      </div>
      <div class="name">i-Sim-Card</div>
      <div class="icon">
        <i class="iconfont i-yijiuhuanxin"></i>
      </div>
      <div class="name">i-yijiuhuanxin</div>
      <div class="icon">
        <i class="iconfont i-qiye"></i>
      </div>
      <div class="name">i-qiye</div>
      <div class="icon">
        <i class="iconfont i-left"></i>
      </div>
      <div class="name">i-left</div>
      <div class="icon">
        <i class="iconfont i-right"></i>
      </div>
      <div class="name">i-right</div>
      <div class="icon">
        <i class="iconfont i-liwu"></i>
      </div>
      <div class="name">i-liwu</div>
      <div class="icon">
        <i class="iconfont i-7tianwuliyoutuihuo"></i>
      </div>
      <div class="name">i-7tianwuliyoutuihuo</div>
      <div class="icon">
        <i class="iconfont i-weixiu1"></i>
      </div>
      <div class="name">i-weixiu1</div>
      <div class="icon">
        <i class="iconfont i-chongzhi"></i>
      </div>
      <div class="name">i-chongzhi</div>
      <div class="icon">
        <i class="iconfont i-shijian"></i>
      </div>
      <div class="name">i-shijian</div>
      <div class="icon">
        <i class="iconfont i-Fma"></i>
      </div>
      <div class="name">i-Fma</div>
      <div class="icon">
        <i class="iconfont i-fangdajing"></i>
      </div>
      <div class="name">i-fangdajing</div>
      <div class="icon">
        <i class="iconfont i-car"></i>
      </div>
      <div class="name">i-car</div>
    </div>
  </body>
</html>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/pages/login.vue`**

```markup
<template>
  <a-form
    id="components-form-demo-normal-login"
    :form="form"
    class="login-form"
    @submit="handleSubmit"
  >
    <a-form-item>
      <a-input
        v-decorator="[
          'userName',
          { rules: [{ required: true, message: 'Please input your username!' }] },
        ]"
        placeholder="Username"
      >
        <a-icon slot="prefix" type="user" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-input
        v-decorator="[
          'password',
          { rules: [{ required: true, message: 'Please input your Password!' }] },
        ]"
        type="password"
        placeholder="Password"
      >
        <a-icon slot="prefix" type="lock" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-checkbox
        v-decorator="[
          'remember',
          {
            valuePropName: 'checked',
            initialValue: true,
          },
        ]"
      >
        Remember me
      </a-checkbox>
      <a class="login-form-forgot" href="">
        Forgot password
      </a>
      <a-button type="primary" html-type="submit" class="login-form-button">
        Log in
      </a-button>
      Or
      <a href="">
        register now!
      </a>
    </a-form-item>
  </a-form>
</template>

<script>
export default {
  middleware: 'login',
  beforeCreate() {
    this.form = this.$form.createForm(this, { name: 'normal_login' });
  },
  methods: {
    handleSubmit(e) {
      e.preventDefault();
      this.form.validateFields(async (err, values) => {
        if (!err) {
          // console.log('Received values of form: ', values);
          const {userName, password} = values;
          try {
            const val = await this.$axios.post('/login', {userName, password});
            this.$message.success(val.msg);
            this.$store.commit('setUser', val.name);
            this.$store.commit('setLogin', true);
            const url = this.$route.query.url || '/home';
            this.$router.push(url);
            // console.log(val);
          } catch (error) {
            this.$message.error(error.msg);
          }
        }
      });
    },
  },
};
</script>
<style>
.login-form {
  max-width: 300px;
  margin: 0 auto;
}
.login-form-forgot {
  float: right;
}
.login-form-button {
  width: 100%;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/layouts/default.vue`**

```markup
<template>
  <a-layout id="components-layout-demo-fixed">
    <a-layout-header class="layout" :style="{ position: 'fixed', zIndex: 1, width: '100%' }">
      <div class="logo" />
      <nuxt-link to="/home">首页</nuxt-link>
      <nuxt-link to="/about">关于</nuxt-link>
      <nuxt-link to="login" v-if="!isLogin">登录</nuxt-link>
    </a-layout-header>
    <a-layout-content :style="{ padding: '0 50px', marginTop: '84px', height: '80vh' }">
      <nuxt/>
    </a-layout-content>
    <a-layout-footer :style="{ textAlign: 'center' }">
      Ant Design ©2018 Created by Ant UED
    </a-layout-footer>
  </a-layout>
</template>
<script>
import {mapState} from 'vuex';
export default {
  computed: {
    ...mapState(['isLogin'])
  }
}
</script>
<style>
#components-layout-demo-fixed .logo {
  width: 120px;
  height: 31px;
  background: rgba(255, 255, 255, 0.2);
  margin: 16px 24px 16px 0;
  float: left;
}
.layout .nuxt-link-active {
  color: #fff;
}
.layout a {
  color: #40a9ff;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/07. nuxt-router/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-router',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'element-ui/lib/theme-chalk/index.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/element-ui'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/components/Tutorial.vue`**

```markup
<!-- Please remove this file from your project -->
<template>
  <div class="relative flex items-top justify-center min-h-screen bg-gray-100 sm:items-center sm:pt-0">
    <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.1.2/dist/tailwind.min.css" rel="stylesheet">
    <div class="max-w-4xl mx-auto sm:px-6 lg:px-8">
      <a class="flex justify-center pt-8 sm:pt-0" href="https://nuxtjs.org" target="_blank">
        <svg width="218" height="45" viewBox="0 0 159 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M55.5017 6.81866H60.1727L70.0719 22.9912V6.81866H74.3837V29.7345H69.7446L59.8135 13.5955V29.7345H55.5017V6.81866Z" fill="#003543" /> <path d="M93.657 29.7344H89.6389V27.1747C88.7241 28.9761 86.8628 29.9904 84.5113 29.9904C80.7869 29.9904 78.3684 27.3059 78.3684 23.4423V13.2339H82.3865V22.5976C82.3865 24.8566 83.7594 26.4276 85.8171 26.4276C88.0712 26.4276 89.6389 24.6598 89.6389 22.2377V13.2339H93.657V29.7344Z" fill="#003543" /> <path d="M107.64 29.7344L103.784 24.2342L99.9291 29.7344H95.6492L101.596 21.1242L96.1074 13.2339H100.485L103.784 17.9821L107.051 13.2339H111.461L105.94 21.1242L111.886 29.7344H107.64Z" fill="#003543" /> <path d="M120.053 8.25848V13.2339H124.627V16.6063H120.053V24.7974C120.053 25.0725 120.162 25.3363 120.356 25.531C120.55 25.7257 120.813 25.8353 121.087 25.8357H124.627V29.728H121.98C118.386 29.728 116.035 27.6323 116.035 23.9687V16.6095H112.801V13.2339H114.83C115.776 13.2339 116.327 12.6692 116.327 11.7349V8.25848H120.053Z" fill="#003543" /> <path d="M134.756 24.5446V6.81866H139.066V23.1864C139.066 27.6067 136.943 29.7345 133.349 29.7345H128.332V25.8421H133.461C133.804 25.8421 134.134 25.7054 134.377 25.4621C134.619 25.2188 134.756 24.8888 134.756 24.5446Z" fill="#003543" /> <path d="M141.649 22.0409H145.799C146.029 24.6006 147.728 26.2308 150.472 26.2308C152.923 26.2308 154.623 25.2501 154.623 23.2199C154.623 18.3085 142.331 21.7129 142.331 12.9395C142.334 9.17515 145.568 6.55945 150.215 6.55945C155.05 6.55945 158.317 9.34153 158.516 13.6306H154.388C154.193 11.6341 152.632 10.2918 150.207 10.2918C147.953 10.2918 146.548 11.3397 146.548 12.9427C146.548 18.0173 159 14.2226 159 23.1576C159 27.4131 155.504 30 150.474 30C145.279 30 141.882 26.8563 141.654 22.0441" fill="#003543" /> <path d="M24.7203 29.704H41.1008C41.6211 29.7041 42.1322 29.5669 42.5828 29.3061C43.0334 29.0454 43.4075 28.6704 43.6675 28.2188C43.9275 27.7672 44.0643 27.2549 44.0641 26.7335C44.0639 26.2121 43.9266 25.6999 43.6662 25.2485L32.6655 6.15312C32.4055 5.70162 32.0315 5.32667 31.581 5.06598C31.1305 4.8053 30.6195 4.66805 30.0994 4.66805C29.5792 4.66805 29.0682 4.8053 28.6177 5.06598C28.1672 5.32667 27.7932 5.70162 27.5332 6.15312L24.7203 11.039L19.2208 1.48485C18.9606 1.03338 18.5864 0.658493 18.1358 0.397853C17.6852 0.137213 17.1741 0 16.6538 0C16.1336 0 15.6225 0.137213 15.1719 0.397853C14.7213 0.658493 14.3471 1.03338 14.0868 1.48485L0.397874 25.2485C0.137452 25.6999 0.000226653 26.2121 2.8053e-07 26.7335C-0.000226092 27.2549 0.136554 27.7672 0.396584 28.2188C0.656614 28.6704 1.03072 29.0454 1.48129 29.3061C1.93185 29.5669 2.44298 29.7041 2.96326 29.704H13.2456C17.3195 29.704 20.3239 27.9106 22.3912 24.4118L27.4102 15.7008L30.0986 11.039L38.1667 25.0422H27.4102L24.7203 29.704ZM13.0779 25.0374L5.9022 25.0358L16.6586 6.36589L22.0257 15.7008L18.4322 21.9401C17.0593 24.2103 15.4996 25.0374 13.0779 25.0374Z" fill="#00DC82" /></svg>
      </a>
      <div class="mt-8 bg-white overflow-hidden shadow sm:rounded-lg p-6">
        <h2 class="text-2xl leading-7 font-semibold">
          Welcome to your Nuxt Application
        </h2>
        <p class="mt-3 text-gray-600">
          We recommend you take a look at the <a href="https://nuxtjs.org" target="_blank" class="text-green-500 hover:underline">Nuxt documentation</a>, whether you are new or have previous experience with the framework.<br>
        </p>
        <p class="mt-4 pt-4 text-gray-800 border-t border-dashed">
          To get started, remove <code class="bg-gray-100 text-sm p-1 rounded border">components/Tutorial.vue</code> and start coding in <code class="bg-gray-100 text-sm p-1 rounded border">pages/index.vue</code>. Have fun!
        </p>
      </div>
      <div class="flex justify-center pt-4 space-x-2">
        <a href="https://github.com/nuxt/nuxt.js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M12 2.247a10 10 0 0 0-3.162 19.487c.5.088.687-.212.687-.475c0-.237-.012-1.025-.012-1.862c-2.513.462-3.163-.613-3.363-1.175a3.636 3.636 0 0 0-1.025-1.413c-.35-.187-.85-.65-.013-.662a2.001 2.001 0 0 1 1.538 1.025a2.137 2.137 0 0 0 2.912.825a2.104 2.104 0 0 1 .638-1.338c-2.225-.25-4.55-1.112-4.55-4.937a3.892 3.892 0 0 1 1.025-2.688a3.594 3.594 0 0 1 .1-2.65s.837-.262 2.75 1.025a9.427 9.427 0 0 1 5 0c1.912-1.3 2.75-1.025 2.75-1.025a3.593 3.593 0 0 1 .1 2.65a3.869 3.869 0 0 1 1.025 2.688c0 3.837-2.338 4.687-4.563 4.937a2.368 2.368 0 0 1 .675 1.85c0 1.338-.012 2.413-.012 2.75c0 .263.187.575.687.475A10.005 10.005 0 0 0 12 2.247z" fill="currentColor" /></svg></a>
        <a href="https://twitter.com/nuxt_js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M22.46 6c-.77.35-1.6.58-2.46.69c.88-.53 1.56-1.37 1.88-2.38c-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29c0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15c0 1.49.75 2.81 1.91 3.56c-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07a4.28 4.28 0 0 0 4 2.98a8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21C16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56c.84-.6 1.56-1.36 2.14-2.23z" fill="currentColor" /></svg></a>
      </div>
    </div>
  </div>
</template>
```

## 技术图示

![前端学习主线.png](../../assets/img/0e5af1dc3ba1fbdd1826f4f047f5d0f3.jpg)

*前端学习主线.png*

![页面引导示意图.jpg](../../assets/img/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](../../assets/img/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](../../assets/img/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

![前端学习主线.png](../../assets/img/983916c540aa.jpg.jpg)

*前端学习主线.png*

## 相关资料

- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_01.%20%E6%90%AD%E5%BB%BA%E5%B7%A5%E7%A8%8B_%E8%B5%84%E6%96%99~1aced3d6.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_02.%20%E9%A1%B6%E9%83%A8%E5%AF%BC%E8%88%AA-%E4%B8%BB%E5%8C%BA%E5%9F%9F_%E8%B5%84%E6%96%99~29fdd08f.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_03.%20%E9%A1%B6%E9%83%A8%E5%AF%BC%E8%88%AA-%E8%B4%AD%E7%89%A9%E8%BD%A6_%E8%B5%84%E6%96%99~e25c5cd2.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_04.%20%E5%A4%B4%E9%83%A8-Logo%E5%92%8C%E8%8F%9C%E5%8D%95_%E8%B5%84%E6%96%99~c2a2a10e.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_05.%20%E5%A4%B4%E9%83%A8-%E4%BA%8C%E7%BA%A7%E8%8F%9C%E5%8D%95_%E8%B5%84%E6%96%99~825a9b3b.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_06.%20%E5%A4%B4%E9%83%A8-%E6%90%9C%E7%B4%A2%E5%8C%BA%E5%9F%9F_%E8%B5%84%E6%96%99~bb02c589.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_07.%20%E6%A8%AA%E5%B9%85-%E4%B8%BB%E5%8C%BA%E5%9F%9F_%E8%B5%84%E6%96%99~50958d13.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_08.%20%E6%A8%AA%E5%B9%85-%E8%8F%9C%E5%8D%95_%E8%B5%84%E6%96%99~3fc865ec.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_09.%20%E6%A8%AA%E5%B9%852_%E8%B5%84%E6%96%99~92908b86.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_11.%20%E4%B8%BB%E5%8C%BA%E5%9F%9F-%E6%A9%B1%E7%AA%97_%E8%B5%84%E6%96%99~03151b97.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_12.%20%E9%A1%B5%E8%84%9A_%E8%B5%84%E6%96%99~5f025f9f.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_13.%20%E5%8F%B3%E4%BE%A7%E5%9B%BA%E5%AE%9A%E8%8F%9C%E5%8D%95_%E8%B5%84%E6%96%99~4f4dd656.md)
- [资料.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_14.%20%E5%8F%B3%E4%BE%A7%E4%BA%8C%E7%BB%B4%E7%A0%81%E5%BC%B9%E5%87%BA_%E8%B5%84%E6%96%99~547ccb43.md)
- [将你的页面分享给全世界.md](../../materials/frontend-xiaomi-master_frontend-xiaomi-master_15.%20%E5%B0%86%E4%BD%A0%E7%9A%84%E9%A1%B5%E9%9D%A2%E5%88%86%E4%BA%AB%E7%BB%99%E5%85%A8%E4%B8%96%E7%95%8C_%E5%B0%86%E4%BD%A0%E7%9A%84%E9%A1%B5%E9%9D%A2%E5%88%86%E4%BA%AB%E7%BB%99%E5%85%A8%E4%B8%96%E7%95%8C~68a59608.md)
- [README.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_README~805503f4.md)
- [响应系统.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%9D%A2%E8%AF%95%E5%AE%9E%E6%88%98%E8%AF%BE%E8%B5%84%E6%96%99_2020.09%E5%89%8D%E7%AB%AF%E6%B1%82%E8%81%8C%E5%BF%85%E4%BC%9A%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98_%E8%B5%84%E6%96%99_2020.09.29_VUE%E9%AB%98%E6%80%A7%E8%83%BD%E6%A0%B8%E5%BF%83%E5%8E%9F%E7%90%86_%E5%93%8D%E5%BA%94%E7%B3%BB%E7%BB%9F~f34bf0ba.md)
- [响应系统.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%9D%A2%E8%AF%95%E5%AE%9E%E6%88%98%E8%AF%BE%E8%B5%84%E6%96%99_2021.01%E5%89%8D%E7%AB%AF%E6%B1%82%E8%81%8C%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98%E5%AE%9E%E6%88%98%E8%AF%BE_5.%20%E6%89%8B%E5%86%99vue%E5%93%8D%E5%BA%94%E5%BC%8F%E7%B3%BB%E7%BB%9F_%E6%89%8B%E5%86%99vue%E5%93%8D%E5%BA%94%E5%BC%8F%E7%B3%BB%E7%BB%9F_%E5%93%8D%E5%BA%94%E7%B3%BB%E7%BB%9F~99c1ff88.md)
- [响应系统.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E9%9D%A2%E8%AF%95%E5%AE%9E%E6%88%98%E8%AF%BE%E8%B5%84%E6%96%99_2021.01%E5%89%8D%E7%AB%AF%E6%B1%82%E8%81%8C%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98%E5%AE%9E%E6%88%98%E8%AF%BE_5.%20%E6%89%8B%E5%86%99vue%E5%93%8D%E5%BA%94%E5%BC%8F%E7%B3%BB%E7%BB%9F_%E6%89%8B%E5%86%99vue%E5%93%8D%E5%BA%94%E5%BC%8F%E7%B3%BB%E7%BB%9F_%E5%93%8D%E5%BA%94%E7%B3%BB%E7%BB%9F~99c1ff88.md)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[4美团-首页二-4](4%E7%BE%8E%E5%9B%A2-%E9%A6%96%E9%A1%B5%E4%BA%8C-4.md) ｜ 下一篇：[6美团-产品列表页面实现-6](6%E7%BE%8E%E5%9B%A2-%E4%BA%A7%E5%93%81%E5%88%97%E8%A1%A8%E9%A1%B5%E9%9D%A2%E5%AE%9E%E7%8E%B0-6.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/projects.md)
