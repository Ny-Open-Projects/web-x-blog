# 属性解析-修改数组后自动渲染_batch
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 26 分钟 ｜ **篇目**：1319 / 2037

**导语**：MVVM 原理——**v-for 数组变化后自动渲染**：实现 rebuild（局部重建）+ 索引重建 + 虚拟节点索引，然后做一次**教科书级的排错示范**——按代码顺序逐步打印定位，最后揪出 prepareRender 里一个多写的 if。

## 本篇路线

- **rebuild(vm, template)**：**getVnodeByTemplate(template)** 找到对应虚拟节点 → **parent.elm.innerHTML 清空** → **appendChild(vnode.elm) 打回模板原型** → **constructVNode 局部重建**（只重建涉及的部分）→ **parent.children = result**
- **索引重建**：**clearMap()**（两个 Map 清空）→ **prepareRender 重建索引**——不操作节点，性能高
- **虚拟节点也要索引**：vnode.nodeType===0 时 **setVnodeToTemplate(vnode.data, vnode)**——vnode.data 里存着模板（key in list）
- **排错示范**：新增 push 不渲染 → **逐步打印**：vnode✓→parent✓→**constructVNode 没建出节点**→**根因：虚拟节点取子节点要用 parent.element.childNodes（真实的），不能用 element**；length 同理分支
- **终极根因**：prepareRender 里**只对 nodeType===1 继续**——虚拟节点 nodeType 0 被一个多余 if 挡住 → 删掉即通
- **排错方法论**：**不要盯着结果猜**——每步打印、按结果分析、一步步找

## 正文

### 一、rebuild：局部重建

前文 v-for 已能初始渲染，但修改数组后不变。修改数组的响应入口是 proxy → **rebuild(vm, template)**：**①找到虚拟节点**——render 时已把「模板→vnode」记了账，写 **getVnodeByTemplate(template)**：`return templateToVnode.get(template)`。**②打回原型**：rebuild 一定从这个虚拟节点开始——循环拿到的节点集合，`vnode[i].parent.elm.innerHTML = ""` 把 UL 下的真实子节点全清掉，**再 appendChild(vnode[i].elm) 把虚拟节点放回去**——渲染后真实节点顶掉了虚拟节点，现在**打回模板的形状**，好重新构建。**③局部重建**：`constructVNode(vnode[i].elm, vnode[i].parent)`——**不是全树重建，只重建涉及的这一小部分**，下面新的 vnode 全部重新建立；`vnode[i].parent.children = result` 把父级的 children 重设。

### 二、索引重建与虚拟节点

**重建后旧索引失效**（基于旧 DOM 结构）——写 **clearMap()**：`templateToVnode.clear(); vnodeToTemplate.clear();`，然后**重新 prepareRender 建索引**——**它不操作节点，性能很高**。**遗漏的一块**：虚拟节点（v-for 的产物，nodeType 0）在 prepareRender 里没建索引——它的 data 里存着模板（key in list），补上：**nodeType 为 0 时 setVnodeToTemplate(vnode.data, vnode)**。这样文本节点、虚拟节点、带属性标签、普通标签的索引都全了。

### 三、排错示范（本篇精华）

测试：list.push({name:"dog", age:21})——**数据进了、界面没渲染**。这种整体已复杂的代码怎么查？**按代码顺序一步一打印**：①rebuild 拿到 vnode ✓；②virtualNode[i].parent.element ✓（还是那个 UL）；③**constructVNode 之后结果不对**——UL 下只有一个空壳。打印 constructVNode 入参：vm✓、elm✓、parent✓；走到 remove 分支：**打印 parent.elm.childNodes.length 删除前后对比**；analysisInstructions 里 key in list ✓、**resultSet.length=3** ✓——**数据在、节点在，但没挂上**。给每个节点加 **number++ 全局编号**观察：最外层不变、UL 的 li 从 15 变 25——**vnode 重建成功，问题在 render**。renderNode 时**找不到模板**——**prepareRender 建索引时虚拟节点没进去**！逐段读 prepareRender：文本节点✓、虚拟节点✓……**发现它只在 nodeType 为真值标签时才往下走**——**之前多加的一个 if（nodeType===1 才继续）把虚拟节点（nodeType 0）挡住了**，删掉后全通。**方法论**：遇到问题**不要直接盯着结果猜**——中间隔一百来步谁也不知道哪步错；**每一步打印，按结果分析，一步步找**——这是工作中最常用的排错方式，遇到问题不要慌张。v-for 完毕，后续 v-model/v-on 挨个来。

## 本篇要点

- **rebuild 三步**：**innerHTML 清空 → appendChild 打回虚拟 → constructVNode 局部重建** + parent.children=result
- **索引要重建**：**clearMap + prepareRender**（不碰节点，快）；**虚拟节点用 data 建索引**
- **虚拟节点取子节点**：**parent.element.childNodes（真实的）**，不能用 element；length 同分支
- **终极坑**：**prepareRender 里多余的条件把 nodeType 0 挡住**——基于旧代码改造时最容易忽略
- **排错铁律**：**别猜，逐步打印按结果分析**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，前文，说了这个 V four？ 用 V four 的来进行了一下渲染。 能在这个页面上渲染出来这个啊 list？
但是，也说了，如果修改了这个值，修改了这个 list 里面的内容，现在是不会变化。 ，那本篇，就来讲一下，如何当修改了值了之后，能发生变化。 那首先修改了之后，要触碰的东西是啥？ 是这个 proxy？
之前呢就直接 render it 。
## 然后一个 namespace ，在这儿就传一个空串就 OK ，因为它没有当前那个 P L P ，它只要去这个呃渲染这个呃它那个 list 的这个参数就可以了啊
但是，这块有一个问题，什么问题？ 就是当这个 list 发生变化的时候，这个节点也得发生变化？ 它跟那个值改了不一样。 那个值改了不？
那个值改了的话，过去有这个位置，现在还是那个位置，它有个对应的位置，只要把对应的位置给改了就可以。 但是这个 list 的这块如果发生了一些变化的话，它很有可能会造成什么？ 很有可能会造成很多的节点重新构建。 它有可能会造成一些节点的重新构建。
所以说，这种时候，希望有一个方法就是 rebuild ，来把需要构建的节点给它重新呢给来一遍，给它重新的构建一遍，并。 get namespace. 然后现在没有这个方法。 我希望把它写在这个 mount 里，挂在这里。 mount class ，mount 里现在没有。
得重新写一个？ ，下面 export function 这个。 那来写一下这个 rebuild 方法。 来写一下这个 rebuild 方法。
有两个参数？ 一个是 VM ，一个是 template 。 其实这个时候挺好写。 ，通过来拿取到这个 template 它的这个对应的一个节点。
要拿取到这个 template 对应的一个节点，其实从这个 render 里面来找，render。 ，现在没有这些东西？ 来写两个方法。 export什么？
get v node，by template方式，传进来一个v node。 需要的是让人传进来一个v node，不是传进来一个template，by template。 根据这个template，来找到这个v node。 直接 return，啥？
Template to we know的？ 点 get template。 把这个方法导出去，导到这个 mount 这里来 render，看看有没有 render 的点。 这儿，在这放一个这个方法。
## 首先，先把这个对应的虚拟节点给它找到啊
先把这个对应的虚拟节点给它找到。 ，let一个什么来着？ 要找一个虚拟节点，virtual，virtual，node，virtual node吧。 ，因为 get v node by template。
它既然要 rebuild ，它一定要告诉我从哪个节点开始 rebuild 起。 这个 rebuild 一定是从哪个节点 rebuild？ 一定是从这个虚拟的这个节点开始 rebuild ，从虚拟的这个节点开始 rebuild 。 到了时候在这个啊 render 的时候， render 的时候会在这块记录一下。
它如果是虚拟的，也可以也会给它记一笔。 从这边，给它拿出来一个虚拟的这个节点，然后，let i 等于零，i 小于 virtual node 点 lens，来加加。
## 然后，拿出来的东西都是一个数组？
都是一个集合。
## 然后，把这个 virtual node i
点 parent，为啥点 parent？ 拿出来的是一个啥？ 是一个虚拟的这个节点？ 这节点什么都没有？
得找它的 parent ，得找这个 UL 。 它的 parent 点 e l m 的 inner html，先给它清空。 把这个 UL 下的 inner html 都给清空，就相当于把这三个节点给它干掉，把这三个节点给它干掉。 干掉了之后，然后，把这个虚拟节点再给放上。
的 append the virtual node id l。 有说：“，你这为什么把这个我这个虚拟的节点给放回去？ ”你看。 最开始的时候是不是就是 UL 和那个虚拟节点？
只不过我一旦给它编译了之后，一旦给它渲染之后，这个节点就变成个虚拟的了。 下面出来了三个真实的？ 我现在要做的什么？ 把它打回原型，打回成这种模板的这种形状，打回原型，打回成模板的这个形状，然后，然后重新的进行构建。
Mount ，打回到模板的这种形状，然后 Light Result。 这个时候把原有的里啊都删了，把虚拟节点添上去，是不是就跟原先的一样了？ 是不是就跟原先的一样了？
## 然后我再调用 construct node，知道吗？
我再重新构建一遍，就相当于我在构建虚拟倒模树，从这个节点开始再重新构建？ 我不会全局全都重新构建，我只把它影响到的这一小部分重新构建，我只把这一小部分给重新构建。 virtual node。 i.点e l m. virtual node. i.点pair子，把这个它的负极传进去，把这个虚拟节点的负极传去，把这个虚拟的这个节点这个对应的这个dom传进去，然后让它重新的构建一遍，这样的话，它下面这些v node也好和node也好就重新的建立了。
刚才的那一小部分就不要了。 它这个这种做法，现在这种写法不用把整体的道全都重新构建，只把这一小个的局部，哪一个局部？ 就把这个例子的涉及到的这一小个局部给它构建一遍。 其他的地方，不用构建。
## 然后，word node i，第二，parent，第二，children
点 parent 点 children 等于 result。 ，把它这个负极的这个 children 再给重新的设置一遍。
## 然后，你看，这面修改了之后， render 这面还能渲染吗？
render 这面现在有问题了？ 为啥？ 它之前做的这些索引有一些不准确了？ 之前的这个索引呢是基于之前的这个倒母结构的。
现在这个呢有点不好用了，所以呢要做一个事情，export方式。 之前的是之前的索引呢是基于之前的这个倒母结构的。 现在要重新的再构建一遍索引，把之前的这个索引给它抛弃掉，clear map。 来写一下clear map，其实很简单。
Time to v node dot clear,，然后 v node to time dot clear。 在这里面 clear 里面，这里边，把这块来进行一下 clear，然后呢重新建立一遍索引，重新建一遍索引，看好了，重新建索引可不是可不会操作节点，这块的性能是很高的。 我说你重新建索引是不是这个不太好？ 这块的性能是不会很低的，因为我这块不会动到啊这块 prepare render 这块不会动到节点，这块不会动到节点。
## 然后就是 proxy ，当我这个 proxy 发生变化的时候，我就 rebuild 一下，然后呢重新的渲染一下啊 rebuild 一下重新渲染一下
## 然后，我在这儿看一下这个，来看一下这个 render prepare 这块，找一下 prepare renderer
Prepare runner.，我看一下这块有没有问题？ 咱来重新的来读一下这个 prepare runner 。 我刚才感觉好像有点问题？ 对，有点问题。
三的时候会解决，能处理； 一的时候也能处理。
## 然后还有一种情况就是刚才说的虚拟节点的时候，如果是虚拟节点的时候，vnode 点 node type 啊
如果是虚拟节点的时候怎么办？ 虚拟节点是不是也得构建？ 因为就像刚才说的，这边一修改，这边一修改，我就得知道哪个东西变了？ ，list 对应的它都是虚拟节点，list 它对应的都是虚拟节点。
如果是 vfor 这种，vfor 这种它对应的都是虚拟节点，它也得有相应的值？ 这个值只要一变了，这整个虚拟节点就得重新渲染。 ，所以说，这个虚拟节点这块之前没有写这块？ 我现在来写一下 set time from node ，v node node 点 data ？
v node 点 data 用上了这个值？ 还记得这个 v node 点 data 在内存这块，看到吗？ 这是 data 这个区域，我把这个对象这个模板存起来了。 就是那个 list？
Key in list，我把这块取出来放在这儿了。 这个值就是 date ，这个值就是 date。 也就是说，当需要重新渲染的时候，把这个 date 用上，然后 v node ，给它做两个索引，set v node to template v node 的 date v node 。 这样的话，这种就比较全了？
文本节点的，虚拟节点的，带属性标签的。
## 然后是普通标签的，下面分析，刷新一下，没有什么问题？
Test 的 list？ 之前只有两个点 push ，新增一个，取个名叫 dog 小狗，然后它的年龄是二十一，有点问题了？ ，新增一个是没有什么问题的？ 新增一个。
确实新增了，但是，它好像没有进行渲染。 新增一个是新增了，但是好像没有进行渲染。 那下面分析是哪有问题？ ，这种查错的这种时候就比较麻烦了，因为现在这个整体已经比较复杂了，这个整体的结构已经开始复杂起来了。
所以现在，下面分析，我看看从哪来开始想。 新增一个没问题了，代表的是。 Rebuild这块整个都没有问题了？ Rebuild已经创建出来一个新的了。
那其实就是 render data 这块可能有问题了？ Render data 在获取的时候，有没有能够从这个里面拿出来相应的 node？ 下面分析它的 v node 现在？ ， v node 这块有个 UL？
在这个 UL 里。
## 然后这个 UL 下呢是一个 LI，这个 LI 呢 Node Type 为零，是个虚拟节点
## 然后这个 LI 下，这个 LI 下只有一个 Text
这个 LI 的 Instruction ，这个 LI 下只有一个这个，证明什么？ 证明这个虚拟的 DOM 建立的有问题？ 看一下，现在这个虚拟道嘛这块建立的有问题。 我看一下，这个 l i u l 是这个没有问题了。
## 然后 l i l l 我移到这个 l i 上没有，那也就是说 mount 的这个 rebuild 这一块有问题
Mount the rebuild. This part has a problem. Ah, that we in rebuild的时候，先 get the template vnode. Ah, 此处看一下这个 vnode拿没拿到？ Virtual node. This is the virtual node, is it? 拿到了？ ，这个时候 virtual node 是拿到了。
## 然后，循环它，循环它，它可能这个属性只有一个？
属性只有一个，所以呢就只有这一圈。 virtual node i 的 parent 点 element ，把它的父级 inner HTML 为空，让它父级的 inner HTML 为空，然后把当前。 这个给它添加进去，把当前的这个给它添加进去，Word Note I 的 element？ 把这个虚拟的这个 DOM 给它添加进去。
那下面分析这个 Word DOM 的 I 有没有问题？ 这个应该不是什么问题？ 当年当时就直接存下来的，当时直接存下来。
## 然后？
重新建立这个节点，vm virtual node add element virtual node add parent。 重新建立节点了之后，这块应该给我返回的是一个v node？ ，v node。
## 然后，这个v node呢应该是一个虚拟节点？
应该是个虚拟道。 这应该是一个新的虚拟道，是一个新的虚拟道。
## 然后
Clear麦克，我看一下这个新的讯道？ 这个是新的讯道，这个和上面这个。 内容是一样的，但是他俩这个对象已经是两个完全的对象了，应该是两个完全不同的对象。
## 然后，克列尔的这一块，克列尔的这一块，克列尔的这一块，克列尔的这一块了之后，来 prepare 啊 reader 啊 prepare reader，然后
构建完了，然后就构建完了。 看似这块逻辑没有什么，呦，我把什么给删了？ 看似这块的逻辑没有什么问题。 Proxy这，Rebuild，Rebuild一个VM重新构建？
重新构建了之后，Render Date，先构建节点，重新构建这个下面的节点，然后呢再。 Render date，那现在这样，不 render date，就看重构了之后节点一不一样，节点正不正确？ 现在不 render date，test 点啥来着下划线 v node，看一下，重构了之后 UL 下只有一个节点。 这是不行的？
这肯定是不行的！ ，这个下面相当于是没有渲染上去，没有渲染上去，相当于是我这一块做了，我这一块是真实的做了。
## 然后，这个 construct node ，construct v node 这一块，相当于没做，construct v node 这一块相当于没做
那确实传进来了一个 element。 确实传进来了，应该真的是。 这个 parent 这块没错吧？ parent 它还是它那个 URL？
父级的节点，看一下， parent 这儿哪儿？ 这？ ， word model add parent ，这是它的父级节点。 来把这个打印。
Virtual node I 的 parent ，来看一下这个 parent？ 这是它的 I？ 是不是它这个父级节点有问题？ 是这个对象？
等号后面的这个，肯定是哪块手残的时候那什么了？ 手一残就忘写一个，经常这样。 我重新下载一个。 ，这个？
这个是这个 we node，这个 UL，这个 UL 现在是没有问题的，这个 UL 是没有问题的，这个就是它的负极接点，这就是它的负极接点，负极接点也没有问题。 那 constructor node 了之后，为什么会有问题？ Construct node了之后，要做的是往这个 virtual node I 的 parent 上的 children，这是一个新的虚拟节点，这是一个新的虚拟节点。 那让这个父级的 children 是这个新的虚拟节点？
这个 result 是新的虚拟节点。 我让他的复极的 children 这玩意儿不会拼错了吧？ 他复极的 children，是 result，他让他的复极的 children 是 result，这样的话，再去。 变异的时候，再去渲染的时候，应该就不会有错了吧？
关键是这个最后拿到的这个 result 下面带没带新的虚拟点？ 好像拿到这个新的 result 下面 result 点儿，求准点 lines ？ 我输入一下它的孩子的这个数量。 ，输入一下他这个孩子的数量，一个？
就是说我这个 construct nodes 的时候就没有创建出来新的节点？ 我在这个时候就没有创建出来新的节点。 我看一下，我打印一下这个 element，是不是我哪块肯定是之前有哪个值没有赋值赋到位？ virtual node i 点 erm，v four，这些都有？
那在这里面来看一下，它到底是哪没走？ 它会进到这里来，然后，它会被传到这里去。 vm elm parent，我打印一下这行，修改。 那是啥来着？
VM VU DUE的对象，Element这个和这个，主要的是看的是这个。
## 然后，然后？
## 然后标签为一啊
## 然后看看它能不能再重新的走到
这个微缝里来，能不能重新的走到这个微缝里来？ ，看一下这个微缝最后接收没接收到？ 看solo点log，elm，parent，instructions，这么三个东西走进来了？ VM是这个没有问题，这个的UL还是这个UL没有问题，然后这个instructions也没有问题。
## 然后有了这些了东西了之后，的负极节点能不能锐目掉这个ELM？
那现在这个负极节点里面都有啥？ 负极节点里面。 remove掉这个 ELM ，remove掉这个刚才的这个节点。 下面分析这个怎么弄，怎么弄？
要让负极的节点 remove掉这个 ELM，怎么办？ 就是看 remove了之后有没有行不行？ 在这个之前再打印。 这三个没有问题，那在这会儿打印。
这就是一步的来查找。 所以遇到这种问题，不要着急，不要觉得不好查什么的，就是按照代码的顺序一步来。 那它既然要 remove 掉这个 EML ，那首先要看这个里面现在都有啥？ 打印 parent 点 ELM 点 Child Nose 点 Lens。
点儿 node child nodes， child nodes 点单词，然后删除了之后，点儿 log param 点 e l m 点 child nodes 点单词，看一下这个，之前下面一个没有，现在是。 两个了是吗？ 现在是两个，然后它添加了一个空的文本，一零一变成现在这样。 看着没有什么大的问题，看着没有什么大的问题。
## 然后，就是这里，然后要掉进这里来了，掉进这个 analysis instructions analysis instructions ，掉进这里了之后，在这里面就要创建节点了？
来创建节点了，那还是这里面打印了一个 log ，下面分析有没有。 Key in list,没有问题？ ，key in list的都没有问题。
## 然后在这块儿创建节点？
我直接打印一下最后，result set的length。 直接打印这个result set，不。 在这块儿还是有三个节点的？ 一个节点、两个节点、三个节点？
还是有三个节点。
## 然后，有三个节点，然后呢就扔出去了？
扔出去了。 有三个节点，就不管它了。
## 然后在这儿，result set，result回去，这个不用管啊
下面生成了节点了。
## 然后 return word node，回到这儿啊
## 然后，这里面这个 word node 是有值的了，这个 word node 是有值的啊
看一下它是不是有值？ 你搜了点 log， we note，其实就是一步的去打印这个结果。 ，是它的值。 ！
怎么打印了两遍？ ，它下面还有个子类子节点？ 这个时候，它是有值的了，但是它这个时候下面的这个 node 呢是。 我知道了，这块，确实还少了点东西。
当上面这块有值的时候，当上面这块有值的时候，我下面是不是这一块就得变了？ 刚才取的什么 element 的取的都是，要看什么 v node 的 node type 是否为零。 ，看它是不是虚拟节点？ 如果它是虚拟节点的话，如果它不是虚拟节点的话，之前那个方法没有问题。
如果是虚拟节点的话，vnode 点 parent 点 element 点 child node ，要用这个 child node，看它是不是虚拟节点？ 是虚拟节点的话，得用这种方式。 拿到它负极的 element 的持有的 nose ，得拿真实的物理上的，不能拿这个虚假的了，不能拿这个当前这个 element ，这块是有一点不一样的。 这样的话，这个 nose 这一块也能，这块的话我能拿得到了吧？
我看一下，啊 lens ，然后，它也不能用这个的 lens 了？ ，它也不能用这个的 lens。 那得设定，let一个length，还得看它是否为零，还得看它是否为虚拟节点。 如果是虚拟节点的话，v node点parent点elm点child nodes的length，否则的话，就是这个的length。
否则的话就是这个点案子。
## 然后，这样啊就可以返回了
来试一试。 怎么来，连这个最基本的这个都没有了吗？ 此处看一下。 这个chill的nodes，来看一下这个chill子。
当它是虚拟节点的时候，当它是虚拟节点的时候，使用它父级的节点下的chill的nodes。 在这儿先打印一下。 来打印一下，在这儿试一下，看看在这儿打印行不行？ 不行，得是它得是为零的情况下？
加个判断条件。 ，给它加一个判断条件，判断它这个 load 为零的时候，判断它这个为零的时候，看一下能不能打印的出来。 此处刷新一下，好，看一下，这种情况下。 能打印出来什么？
看一下这三个 node 没有问题。
## 然后，那就把这块删掉吧
这块没有问题。 ，然后找这个问题，在这儿，在这个 render 这个里面，不是 render 里面， we know 的这里面，加一个东西。 ，之前打了一行那个 number 一，没有用。
## 然后，把这个呃，反正就是
全局，这是一个全局的变量，一个公共的一个变量。
## 然后，在这块，this.number 等于 number 加加啊
这样的话，给每一个节点一个标识。 给每一个节点一个标识，然后，下面分析这每一个节点到底最后都变没变。 其实最主要的就是看一下那个虚拟节点变没变。 test 点 node v node。
最开始的时候，这个虚拟节点找到这个 UL， UL LI，这个 LI 是虚拟节点？ UL 下的这个 LI 是虚拟节点？ 这个 node type 为零，它的 number 呢为十五，它的 number 呢为十五。
## 然后给它添加一个 list 点 push dog b 二十一
## 然后这回改了东西了之后，改了东西了之后，再来看一下这个太子的点儿 v node ，再来看一下这个 number ，像这个最外层的这个它是肯定不会变的？
最外层这个 number 为一？ 发现最外层的这个节点根本就没有变化？
## 然后，这个内层啊 ul ，这里面只有一个 li 了？
node type 为零，它的 number 已经从十五变成二十五了？ ，这里面这个节点值就已经变了。 那这么看的话，这个 v node 的呢这块是完全没有问题的。 v node 这块应该是完全没有问题的。
那 v node 如果没有问题的话，那就看一下 render 。 render 在是哪儿调的？ 是这个 proxy 这块调的。 调这个 render date 了之后，调 render date 了之后到这个 render 里，这儿？
## 然后它拿出来一个值，然后 no type 为三
那Type V三的时候，就打印？ 但是刚才这种，你看，它下面的这三个节点它居然都有，这下面这三个节点它居然都有，有节点但是没渲染进去。 那看一下这个节点上的环境变量，看一下这个 environment 是 K 点 A？ 环境变量也没有错。
那其实它就有可能是没走下去，没走下去。 那 render node 的时候，如果没走下去。 会是因为什么？ Render Node 没走下去。
Render 这块儿可能这块儿应该是没有什么问题，那就只有一种可能，就是 Render Node 的时候找不到这个模板。 来试一下，看一下是不是找不到这个模板。 星空，走，果然？ ，找不到这个模板，找不到这个模板就证明在 prepare 的时候有问题？
建立索引的时候就没有建立进去。 看看这 prepare render，文本节点的时候搜，然后是虚拟节点的时候就给它也能建立，然后 retrieve ，这也没啥问题。 这儿？ 这块儿它只有是。
真的标签的时候才会往下走？ 它只有唯一标签为这个 type 唯一的时候才会往下走。 但是虚拟节点它的 type 不为零，它不往下走了。 这是之前写的，一个地方居然写出坑了！
把这块给删掉。 它之所以没有往下走，是因为它刚才标签弄的 type 不唯一的时候才会往下走。 弄的 type 为其他的值的时候，它不往下走了。 这可不行！
那这样的话应该就没有问题了？ 你看看，这是不是就删下去了？ 不是，这是不是就填进去了？ 这就是list，这块是之前多加了个if，多加了个if。
这种呢都是基于之前代码写，所以它这块写起来可能有一些地方就忽略了之前那些东西了。 但是不用着急，这种排错，一记住。 不要直接看了这个结果了之后就开始猜，猜是猜不出来的。 就像刚才这样，一步的去打印，一步的去打印，每一步的时候去打印，然后根据这个结果来分析一下它这块有没有问题。
根据这个结果来分析一下这块有没有问题，然后一步的找？
## 最后找到了这，是这样一步的找，是一个就是正常的你在工作中一个最常用的一种排错的这种方式啊
所以一个。 一定！ 遇到问题了之后不要慌张！ 不要就只盯着这种结果，然后就在这块想。
你想想，有的一问，我这块为什么不对？ 一打印这个结果，那中间隔着一百来步，那哪一步出错了谁都不知道？ 所以不要着急，每一步自己一步的去打印，然后去分析这个结果？ 时间长了就好了，时间长了就好了。
好了啊，那这个呢就是这个 V four 的添加，前文说了这个 V four 的这个。 ，初始化的一个展现，但是说了这个修改数组了之后它不变。 本篇就说了这个的添加，然后呢它还有很多的这个命令，比如说什么 vand 的呀啊 v on ，然后之后啊挨个来写。 那本篇就先到这里。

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

**`frontend-mvvm-master/frontend-mvvm-master/core/vdom/vnode.js`**

```javascript

export default class VNode {
    constructor(tag,//标签类型
                elm,//对应的真实节点
                children,//当前虚拟节点的子节点
                text,//当前虚拟节点中的文本
                data,//VNodeData类型的
                parent,//父级VNode节点
                nodeType,//节点类型
                key,
    ) {
        this.tag = tag;
        this.elm = elm;
        this.children = children;
        this.text = text;
        this.data = data;
        this.parent = parent;
        this.nodeType = nodeType;
        this.key = key;
        this.env = {};
        this.instructions = null;
        this.template = [];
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

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~81432369.md)

---

⬅️ 上一篇：[属性解析-v-for](13-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-for.md) ｜ 下一篇：[属性解析-v-bind](15-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-bind.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
