# dateTimePicker
> **合集**：UI 框架与组件库 ｜ **模块**：15 Bootstrap ｜ **阅读**：约 56 分钟 ｜ **篇目**：274 / 2037


# Bootstrap 组件详解（30）：dateTimePicker 日期时间选择器

**datetimepicker = 日期时间选择器**——一个功能丰富的日历组件（底层用 Date 对象实现：获取/设置年月日、星期几、时分等；本质不难，难点在它考虑了大量场景）。演示效果：点 input 弹出日历，箭头切换年月，可一路下钻选到某天的某时某分。**只能配合 Bootstrap 3.x 使用**（4.x 里箭头图标不显示、位置没法调——4.x 的日历组件后续篇章讲另一个）。

## 一、下载与引入

官网（国外站时好时坏；有中文翻译站但没样式）下载 zip → 只需要 **bootstrap-datetimepicker.css + bootstrap-datetimepicker.js**（js 文件夹下还有 **locales 语言包**）拷进工程：

```html
<link rel="stylesheet" href="css/bootstrap-datetimepicker.css" />
<script src="js/jquery.js"></script>                      <!-- 依赖 jQuery！Bootstrap 自身的 js 不用引 -->
<script src="js/bootstrap-datetimepicker.js"></script>    <!-- 3.x 版本的 bootstrap css/js -->
```

结构（Bootstrap 3 的 form-group + form-inline + label[for] + input.form-control）：

```html
<div class="container">
  <div class="row">
    <div class="col">
      <div class="form-group form-inline">
        <label for="datetime">日期：</label>
        <input type="text" class="form-control datetime" id="datetime" />
      </div>
    </div>
  </div>
</div>
```

（class/id 取名随意，class 用于与组件结合。）**一行 JS 生成组件**：

```js
$(".datetime").datetimepicker({ ...配置参数 });
```

**组件功能**：左右箭头切月（用的是 BS3 的自定义图标——4.x 没有所以不显示）；**点标题向上切换**（天 → 月 → 年，点到年就不能再点了）；**点日期向下切换**（天 → 时 → 分）；input 里手动输入日期，日历会联动同步。

## 二、配置参数（写在 datetimepicker 的对象里）

| 参数 | 说明 |
| --- | --- |
| **format** | 格式化日期：`yyyy-mm-dd`（年4位月2位日2位）、`yyyy-mm-dd hh:ii`（时分）、中间加 **T**（ISO 时间格式，T 后面才是真正时间，最终结果也会带 T）、加 `ss` 秒、末尾加大写 **Z**（时区，显示"中国标准时间"）；**p/P** = 12 小时制带 AM/PM 标记（大写 AM/PM，小写 am/pm）；**小写 h = 24 小时制、大写 H = 12 小时制**（12 制要配 p 才能区分上下午）；**一个 m/M 不补零、两个 mm/MM 小于 10 补零**；两个 y = 年份只显示后两位 |
| **weekStart** | 一周从哪天开始：0~6（0=周日…6=周六），默认 0（老外把周日当第一天）；改 1 就是周一开头 |
| **startDate / endDate** | 可选择的起止日期（如买票不能选过去）：startDate: new Date() = 从今天开始（之前全灰、左箭头消失）；endDate: new Date(2020, 1, 1)——⚠️ **月份从 0 开始**，1 是二月！ |
| **daysOfWeekDisabled** | 一周里周几不可选：数组 `[1,3,5]`（或字符串"135"），周一三五全灰 |
| **autoclose** | 选完日期后是否自动关闭选择器（true 选完就消失；false 要点别处才关，操作被中断） |
| **startView** | 打开时**首先显示的视图**：0/hour（小时，可选到分）、1/day（天，可选到小时）、**2/month（月视图，可选到天——默认）**、3/year（年视图，可选到月）、4/decade（十年视图，可选到年；横四竖三会多显示头尾各一年）。⚠️ **显示的视图 ≠ 能选到的粒度**：年视图里选的是月、月视图里选的是天 |
| **minView** | 能选择到的**最低（最细）**粒度：0=分（默认）、1=小时、2=天、3=月（再低就没意义了） |
| **maxView** | 能选择到的**最高（最粗）**粒度：默认 4（十年）；改 3 则标题只能点到月 |
| **todayBtn** | 是否显示"回到今天"按钮——点得很深想回今天，点它一键回来 |
| ~~todayHighlight~~ | 今天高亮——实测无效（true/false 都没变化），忽略 |
| **keyboardNavigation** | 是否允许键盘操作（默认 true）。键位：**方向键**移动选中；**Shift+左右** = 前进/后退一个月；**Ctrl+左右** = 前进/后退一年；**Esc** = 隐藏/再按显示；**Enter** = 相当于鼠标点击进入下一层 |
| **language** | 语言："zh-CN"——⚠️ 光设参数没用，要**引入语言包**：把 locales/zh-CN.js 里那段注册代码复制到 script 里（或单独存 js 文件引入） |
| **minuteStep** | 分钟间隔，默认 5（0/5/10/15…；改 10 就是每 10 分钟一档） |
| **pickerPosition** | 弹出位置：bottom-right（默认）/ bottom-left / top-right / top-left——一般用默认 |
| **showMeridian** | 日期界面上是否显示上午/下午（默认 false，true 后时间分上下午显示） |

## 三、方法

```js
const $dt = $(".datetime");
$dt.datetimepicker({ ... });                                  // 1. 初始化（可带配置）
$dt.datetimepicker("remove");                                 // 2. 移除组件（彻底干掉，点击也不弹）
$dt.datetimepicker("show");                                   // 3. 主动显示
$dt.datetimepicker("hide");                                   // 4. 隐藏（配合 setTimeout 5 秒后隐藏）
$dt.datetimepicker("update");                                 // 5. 更新（动态改了 input 值后刷新）
$dt.datetimepicker("setStartDate", "2019-10-01");             // 6. 动态设置起始日期（之前日期左箭头消失）
$dt.datetimepicker("setEndDate", "2020-10-01");               // 7. 动态设置结束日期
$dt.datetimepicker("setDaysOfWeekDisabled", [0, 6]);          // 8. 动态设置不可选的星期（周日周六）
```

## 四、事件

通过 jQuery 的 **on** 链式注册（跟 Bootstrap 其他组件一样）：

```js
$dt.datetimepicker({...})
   .on("showDatepicker", function () { console.log("日期选择器组件显示了"); })
   .on("hide", function () { console.log("日期选择器组件隐藏了"); })
   .on("changeDate", function () { console.log("日期变动了"); })
   .on("changeYear", function () { console.log("年份变动了"); })
   .on("changeMonth", function () { console.log("月份变动了"); })
   .on("outOfRange", function () { console.log("选择的日期超出范围了"); });
```

- **show / hide**：组件显示/隐藏时触发；
- **changeDate**：日期变动触发（选完后组件 autoclose 隐藏，还会同时触发 hide）；changeYear / changeMonth 同理；
- **outOfRange**：选到超出范围的日期时触发——其实设置了范围就选不到外面的日期，但点它会给你提示（意外收获），平时用处不大。

课下把所有参数和方法亲手敲一遍。本篇完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

继续往下学习。 那本篇，来学习这个 Date Time Picker，它呢也是一个第三方的这么一个库，是一个组件。 ，它也是对于的 Bootstrap 呢进行了一个扩展。 那这个东西呢是啥？
翻译过来呢叫日期时间选择器。 它的一个表现形式呢就是这个样子，所看到的其实就是一个日历。 那关于这个日历，在的这个 JS 的基础课当中呢是有讲过的。 想要实现一个日历，是不是要？
通过一个 Date 对象，那个 Date 对象？ 之前有学过，它的身上是不是有很多的一些丰富的什么呢方法跟属性，供去操作这个日历？ 那比如说，咱举几个例子，简单回顾一下。 比如说，我可以去获取到某一个时间，它的一个什么？
比如说它的星期数，还有就是那天是几号，以及呢就是是几月，是哪一年都可以去获取到，而且。 还可以去修改，也就是它给提供了不光是获取的方法，还可以去设置。 那通过这个方法，就可以把这个时间给它改了。 比如说，我可以设置某一个年、某一个月、某一天等等，都是可以的。
它的这个组件，它底层的实现一些方法，也都是使用 Date 对象去完成的。 所以说，这个东西，其实本质，并不是特别的难。 但是，就是人家的这个组件。 它考虑到了很多的一些情况，它把这个组件写的非常的丰富，用起来呢是非常的方便的。
你比如说，你看这个组件，可以通过这个箭头随意的去切换它的年份、月份，可以点击，然后，甚至还可以选择到某一个小时对应的一个时间，对应的一个分钟数，都是可以去选择到的。 用起来呢是特别的方便，所以，本篇呢就来详细的去说一下这个组件。 那目前所看到的这个网站，就是这个组件它的一个官方的网站。 ，可能有的时候，你可能会打不开。
这个东西，毕竟是老外的一个网站，所以说，有的时候时好时坏。 这个都不重要。 ，它呢有一个中文的这么一个翻译的一个网站，来，那地址呢就是这个。 但是，这个中文翻翻译的这个网站，它里头没有样式，你看到吗？
它只有结构，没有样式，行吧？ 这个，咱也不纠结，不知道它到底是怎么弄的。 那本篇的内容，就是说把它里头所有的这些属性跟方法，跟去说一遍，看看如何去使用它，如何去使用它。 那然后，要说一下，它的这个组件，它是只能是在的 Bootstrap 的三点叉的这个版本当中呢去使用，四点叉的这个版本，严格来讲，它是能使用的，但是，就是说它里头的一些可能样式会错，然后有些方法可能不是特别的灵活。
所以，就是这个东西，还是放在三点叉的这个版本呢去使用它。 比如说在四点叉当中，这个位置你可能就没有办法去调整。 那四点叉的版本怎么办？ 你也不用担心。
我在后续篇章会呢去讲另外这么一个组件，在四点叉的版本当中，去实现，咱去用那个组件呢去实现这个日历啊那这个东西该如何去使用？
## 首先第一步，需要去下载
下载的话，你就需要去点击一下这个登录的。 ，在这个网站当中，去下载，以及，你在这个地方这儿也有一个什么？ 下载ZIP的包。 如果说这个网站你上不去的话，那你就可以在这儿点击，点击完之后，这个会下载一个文件。
那这个文件，我找一下，是在哪里？ 是在这儿，应该是对，是这个文件。 你下载完成之后，这个文件当中呢会有很多的一些文件，这些东西，其实，你不用去。 不用去管，知道吗？
只需要干？ ，这个好像并不是我下载的，我先把它关掉。
## 然后，这个吧，好，应该是这个，对，这个是
## 然后当进来之后，这里头有很多的文件，这些你都不用管，你都不用管？
你只需要知道什么？ 这儿有一个 JS，看到吗？ 这个 JS，以及这个 JS 文件夹当中，这个 Locals 这里头的这些文件，一会儿呢要用另外一个呢就是什么？ 就是这个 CSS。
你看这里头有一个 CSS，你需要把这两个文件呢给它干嘛拷到你对应的这个文件当中？ 那你看，在这儿，我已经去创建了这么一个，我把它关掉，创建了这么一个文件了。
## 然后，在这个文件当中呢去演示一下这个呃 date time picker
那我在这儿有两个文件夹，一个呢是 CSS，另外一个呢是 JS。 那你来看，你看我的这个文件 bootstrap杠 date time picker点 CSS，你把它拷到这个文件夹当中。
## 然后以及，Bootstrap-杠 Date Time Picker 点 JS ，拷到 JS 的文件夹当中
这两个文件呢是必须要用的，是人家的这个组件要求的。 这两个东西一定要注意了，拷进来。 拷进来之后，接下来在的这个文件当中，需要去引入它。
## 首先第一步，需要去引入一下这个 CSS，那就是一个 link link，找到 CSS 下边的
Bootstrap 对，就是这个，这是CSS的文件，然后以及呢JS的文件那引入JS文件之前，我需要去用到什么？ 用到jQuery，用到jQuery。 所以说，这个东西，咱引入，Bootstrap的那些JS呢是不需要的。 script标签找到JS下边，然后找到它两个文件引入了，引入了，这是必须的，必须要做的。
## 然后，接下来
往里边儿，就去写一下这个代码，然后呢去看一下这里头它对应的这些配置参数以及这些方法呢该如何去使用？
## 首先，在这儿呢需要去写上一个结构，这个结构呢来 div 点 div 点 container container ，这个呢还是原来 bootstrap 当中的那些内容，还有忘了一句，就是的这个 bootstrap ，它的版本呢是三点叉的版本，所以，你这个地址
要引入的是三点叉的这么一个地址。 如果说你使用的是四点叉的，到时候呢可能会出问题。 你可以去尝试一下。 往里头进呢就是一个肉了，然后再进就是一个扣了接下来在这儿，我要给上一个 DIV。
那这个 DIV 干嘛？ 现在要使用这个日历的组件。 那这个组件呢是这样的，一般情况下都会把它放到一个 input 这个框当中。 当去点击的时候，点击这个 input 输入框。
## 然后随之那个日历的那个组件呢就会弹出来所以在这儿，我需要去给上一个 input 框
那这个 input 框的话，在的 Bootstrap 当中，它其实是有很多的一些预定义的 class，是不是？ 你比如说，首先是不是需要有一个 class 是一个这个 div，它是一个作为一个 form group ，f o r m group，做一个什么？ ，的表单组，表单组。
## 然后我要让这个表单，它是一个横着去排列，所以说，我再来上一个
form form什么？ In line, these前面都有说过。 Form group以及form In line往里头，需要来上一个label这个标签。 给它一个date date什么？
Date time吧。 Date time好，给上一个文字叫日期，给上一个冒号日期。 ，在它的下头来上一个input哎，input它的类型呢就是一个text。
## 然后，它身上需要有一class，这class叫什么？
叫 form form什么呢 form control，然后再来就是我给它身上起一个自己的一个 class，这个 class 呢就叫 date date什么呢 time，好，然后以及呢就是还有一个 id，这个 id 呢 date time 跟上面是一样的，跟上面是一样的。
## 注意，在这儿，的这个 for 跟它是对应的，然后呢这个值跟它是一样的，是不是？
这是我自己随意取去取的。
## 然后这个 class 呢主要是用来
跟的这个 date time picker 跟这个东西呢进行一个结合，当然这个值你可以随便给，随便给，好吧？ 打开页面，你不想给这个，你给一个别的也是 OK 的。 行，现在这个东西呢是不是就出来了？ 出来了啊那现在我要实现的是什么？
当用户啊在这个输入框当中一点击，然后，接下来跟着在下边呢就会弹出什么？ 弹出的这个啊日历的组件，这个东西呢弹出来那来看一下具体该怎么去做。 怎么去做？ 那它毕竟是一个组件，是组件的话，其实就需要去通过 JS 的方法呢去生成它，生成它。
那来，在这个地方，来上一个 script 标签，要写一些 JS 了啊然后，接下来在这儿，怎么去做？ 怎么去做？ 需要去先获取到获取到什么？ 现在你要让这个组件在哪里去显示？
我要让它在这个 input 这个标签当中呢去显示，那就需要去拿到它。 所以在这儿，你看我通过这个 dollar 这是。 ，required一个方法，获取到这个 date time，取到它身上后，取到它之后，它身上就会具备一个方法。 当然，前提条件还是你一定要把你的 JS 呢引入进来，引入进来。
有一个方法叫什么？ Date什么？ Time picker, C K ER调一下这个方法。 当我去调完这个方法之后，注意看，刷新一下，在这儿点击，你看到没有？
这个日历的组件是不是就出来了？ 方便吗？ 是不是超级方便？ 把该有的东西引入进来之后，直接通过这个方法就能够生成一个日历的组件了这个就是的实现的第一步，第一步。
那在这儿，首先它出来了，就需要去介绍一下它的一个功能。 那来看一下，它呢其实展示的是一个日历，然后呢这个日历当中，它的一些日期是可以去选择的，以及的箭头也可以选择，还有在这儿呢是不是有一个标题类似？ 类似一个标题，这个标题呢也是可以进行点击的。 挨个来说，首先，就是这个箭头，这个箭头它使用的是 Bootstrap 三当中的什么？
自定义图标。 所以，当你要去使用四点叉的版本的话，这两个箭头是不会显示的，知道吧这个，所以说，必须要求使用三点叉的一个版本。 那这两个箭头，你看它是可以进行月份的切换，月份的一个切换。 那在这儿？
你看 November 是不是十一月？
## 然后往往前走 October 就是一个十月
## 然后，往后是不是就是十一月？
十一月，这是月份进行一个切换，通过左右的箭头来翻阅。
## 然后再来，就是这个标题是可以去点击的
当去点击的时候，它其实也可以切换到别的日期。 那这个日期，它是怎么切换到哪里？ 它其实是向上切换，什么意思？ 来，在这儿，你看，目前在这儿显示的是不是？
这个月份当中的什么？ 日期，其实也就是说天？ 好天，那天往上的话，是不是就是月？ 所以你看，当我去点击的时候，这里显示的是不是就是月？
这些月份呢都是的英文的一个缩写。 所以，这个呢是不是往上切换？
## 然后，继续到了月，月份再往上切换，是不是到年份了？
当去点击的时候，你看现在显示出来的是不是就是一个年份了？
## 然后，在这儿你就不能够再点击了
或者说你点击之后，是没有任何的效果的。 它呢就是用来往上切换日期，往上切换啊然后我再刷新，回来，然后继续再来说，那这里头的这些日期你是可以去选择的。
## 注意看，当我去选择的时候，这个里头的内容也随之会变化
来，你看我点击一个数字，点击，然后这个时候，它其实日期是向下切换，刚才这个呢是向上切换。 这个，就是向下切换了。 向下切换什么意思？ 目前我选择到了一个日期，也就是今天是几号？
你比如说十九号。 当我去点击，那接下来，也就是的天往下，是不是该到哪里？ 到时间了呀到时间了。
## 然后这个时间呢是几点？
你点击之后，进来它又继续往下到什么？ 到分钟了，到分钟了，懂吗最后当你去点击选择之后？ 在的 input 框当中，就会出现这么一个日期。 你看，我选择的是二零一九年十二月十九号的四点五十分。
那在这儿，你看还你可以继续的去切换，可以去切换。 所以，这个日历，它啊就是往下详细到了什么？ 掉到了分钟数，分钟数。 行，来继续。
另外还有一个功能是什么功能？ 就是在的这个输入框当中，咱是可以去输入的。 你比如说我输入一个正确的一个日期，二零年，然后比如说啊零零五。 杠，然后？
多少？ 十九。 ，那你看，现在它这个日历，会参照进行一个同步。 我在这儿选择是二零年五月十九号。
那你看，这儿是不是二零二年二零年这个 MA Y ？ 就是一个五月，五月多少？ 五月十九号，它是参照的这块的啊 value 值进行一个联动。 这个，就是日历组件相应的一些功能。
那好，这个功能介绍完之后，接下来要说一下它具体的一些的 JS 操作的一些东西了那这个组件，它给提供了这个组件给提供了很多的一些配置参数。 你看，在这儿的这些东西，全都是配置参数。
## 然后以及，它给提供了一些方法，以及，在最后还提供了一些什么？
事件本篇接下来就要花一些时间，把这些所有的内容跟去讲一下了。
## 首先，先来说一下，配置参数，因为它的配置参数比较多，在这儿，挨个来说啊
说配置参数的话，有几个呢是不常用的，我就不再去说了。 实现一个最常用的日历就OK了啊那继续往下，配置参数它是放在哪里？ 配置参数是放在这个方法当中作为一个对象而出现，对象而出现往里头进，首先，先来说这个第一个参数，第一个参数呢就是一个format format，那这个format，它是用来格式化日期的，也就是的日期，它是不是有很多的一些。 格式，都知道，表示一个时间，它的一些格式太多了。
几几年几月几日，是不是？ 还可以说是，还可以说是，二零，比如说二零年，中文的、英文的，你都是可以进行一个表示的。 所以，这个 format ，它就是用来格式化这个日期的。 那这个格式化日期的话，它有很多的一些值。
在这儿呢可以看到，你看这些，其实都是它的一个值，它的一个值。 懂吗？ 那就挨个来说一下，挨个来试一下。 你看，第一种形式，当然注意，这个东西呢是什么？
是一个字符串的形式，字符串的形式。
## 然后，这种形式呢表示的是什么？
就是一个年月日，然后呢年份总共有四个数字，然后呢月份两个数字，日呢就是一个两个数字。 那给完之后，在这儿看，来刷新一下，随便点击点点错了，点击点击进来之后，你看。 二零一六二零一九年十二月三号，刚才后边是不是跟着什么的小时跟分钟？ 在这儿你看，虽然我选择了，但是不好意思，人家在这儿，只是给我显示了年月日三个值，年月日那继续再来，那年月日有了之后，还可以给上十分秒。
那这个十分秒，就是一个 HH 两个 H，然后呢一个冒号后边再跟上两个 I，其实这个呢就表示小时。 分钟，也就是最终这个地方，要给我展示出小时跟分钟。 你看，九点五十，二零一九年十二月九号九点五十，展示出来了吧？ 所以这个 format 应该知道它的一个意义了吧？
一个意义了。
## 然后，再来就是呃，官方网站在这儿，还有另外一种形式是什么？
就是中间加了一个 t，看到吗？ 加了一个 t，也就是在这个地方，在这个地方没有空格了，变成了一个 t 了，变成一个 t。 先来看效果，来刷新一下。 点击点点，随便点点完之后，你会看到在这儿，是不是出现这么一个 T ？
那这个 T ，表示啥意思？ 这个 T ，它其实是对于时间格式当中的一种写法，你知道吧？ 那这个 T ，就是表示什么？ 往后开始的就是一个真正的一个时间了。
这个时间指的就是十分秒，就是表示真正的时间的一个开始。 其实，关于这个时间的一个格式， JS 当中是不是就有？ 在其他的一些程序语言当中，也是有了。 也是可以去设置这个什么？
设置这个时间的，比如说的 Java，它当中呢也是可以去设置的。 在它的里头，就会经常会出现这种 T ，它其实就是一种时间的格式，就表示现在呢从这儿开始往后的就是什么，就是一个真正的一个时间了。 你想要就要，不想要就不给。 当给上这个 T 的时候，同样的在最终的一个结果当中，它也会给去展示出这个 T，懂吗？
好嘞，然后呢继续往下，好不好？
## 然后呢这个是十分，然后呢同样
在这儿不要 t 了，它还可以加上什么？ 秒秒就是 s s 秒。
## 注意刷新，这个时候，点点，然后，点啊点随便点啊
这个后头是不是显示出了一个二十二？ 那其实这个二十二，就是刚才所在的一个秒数，就是一个秒数，懂吗十分秒现在都已经有了，有了啊 有了之后，然后再来，它还有另外一种格式，就是这种格式了。 这种格式，它后边加了一个什么？ 加了一个 Z，加了一个大写的一个 Z ，就是在这个后头加了一个大写的 Z。
给完之后，再来看，先看效果，刷新。 当我去点击、点击、点击，随便点点完之后，你会看到这儿是不是多了一个什么？ 什么中国标准时间？ 中国标准时间，看到没有这个呢是啥意思？
这个，就是说把时间显示成以本地的格式去显示这个时间。 那这个Z，它表示的就是一个时区，就是中国的一个时区这是Z它的一个意义，意义。 行，然后，再来，再来就是这一块的格式，基本上就这些。 但是，就是在这儿呢会看到一些其他的一些参数。
你比如说这个P小写的P大写的P，然后呢还有什么？ 还有这个一个D两个D是不是？ 一个大H两个大H，这个呢分别代表的是什么意思？
## 接下来演示一下，演示一下，在这儿你看到这么多是不是这么多啊
来，这个，其实也都是时间当中的一些格式，时间当中的一些格式。
## 然后，这个 p 小写的 p 小写的 p 跟大写的 p 分别表示的意思是什么？
就是这个，就表示十二小时制。 的时间是不是有十二小时制，还有二十四个小时制？
## 然后，这个时候，它会区为给你区分，知道吗？
那它怎么去区分？ 在你的时间的后边，给它加上一个什么？ a m 或者说 p m。 见过吧？
A.M.表示上午，P.M.表示下午。 那这个，就是一个大写的A.M.以及大写的P.M.。 那在这儿，来试一下啊我把这个Z呢给它干掉，加上一个P。 那这个，先大写吧，先大写，大写的一个P。
下面分析，在这儿刷新一下。 当我去点击点击，嘿，你看P.M.是不是？ 那当我去选择一个选择一个。 选择一个上午的时间吧。
这个，这个时候，你看是不是 AM ？ 看到了吧这个呢就是区分什么？ 上午跟下午。 它呢是一个大写。
如果说把这个 P ，换成一个小写，换成一个小写，这个时候呢跟着就是说这个数字不是这个数字，这是这个区分的一个字符。 你看它是不是就变成了一个小写了？ 这个呢就是区分大区分这个上午跟下午。 加上一个 P 标签，不是 P 标签，是一个 P，这是一个字符，字符。
## 然后，再来就是说一下这个啊小写的h啊小写的啊小写的h跟这个大写的h，那这个小写的h呢指的是什么？
指的是二十四小时制，二十四小时制。
## 然后，这个大写的哎h呢指的是什么？
十二小时制那在这儿，比如说我给上一个小写的h，小写h是不是就是一个二十四小时制？ 那来看一下这个时间，来刷新一下，点击点击这个时候，你看十四点，很明显它就是一个什么二十四小时制。
## 然后如果说我把它变成一个大的H的话，那再来看刷新一下
这个时候，我点击这个十四点点好，大写的H没有变。 嗨，错了错了，在这儿给，大写的H。 再来看，刷新，当我去点击点击。 这个时候，你看到没有？
它是不是变成了一个五？ 我刚才所选择到的是什么？ 是十七，十七呢就是一个五点钟，所以说，它在这儿呢就变成了一个五了。 那你要是区分它的话怎么办？
你在后边加上一个P，加上一个P，刷新一下，来点击这个十八，来点击，你看六点，但是后边跟了一个PM，你是不是就知道现在呢是下午的六点钟了？ 这个呢就是二十四小时制跟什么？ 跟这个十二小时制它的一个区别就是通过H来表示的。 那往下再来，往下的话还有就是它对于这个字符有一个还有两个。
你看像这个 M ，有一个还有两个，一个呢跟两个它的一个区别是什么意思的？ 其实就是指的就是现在我的数字要不要补零？ 当然这个数字呢指的是什么？ 小于十的时候呢要不要补零？
你比如说，现在我给上一个 M，给上一个 M。 算就这儿吧，不再去写了。 给上一个 M ，刷新一下，来来选择一个这个分，选择一个这个。 那你看一下，现在我的九它呢是不是仅仅只有一个数字？
只有一个数字。 那如果说现在给上两个 MM 的话，错了，看错了。 ，这是年月，这是月份。 选一个月份，来选一个单月份。
选一个这个，这个时候你看这个八，这个月份是不是八月份？ 八月份现在它是不是这个八仅仅是只有一个数字？ 那如果说我给上两个M的话，就表示现在，它当它小于十的时候，干？ 我要让它补上一个零，补上一个零你看现在这个二，是不是就变成了一个零二？
零二，其实这个东西，在的JS的基础课当中，是不是有说过？ 想把这个日期，给它补零。 补零的话，其实当时是写了这么一个方法，是不是？ ，这个方法当中写的就是说，如果说它的这个数值小于十的话，那就是给它来上一个字符串的一个拼接，在前面呢给它补上一个零，跟这儿呢是一样的道理，一样的道理。
行，那这个地方呢就这些了，就这些了。 一个字符，两个字符，它到底代表什么意思？ 都知道。 行，然后我把它还原，人家默认的就是一个年月日，就是这么去写的。
## 然后还有另外一个忘说了，就是这个地方两个Y两个Y，它也是有的
## 然后刷新一下，两个Y表示的就是现在是二零一九年这个时候呢
当去选择的时候，它就会变成一九，没有前面的那两个字符了，二零去掉了，去掉了，还原成它的一个默认，默认。
## 然后，继续往下说吧，来继续
## 然后这个Week Star Week Star，这个Week Star，它表示的意思是什么？
Week Star，就是说一周从哪一天开始？ 我在这儿，去标一下，标一下。 格式化日期，然后这个呢是，算我写完在后边写吧。 weekstar呢就表示现在的星期，一周它是从星期几开始的？
那这个值，它是一个数值，就是零到几，零到六，零呢表示周日，然后，依次星期一对应就是一，然后到最后呢六表示的就是一个周六。 那目前，先选择一下。 那你看，默认情况下这个su。 对应的是啥？
就是一个周日，Sunday，Sunday，它的一个缩写。 一般周日来说的话，都是的外国人，他喜欢在一周的第一天是把周日当做一周的第一天。 那在这儿给它改一下，比如说改上一个三，那就表示，现在呢就是一个周三，是作为我的一周的第一天。 我在这儿标一下，一周从哪一天开始，然后呢是零到六，分别对应的就是。
周日到周六，周六，好来看一下。 现在我刷新一下，看看现在是不是周三？ 你看 Wednesday 就是周三。 刚才的 SU 呢跑哪儿了？
跑到这儿了。 你看周三、周四周五、周六、周日、周一周二、周二，是不是很灵活？ 现在就是周三在第一个，第一个一一个星期的第一天，周三。 那在这儿，咱给它还原。
要不换成这个一吧？ 就是平常习惯于说，第一天就是周一，一个星期的第一天开始啦，就是周一要上班了。 行，这个呢就是关于一周是哪一天的一个配置参数。
## 然后，接着呢再来就是 start date， start date， start date 呢指的就是现在我的一个起始的一个日期
那这个起始的日期表示的是啥意思？ 表示的是啥意思？ 就是现在能够选择，你看。 目前情况下，这个日历你是不是想选择多少都可以？
它没有任何的限制。 你比如说，我想选择这个什么？ 这个我找一个找一个之前的，一九五零年，这是已经很久的一个日期了。 当我去选择的话，它仍然是能够被我选择到的，一九五零年的二月一号？
那你往后也是一样的，往后你可以随意。 你比如说选择这个二零三二零，你看你这个二一八零年，二一八零年？ 这个日期也是仍然是可以选择到的。 也就是这个日期现在来说，它就是一个万年历，想选择哪一天都是OK的。
那在这儿呢有一个 start date 跟一个 end date，这两个东西，它就用来限制现在所选择到的日期它的一个起点时间以及结束点的这么一个时间。 你不想要让这个日期，比如说有的时候，你看比如说买票，买火车票或者说买机票的时候，它上面的那个日历，你能够选择到之前的日期吗？ 肯定是选择不到的。 能选择到那就完事儿了。
那就出轨了，懂吗？ 所以就需要给他一个日期的一个时间的一个值。 那这个 start date ，就是用来表示起始的这么一个日期那起始的这个日期，比如说给上一个 new date，也就是今天，今天，今天。 那今天的话，那直接就是 new date 获取到的就是今天现在的这个时间。
当我给完之后，来再来看点击，这个时候，你会看到，在十一号之前的所有的这些日期，都是一个灰色。 而且，左侧的这个箭头也没有了，你是不能够往前翻的，你是不能够选中它的。 这个，就是之前的一个日期，你现在是选择不到的。 就是现在起点日期就是今天，今天啊在这儿标一下，这是一个能够选择到的开始是日期，日期，然后以及，还有另外一个参数跟它刚好是相对的，就是一个 end date。
End date.然后比如说这个 end date，给它设置一个时间，二零年二零年的一月一号，这个知道吧？ New date当中，是不是可以把这个 date 对象设置成你想要的那一天？ 但是这里头一定要注意，这个一月一号指的是啥？ 它可并不是一月一号，这个一，因为的月份在这儿，它是从零开始的。
那我在这儿给上一个一，是不是就表示现在它对应的是二月份？ 一月份对应的是啥？ 是零。 零知道吧？
二月份对应的是啥？ 是一，所以这日期是到二零年的二月一号能够选择到的结束日期。 结束日期，给完之后在这刷新来看一下，点击，然后往后走翻，你看翻到这儿，再来翻，这个时候呢是不是就没有了？ 这个呢就是二月一号它是可以被选中的，然后二号，你看这些是不是又选择不到了？
而且这个时候，右侧的箭头是不是也消失了？ 消失了吧？ ，那也就是说，现在我的日期只能够选择到二零年的什么？ ，二月一号，剩下的日期你是选不到的，选不到的。
行，好嘞，这个呢就是 start date 跟 end date 这两个参数配置参数。 ，再往下看，往下看 days of weeks disabled 这个东西。 Days of week disabled. 那它比较长，它对应的是啥意思？ 它对应的是一周当中，我在这儿，先把这个注释标上，就是一周里，周几不能选择到，就是排除了，排除，比如说，这周，我不想让用户选择到什么？
一三五一三五，但凡是星期一、星期三、星期五，我都不想让用户选择到。 那来，把这个值，作为一个，作为一个什么？ 数组给它放到这儿，再来看，刷新一下。 当我去点击的时候，你看这是 Monday，Monday，你看对应的是不是全都是灰色？
你是选择不到的，选择不到的。
## 然后，这是周二、周三，是不是这个你也选择不到？
周四可以选择到，周五，你看也选择不到。
## 然后，周六、周六你看可以选择到，周日也是 OK 的，也是 OK 的啊这个呢就是排除掉了现在一三五这三天能够被用户选择到
一周里周几不能选择到？ 你给上一个数组就行了。
## 然后另外它，其实还可以变成一个字符串，变成一个字符串啊
字符串的话也是一样的，给完再来看，刷新，来点击，你看是不是周一、周三、周五仍然是一个灰色，选择不到啊字符串跟数组都是可以的。 建议呢去使用什么？ 使用这种数组，数组它呢是不是看看上去更能表达一个意思啊一周周几不能够被选择到？ 现在我把它还原了，还原。
还给上一个空，就是说现在呢都能够选择到，都能选择到啊那再来往下看，auto close这个auto close，它的值是一个布尔值。 现在呢给上一个true，它对应的意思是什么？ 就是当选择到一个日期啊后，然后呢是否自动关闭什么的日期选择器？ 目前在这儿刷新。
当我去点击的时候，我选择到之后，你看这儿其实已经变了，变了。 但是它没有显示小时跟这个分钟，所以说呢你看不到它其实是有变化的。 有变化也就代表现在呢我已经选择到了一个日期了。 那这个日期选择器呢还存在吗？
还存在。 那我给上一个值为处的话，它就会消失了。 当我去点击点击，注意，来再来，没点中，点击。 点击，你看消失了吧？
消失了！ 如果说啊这个值，它不为处，它就是一个false。 那你想要让它消失怎么办？ 你点击一下其他的地方，它也同样会被消失，但是你的操作就被中断了。
看到了吧在这儿给上一个处的时候，当你最终选择到那个日期之后，它就消失了。 auto close就是它的一个作用啊继续往下再来。
## 然后，就是一个 start view. Start view. Start view，它代表的意思是什么？
是这样的，的日期选择器是不是当我去点击这个 input 的时候，它是不是要首先要显示出来了？ 而显示的时候，这个时候默认显示的是啥？ 就是今天不是今天，就是这个月的，也就是当前年份当中的月份所对应的这个日期数。 这也就是它初次显示的时候，显示的一个内容。
那这个 start view ，就是用来更改第一次的时候，初始的时候，它显示的这个内容。 来，我在这儿，先标一下，日期选择器，日期选择器显显示的时候，显示的时候，首先显示的日期类型，这个。 值有很多，有很多！ 而且，它可以是数字，也可以是一个字符串。
先给上一个零，给上一个零。 零的话表示的就是现在显示的是什么？ 是，或者说对应的是一个 hour，那它显示的就是一个小时。 显示小时的话，是可以选择到分钟的。
你看是不是显示的就是一个小时？ 是，现在呢是十五点钟。 那然后，十五点钟之后，是不是可以选择分钟？ 显示的就是这个，懂吗？
跟刚才是不是一样？ 不一样吧？
## 然后，再来，我把它变成一个字符串 hour hour给完之后再来点击，跟那个零所代表的功能是一模一样的，一模一样的啊这儿呢标一下
这个注释呢有点多，我就不写了。
## 然后，随后吧，课上完之后，点完课之后，我把这个注释呢给它添上去，行不行？
添上去。
## 然后，再来，再演示一，一或者说 day d a y d a y，看这儿，它其实是有标的啊
一或者说 day，你看是不是？ 那这个，显示的是什么？ 是时间，也就是今天几号？ 但是，它能够选择到的是啥？
选择到的是小时。 因为时间是几号？
## 接下来是不是要选择的就是一个小时呀这是一，来，我把这个删掉吧
算了，这个地方咱把它删掉，在这儿改吧。
## 然后给上一个二，二，或者说对应的 month ，对应的是一个 month，看啊 month，然后这个 month ，对应显示的就是一个月的一个视图，月的一个视图
那显示的是月的视图的话，能够选择到的就是这个月哪一天。 其实就是跟默认是一样的，它呢就是一个默认的二然后呢再来就是一个三。 三的话对应的是还有一个字符串，对应的是 year。 year 的话这块它显示的是一个年的视图。
年的视图的话，能够选择到什么？ 月份，点击是不是就是一个年的视图？
## 然后一年当中的十二个月在这儿，是不是就显示出来了？
选择到的是一个月份。
## 注意，它显示的视图跟能够选择到的是完全不一样的
你显选择你显示的是年份，不是显，你在这儿显示的是年的视图，年的视图当中，要显示的是什么？ 是月份，而月的视图当中要显示的是什么？ 天数，也就是几号，一定要搞清楚了。
## 然后四四对应的就是一个，还有一个值，还有一个这个，跟它跟四是对应的一个什么？
字符串，字符串。
## 然后这个对应到的它的一个视图，是一个十年的一个视图
点击二零一九到二不是二零一零到二零一九，那这个是一个十年的一个视图。 那十年的一个视图当中，在这儿能选择到的就是某一个年，某一个年。 但是在这个地方，由于，就是它是一个什么？ 它是横着是四个，竖着是三个，所以说，它显示的其实是十二个年份，就是把二零一零年一零年的前面那一年以及二零一九年后边那一年也照样给它显示出来了，显示出来了。
这个呢就是四，四一定要搞清楚了，好不好？ 那在这儿它默认的就是一个二，那我就把它还原。 二对应的是什么？ 是月的视图。
月的视图在这个里头，能选择到的就是天数，就是天数啊那继续往下吧。 这个地方可能稍微有那么一丁点儿的绕，还行。
## 然后接下来这个 main view 还有以及还有以及这个 max view ，跟它是差不多的
它们所对应的一个值，也都是一样的。 你看，number string default呢就是一个零，零所对应的就是一个 hour。
## 然后，你看这个 max view，四对应的是不是就是这个值？
跟上边它们的值是一样的，但是它们所代表的一个意思是不一样的。 那这个 main view，来，它代表的意思是啥？ 它代表的意思呢是日期时间选择器，这个东西，它能够选择到的最低的那个日期，日期。 日期选择器能够能能够选择到的最低的日期，最低的日期那在这儿，给一个值，一看就明白了。
比如说现在，给它，因为它默认就是一个零，那我给它一个一，好不好？ 先来看，默认是零的话，在这儿你看我点击，是不是能够选择到现在？ 是哪几个小哪哪个分钟数？ 是不是能选择到分钟数？
## 然后在这儿，刷新
当我给上一个一的话，就表示现在我只能够最低能够选择到哪里？ 选择到小时，也就是说它没有分钟了，没有分钟了。 你看到吗？ 这个时候，是不是当我去点击到这个小时的时候？
这个时候小时，你选择到这一天，现在比如说十五点钟，点击，它就没有了。 如果说没有这个，它是一个零的话，是可以选择到继续往里的往里头进。 来点击，你看，比如说十五点钟再点，十五点钟所对应的一个分钟数，是可以选择的。 这个，就是一个最低的一个选择到的一个日期，懂了吧？
## 然后这个零零所对应的就是一个默认值，那它能够选择到分，那一所对应的一个值，它能够选择到小时，已经演示了
那二所对应的一个值，它能够选择到哪里？ 选择到天。 你看，其实在这儿点击之后就没有了。 没有了。
那如果说是三的话，它能够选择到的是月点击。 其实你点不点都一样了，因为它默认一上来显示的是这个东西，明白吧所以这个东西，再往下没啥意义了。 来刷新一下，点击，其实没啥意义了，没什么意义了？ 好吧，这个呢知道就行了。
默认呢就是一个零，默认就是一个零。
## 然后呢继续，那跟它所对应的是不是还有一个 max view？
max view，那 max view 对应的就是能够选择到的最高的日期，或者说最大吧，最高、最低、最大、最小都是相反的，这个词啊都是一个意思。 最高的一个日期，那最高的一个日期，也就是你往上选能选择到哪里？ 往下选，那在这儿呢能选择到分钟数。 往上选最多是不是能够选择到年份？
那这个呢是默认的，其实默认的话它的值就是一个几，就是一个四，就是一个四。 但是这个选它并不是在这儿看到的，是在哪里？ 在这儿，的标题可以去点击，点击，点击，最终是不是选择到每一某一年了那如果说这个值呢给它变了，我给它变成一个三，变成一个三，变成一个三的话，它其实能够显示到哪里？ 显示到月月份。
来点击，点击，是不是到这儿就已经停了？ 这个里头呢就不会再给你出现哪一年哪一年了，你只能够选择到月份了。 这就是最大。 那如果说它是一个二的话，那其实能选择到的是什么？
哪一天？ 哪一天？ 你看，其实你在这儿点击是没有任何的作用的，因为默认它显示的就是你选择哪一天。 这个，就是 main view 以及 max view 它的一个作用，作用最高以及最低能够选择到的一个日期。
好吧，继续往下，继续往下。 ，完了之后，到时候我把详细的注释去复制上。 咱在这儿呢就不耽误时间了。
## 然后，继续往下就是一个 today btn today btn ，其实这个，从这个从这个意思上就能够知道它呢是啥？
就是一个今天的一个什么呢按钮，今天的一个按钮。 它的值呢是一个布尔值。 当我给上一个出的时候，再来看有什么不一样？ 点击这个时候，注意看这个视图，有什么不一样的地方？
当我刷新再点击，看到吗？ 这是不是多了一个什么？ today ？ 那这个 today ，指的是啥？
就是今天的一个日期。 你可能点点了很深，你想回到今天怎么办？ 点击它，二零一九年十二月十一号，它就回来了。 Today btn 就是否显示？
回到今天，回到今天的按钮啊布尔值。 再往下，再往下？ 这个东西，today highlight这个东西，就是默认它这个东西，应该是，没作用的。 就是它的意思是啥？
就是今天我试了好几次，好像是没有效果。 就是今天的日期是否要高亮？ 那我给上一个false，给上一个false。 你看它其实默认就是一个false。
给上false之后，按到这个道理来说，是不是说今天这个日期不应该高亮？ 但是它是一个高亮。 那你把它的值改成一个处的话，其实是没有任何的作用的。 你看点击。
很奇怪，所以这个参数，咱就忽略它了，忽略它。 如果说你研究到底是啥意思，也，到时候告诉我也OK啊然后说这个东西，这个东西呢是啥？ 这个东西keyboard，看到这个东西，你能知道吗？ 它是跟的键盘是有关的。
来，它的一个默认值是一个啊触？ 触表示啥意思？ 就是说现在，我可以通过键盘，注意看，我现在没有点，我鼠标没有，你是。 看不到，但是我告诉你，就是我现在，其实是摁的是键盘当中的上下键，上下四个方向键，上下左右，上下左右，你看到吗？
上下左右，左右，也就是这个值表示的就是现在是否可以通过什么？ 通过键盘的方向，键盘操作日期操作。 键盘选择吧，选择日期，是否可以通过这个键盘去选择这个日期？ 那当我的值变成一个 false 的时候，是不可以的。
来刷新，在这儿点击我摁一下方向键，其实我现在一直在摁，它是不会有任何的变化的，不会有任何的变化。 那这个，到时候自己去试一下就知道了，行吧那在这儿，要说一下，就是人家的这个日历组件，其实做的还是比较到位的，它呢给。 使用键盘的一个权利。 那这个键盘当中，其实不光是可以去操作这个上下左右的四个方向键，在这儿呢还可以去配合的功能键。
当然，这个值呢要改成一个处。 功能键，什么叫功能键？ 也就是键盘当中的这个 Control 键，Shift 键。 那你看，当我去点击 Shift 键，Shift 键，注意这个时候 Shift 键，我再按左，因为这个时间给它限制了。
我先把这两条给它注释掉。 起点跟结束点现在已经限制了。 来，这个时候，我摁一下 Shift 键加左，你看到吗？ 有什么变化？
## 注意，再来看啊
来，它变化呢是啥？ 是月份。 它摁下 Shift 键跟左键，它会往左边切换一个月，切换一个月，其实就相当于说你点击了这个箭头。 你看，注意，现在是 December？
当我去摁一下 Shift 再摁左的话，是不是变成了一个 November，就是一个十一月？
## 然后，你摁右的话，它是不是又向右切换一个月？
## 然后，再切换是不是一下就到二零年的第一个月？
January，看到吗这个呢就是摁下 Shift 键去切换左右键，它是可以去什么？ 切换月份的，回退一个月或者说前进一个月。
## 然后呢再来就是当我去摁下这个 Control 键再摁方向键的时候，摁下 Control 键加左键，注意走变成啥了？
就这儿，你看的不大清楚。 从这儿开始再来，来点击 Ctrl 键，再摁一下左键走，变成啥了？ 变成年份了。 年份往左边走了一个年，然后，注意看，二零一八是不是？
再摁一下 Ctrl 键，摁一下左键走，二零一七，再摁一下二零一六。 那摁一下 Ctrl 键，摁右键，是不是年份要增加一年？
## 注意，这儿呢是一个二零一六，我摁下走，二零一七，二零一八，二零一九，二零，二零二一
看到吧，这是 Control 键跟 Shift 键它们的作用。
## 然后再来，它还有一个键叫 Esc 这个键？
当我摁下 Esc 的话，那它其实已经消失了。 再次摁下的时候，又显示了。 摁下消失，摁下显示，摁下消失，摁下显示。 这个键，就是用来隐藏显示啊日期组件。
还有一个就是 Enter 键，点击点击，其实就相当于说鼠标在这儿。 点了，知道吧？ 鼠标在这点，你比如说点十三，然后进去是不是就是一个小时？ 再点小时进去是不是就是一个分钟？
其实就是代表了，就是的鼠标点了一下 Enter 键。 总共这么几个键，这么几个键：方向键加的 Control 键，再加 Shift 键以及 Esc，还有什么？ 还有的 Enter 键这是关于键盘当中的这些操作。
## 然后再往下，再往下，Keyboard 的这个东西呢说完了，继续往下啊
继续往下的话，就是一个 language language。 这个应该都知道，它呢就是选择一个语言，选择一个语言，写一下。 选择语言，啥意思？ 就是现在所看到的这个日历组件当中，都是英文的，都是英文的。
你是可以去变成其他的一个语言的。 那这个语言，在这儿呢是你直接给值，它其实是没有任何的变化了。 比如说，现在要让它变成中文，那有中文，它所对应的这个值呢叫 zh-杠 cn。 CN 好，这个呢就是一个中文，给完刷新，但是你点击之后，它其实还是一个英文的。
为啥？ 因为这个语言人家的这个组件，这个 D Date Time Picker ，对于语言，它做了很多种的一些语言，提供了特别多的一些语言。 但是，每一个语言，它其实都是一个 JS 的文件。 那这个 JS 的文件，你需要去把它引入进来。
那 JS 的文件在哪里？ 在点击这个 JS 进去之后，这儿是不是有一个 Locals？ 这个，其实就是关于语言的一些包。 看到吗？
很多，其中，你比如说，这儿是不是 z h 杠 c n 这个？ 指的是的中文简体中文。 我把它拿过来，拿过来，在这儿你看到了吗？ 它其实是对于每一种语言，他们其实都定义过了，定定义过了，定义过之后，怎么办？
你需要把这个文件呢给它引入进来，引入进来你才能用，或者说，或者说怎么办？ 把这一句这段话。 他写的这段话干嘛拿过来放到哪儿？ 放到的这个 script 标签的上边，放到这儿，放到这儿格式你不要动，直接复制就行了。
给完之后，这个时候，再来看。 当给上一个 zh- cn 的时候，在这儿我刷新走着，变成中文了吧？ 变成中文了啊这个呢就是用来设置这个语言的。 ，如果说你很多的页面都需要去用到这个 date and picker，那你就需要把它单独拎出来，放在一个 js 文件当中。
## 然后，通过 script 标签把它引入进来
如果说你仅仅只有一个的话，那你可以选择我的这种方法关于的语言的一个选择，language。 继续往下，继续往下，是一个这个，这个参数呢不常用，咱就不说了。 这个，那这个参数，它表示的意思是啥意思？ 我给上一个五，这是一个默认的值。
最小，最小分钟，最小分钟什么？ ，间隔数，间隔数，好，这是一个默认，默认显示默认为五，默认为五，啥意思？ 在这儿，来点击，点击之后，你看点击它进来十四点，这个时候，下面分析，十针对这个十四点，它提供了很多的一些分钟，它不可能把六十分钟呢都给你，然后，它有一个间隔，你看零多少，五十、十五、二十、二十五、三十、三十五、四十。 那这个之间的一个间隔是多少？
是不是就是一个五？ 那如果说你给上一个十？ 再来看，刷新一下，当我去点击十四点，你哪点击哪一个都可以。 这个时候，你看，点击啊五点击这个，嗨，刚才呢不是。
来，你看，是不是零时、二时、三时、四时、五时？ 这个，就是它们间隔的分钟数是十这个呢就是最小分钟数的一个间隔值。 再往下，再往下呢就是这个。 这个东西，refer，咱也不用考虑它。
默认就是这个值，不要去变它就行了。 来继续往下，是这条参数，这条配置参数，这条配置参数呢是用来决定现在的这个 date time picker这个组件，它所弹出来的一个位置，它的一个位置。 那这个位置，那你看，它总共有这么几个： bottom right, bottom right，以及呢还有，它这儿还没写，还没写。 没写的话，那我在这儿，标一下吧。
Bottom right，这个呢表示是哪哪个方向？ Bottom right就是，底部右部。 刷新一下，那其实是在这儿的，看到吗？
## 然后这个东西，还有一个 bottom bottom left，其实这个呢看不出来
这样吧，把它换成这个能看出来的 top 杠什么？ 杠 right，是不是在右上角？ 右上角，那在这儿刷新来点击，其实你是看不到了，看到吗？ 因为现在，这个内容它仅仅是贴在上边，所以这个时候，咱那个东西弹出来之后，在右上角你是看不到的，看不到的。
它下来之后，你是能够看到的，这个位置，呢就用人家默认的就行了，就是一个 bottom right 就可以了。 来刷新一下，到时候如果说你真的需要去调的话，那你就把这个值改一下就行了，改一下。 它总共是有四个值吧，一二三四，好像是。 好吧，那个我不记了。
一会儿呢下去我把注释给它放上来就行了，你到时候去看这个注释。 ，继续往下，继续往下。
## 然后这个那些都不需要了，然后都不需要去讲，然后要说一个这个，这个配置参数来放到这儿
这个配置参数我在这儿先标一下。 日期组件显示的位置，这个配置参数，它是用来在的这个日期的这个组件的界面当中，显示上午跟下午。 它的值，也是一个布尔值，默认情况它是一个false。 在这儿，给上一个true。
给完true，在这儿注意看，我刷新一下。 当我去点击的时候，再点击，你看这儿是不是出现了一个上午跟下午？ 也就是这个时间，时间它分了一下上午跟下午，显示这么一个东西啊它很简单，就是在日期界面上是否显示上下午，上下午，默认呢是一个false，它是不显示的。 在这儿，改上一个true，它就显示了，行吗？
那到这儿之后，的配置参数，就算是已经说完了。 这些，就是针对于这个组件它的相应的一些配置。 只需要去了解这些就够了，这个呢已经满足你的需求了。
## 然后，接下来要去说一下这个什么？
要去说一下这个 methods。 methods 呢指的是什么？ 就是一些方法了。 那这个方法，在下边在这儿方法啊这个方法它也是提供了很多的一些方法。
都有哪些？ 挨个来说一下，挨个来说一下。
## 首先就是第一个，就是这个方法
这个方法，它其实是用来干？ 用来初始化的，初始化的，你懂吗然后，初始化里头，是可以给上很多的一些配置参数的。
## 然后，接下来再来，那这个方法，它还有很多一些其他的一些参数
你比如说，这个第一个，就是一个 remove，remove 呢是什么？ 就是一个移除的意思。 移除也就是说现在，我需要，我把我的这个日历的这个组件。 它怎么跑上边去了？
把我的这个日历的组件？ 干？ 给它干掉？ 我不想要了，不想要了！
改完之后，再来看，刷新。 当我去点击的时候，你看现在是不是那个东西呢就不出来了？ 就是移除了是日期的选择器，移除日期时间选择器组件啊有移除，那肯定对应的就会有一个显示，那就是一个 show show 的话，来刷新一下。 你看它主动就显示出来了。
在之前这个东西，是需要点击它才能够出来的。 现在，当我去调这个方法，那它就主动去显示出，显示日期，时间的选择器来再来，还有另外一个东西，是什么？ 是这个隐藏掉，隐藏掉，我看一下。 对，是 hide 的，hide 的，就是一个隐藏掉。
那这个隐藏跟它是不一样的，它呢是移除，直接把人干掉了，懂吗？ 就没有了。 而接下来，这个方法呢是隐藏掉，隐藏掉之后，你是可以让它显示出来的。 来，看一下怎么去用，在这，我给上一个定时器，set time out function，我让它过上一个五秒钟之后，再让它隐藏掉，隐藏掉。
那。 这个地方错了，然后在这儿，给它变成一个 hide，这是隐藏。 给完，注意，来，在这儿呢刷新，过上五秒钟，稍等一下。 ，你看，现在五秒钟一到，这个东西，是不是就隐藏掉了？
隐藏掉了啊hide 就是起这个作用了。
## 然后再往下，再往下啊
那还有一个事件，是 update update 呢是用来更新的。 这个，咱也基本上用不到。
## 然后，或者说有的时候，比如说这个时间你修改了，动态修改了，修改完之后，你需要去更新的话，那你可以再来调一下这个 update
## 然后重点去说一下这个 set start date 以及 set end date 这两个东西，其实就跟上边的这俩是一样的，跟他俩是一模一样的，一模一样的
我把它还注释了，行吧？ 来，在这儿呢演示一下。 演示一下，复制一下，复制一下。 这个，就是用来设置日期选择器的起始，起始日期，起始日期通过 set start date ，它呢跟上面是不太一样的，它两个参数。
## 然后在这儿，把这个日期，比如说给它起始给它设置成二零一九年，然后零一杠零一，这个
改成一个十杠零一，十杠零一来看一下这个时间，来刷新一下。 当我去点击的时候，来往左边走走，这是十一月，然后呢这是十月，这十月再走走，好像走错了，这个地方没有给，没有改，再来刷新。 当我点击走走到十月，走到十月之后，你看这个箭头是不是没有了？ 你看到了吗？
这个箭头没有了，是不能够再继续选择了。 不能够继续选择了。 这个，就是一个起始的一个日期。
## 然后，再来还有一个 end date， start 变成一个 end， end date 呢就是用来设置结束的日期，放到这儿吧
设置日期选择器的一个结束日期。 这个结束的日期，给它设置成二零二零。 再来看，来刷新。 往右走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，走，又出问题了。
Side，site，site，site。 来，再来，刷新一下。 往右走，走，走，走，走。 二零，好，走到这儿了吧？
走到这儿之后，你看十月份，十月份它是不是就不能够继续往右走了？ 这个，就是用来设置这个起始日期跟结束日期，让它俩形成了一个日期的一个区间。 往下再来，还有这么一个参数。 这个参数， set days of week disabled，特别的长。
它呢是用来干？ 在这儿，其实有这么一个参数。 这个参数，哪去了？ 哪去了？
在这儿呢。 它呢是不是说用来设置一个周里头有周几，不能够供用户去选择到？ 那在这儿也是一样的道理，一样的道理，只不过，它是通过这个方法去设置的。 它的一个参数，它的第二个参数，也是什么？
也是一个这个数组。 给上一个，比如说零跟六，那就表示现在，周日跟周六呢是不能够被用户选择到的，设置不可选，不可选，不可选的星期，不可选的星期。 再来看一下，来刷新一下，你看现在，这是周日，然后，这是周六，周六，每一个月都是一样的，每个月你看。 这个，跟这个是不是都不可选？
只有周一到周五是可以选择的，可以选择的啊这个呢就是 date pe date time picker 给提供的这些啊方法。
## 然后，接下来要去说一下这个事件了
事件，它其实是不是跟的 Bootstrap 当中的那些组件呢是差不多？ 有方法，有事件，有事件来通过什么？ 通过这个 on 去添加，不是通过，对，是通过 on 。 但是它前提条件是你要加上这么一个东西，加上这么一个东西啊这个事件呢也是放在这个方法的身上。
来点一个 on，这么去写也是 OK 的。 换了一个行，然后，第一个事件呢就是一个 show，show 呢是不是就是显示的一个意思？ show 那就是当的这个组件显示的时候，就会触发这个事件。 console log log 什么？
log 这个写上一段话吧，就是。 日期选择器组件显示了，显示了。 ，这儿先不能这么给。 来，再来看，来刷新一下。
当控制台啊控制台刷新一下。 ，这儿是默认让它显示了，默认让它显示了。 我把这个呢先注释掉。 来刷新，来当我去点击，你看它是不是就弹出来了？
当我去点击的时候，它是不是就弹出来了？ 它显示了，显示的话，现在，的这个组件呢就能够触发这个事件了，就是这个 show 这个事件，很简单吧？ 很简单。 来，再来，就是一个 hide hide 来注意，我往后这么去写都是 OK 的。
这是 jQuery 当中的链式写法，链式写法直接在它的后边跟就行了。 这是一个 hide hide 对应的是不是日期选择器组件隐藏了？ 来这儿刷新，刷新点击显示了。 当我再点击隐藏了隐藏了。
来，这个呢就是隐藏的事件。 ，然后再来就是 change date, change date, change date 这个时间。 复制一下 change date。 那这个 change date ？
这个事件是啥？ 就是当的日期它的时间现在有变动的时候，就会触发这个事件，就是日期。 变动了，日期变动了，在这刷新，来走，你看我选择一个，选择一个，选择一个，日期变动了。 选择完之后，那个东西呢是不是就隐藏掉了？
隐藏掉之后，它也会同时触发这个隐藏的这个事件，change date。 再往下，change year是不是一样的？ 能理解吧？ change year，change year的话是不是就表示现在年份变动了？
年份变动了，来刷新！ 这个时候我选择选择一个二零年，这个时候，你看到没有？ 年份变动了，这个事件呢是不是就啊发生了？ 发生了！
发生之后，日期变动也发生了，然后最终呢是不是选择器不是这个选择器组件呢现在隐藏了，这个事件都能够触发。 年份变动了，同样的道理是不是会跟着有一个 change month ？ change month。 那这个 change month ？
是不是月份变动了？ 这些都很简单。 来刷新一下，现在选择一个十一月，你看月份变动了，这个事件呢是不是就发生了？ 发生了啊然后呢再来还有另外一个事件，这个事件呢可能平常用不到，但是呢在这说一下吧，说一下这个 out of range。
out of range 呢是啥意思？ 就是说现在的日期，你。 你选择到的日期什么？ 超出范围了，超出范围了。
这个事件，其实就是一个超出范围的一个事件。 不过，当去设置了这个范围之后，你其实是没有办法超出这个范围的，因为在这儿，其实你是选不到的。 这个三十，你看选择不到，嗨，选择不到，选择不到。 但是，他会给你提示，这个我之前倒没有发现，意外收获，意外收获。
行，你看，当你去选择它的时候，它是不是说你选择的日期已经超出范围了？ 超出范围了。 ，但是其实其他的一些功能呢是没有的。 这个你说有什么意义吗？
好吧，可能某一些需求当中呢会有。 行吧，那这样的话就把这个事件呢说完了。 那事件说完了之后，的整个 date time picker 呢这个东西呢就算已经写完了。 写完之后，到时候呢自己下去呢把这个东西呢好好的敲一敲，行吧？
来，本篇呢就说到这里。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-bootstrap-master/frontend-bootstrap-master/30-dateTimePicker/js/bootstrap-datetimepicker.js`**（共 251 行，截取前 250 行）

```javascript
﻿/* =========================================================
 * bootstrap-datetimepicker.js
 * =========================================================
 * Copyright 2012 Stefan Petre
 *
 * Improvements by Andrew Rowls
 * Improvements by Sébastien Malot
 * Improvements by Yun Lai
 * Improvements by Kenneth Henderick
 * Improvements by CuGBabyBeaR
 * Improvements by Christian Vaas <auspex@auspex.eu>
 *
 * Project URL : http://www.malot.fr/bootstrap-datetimepicker
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * ========================================================= */

(function(factory){
    if (typeof define === 'function' && define.amd)
      define(['jquery'], factory);
    else if (typeof exports === 'object')
      factory(require('jquery'));
    else
      factory(jQuery);

}(function($, undefined){

  // Add ECMA262-5 Array methods if not supported natively (IE8)
  if (!('indexOf' in Array.prototype)) {
    Array.prototype.indexOf = function (find, i) {
      if (i === undefined) i = 0;
      if (i < 0) i += this.length;
      if (i < 0) i = 0;
      for (var n = this.length; i < n; i++) {
        if (i in this && this[i] === find) {
          return i;
        }
      }
      return -1;
    }
  }

  // Add timezone abbreviation support for ie6+, Chrome, Firefox
  function timeZoneAbbreviation() {
    var abbreviation, date, formattedStr, i, len, matchedStrings, ref, str;
    date = (new Date()).toString();
    formattedStr = ((ref = date.split('(')[1]) != null ? ref.slice(0, -1) : 0) || date.split(' ');
    if (formattedStr instanceof Array) {
      matchedStrings = [];
      for (var i = 0, len = formattedStr.length; i < len; i++) {
        str = formattedStr[i];
        if ((abbreviation = (ref = str.match(/\b[A-Z]+\b/)) !== null) ? ref[0] : 0) {
          matchedStrings.push(abbreviation);
        }
      }
      formattedStr = matchedStrings.pop();
    }
    return formattedStr;
  }

  function UTCDate() {
    return new Date(Date.UTC.apply(Date, arguments));
  }

  // Picker object
  var Datetimepicker = function (element, options) {
    var that = this;

    this.element = $(element);

    // add container for single page application
    // when page switch the datetimepicker div will be removed also.
    this.container = options.container || 'body';

    this.language = options.language || this.element.data('date-language') || 'en';
    this.language = this.language in dates ? this.language : this.language.split('-')[0]; // fr-CA fallback to fr
    this.language = this.language in dates ? this.language : 'en';
    this.isRTL = dates[this.language].rtl || false;
    this.formatType = options.formatType || this.element.data('format-type') || 'standard';
    this.format = DPGlobal.parseFormat(options.format || this.element.data('date-format') || dates[this.language].format || DPGlobal.getDefaultFormat(this.formatType, 'input'), this.formatType);
    this.isInline = false;
    this.isVisible = false;
    this.isInput = this.element.is('input');
    this.fontAwesome = options.fontAwesome || this.element.data('font-awesome') || false;

    this.bootcssVer = options.bootcssVer || (this.isInput ? (this.element.is('.form-control') ? 3 : 2) : ( this.bootcssVer = this.element.is('.input-group') ? 3 : 2 ));

    this.component = this.element.is('.date') ? ( this.bootcssVer === 3 ? this.element.find('.input-group-addon .glyphicon-th, .input-group-addon .glyphicon-time, .input-group-addon .glyphicon-remove, .input-group-addon .glyphicon-calendar, .input-group-addon .fa-calendar, .input-group-addon .fa-clock-o').parent() : this.element.find('.add-on .icon-th, .add-on .icon-time, .add-on .icon-calendar, .add-on .fa-calendar, .add-on .fa-clock-o').parent()) : false;
    this.componentReset = this.element.is('.date') ? ( this.bootcssVer === 3 ? this.element.find('.input-group-addon .glyphicon-remove, .input-group-addon .fa-times').parent():this.element.find('.add-on .icon-remove, .add-on .fa-times').parent()) : false;
    this.hasInput = this.component && this.element.find('input').length;
    if (this.component && this.component.length === 0) {
      this.component = false;
    }
    this.linkField = options.linkField || this.element.data('link-field') || false;
    this.linkFormat = DPGlobal.parseFormat(options.linkFormat || this.element.data('link-format') || DPGlobal.getDefaultFormat(this.formatType, 'link'), this.formatType);
    this.minuteStep = options.minuteStep || this.element.data('minute-step') || 5;
    this.pickerPosition = options.pickerPosition || this.element.data('picker-position') || 'bottom-right';
    this.showMeridian = options.showMeridian || this.element.data('show-meridian') || false;
    this.initialDate = options.initialDate || new Date();
    this.zIndex = options.zIndex || this.element.data('z-index') || undefined;
    this.title = typeof options.title === 'undefined' ? false : options.title;
    this.timezone = options.timezone || timeZoneAbbreviation();

    this.icons = {
      leftArrow: this.fontAwesome ? 'fa-arrow-left' : (this.bootcssVer === 3 ? 'glyphicon-arrow-left' : 'icon-arrow-left'),
      rightArrow: this.fontAwesome ? 'fa-arrow-right' : (this.bootcssVer === 3 ? 'glyphicon-arrow-right' : 'icon-arrow-right')
    }
    this.icontype = this.fontAwesome ? 'fa' : 'glyphicon';

    this._attachEvents();

    this.clickedOutside = function (e) {
        // Clicked outside the datetimepicker, hide it
        if ($(e.target).closest('.datetimepicker').length === 0) {
            that.hide();
        }
    }

    this.formatViewType = 'datetime';
    if ('formatViewType' in options) {
      this.formatViewType = options.formatViewType;
    } else if ('formatViewType' in this.element.data()) {
      this.formatViewType = this.element.data('formatViewType');
    }

    this.minView = 0;
    if ('minView' in options) {
      this.minView = options.minView;
    } else if ('minView' in this.element.data()) {
      this.minView = this.element.data('min-view');
    }
    this.minView = DPGlobal.convertViewMode(this.minView);

    this.maxView = DPGlobal.modes.length - 1;
    if ('maxView' in options) {
      this.maxView = options.maxView;
    } else if ('maxView' in this.element.data()) {
      this.maxView = this.element.data('max-view');
    }
    this.maxView = DPGlobal.convertViewMode(this.maxView);

    this.wheelViewModeNavigation = false;
    if ('wheelViewModeNavigation' in options) {
      this.wheelViewModeNavigation = options.wheelViewModeNavigation;
    } else if ('wheelViewModeNavigation' in this.element.data()) {
      this.wheelViewModeNavigation = this.element.data('view-mode-wheel-navigation');
    }

    this.wheelViewModeNavigationInverseDirection = false;

    if ('wheelViewModeNavigationInverseDirection' in options) {
      this.wheelViewModeNavigationInverseDirection = options.wheelViewModeNavigationInverseDirection;
    } else if ('wheelViewModeNavigationInverseDirection' in this.element.data()) {
      this.wheelViewModeNavigationInverseDirection = this.element.data('view-mode-wheel-navigation-inverse-dir');
    }

    this.wheelViewModeNavigationDelay = 100;
    if ('wheelViewModeNavigationDelay' in options) {
      this.wheelViewModeNavigationDelay = options.wheelViewModeNavigationDelay;
    } else if ('wheelViewModeNavigationDelay' in this.element.data()) {
      this.wheelViewModeNavigationDelay = this.element.data('view-mode-wheel-navigation-delay');
    }

    this.startViewMode = 2;
    if ('startView' in options) {
      this.startViewMode = options.startView;
    } else if ('startView' in this.element.data()) {
      this.startViewMode = this.element.data('start-view');
    }
    this.startViewMode = DPGlobal.convertViewMode(this.startViewMode);
    this.viewMode = this.startViewMode;

    this.viewSelect = this.minView;
    if ('viewSelect' in options) {
      this.viewSelect = options.viewSelect;
    } else if ('viewSelect' in this.element.data()) {
      this.viewSelect = this.element.data('view-select');
    }
    this.viewSelect = DPGlobal.convertViewMode(this.viewSelect);

    this.forceParse = true;
    if ('forceParse' in options) {
      this.forceParse = options.forceParse;
    } else if ('dateForceParse' in this.element.data()) {
      this.forceParse = this.element.data('date-force-parse');
    }
    var template = this.bootcssVer === 3 ? DPGlobal.templateV3 : DPGlobal.template;
    while (template.indexOf('{iconType}') !== -1) {
      template = template.replace('{iconType}', this.icontype);
    }
    while (template.indexOf('{leftArrow}') !== -1) {
      template = template.replace('{leftArrow}', this.icons.leftArrow);
    }
    while (template.indexOf('{rightArrow}') !== -1) {
      template = template.replace('{rightArrow}', this.icons.rightArrow);
    }
    this.picker = $(template)
      .appendTo(this.isInline ? this.element : this.container) // 'body')
      .on({
        click:     $.proxy(this.click, this),
        mousedown: $.proxy(this.mousedown, this)
      });

    if (this.wheelViewModeNavigation) {
      if ($.fn.mousewheel) {
        this.picker.on({mousewheel: $.proxy(this.mousewheel, this)});
      } else {
        console.log('Mouse Wheel event is not supported. Please include the jQuery Mouse Wheel plugin before enabling this option');
      }
    }

    if (this.isInline) {
      this.picker.addClass('datetimepicker-inline');
    } else {
      this.picker.addClass('datetimepicker-dropdown-' + this.pickerPosition + ' dropdown-menu');
    }
    if (this.isRTL) {
      this.picker.addClass('datetimepicker-rtl');
      var selector = this.bootcssVer === 3 ? '.prev span, .next span' : '.prev i, .next i';
      this.picker.find(selector).toggleClass(this.icons.leftArrow + ' ' + this.icons.rightArrow);
    }

    $(document).on('mousedown touchend', this.clickedOutside);

    this.autoclose = false;
    if ('autoclose' in options) {
      this.autoclose = options.autoclose;
    } else if ('dateAutoclose' in this.element.data()) {
      this.autoclose = this.element.data('date-autoclose');
    }

    this.keyboardNavigation = true;
    if ('keyboardNavigation' in options) {
      this.keyboardNavigation = options.keyboardNavigation;
    } else if ('dateKeyboardNavigation' in this.element.data()) {
      this.keyboardNavigation = this.element.data('date-keyboard-navigation');
    }

    this.todayBtn = (options.todayBtn || this.element.data('date-today-btn') || false);
    this.clearBtn = (options.clearBtn || this.element.data('date-clear-btn') || false);
…（源文件过长，已截断展示）
```

**`frontend-bootstrap-master/frontend-bootstrap-master/30-dateTimePicker/datetimepicker.html`**

```markup
<!DOCTYPE html>
<html>

<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
	<link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/3.4.1/css/bootstrap.min.css"
		integrity="sha384-HSMxcRTRxnN+Bdg0JdbxYKrThecOKuH5zCYotlSAcp1+c8xmyTe9GYg1l9a69psu" crossorigin="anonymous">
	<link rel="stylesheet" href="css/bootstrap-datetimepicker.css">
	<title></title>

</head>

<body>
	<!-- 
		官网：https://www.malot.fr/bootstrap-datetimepicker/ 
		中文翻译：https://www.bootcss.com/p/bootstrap-datetimepicker/
	 -->

	<div class="container">
		<div class="row">
			<div class="col">
				<div class="form-group form-inline">
					<label for="datetime">日期：</label>
					<input type="text" class="form-control datetime" id="datetime">
				</div>
			</div>
		</div>
	</div>

	<script src="https://code.jquery.com/jquery-3.3.1.slim.min.js"
		integrity="sha384-q8i/X+965DzO0rT7abK41JStQIAqVgRVzpbzo5smXKp4YfRvH+8abtTE1Pi6jizo"
		crossorigin="anonymous"></script>
	<script src="js/bootstrap-datetimepicker.js"></script>

	<script>
		; (function ($) {
			$.fn.datetimepicker.dates['zh-CN'] = {
				days: ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"],
				daysShort: ["周日", "周一", "周二", "周三", "周四", "周五", "周六", "周日"],
				daysMin: ["日", "一", "二", "三", "四", "五", "六", "日"],
				months: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
				monthsShort: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
				today: "今天",
				suffix: [],
				meridiem: ["上午", "下午"]
			};
		}(jQuery));


		$('.datetime').datetimepicker({
			//格式化日期
			format: 'yyyy-mm-dd',
			format: 'yyyy-mm-dd hh:ii',
			format: 'yyyy-mm-ddThh:ii',
			format: 'yyyy-mm-dd hh:ii:ss',
			format: 'yyyy-mm-dd hh:ii:ssZ',
			format: 'yyyy-mm-dd hh:ii:ss P',
			format: 'yyyy-mm-dd H:ii:ss p',
			format: 'yyyy-mm-dd',

			weekStart: 1,	//一周从哪一天开始，0-6（周日-周六）
			/* startDate:new Date(),	//能够选择到的开始日期
			endDate:new Date(2020,1,1),	//能够选择到的结束日期 */
			daysOfWeekDisabled: [1, 3, 5],	//一周里周几不能选择到
			daysOfWeekDisabled: [],	//一周里周几不能选择到
			autoclose: true,	//当选择到一个日期后，是否自动关闭日期选择器

			startView: 0,	//0或者'hour'：从小时视图开始，选分
			startView: 1,	//1或者'day'：从天视图开始，选小时
			startView: 2,	//2或者'month'：从月视图开始，选天（这是默认的）
			startView: 3,	//3或者'year'：从年视图开始，选月
			startView: 4,	//4或者'decade'：从十年视图开始，选年
			startView: 2,	//还原

			//日期时间选择器最低能够选择到的日期类型
			minView: 0,		//0或者'hour'：能选择到分（这是默认的）		
			minView: 1,		//1或者'day'：能选择到小时		
			minView: 2,		//2或者'month'：能选择到天		
			minView: 3,		//3或者'year'：能选择到月		
			minView: 4,		//4或者'decade'：能选择到年
			minView: 0,		//还原

			//最大能够选择到的日期类型。是通过点击头部的日期来选择。演示234就够了，最大的值权限为2了
			maxView: 0,		//0或者'hour'：能选择到分	
			maxView: 1,		//1或者'day'：能选择到小时		
			maxView: 2,		//2或者'month'：能选择到天		
			maxView: 3,		//3或者'year'：能选择到月		
			maxView: 4,		//4或者'decade'：能选择到年（这是默认的）

			todayBtn: true,	//是否显示回到今天的按钮
			keyboardNavigation: true,	//是否可以通过键盘选择日期
			language: 'zh-CN',	//语言选择

			minuteStep: 10,	//最小分钟间隔数，默认为5
			pickerPosition: 'bottom-right',		//日期组件显示的位置
			showMeridian: true,	//在日期界面上是否显示上下午
		});

		//方法
		/* $('.datetime').datetimepicker('remove');	//移除日期时间选择器组件 
		$('.datetime').datetimepicker('show');	//显示日期时间选择器组件 
		setTimeout(function(){
			$('.datetime').datetimepicker('hide');	//隐藏日期时间选择器组件 
		},5000); */

		$('.datetime').datetimepicker('setStartDate', '2019-10-01');//设置日期选择器的起始日期
		$('.datetime').datetimepicker('setEndDate', '2020-10-01');//设置日期选择器的结束日期
		$('.datetime').datetimepicker('setDaysOfWeekDisabled', [0, 6]);//设置不可选的星期


		//事件
		$('.datetime').datetimepicker()
			//日期选择器显示事件
			.on('show', function () {
				console.log('日期选择器组件显示了');
			})
			//日期选择器隐藏事件
			.on('hide', function () {
				console.log('日期选择器组件隐藏了');
			})
			//日期变动事件
			.on('changeDate', function () {
				console.log('日期变动了');
			})
			//年份变动事件
			.on('changeYear', function () {
				console.log('年份变动了')
			})
			//月份变动事件
			.on('changeMonth', function () {
				console.log('月份变动了')
			})
			//超出选择日期范围事件
			.on('outOfRange', function () {
				console.log('你选择的日期超出范围了')
			})
	</script>
</body>

</html>
```

**`frontend-bootstrap-master/frontend-bootstrap-master/30-dateTimePicker/css/50-datetimepicker.html`**

```markup
<!DOCTYPE html>
<html>

<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
	<link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/3.4.1/css/bootstrap.min.css"
		integrity="sha384-HSMxcRTRxnN+Bdg0JdbxYKrThecOKuH5zCYotlSAcp1+c8xmyTe9GYg1l9a69psu" crossorigin="anonymous">
	<link rel="stylesheet" href="css/bootstrap-datetimepicker.css">
	<title></title>

</head>

<body>
	<!-- 
		官网：https://www.malot.fr/bootstrap-datetimepicker/ 
		中文翻译：https://www.bootcss.com/p/bootstrap-datetimepicker/
	 -->

	<div class="container">
		<div class="row">
			<div class="col">
				<div class="form-group form-inline">
					<label for="datetime">日期：</label>
					<input type="text" class="form-control datetime" id="datetime">
				</div>
			</div>
		</div>
	</div>

	<script src="https://code.jquery.com/jquery-3.3.1.slim.min.js"
		integrity="sha384-q8i/X+965DzO0rT7abK41JStQIAqVgRVzpbzo5smXKp4YfRvH+8abtTE1Pi6jizo"
		crossorigin="anonymous"></script>
	<script src="js/bootstrap-datetimepicker.js"></script>

	<script>
		; (function ($) {
			$.fn.datetimepicker.dates['zh-CN'] = {
				days: ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"],
				daysShort: ["周日", "周一", "周二", "周三", "周四", "周五", "周六", "周日"],
				daysMin: ["日", "一", "二", "三", "四", "五", "六", "日"],
				months: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
				monthsShort: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
				today: "今天",
				suffix: [],
				meridiem: ["上午", "下午"]
			};
		}(jQuery));


		$('.datetime').datetimepicker({
			//格式化日期
			format: 'yyyy-mm-dd',
			format: 'yyyy-mm-dd hh:ii',
			format: 'yyyy-mm-ddThh:ii',
			format: 'yyyy-mm-dd hh:ii:ss',
			format: 'yyyy-mm-dd hh:ii:ssZ',
			format: 'yyyy-mm-dd hh:ii:ss P',
			format: 'yyyy-mm-dd H:ii:ss p',
			format: 'yyyy-mm-dd',

			weekStart: 1,	//一周从哪一天开始，0-6（周日-周六）
			/* startDate:new Date(),	//能够选择到的开始日期
			endDate:new Date(2020,1,1),	//能够选择到的结束日期 */
			daysOfWeekDisabled: [1, 3, 5],	//一周里周几不能选择到
			daysOfWeekDisabled: [],	//一周里周几不能选择到
			autoclose: true,	//当选择到一个日期后，是否自动关闭日期选择器

			startView: 0,	//0或者'hour'：从小时视图开始，选分
			startView: 1,	//1或者'day'：从天视图开始，选小时
			startView: 2,	//2或者'month'：从月视图开始，选天（这是默认的）
			startView: 3,	//3或者'year'：从年视图开始，选月
			startView: 4,	//4或者'decade'：从十年视图开始，选年
			startView: 2,	//还原

			//日期时间选择器最低能够选择到的日期类型
			minView: 0,		//0或者'hour'：能选择到分（这是默认的）		
			minView: 1,		//1或者'day'：能选择到小时		
			minView: 2,		//2或者'month'：能选择到天		
			minView: 3,		//3或者'year'：能选择到月		
			minView: 4,		//4或者'decade'：能选择到年
			minView: 0,		//还原

			//最大能够选择到的日期类型。是通过点击头部的日期来选择。演示234就够了，最大的值权限为2了
			maxView: 0,		//0或者'hour'：能选择到分	
			maxView: 1,		//1或者'day'：能选择到小时		
			maxView: 2,		//2或者'month'：能选择到天		
			maxView: 3,		//3或者'year'：能选择到月		
			maxView: 4,		//4或者'decade'：能选择到年（这是默认的）

			todayBtn: true,	//是否显示回到今天的按钮
			keyboardNavigation: true,	//是否可以通过键盘选择日期
			language: 'zh-CN',	//语言选择

			minuteStep: 10,	//最小分钟间隔数，默认为5
			pickerPosition: 'bottom-right',		//日期组件显示的位置
			showMeridian: true,	//在日期界面上是否显示上下午
		});

		//方法
		/* $('.datetime').datetimepicker('remove');	//移除日期时间选择器组件 
		$('.datetime').datetimepicker('show');	//显示日期时间选择器组件 
		setTimeout(function(){
			$('.datetime').datetimepicker('hide');	//隐藏日期时间选择器组件 
		},5000); */

		$('.datetime').datetimepicker('setStartDate', '2019-10-01');//设置日期选择器的起始日期
		$('.datetime').datetimepicker('setEndDate', '2020-10-01');//设置日期选择器的结束日期
		$('.datetime').datetimepicker('setDaysOfWeekDisabled', [0, 6]);//设置不可选的星期


		//事件
		$('.datetime').datetimepicker()
			//日期选择器显示事件
			.on('show', function () {
				console.log('日期选择器组件显示了');
			})
			//日期选择器隐藏事件
			.on('hide', function () {
				console.log('日期选择器组件隐藏了');
			})
			//日期变动事件
			.on('changeDate', function () {
				console.log('日期变动了');
			})
			//年份变动事件
			.on('changeYear', function () {
				console.log('年份变动了')
			})
			//月份变动事件
			.on('changeMonth', function () {
				console.log('月份变动了')
			})
			//超出选择日期范围事件
			.on('outOfRange', function () {
				console.log('你选择的日期超出范围了')
			})
	</script>
</body>

</html>
```

---

⬅️ 上一篇：[Buttons库](29-Buttons%E5%BA%93.md) ｜ 下一篇：[layDate](31-layDate.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/ui-frameworks.md)
