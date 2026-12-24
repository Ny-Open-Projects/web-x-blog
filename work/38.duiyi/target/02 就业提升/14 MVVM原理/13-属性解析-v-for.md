# 属性解析-v-for
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 34 分钟 ｜ **篇目**：1318 / 2037

**导语**：手写 MVVM 的 **v-for 列表渲染**——解析 `v-for="(item, index) in list"` 语法，循环克隆节点，动态生成列表内容。列表中的 v-model 输入框渲染后自动被捕获。

## 本篇路线

- v-for 语法拆解
- 解析器：正则拆别名/索引/数据源
- 循环克隆节点
- 与 v-model 配合

## 正文

### 一、v-for 语法

```html
<li v-for="(item, index) in list">{{ item.name }}</li>
```

指令值三个部分：**别名（item）、索引（index）、数据源（list）**。

### 二、解析器

```javascript
function checkVFor(vm, vnode) {
  if (vnode.nodeType !== 1) return;
  var attrNames = vnode.elm.getAttributeNames();
  for (var i = 0; i < attrNames.length; i++) {
    if (attrNames[i].indexOf("v-for") === 0) {
      vFor(vm, vnode, vnode.elm.getAttribute("v-for"));
    }
  }
}
```

### 三、循环克隆

```javascript
function vFor(vm, vnode, expression) {
  var match = expression.match(/\((\w+),\s*(\w+)\)\s+in\s+(\w+)/);
  var itemName = match[1], listName = match[3];
  var list = vm.data[listName];
  for (var i = 0; i < list.length; i++) {
    var clone = vnode.elm.cloneNode(true);
    // 将 clone 中的 {{ item.xxx }} 模板变量替换为 list[i] 实际值
    // ... 替换逻辑
  }
}
```

正则拆解三段：别名、索引、数据源名；从 vm.data 取列表循环克隆。

### 四、与 v-model 配合

列表中的输入框同样带 v-model——v-for 渲染后，这些输入框被 v-model 分析器捕获，形成"列表 + 双向绑定"的完整能力。

## 本篇要点

- v-for 值格式：`(item, index) in list`
- 正则拆三段：别名/索引/数据源
- 循环克隆节点 + 模板变量替换
- 渲染后的 v-model 输入框自动纳入双向绑定

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello，本篇，正式的来开始说V Four，V杠Four。 那还是，在说V杠Four之前，先创建一个新的文件。 哟，好卡！ ，卡住了！
这得稍等一下，稍等一下，我看一下，得得重启一下这个软件儿。 我重启一下这个软件。 好了，新建一个 V 栈缝儿，就叫 V 缝儿，V 缝儿。 ，这 V 缝儿里面要有一个什么？
对于一个 V 缝儿的初始化，V 缝儿 init ，V 缝儿 init。 ，需要传什么？ 待会儿再说。 需要传什么？
待会儿再说。 咱现在看一下，看一下我如果写微分的话，我要怎么写？ ，比如说这块有一个 ul，然后这里面有 li？ ，看我如果写这样的，括号 key in list 可以吧？
我这里是不是有 list 的这个？ 对，有 list 。 是不是可以？ 有这个？
然后，来写一个这个姓名，然后 key 的 a，逗号，年龄 key 的 b？ 这是一个模板。 它不是一个正经的标签儿，正经的标签儿没有这样的？ 没有什么微缝？
也没有这么里面这些东西？ ，所以说，这个东西啊是一个虚拟的，而且你这个list有多长，它就得出来多少个？ 我不能用原来的节点了？ 我得生成一堆节点？
我得生成一堆节点？ 我生成的这些节点不是原来写的这个？ 生成的节点不是我原来写的这个了。 ，所以说这个节点，只只能在逻辑中存在。
生成的节点，都是由这个节点生成的。 所以说这块儿会有一个比较经典的一个逻辑，这块儿会有一个比较经典的逻辑。 这个 VOE ，它给它里面呢隐藏了一下。 VOE 呢里面它给它隐藏了一下，但是，它这个本质上一般情况都有这样的逻辑。
像有的如果了解红黑树的话，你应该能够知道一点。 ，比如说，这个是外层的节点，这个是 UL。 ，然后？ 希望，这下面有三个 LI ，但是这个微缝形式。
LI 我希望通过这一个 LI 生成三个 LI，你说怎么生成？ ，我生成，我再生成两个，不能这样吧？ 因为它是模板，我还得把它的值给改了。
## 然后下回再改的时候，我就再也找不到什么了，再也找不到原来的那个模板了
我这个到了时候想改我都没法改，所以这种情况下怎么办？ LI 三个还是得生成的。 但是过去的那个我也不扔，过去的这个，我变成一个虚拟的 LI，这个我给它变成一个虚拟的 LI，它变成个虚拟，真实的节点是 UL LI LI LI，但是因为这三个 LI 都是它生成的，所以这三个 LI ，在 v node 上是挂在这个的下面的。 vnode 上是挂在这个的下面，在 vnode 里面是 ul 下面下是一个虚拟的模板 li，然后，这个模板 li 下面是三个真正的 li ，在真正的节点上就是一个 ul 下面有三个 li？
这样的话，如果你对 li 进行修改了的话，我可以重新的根据这个模板，我可以基基于这个虚拟节点重新的再生成下面的 li？ 有了它在。 我就能生成很多个新的LI？ 因为模板在它这里？
你生成了这种LI了之后，你的模板就没了，是吗？ 那个key、什么list呀那些东西就全都没了？ 所以，下面这个LI只是一个生成品，通过上面这个LI来进行归纳和管理，这就是一个虚拟的，在外界你看不到？ 在外界这个URL下面就是三个LI，然后，真正的VUE，它通过一些手法把这个LI呢给它合并到这个URL里去。
但是实际上，在各种框架里面，如果遇到这种情况，记住，首选的方式就是生成一个虚拟道虚拟节点。 对于节点来说，它都是个虚拟，它本来是虚拟道？ 它是一个虚拟的节点。
这个虚拟的节点只起到一个收纳的作用，把下面这些收纳在一起，然后把他们这些共有的东西都写在这个虚拟的节点里，把他们共有的东西都写在这个虚拟节点，比如说他们的模板，比如说他们的这些属性。 ，都写在这个虚拟的节点里，是一个这样的一个操作。 当然，这个虚拟的节点，最后可以和 UL 进行合并。 但是，不做这个合并。
来把这个经典的这种写法来写出来。 这个是一个比较经典的写法。 那怎么来写？ 还是，刚才都已经能够分析 A T TR 了？
能够分析 A T TR 了。
## 然后，除了分析 Model 之外，再来分析 Info，Info
attr names的index of啊v杠four？ 如果有这个东西的存在，如果有这个v杠four的存在，代表着需要用v four的方式了？ ，我用这个v four v four init。 可见，来调它！
你想想，得通过什么东西才能创建出来？ 这个 VM 不用说了，是必须得传的？ ，Element 也不说了，必须得传的？
## 然后，传一个 Parent ，三剑客？
这就是这个里面传进来的，我都给它传进去。
## 然后，再有，就是你个 V 坑里的这个值，你得给人家传过去？
就是 V 坑里的值一般都是啥？ 比如说这样？ T。 in list？
一般都是这样的？ 把这个值给它传进去，element 点 get attribute 非空数？ 这样的四个值，那把这个四个值作为它的参数？ v-m element parent. This one, you give it a name. Ah, give a name. What is it called?
Called data. This inside is actually its command, right? Instruction, right? You need instruction. Instruction is ah, this inside a command. Ah, this inside a command. Ah, that just now we said, ah, we need to make the previous node a virtual node. Ah, let a virtual node equal new a. node，首先是 element 点 node name，这是第一个节点？ element 点 node name，刚才这个节点是啥？
把 node name 就写进来，然后呢 element 写进来，这都没啥可说的，这些都是必须得写的。
## 然后 children 这一块我填一个空，然后呢 text 的这一块呢我也填个空？
没记错？ 这不是 node，是 v node。 这个 v node 它得 import，import v node from 上级目录下的上级目录下的 v dom 下的 v node 点 js？ ，就有了node，然后text了之后是啥？
date、parent这些东西？ ，date，date是啥？ date我存个啥？ date这个里面还真得用，先写个空，待会儿此处说。
## 然后parent，然后是node type，看好了，我虚拟节点
不是真实的，没有这个节点？ 写个零，一是标签，三是文本？ 我写个零，表示这个节点没有意义。 这个节点是个虚拟的。
## 然后看好了，这边有个 date，用来存什么？
我还真是需要用一下，就是此处存一下这个东西的值。 这个东西，这个标签里面引用了我的哪一个变量？ 比如说，你这个。 Key in list. 你说他引的是谁？
引的是这个 list？ ，引的是这个 list。 所以说我希望，能够解析一下这个东西。 我要把这个 list 给它解析出来。
这里面一般都是三段的？ ，总共有这么三段。 所以我希望把这个 list 的这个东西，给它解析出来，把 list 的这个东西给解析出来。 ，但是，现在还没有一个解析这样的东西的语法。
我写一个 function get word。 To load data instructions.看，在这里面先存着。 ，很有可能就会有用。 Let instructions结合吧。
Instructions点trim，先把它的这个两边的这个空格给去掉。 Split空格。 ，用用空格来拆，用空格来拆。
## 然后，这个如果 inside length，希望是等于三的？
或者是 inside 一这个位置不等于 in，且 inside 一这个位置不等于。 off？ 我要是编译的话，这块要么用in，要么用off？ 假设说只支持这种写法，现在就是只支持这种写法。
有说你这块可能有很多的这个语法，但是，没法在这讲，为什么？ 因为他们这种语法解析呀是专门的一种学科，语法解析是专门的一种学科。 ，如果你在学校里学过编译原理的话，你要知道，编译原理要想做一个语法解析，要写成千上万行的代码。 ，是不能用这种正规的方式来写语法解析的！
你要不然的话，你写不完。 什么有穷自动机、无穷自动机、三元式、四元式这种？ 语法分析、词法分析？ 什么这个这样的这个语义分析？
没法这么写！ 所以说，这个其实这个VOE，很大的一部分的，有很大的一部分的这个代码在做这个编译，在做这个编译。 如果你在学校里面有过这种这个。 学习经历的话，你可以尝试着来写一下这个 JS 的编译器， JS 的编译器。
如果你要是没有这个经历的话，或者是学校里面不教这些，或者是会编这个编译学的一点儿都不好的话，那就算了。 这关的东西可以不会，编译原理这种东西可以不会，它跟算法什么的也不相关。 编译是一套单独的理论，就不按编译的方式去写了。 编译的方式写的话，今年这个也写不完，因为一套编译的程序是既相当之简，而且又相当的大。
就假设，只支持这种句型，那现在就只能以指令式来做，不能以编译式来做。 指令式来做的话，就必须得有固定的句型啊； 编译式来做的话，只要符合语法就OK。 如果要是不符合以上的条件的话，那就抛出一个error，然后return inside。 就是把这三段给弄出来了？
那我这个闹，我要放入的是 node date instruction，传进去了之后，我要第二节，二号零号一号二号？ 我要的是 list ，我要的是这个节点和哪一个属性或者是哪一个变量进行了关联？ 它用到的是哪一个属性或者哪一个变量？ ，我要拿的这个纸，这是一个 virtual node？
然后，让这个 virtual node 的 instructions 等于 instructions ，这是它特有的？ 之前这块定义了这个存放指令的，存放模板的，存放环境变量的？ ，这块用到了一个？ ，用它来存一下。
## 然后怎么样？
我得让我的父级把我当前的这个节点给它删了？ 我当前的节点是这样的？ 这个节点说了是个虚拟的？ 我要创建出来，你这个 list 里面有两个，那我就创建出来两个 li。
你这个 list 里面有三个，我就创建出来三个 li。 总之，这个虚拟的得给它删掉！ 虚拟的得给它删掉，怎么删？ parent 点 element 点 remove child。
把这个当前给移除掉。 移除掉了之后，因为有一些 bug ，因为这种是得补充回来一个。 就像我这个，我把它给移除了？ 我把它给移除了之后，就只剩下一个倒木节点了，就只剩下一个倒木节点。
它会删除一个标签节点，还会跟还会连带着删除一个文本节点。 为了让它这个结构保持一致，为了让这个结构保持一致，在这边再加回来一个。 文本节点，append child ，其实加这一块一个没有什么意义，但是为了就是跟过去保持一致，create 不是 element ，create text node ，什么也没有，就是一个空的，文本节点，来占一个节点的位置。 这块呢就我就完成了一个最基本的一个添加这个节点，然后最后我 return 回去。
一个这个 virtual node，这样的话，我这个 virtual node 就是一个节点了？
## 然后我所有的节点，都要在我这个之下，我的所有的节点都要在我这个之下，啊
那我要创建几个节点？ 还不知道？ 我要创建几个节点还不知道？ ，我得分析的出来这个属性了，我才能知道我要创建几个节点？
那来用一个方法，analyze this instructions。 ，来分析一下这个指令方式。 ，传入 VM instructions element parent。 把这几个东西传进去。
我要来分析一下这个指令到底都要做些什么。 ，那把这几个写这里吧。 好吧，首先第一个，首先第一个，我要把这个指令给它弄出来。 in set 等于调用它，把这个指令给它解析开。
## 然后，让这个把这个值给它拿到啊
刚才说了这个二号，是它这里面这个值？ ，那它对应的对象是哪一个？ 得给它弄。 data set。
等于 get value？ 用到这个工具了？ get value ，vm 的 data 从这个里面去取，取谁？ 取谁？
也不一定非得从这里面去取？ vm 的，vm 的啥？ vm 的 data？ ，取谁？
我看看，这里传的是个数组吗？ ，这里不是数组？ 对，对，取谁？ inside二？
它分成了三个部分，零一。 二，取的是二这个部分？ ，从这个对象里面来取这个例子，看看能不能取得到？ 看看能不能取到。
如果取不到，如果取不到怎么办？ Throw new error，把这个 error 就给它抛出去，告诉你错了，我取不到这个。
## 然后？
如果能取得到？ 如果能取得到，那就for循环来遍历一下。 Let一个i等于零，i小于dataset的length。 来，佳佳，能取得到，那就得创建节点了？
每一个节点，每取到一个数，我得能创建出来一个节点？ Let一个临时的一个dom等于document点create element。 ，我这个里面是个例子？ 我这里面拿出来了之后，起码得是个例子？
我每拿出来一个例子，每拿出来一个这个对象，我就要创建出来一个节点？ 创建出来一个啥？ element 的 node name？ 我这个当前这个节点是什么 tag 标签？
我是 li，那我就创建出来 n 个 li。 我要是一个是 div，我就创建出来 n 个 div？ ，总之随我这个标签。 随我当前那个表现。
## 然后里面的内容，time dom 的 inner HTML 等于 elm 的 inner HTML？
我这里面模板里面有啥，你那里面就有啥。 我这里面有啥，你那里面就有啥。
## 然后，然后啊就不得了！
你看。 我这边是 LI 的？ 比如说我创建出来两个，创建出来两个，你说这两个 LI ，这两个 LI 下面是不是就都有 key 这个东西？ 是不是都有都能访问到 key？
但是这两个 LI 里面虽然都能访问到 key，但是它们 key 的值一样吗？ 它俩的 key 的值明显是不一样的？ 它的 key 的 a 可能是 panda，它的 key 的 a 是 monkey？ 这两个 key 根本就不是一个对象。
知道吧？ 为啥？ 虽然都叫 key，他们这个 key 是全局的吗？ 不是全局的？
是他们局部变量，是他们这个局部变量？ 它这个也是他们这个局部变量。 这个里面的这个 key ，也是它这个局部变量。 它这个 key 的作用域，只能作用到这个标签里； 它这个 key 的作用域，也只能作用到这个标签里？
每一个 key 只能作用到每个标签里。 这个时候就真正的用到了。 我要来说的这个ENV，来写一个let一个ENV，来干嘛？ 来分析一下，来分析一下。
写一个analy，this KV，把这个什么东西传进来。 in set 零，然后 data set i？ 因为我这个是第 i 个的这个值了？ ，然后 i，啊 index 把它序号传上去。
此处写一下这个方法。 analysis query，这三个值，这三个值还挺逗。 ，头一个值，还得分析一下？ 第一个，相当于是 instructions ，前面是这个指令，是这个 key 或 key 的，然后呢是它对应那个值，它的 y 值是多少？
## 然后，最后一个是一个它的序列， index 啊
## 首先要判断的是前面这个是不是带括号的，因为这个前面的可以 key 括号 key？
也可以不带括号。 这样是不是也行？ 带括号的，我还可以替逗号，index？ 不是这样都行？
所以，我首先要看它带不带括号。 我首先要看它带不带括号，if ，用一个正则来判断的。 其实这些啊都是应该用什么来判断的，都是应该用编译原理的方式来判断的。 但是，没有办法，实在是没有办法来从头到尾来讲编译原理，因为内容实在是。
太多太多了！ 下划线， dollar 啊，这样加？ 总之，它是有多个这东西组成的。 加了之后是个右括号，它得带有这个东西点 test 来判断一下 instruction 。
如果它是带括号的，我要把这个括号给扒下去。 ，先把它左右的这个空格消掉，然后 instructions 等于 instructions 点 substring，从第一位拖到点 last 减一，拖到倒数第一位。 这样的话，把这个括号就给干掉了，把括号给干掉了。 ，这就剩下你要是要么就是这种结果了？
t ，要么就是 t 点 index？ t逗号index，生成这样就相似了。
## 然后let一个keys等于instructions点儿split逗号？
因为你中间可能有多个属性用逗号隔开？ 用多个属性用逗号隔开？ ，这是一个keys。
## 然后，看这个if keys点length等于零
是不可能的？ ，此时用一个 error，然后，来创建一个 OBJ 对象，创建一个 OBJ 这样的对象。 看好了，如果，如果 keys 的 length 等于一。 它就只有一个属性？
那obj，key是零，这是这个属性名？ 叫trim，等于y六，没啥问题？ 如果你只有一个米一个对象的话，那一定是我给你往这上赋值？ ，就比如说如果只有key list啊key list，那这个key指代的就是那个值？
是指代的是。 这个对象？ ，这个 t 一定是指代的是这个对象。 如果， t 字的 length 等于二，那是大于等于一。
如果它不但大于等于一，还大于等于二的话，怎么样？ 说明它这里有可能是这种情况？ t ,逗号 index？ ，有可能是这种情况。
那怎么办？ 怎么办？ OBJ（括号）keys 一点 trim 等于 index？ 它的第二位就得是 index ，它的第二位就得是 index 。
这样的话，把这两个值都放到了这个 object 里？ 都放到这个 OBJ 里。 return OBJ 。 这个 OBJ 是啥？
这 obj 就是它的局部变量，你发现了吗？ ，这个 p 和这个 index 是这个 LI 里的局部变量，别的 LI 跟它的不一样？ 它也不是全局的，这些值也不是全局的？ 每一个 LI 里面都有自己的，这是它的局部变量。
把这个局部变量最后赋给这个 ENV ，把这个局部变量赋给了这个 ENV ，然后，把这 ENV 给设置进去，给设置进去。 设置到哪里去？ time dom点儿 set attribute，set attribute env jason的 stringify。 ，我把这个 environment这个值啊设置到这个 dom里面去，设置到这个 dom里面去，然后我让。
Parent, second element. Ah, 我让父级把这个节点给它加进去. Append child, time to. Ah, 把这个获取局部变量？ ，然后，将变量。 设置到 DOM 中，然后，将这个用这个负极把这个新创建的 DOM 给它添加进去。 负极把这个新添加的 DOM 添加进去。
## 然后，这是一个新的 DOM？
let 一个 result set ，把这个新的这个 DOM 呢填进去。 result set 点 push 添加。
## 然后一个负循环下来，我这个负极的这个节点就会有一群这个东西了？
我 return result set。
## 然后，上面，也用这个来接一下？
Let一个 result set。 但是实际上没有太所谓了？ ，因为这些节点都已经放上去了，这些节点都已经放上去了。 这个时候有说，你这个下面没有 v no 的？
下面这块是不是现在还没有微动？ ，你别着急，还没有开始生成微动。 这块呢还没有开始生成微动？ 解析到这儿的时候，你想想，这个解析是从哪儿解析？
是自上至下解析的？ 刚解析到这儿？ 还没解析到这儿？ 刚才刚刚解析到这儿，只不过解析到这儿的时候，我夸给它生成了三个节点而已，还没有解析到下一层，所以不用担心。
只负责把这个。 虚拟节点给它返回就OK了！ 把这个虚拟节点给它返回就OK了。 也就是说，在这里的时候，这个虚拟节点我要给它return到外面去，一直return到这儿。
用vnode来接收。 我看这个vnode，它是不是我接收到了虚拟节点？ ，我如果这个是个虚拟节点，我这个 li 如果是被 before 修饰的话，我要把它变成个虚拟节点？ ，我给它反过回来。
如果它是虚拟节点了，就代表我这个节点已经在里面创建完了？ ，如果不是虚拟节点的话，它在干下面这帮事儿。 所以说，刚才如果是虚拟节点的话，在这个 any list's attribute 这里面就已经给它赋上值了。 ，如果没赋值的话，代表的是它不是虚拟节点。
往下面还继续走。 如果上面都已经赋上值了，那我下面就这一块就不用再给它创建新的节点了，因为我这块直接就把这个虚拟节点给它返回回来？ 还记着吧？ 在 V Four 里面创建了虚拟节点，在这儿创建了虚拟节点？
然后给它返回了回去，是一个这样的一个结构。
## 然后，看好了，然后，我要给这块来设置一个
这个是值，if element的node type等于一，啥意思？ 它是标签？ ，并且element的get attribute env是吗？ 啥意思？
你这个标签上不但是标签，而且你这个标签上呢还有env这个属性，那怎么办？ 我要让 v node 点 env，默认是 attr 。 我要让它这个属性合并。 我还没有写？
这个 v node env 可能本身就有一个环境？ 它本身可能就有一些参数。
## 然后，加上如果这个标签上它有新的参数？
标签上它有新的参数，就比如说。 微缝？ 我这个微缝里面，我再来一个微缝，来一个啥？ 来一个P标签？
V杠缝，来一个什么？ Time in key的list，假如说key里面有list？ 那你说我这个P标签里面。 P标签里面是不是既能访问到我这个里面的东西，也能访问到上面这里面的东西？
所以它应该有一个属性的合并，它就得有一个属性的合并，得有个属性的合并。 所以，用一个 merge attribute ，就是这个 v node 它本身的 env，在 merge 上，这个里边的 env。 刚才给它转换成字符串了？ 我再给它转换成对象。
这个 merge tribute ，没有？ 在这里来写一个 export function merge tribute 。 其实一个 obj 一，一个 obj 二，就是两个 obj 。 那这两个到底来怎么来 merge ？
其实非常简单。 如果 obj 一等于空，那就直接返回 return 一个。 O B 加二吗？ 不行，得克隆一个 O B 加。
克隆这个方法我没有。
## 然后说这个克隆方法怎么写？
这个时候有很多就开始彰显自己能力了吧？ ，克隆，说你这个来一个，来一个 O B 加，怎么克隆？ 说 Jason 点 Parse ，然后？ 接身点 pass ，接身点 spin effect 你理解？
说这种方式就可以，但是，这种方式呢其实是有局限的，这种方式是有局限的。 什么样的情况下局限？ 跟说，为什么会局限？ 这个，无法合并代理对象，无法合并代理对象。
就比如说这个“gate”这个“vm”的这个“gate”，它要是想跟别人合并的话，你就合并不了，就合并不了。 不信你就回去试试。 那待会儿这个有时间的话，咱试一下，看一下。 这不是默认HDR吗？
你要是用“vm”去合并的话，你合并不了。 咱可以先这么写着，你先试一下，你先看一下。 用“vm”这么合并的话，你一个都合并不进去。 那克隆怎么写？
那克隆怎么写？ 克隆其实还是有一些比较好的一些写法的。 ，来写一个吧，写一个吧。 那这个管子就叫easy克隆了。
走，换个水，克隆。 克隆，要分克隆数组还是克隆对象？ 如果，如果 obj instance of array 怎么办？ else if else 有什么？
obj instance of object 怎么办？ 在 else ？ 它不是数字，也不是对象，那就是一个普通的一个东西了？ 那我就直接 return obj 。
你传进来个一，那我 return 一个一，这个一肯定不是你那个一？ ，那如果先来写个简单的，如果是这个 obj object 的情况，怎么办？ 我再来写个方法 return clone object 好吗？ 我 return clone 一个 object 。
那我在下面来写一个 function clone object ，那我就你这里有 object 的，我也创建一个？ result 等于一个空，空对象？ ， let names 看好了，我刚才说你 easy clone 没有办法直接得到它的这个代理对象的所有的属性，那我在这里面怎么得到？ 在这里怎么得到？
用这个方法，object点儿 get on property names. 我不信。 这样的话，即使你那些属性都是代理的属性，它也能访问到。 这种方法无法合并代理对象。 你这个对象是代理的，然后你拿这个跟别人去合并去，你合并不了。
有的都不知道什么是合并对象。 咱可以简单的说一下，比如说a冒号一，b冒号二，然后，和一个a。 ，c 冒号三，d 冒号四，这样的话怎么合并？ 合并为一个对象？
a 冒号一，b 冒号二，c 冒号三，d 冒号四，把多个对象的属性和值合并成一个对象，就是多重的环境变量里的这个值合并在一起。
## 然后，如果要是有重复的，比如说 b 冒号三重复了，那就是 b 冒号三
后来的覆盖前面的，就是现在子的当前的这个的有一个属性 b，然后我再上一层有个属性 b，那我当前层呢肯定覆盖外层的？ 内层覆盖外层？ 是一个覆盖的关系。 用这种方法，就能拿得到所有的代理对象的属性，能拿到代理对象的属性，然后呢来个 for 循环，let 一个 i 等于零，i 小于。
Names the lens, 来佳佳，我就遍历所有的属性？ ，result names？ 我这个result对应当这个值？ 等于啥？
递归，clone，obj，names，如果是个对象的话，你会给我克隆出来一个新的对象； 如果是个属性的话，你就直接把属性给我，我就直接赋上值？ 所以我这个最后一定。 是个 OK 的，这一块儿是相当于是一个递归，它又递归到它的父类去。 如果是属性，就直接返回，就相当于没有这个函数，我直接给它赋上值了。
如果是对象，那更得调这个了？ 如果是对象的话，就不就直接就调这个了，之后又会调一个克隆 Object 了？ ，就又进入新那一层克隆去了。 如果是个数组，调这个的话也没有问题？
它一会儿还得写克隆数组的啊，这就是一个克隆对象。 ，那再来写一个克隆数组。 克隆数组其实也超级简单。 let 一个 results 等于 new 一个 array obj 的 length，obj 的 length。
创建一个这么长的数组，然后还是 let i 等于零，i 小于 obj 点 length，来佳佳，就遍历原来数组的每一个？
## 然后我现在 re s o r t？
这是我新创建的，等于啥？ 克隆 obj？ 我你数组里的每一个元素我也得给它克隆一份，放到我对应的位置上。 如果你这个是个。
值，数字或者字符串，那就直接返回回来。 如果你这个数组里面是对象，那你就去克隆去。 如果数组里面是数组，那就继续克隆去。 这块的逻辑，很不好想。
这块的逻辑很不好想，但是你必须得会。 这三段克隆是经典的克隆算法。 这三段的克隆是一个很经典的克隆算法。
## 然后，在这块，如果它是 array 的话
Return, clone, array. Okay,你会发现一个事情，啥？ 这种写法很省心？ 你只要是不出在这个范围里面，我就非常的省心，以至于我根本就没有想象得到它有多少层，有多少个分支？ 只要你出不了我这三个的范围，我就可以这么用，我就可以这么用。
有可能，然后？ 那这个如果 o b j 一啊返回回来这个末值这块， o b j 一为空的话，那就克隆返回一个 o b j 二？ 一为空合并了之后，那就 o b j 二是啥就是啥。 if ， o b j 二等于空怎么办？
return 克隆一个 o b j 一。 ，然后如果都不为空，let一个result，创建一个新的一个对象。
## 然后，对这个新的对象来进行一些操作？
Let obj1.attrs，拿出来它的全部的属性，get on，obj1。 object.点儿 get on proper names. obj一，然后，再拿到出来一个obj二的attrs？ ，然后，先把这个一的属性往这个空的上面复制一遍。 再一个i等于零，i小于哎obj一attrs的length，i加加。
然后，往上面复制。 result o b j一 a t t r s i 等于 o b j一的 o b j一 a t t r s？ ，然后复制下来放第二。 ，let一个i等于零，i小于o b j二的a t t r s的length。
佳佳，如果有相同的属性，那就覆盖？ 后边的覆盖前面的，天经地义？ obj2attrs，等于obj2的obj2attrs，这样呢就搞定了合并？
## 然后return result
这样的话，就能默认得了这个属性了，默认得了这个属性。
## 然后回过头来，我希望通过这个默认的方法，默认的方法是从哪儿引来的？
我不在的？ import 默认，通过我希望通过默认的这个方法。 来把这个属性给它合并进来，合并进到这个 v node 的 env 里来。 否则，有新的就合并，否则的话，它就传承，否则的话就传承 v node 的 env 等于 merge v node 的 env，逗号。
我看看有没有 parent，有 parent 的话，合并 parent 的。 因为，就是继承，否则的话合并一个空，否则的话合并一个空，这样的话，就能把这个 V Node 这一块给合并上。 下面分析现在这个结果，有个地方报错了，DataSet 这个报错了？ 下面分析，这是哪一个文件？
这个是 V Four？ Refer to哪一块？ Endless instruction？ 这回报错了？
下面分析，来打印一下这块，console. 点 log. Insight.，下面分析这个现在的值都是什么？ ，零一二？ ，这个t list我没有？ 我乱写的刚才。
这块儿有一块儿是我乱写的，我把这块儿给删掉？ 这个 list 你看就放上来了，这个 list 就放上来了，下面的我什么都不用做，为啥？ 节点生成好了，人家自己就能转点，节点生成好了，它自己就能转点，所以说下面的都不用做，它就已经可以展示出来了，为啥？ 看好了！
我刚才这个生成这个节点是虚拟节点？ 这个是在哪构建？ 啥？ 构建虚拟道吗？
那是？ 构建虚拟道吗？ 刚构建到这儿？ 本来都没有放到下面的？
就把下面的节点给它生成了！ 就给它下面生成了！ 所以这个时候构建到下面的时候，你也它也能正常的构建，然后，在渲染的时候它也能正常的渲染！ 因为它正常的构建，它就能正常的渲染？
所以，这就搞定了一波。 这个 V four 的这个显示，就能显示了。 但是现在，还有一点不行？ 就是哪不行？
我这个 V four 的一些值修改了之后，V four 的一些值修改了之后，它不会跟着改。 那后续来讲 V four 的这些值修改了之后，如何来进行修改？ 如何让这里进行修改？ 就像现在我这个泰斯点啥来着？
那个 list 的？ ，点 push，比如说我再推一个。 a值为 dog，然后 b 这个年龄是二十一。 print is not defined ？
它这个值，它这个值能设进去，但是它修改不了。 在这些地方的时候，它还会报错？ ，所以说，有一些的地方，还不能弄，有一些地方还不能弄。 ，你现在改了之后，它也没有办法 run。
在 render 这块报了个错，所以说，一旦改了这个，它主要是哪里的原因？ ，你一旦改了这个数组的话，它节点得变？ 节点不变，你就想直接去渲染。 你看，这块 proxy 变了之后，我就想直接去 render data，能 render 得了吗？
它也 render 不了？ 为啥？ 你这个节点没有新增。 你就想直接重新渲染，重新渲染之后还是那两个节点？
重新渲染了之后也只是那两个节点。 我这个 prop 是啥？ 没有 prop 。 好了，这块这个后续来说。
所以说还没有讲怎么来更新节点，还没有来说怎么更新节点。 所以这块，现在是没有意义的，这块是没有意义的。 好了，那这一集，主要来说了，V four 是如何让它显示在这个界面上的？ 两个就来显示两个，三个就来显示三个。
那下一集来说对 V four 这种类似的进行修改，比如说 push，比如说 pop 啊这样的操作了之后，如何来动态的来进行显示？ 这个内容下一集来说。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-mvvm-master/frontend-mvvm-master/core/instance/mount.js`**

```javascript
import VNode from "../vdom/vnode.js";
import {prepareRender, getVNodeByTemplate, renderNode, clearMap} from "./render.js";
import {vforInit, vmodel, checkVBind} from "./grammer/index.js";
import {mergeAttr} from "../util/ObjectUtil.js";
import {checkVOn} from "./grammer/index.js";

export function initMount(Due) {
    
    Due.prototype.$mount = function (el) {
        let vm = this;
        let rootDom = document.getElementById(el);
        mount(this, rootDom);
    }
    
}

export function mount(vm, el) {
    vm._vnode = constructVNode(vm, el, null);
    prepareRender(vm, vm._vnode);
}

function constructVNode(vm, elm, parent) {
    let vnode = analysisAttr(vm, elm, parent);//解决行间属性对内容的影响
    if (vnode == null) {
        let children = [];
        let text = getNodeText(elm);
        let data = null;
        let nodeType = elm.nodeType;
        let tag = elm.nodeName;
        let key = null;
        vnode = new VNode(tag, elm, children, text, data, parent, nodeType, key);//elm, children, text, data, vnode
        if (elm.nodeType == 1 && elm.getAttribute("env")) {
            vnode.env = mergeAttr(vnode.env, JSON.parse(elm.getAttribute("env")));
        } else {
            vnode.env = mergeAttr(vnode.env, parent ? parent.env : {});
        }
    }
    checkVBind(vm, vnode);
    checkVOn(vm, vnode);
    let childs = vnode.nodeType == 0 ? vnode.parent.elm.childNodes : vnode.elm.childNodes;
    let len = vnode.nodeType == 0 ? vnode.parent.elm.childNodes.length : vnode.elm.childNodes.length;
    for (let i = 0 ; i < len ; i ++) {
        let childNodes = constructVNode(vm, childs[i], vnode);
        if (childNodes instanceof VNode) {
            vnode.children.push(childNodes);
        } else {
            vnode.children = vnode.children.concat(childNodes);
        }
    }
    return vnode;
}

function getNodeText(elm) {
    if (elm.nodeType == 3) {
        return elm.nodeValue;
    } else {
        return "";
    }
}

function analysisAttr(vm, elm, parent) {
    if (elm.nodeType == 1) {
        let attrNames = elm.getAttributeNames();
        if (attrNames.indexOf("v-for") > -1) {
            return vforInit(vm, elm.getAttribute("v-for"), elm, parent);
        }
        if (attrNames.indexOf("v-model") > -1) {
            return vmodel(vm, elm, elm.getAttribute("v-model"));
        }
    }
}

export function rebuild(vm, template) {
    let virtualNode = getVNodeByTemplate(template);
    for (let i = 0 ; i < virtualNode.length ; i ++) {
        virtualNode[i].parent.elm.innerHTML = "";
        virtualNode[i].parent.elm.appendChild(virtualNode[i].elm);
        let result = constructVNode(vm, virtualNode[i].elm, virtualNode[i].parent);
        virtualNode[i].parent.children = [result];
        clearMap();
        prepareRender(vm, vm._vnode);
        renderNode(vm, vm._vnode);
    }

}
```

**`frontend-mvvm-master/frontend-mvvm-master/core/util/ObjectUtil.js`**

```javascript

export function getValue(obj, code) {
    if (!obj) {
        return obj;
    }
    let codeList = code.split(".");
    let temp = obj;
    for (let i = 0 ; i < codeList.length ; i ++) {
        if (temp[codeList[i]]) {
            temp = temp[codeList[i]];
        } else {
            return undefined;
        }
    }
    return temp;
}

export function setValue(obj, attr, value) {
    if (!obj) {
        return obj;
    }
    let attrList = attr.split(".");
    let temp = obj;
    for (let i = 0 ; i < attrList.length - 1 ; i ++) {
        if (temp[attrList[i]]) {
            temp = temp[attrList[i]];
        } else {
            return;
        }
    }
    if (temp[attrList[attrList.length - 1]] != null) {
        temp[attrList[attrList.length - 1]] = value;
    }
}

export function mergeAttr(obj1, obj2) {
    if (obj1 == null) {
        return clone(obj2);
    }
    if (obj2 == null) {
        return clone(obj1);
    }
    let result = {};
    let obj1Attrs = Object.getOwnPropertyNames(obj1);
    for (let i = 0 ; i < obj1Attrs.length ; i ++) {
        result[obj1Attrs[i]] = obj1[obj1Attrs[i]];
    }
    let obj2Attrs = Object.getOwnPropertyNames(obj2);
    for (let i = 0 ; i < obj2Attrs.length ; i ++) {
        result[obj2Attrs[i]] = obj2[obj2Attrs[i]];
    }
    return result;
}

export function getEnvAttr(vm, vnode) {
    let result = mergeAttr(vm._data, vnode.env);
    result = mergeAttr(result, vm._computed);
    return result;
}

export function execute(obj) {
    if (typeof obj == "function") {
        return obj();
    } else {
        return obj;
    }
}

export function easyClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

export function clone(obj) {
    if (obj instanceof Array) {
        return cloneArray(obj);
    } else if (obj instanceof Object) {
        return cloneObject(obj);
    } else {
        return obj;
    }
}

function cloneObject(obj) {
    let result = {};
    let names = Object.getOwnPropertyNames(obj);
    for (let i = 0 ; i < names.length ; i ++) {
        result[names[i]] = clone(obj[names[i]]);
    }
    return result;
}

function cloneArray(obj) {
    let result = new Array(obj.length);
    for (let i = 0 ; i < obj.length ; i ++) {
        result[i] = clone(obj[i]);
    }
    return result;
}
```

**`frontend-mvvm-master/frontend-mvvm-master/core/instance/render.js`**

```javascript
import {getValue} from "../util/ObjectUtil.js";

let template2Vnode = new Map();
let vnode2Template = new Map();

export function renderMixin(Due) {
    Due.prototype._render = function () {
        renderNode(this, this._vnode);
    }
}

export function renderData(vm, data) {
    let vnodes = template2Vnode.get(data);
    if (vnodes != null) {
        for (let i = 0 ; i < vnodes.length ; i ++) {
            renderNode(vm, vnodes[i]);
        }
    }
}

export function renderNode(vm, vnode) {
    if (vnode.nodeType == 3) {
        let templates = vnode2Template.get(vnode);
        if (templates) {
            let result = vnode.text;
            for (let i = 0 ; i < templates.length ; i ++) {
                let templateValue = getTemplateValue([vm._data, vnode.env], templates[i]);
                if (templateValue) {
                    result = result.replace("{{" + templates[i] + "}}", templateValue);
                }
            }
            vnode.elm.nodeValue = result;
        }
    } else if (vnode.nodeType == 1 && vnode.tag == "INPUT") {
        let templates = vnode2Template.get(vnode);
        if (templates) {
            for (let i = 0 ; i < templates.length ; i ++) {
                let templateValue = getTemplateValue([vm._data, vnode.env], templates[i]);
                if (templateValue) {
                    vnode.elm.value = templateValue;
                }
            }
        }
    } else {
        for (let i = 0 ; i < vnode.children.length ; i ++) {
            renderNode(vm, vnode.children[i]);
        }
    }
}

export function prepareRender(vm, vnode) {
    if (vnode == null) {
        return;
    }
    if (vnode.nodeType == 3) {//如果当前是文本，则解析是否存在模板
        analysisTemplateString(vnode);
    }
    if (vnode.nodeType == 0) {
        setTemplate2Vnode("{{" + vnode.data + "}}", vnode);
        setVnode2Template("{{" + vnode.data + "}}", vnode);
    }

    analysisAttr(vm, vnode);

    for (let i = 0 ; i < vnode.children.length ; i ++) {
        prepareRender(vm, vnode.children[i]);
    }
}

function analysisTemplateString(vnode) {
    let templateStrList = vnode.text.match(/{{[a-zA-Z0-9_.]+}}/g);
    for (let i = 0 ; templateStrList && i < templateStrList.length ; i ++) {
        setTemplate2Vnode(templateStrList[i], vnode);
        setVnode2Template(templateStrList[i], vnode);
    }
}

function setTemplate2Vnode(template, vnode) {
    let templateSet = template2Vnode.get(getTemplateName(template));
    if (templateSet) {
        templateSet.push(vnode);
    } else {
        template2Vnode.set(getTemplateName(template), [vnode]);
    }
}

function setVnode2Template(template, vnode) {
    let vnodeSet = vnode2Template.get(vnode);
    if (vnodeSet) {
        vnodeSet.push(getTemplateName(template));
    } else {
        vnode2Template.set(vnode, [getTemplateName(template)]);
    }
}

function getTemplateName(text) {
    return text.substring(2, text.length - 2);
}

function getTemplateValue(objs, templateName) {
    for (let i = 0 ; i < objs.length ; i ++) {
        let temp = getValue(objs[i], templateName);
        if (temp != null) {
            return temp;
        }
    }
    return null;
}

export function getVNodeByTemplate(template) {
    return template2Vnode.get(template);
}

export function clearMap() {
    template2Vnode.clear();
    vnode2Template.clear();
}

function analysisAttr(vm, vnode) {
    if (vnode.nodeType != 1) {
        return;
    }
    let attrNames = vnode.elm.getAttributeNames();
    if (attrNames.indexOf("v-model") > -1) {
        setTemplate2Vnode("{{" + vnode.elm.getAttribute("v-model") + "}}", vnode);
        setVnode2Template("{{" + vnode.elm.getAttribute("v-model") + "}}", vnode);
    }
}
```

**`frontend-mvvm-master/frontend-mvvm-master/test/Due.js`**

```javascript
const arrayProto = Array.prototype // 获取Array的原型

function defArrayFunc (obj, func, prop) {
    var vueObj = this;
    Object.defineProperty(obj, func, {
        enumerable: true,
        configurable: true,
        value: function(...args) {
            let original = arrayProto[func];
            const result = original.apply(this, args);
            var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
            if (virtualDomList) {
                for (var virtualDom of virtualDomList) {
                    renderDom.call(vueObj, virtualDom);
                }
            }
            return result;
        }
    });
}

function proxyArr(arr, prop) {
    let obj = {
        eleType: "Array",
        toString: function() {
            var result = "";
            for (var i = 0 ; i < arr.length ; i ++) {
                result += arr[i] + ", "
            }
            return result.substring(0, result.length - 2);
        },
        push() {},
        pop() {},
        shift() {},
        unshift() {}
    }
    defArrayFunc.call(this, obj, 'push', prop);
    defArrayFunc.call(this, obj, 'pop', prop);
    defArrayFunc.call(this, obj, 'shift', prop);
    defArrayFunc.call(this, obj, 'unshift', prop);
    arr.__proto__ = obj;
    return arr;
}

function constructProxy(obj) {
    let vueObj = this;
    var proxyObj = {};
    for(let prop in obj) {
        if (obj[prop] instanceof Array) {
            proxyObj[prop] = proxyArr.call(vueObj, obj[prop], prop);
        }
        Object.defineProperty(proxyObj, prop, {
            configurable: true,
            get: function () {
                return obj[prop];
            },
            set: function (value) {
                obj[prop] = value;
                var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
                if (virtualDomList) {
                    for (var virtualDom of virtualDomList) {
                        renderDom.call(vueObj, virtualDom);
                    }
                }
            }
        });
    };
    return proxyObj;
}

function VirtualDom(dom, childs, vueObj) {
    this.realDom = dom;
    this.childs = childs;
    this.nodeType = dom.nodeType;
    this.contentStr = "";
    this.templates = [];
    if (this.nodeType == 3) {
        this.contentStr = dom.nodeValue;
    }
    if (this.nodeType == 1 && dom.getAttribute("v-model")) {
        if (dom.localName == "input") {
            dom.oninput = function () {
                console.log(vueObj,dom.value);
                vueObj.data[dom.getAttribute("v-model")] = dom.value;
            }
        }
    }
}

function analysisVirtualDomTree(dom) {
    var childs = [];
    for (var node of dom.childNodes){
        let tempChild = analysisVirtualDomTree.call(this, node);
        childs.push(tempChild);
    }
    var result = new VirtualDom(dom, childs, this);
    return result;
}

function analysisTemplate(virtualDom, templateMapping) {
    if (virtualDom.nodeType == 3) {
        var templates = virtualDom.realDom.nodeValue.match(/{{[a-zA-Z0-9_]+}}/g);
        if (templates && templates.length > 0) {
            virtualDom.templates = templates;
            for (var temp of templates) {
                if (!templateMapping[temp]) {
                    templateMapping[temp] = [];
                }
                templateMapping[temp].push(virtualDom);
            }
        }
    }
    for (var vDom of virtualDom.childs) {
        analysisTemplate(vDom, templateMapping);
    }
}

function renderDom(virtualDom) {
    if (virtualDom.nodeType == 3) {
        var result = virtualDom.contentStr;
        for (var template of virtualDom.templates) {
            var data = this.data[template.substring(2, template.length - 2)];
            if (data != null) {
                result = result.replace(template, data);
            }
        }
        virtualDom.realDom.nodeValue = result;
    } else {
        for (var vDom of virtualDom.childs) {
            renderDom.call(this, vDom);
        }
    }
}

function render() {
    renderDom.call(this, this.virtualDomRoot);
}

function Due(options) {
    this.el = document.getElementById(options.el);
    this.virtualDomRoot = analysisVirtualDomTree.call(this, this.el);
    this.templateMapping = {};
    analysisTemplate(this.virtualDomRoot, this.templateMapping);
    this.data = constructProxy.call(this, options.data, renderDom);
    render.call(this);
}
```

**`frontend-mvvm-master/frontend-mvvm-master/test/Due.js`**

```javascript
const arrayProto = Array.prototype // 获取Array的原型

function defArrayFunc (obj, func, prop) {
    var vueObj = this;
    Object.defineProperty(obj, func, {
        enumerable: true,
        configurable: true,
        value: function(...args) {
            let original = arrayProto[func];
            const result = original.apply(this, args);
            var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
            if (virtualDomList) {
                for (var virtualDom of virtualDomList) {
                    renderDom.call(vueObj, virtualDom);
                }
            }
            return result;
        }
    });
}

function proxyArr(arr, prop) {
    let obj = {
        eleType: "Array",
        toString: function() {
            var result = "";
            for (var i = 0 ; i < arr.length ; i ++) {
                result += arr[i] + ", "
            }
            return result.substring(0, result.length - 2);
        },
        push() {},
        pop() {},
        shift() {},
        unshift() {}
    }
    defArrayFunc.call(this, obj, 'push', prop);
    defArrayFunc.call(this, obj, 'pop', prop);
    defArrayFunc.call(this, obj, 'shift', prop);
    defArrayFunc.call(this, obj, 'unshift', prop);
    arr.__proto__ = obj;
    return arr;
}

function constructProxy(obj) {
    let vueObj = this;
    var proxyObj = {};
    for(let prop in obj) {
        if (obj[prop] instanceof Array) {
            proxyObj[prop] = proxyArr.call(vueObj, obj[prop], prop);
        }
        Object.defineProperty(proxyObj, prop, {
            configurable: true,
            get: function () {
                return obj[prop];
            },
            set: function (value) {
                obj[prop] = value;
                var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
                if (virtualDomList) {
                    for (var virtualDom of virtualDomList) {
                        renderDom.call(vueObj, virtualDom);
                    }
                }
            }
        });
    };
    return proxyObj;
}

function VirtualDom(dom, childs, vueObj) {
    this.realDom = dom;
    this.childs = childs;
    this.nodeType = dom.nodeType;
    this.contentStr = "";
    this.templates = [];
    if (this.nodeType == 3) {
        this.contentStr = dom.nodeValue;
    }
    if (this.nodeType == 1 && dom.getAttribute("v-model")) {
        if (dom.localName == "input") {
            dom.oninput = function () {
                console.log(vueObj,dom.value);
                vueObj.data[dom.getAttribute("v-model")] = dom.value;
            }
        }
    }
}

function analysisVirtualDomTree(dom) {
    var childs = [];
    for (var node of dom.childNodes){
        let tempChild = analysisVirtualDomTree.call(this, node);
        childs.push(tempChild);
    }
    var result = new VirtualDom(dom, childs, this);
    return result;
}

function analysisTemplate(virtualDom, templateMapping) {
    if (virtualDom.nodeType == 3) {
        var templates = virtualDom.realDom.nodeValue.match(/{{[a-zA-Z0-9_]+}}/g);
        if (templates && templates.length > 0) {
            virtualDom.templates = templates;
            for (var temp of templates) {
                if (!templateMapping[temp]) {
                    templateMapping[temp] = [];
                }
                templateMapping[temp].push(virtualDom);
            }
        }
    }
    for (var vDom of virtualDom.childs) {
        analysisTemplate(vDom, templateMapping);
    }
}

function renderDom(virtualDom) {
    if (virtualDom.nodeType == 3) {
        var result = virtualDom.contentStr;
        for (var template of virtualDom.templates) {
            var data = this.data[template.substring(2, template.length - 2)];
            if (data != null) {
                result = result.replace(template, data);
            }
        }
        virtualDom.realDom.nodeValue = result;
    } else {
        for (var vDom of virtualDom.childs) {
            renderDom.call(this, vDom);
        }
    }
}

function render() {
    renderDom.call(this, this.virtualDomRoot);
}

function Due(options) {
    this.el = document.getElementById(options.el);
    this.virtualDomRoot = analysisVirtualDomTree.call(this, this.el);
    this.templateMapping = {};
    analysisTemplate(this.virtualDomRoot, this.templateMapping);
    this.data = constructProxy.call(this, options.data, renderDom);
    render.call(this);
}
```

**`frontend-mvvm-master/frontend-mvvm-master/TestVue.html`**

```markup
<!DOCTYPE html>
<html lang="en" xmlns:v-bind="http://www.w3.org/1999/xhtml" xmlns:v-on="http://www.w3.org/1999/xhtml">
<head>
    <meta charset="UTF-8">
    <title>Title</title>
    <style>
        .red {
            color: red;
        }
        .blue {
            color: blue;
        }
    </style>
</head>
<body>

    <div id="test">
        你好，
        <span>{{content}}</span>
        {{description}}
        <ul>
            <li v-for="(key) in list">
                {{key.a}}: {{key.b}}
            </li>
        </ul>
        <input type="text" v-model="obj.x" v-on:keydown="enter"/>
        {{obj.x}}
        <br/>
        <img v-bind:src="imgSrc"/>
        <br/>
        <span v-bind:class="{red: obj.x < 2}">我的天啊</span>
        <br/>
        <span v-bind:class="haha">我的地啊</span>
    </div>
<script type="module">
    import Vue from "./core/index.js";
    let test = new Vue({
        el: "test",
        data: {
            content: "hello",
            description: "panda say hello",
            list: [{a: "panda", b: "18"}, {a: "monkey", b: 20}],
            obj: {
                x: 1,
                y: 2
            },
            imgSrc: "./a.png",
            haha: "red"
        },
        methods: {
            enter: function () {
                console.log("enter");
            }
        },
        created: function () {
            console.log("hello");
        }
    });
</script>
</body>
</html>
```

**`frontend-mvvm-master/frontend-mvvm-master/TestChatGroup.html`**

```markup
<!DOCTYPE html>
<html lang="en" xmlns:v-bind="http://www.w3.org/1999/xhtml" xmlns:v-on="http://www.w3.org/1999/xhtml">
<head>
    <meta charset="UTF-8">
    <title>Title</title>
    <script src="https://cdn.jsdelivr.net/npm/vue@2.5.16/dist/vue.js"></script>
    <script src="axios.js"></script>
    <style>
        * {
            margin: 0px;
            padding: 0px;
        }
        .red {
            color: red;
        }
        .blue {
            color: blue;
        }
        #chat {
            position: relative;
            width: 400px;
            height: 600px;
            margin: 0px auto 0px auto;
            border: 1px solid black;
        }
        .name {
            position: relative;
            width: 100%;
            height: 30px;
            margin: 10px 0px 0px 0px;
            font-size: 0px;
        }
        .name span {
            position: absolute;
            display: block;
            left: 0px;
            top: 0px;
            width: 100px;
            height: 30px;
            line-height: 30px;
            margin: 0px;
            padding: 0px 0px 0px 20px;
            font-size: 16px;
        }
        .name input {
            position: absolute;
            display: block;
            left: 80px;
            top: 0px;
            width: 200px;
            height: 30px;
            line-height: 30px;
            border-radius: 5px;
            border: 1px solid black;
            outline: medium;
            padding: 0px 0px 0px 10px;
            font-size: 16px;
        }
        #sendMsg {
            position: absolute;
            width: 70%;
            height: 30px;
            border: 1px solid black;
            left: 0px;
            bottom: 5px;
            border-radius: 5px;
            padding: 0px 0px 0px 10px;
            margin: 0px 0px 0px 20px;
            font-size: 16px;
        }
        ul {
            height: 500px;
            margin: 10px 0px 0px 0px;
            overflow-Y: scroll;
        }
        li {
            list-style: none;
            margin: 10px 0px 0px 20px;
        }
        button {
            position: absolute;
            width: 10%;
            height: 30px;
            border: 1px solid black;
            right: 30px;
            bottom: 5px;
            border-radius: 5px;
            font-size: 14px;
        }
    </style>
</head>
<body>

    <div id="chat">
        <div class="name">
            <span>姓名：</span>
            <input type="text" value="" v-model="name" placeholder="请输入用户名">
        </div>
        <ul>
            <li v-for="(msg) in msgList">
                <div v-bind:class="{red: msg.name == name, blue: msg.name != name}">{{msg.name}}: <span>{{msg.msg}}</span></div>
            </li>
        </ul>
        <input type="text" value="" v-model="sendText" id="sendMsg" placeholder="请输入内容，按回车键入"> <button v-on:click="sendMsg">发送</button>
    </div>

    <script type="module">
        import Due from "./core/index.js";
        let chat = new Due({
            el: "chat",
            data: {
                name: "",
                msgList: [],
                sendText: "",
                kkk: "blue"
            },
            methods: {
                sendMsg: function () {
                    axios({
                        method: "get",
                        url: "https://developer.duyiedu.com/edu/groupChat/sendMsg?name=" + this.name + "&msg=" + this.sendText
                    }).then(function (resp) {
                        console.log("发送成功");
                    }).catch(function () {
                        console.log("发送失败");
                    });
                    this.sendText = "";
                }
            },
            created: function () {
                setInterval(function () {
                    axios({
                        method: "get",
                        url: "https://developer.duyiedu.com/edu/groupChat/getMsgList"
                    }).then(function (resp) {
                        chat.msgList = resp.data;
                        var ul = document.getElementsByTagName("ul")[0];
                        ul.scrollTop = ul.scrollHeight;
                    }).catch(function (event) {
                        console.log(event);
                    });
                }, 1000);
            }
        });
    </script>
</body>
</html>
```

## 技术图示

![big.jpg](../../assets/img/a3dcc15bed76.jpg.jpg)

*big.jpg*

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~cf0b1a63.md)

---

⬅️ 上一篇：[属性解析-双向数据绑定](12-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-%E5%8F%8C%E5%90%91%E6%95%B0%E6%8D%AE%E7%BB%91%E5%AE%9A.md) ｜ 下一篇：[属性解析-修改数组后自动渲染_batch](14-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-%E4%BF%AE%E6%94%B9%E6%95%B0%E7%BB%84%E5%90%8E%E8%87%AA%E5%8A%A8%E6%B8%B2%E6%9F%93_batch.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
