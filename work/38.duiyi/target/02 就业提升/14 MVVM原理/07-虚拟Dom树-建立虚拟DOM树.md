# 虚拟Dom树-建立虚拟DOM树
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 32 分钟 ｜ **篇目**：1312 / 2037

**导语**：MVVM 原理——**建立虚拟 DOM 树**：遍历真实 DOM（深度优先搜索），把每个节点转换成 VNode，挂出整棵树。核心认知：**文本是节点的子节点而不是标签的内容**、**Vue 模板是静态的所以递归组件要用 name**、**预备渲染=建立「模板↔VNode」索引**。

## 本篇路线

- **VNode 三要素**：tag / children / text，扩展 **data / parent / nodeType / element（真实 DOM 引用）**
- **initMount(vm, el)**：`vm._vnode = constructVNode(el, null)`——根节点 parent 为 null
- **getNodeText**：**只有 nodeType === 3（文本节点）才有 text**；元素里的文字是「文本子节点」不是它的内容
- **constructVNode = 深度优先搜索**：创建当前节点 VNode → **遍历 childNodes 递归调用自己** → children.push
- **返回两种形态**：单个 VNode 或 **VNode 数组**（v-for 一个节点炸出一坨）——数组用 **children.concat** 合并
- **预备渲染**：一个模板字段可能出现在多处 → **建立索引**（模板找 VNode / VNode 找模板），避免全树遍历

## 正文

### 一、VNode 与挂载入口

VNode 用对象描述节点：**tag（元素 nodeName，文本节点为 #text）/ children（数组）/ text / data / parent / nodeType / element（真实元素引用）**。挂载：`export function initMount(vm, el)`——`vm._vnode = constructVNode(el, null)`（**根节点是所有节点的祖宗，parent 传 null**）；同时完善 Vue 构造函数——允许先 `new Vue({...})` 再 `vm.$mount(document.getElementById("root"))`（**mount 方法补挂载**）。挂载之后要做**预备渲染**（本篇末尾引出，下一节展开）。

### 二、constructVNode：深度优先搜索

```js
function constructVNode(elm, parent) {
  let vnode = null;
  const children = [];
  const text = getNodeText(elm);
  const data = null;
  const nodeType = elm.nodeType;
  const tag = elm.nodeName;
  vnode = new VNode(tag, elm, children, text, data, parent, nodeType);
  const childNodes = vnode.element.childNodes;   // 原生 childNodes
  for (let i = 0; i < childNodes.length; i++) {
    const childNode = constructVNode(childNodes[i], vnode);  // 递归=深度优先
    if (childNode instanceof VNode) vnode.children.push(childNode);
    else vnode.children = vnode.children.concat(childNode);  // 数组形态合并
  }
  return vnode;
}
function getNodeText(elm) {
  if (elm.nodeType === 3) return elm.nodeValue;   // 只有文本节点有 text
  return "";
}
```

**两个关键认知**：**① 文本节点 vs 标签内容**——`<span>hello</span>` 里 hello 不是 span 的 text，而是 **span 的文本子节点**（span 下有个 nodeType=3 的子节点）；一个换行符也是一个节点。**② 返回值两种形态**——现在返回单个 VNode，但将来 v-for 一个节点可能创建出一坨节点（返回数组）——**提前预留**：instanceof VNode 就 push，是数组就 concat 拼进 children。

### 三、验证与预备渲染

输出 `test._vnode` 检查：根节点 data 空、element 指向整体、**parent 为 null**（根）、children 第一个是 #text、第二个 br、第三个是只有一个换行的文本节点（依然是个节点！）、span 的 children 里是它的文本——**虚拟 DOM 树雏形完成**。标签属性等还没处理，后续 render 关联时补。**下一步：预备渲染**——为什么需要？改一个字段（如 panda → monkey）时，这个字段**可能出现在树的多个地方**，总不能每次全树遍历（性能太差）——**必须建立渲染索引：通过模板找 VNode、通过 VNode 找模板**。框架底层到处是算法：这里是**树形结构的遍历建索引**。整个框架的持续就是围绕这些算法展开。

## 本篇要点

- **VNode = {tag, children, text, data, parent, nodeType, element}**；根节点 **parent=null**
- **constructVNode 递归=深度优先搜索**：遍历 childNodes、子递归结果 push/concat
- **文本是子节点不是内容**——**nodeType===3 才有 text**；换行也是节点
- **预留数组返回形态**：v-for 将炸出一坨节点，children.concat 合并
- **预备渲染 = 建双向索引**（模板↔VNode），避免数据变化时的全树遍历

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello！ 这一集来讲这个便利这个 DOM ，便利这个绑定的这个 DOM，然后，把这些 DOM 呢都把它变成一棵这个虚拟盗墓树。 那实际上就是的冒的方法呗。 那如何来做？
## 首先，写一个方法，function ，construct v node
v m e l m parents，这么三个属性，这么三个属性，用这种方法呢来进行挂载，用这种方法来进行挂载。
## 然后，来呃设定一下，来设定一下v m下划线点儿下划线v node？
这个是v m的v node？ 根节点，虚拟到的根节点等于construct v node v m e l m。 空，需要传一个 parent，这个 parent 啊 parent 啊这个父级节点。
## 然后，在最开始的时候，根节点的父级节点是没有的？
根节点是所有节点的祖宗？ ，所以它没有父节点，所以就把这个空给它传进去得了。
## 然后，在这个挂载了之后，要进行呃进行那个
预备渲染，这块儿先不写，因为 render还没有涉及到。 先把节点进行挂载，挂载完了之后再进行预备渲染。 先来一个 construct ，看这个 construct vnode 到底该怎么做？ ，为了这个文件的正式一点，为了让这个文件正式一点，来一个 export function init mount，让人传进来一个 doe 对象。
## 然后 DUE 点 prototype 点 dollar. Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why? Why? Why?
Why? Why 第二 get element by id，然后 mount this root dom。 ，这个，就是为了一个完善一点，为了完善一点，或者这块就传一个 vm。 这个，就是为了完善一点，允许可以先不传 element，e l，进行关联，就是先把这个 do e 对象创建完了之后，再用这个。
mount方法进行挂载，好了，然后回过头来，说一下这个呃construct vnode，如何把这棵虚拟盗墓树给它建立起来？ 这里面需要用到一个算法，叫做深度优先搜索？ 会发现在写框架的过程中，有很多的这个基础的东西，都是需要用到一很多的算法的？ ，深度优先搜索。
就是其中一个，有了很多就是问这些树的这些操作有没有什么意义？ 在现实生活中有什么用？ 其实它的用处非常的大，用的地方也非常的多。 只是写一些普通的业务的时候，经常用不到而已。
只是写一些普通的业务的时候用不到，但是实际上，这个东西却非常的有用？ 对，那深度优先搜索，先来写一个，来一个，let一个v node。 等于空，要创建这么一个vnode的？ ，当根节点把这个东西发进来的时候，要有一个最开始的一个vnode。
咱来先来盘点盘算一下，这个vnode都需要哪些东西？ let一个children，let一个text。 ，我看一下。 text的，这个先来吧。
写一个方法，get no text。 为什么要有一个这样的方法？ 是因为我也不确定这个节点里面有没有内容？ 我自己也不确定这个节点有没有内容。
get no text。 你说什么样的节点里面有文本？ 刚才是不是说了，只有 text 的这种节点里有文本？ 哪儿去了？
只有这种类型的节点里有文本？ 其他的标签里面，那都叫子节点，那叫文本子节点，那不是它的文本。 就像这里说的这个，就像这个标签来说，有说这个里这些内容啊是这个 span 的文本，实际上不是，这是 span 的文本子节点。 ，也就是说，这个 span 之下，还有个节点，只不过这个节点呢是文本节点而已。
这个可不是 span 的 text 。
## 然后，它实际上是一个节点，是 span 的一个子集，是 span 的一个子集
那回过头来看一下，那也就是说，只有文本节点里面才会有文本？ elm ，这是个 element，这是个实际的元素？ node type。 等于三的时候，只有这个时候呢才有文本？
return elm elm的 node value，否则 return 空串。 它如果是个文本节点，就给它返回文本内容啊； 如果它不是的话，我就给它返回一个空串。 这样的话就能保证我这个 text 一直都有值，它不会出现空的这种情况。 ，然后？
Let date 等于空，先用不着嘛。
## 然后 let node type node type ，就是这个节点的类型，我让它和元素的类型保持一致，因为之后要判断，它是节点啊还是这个那的？
要让它与元素的这个 type 保持一致。
## 然后 let 一个 tag ，让它就用元素的这个
element点儿 node name，让它用这个元素的这个节点类型。 你是 div，那 tag 就是 div。 你是 ul，它就 tag 就是 ul。 你是 span，tag 就是 span。
你是文本节点，tag 就是仅 text，这么个东西。 这是 tag 。
## 然后，就让 v node 等于 new一个 v node，第一个 tag 节点
## 第二个 · 啥来着
这个 element，然后三大要素，child children？ text date parent 看好了，parent 我怎么传？ parent 是传进来的？
我就直接往里面写就行了。
## 然后 note type ，然后还有一些属性自动初始化，还有一些属性自动初始化，不用往里传啊
这就是在这儿，来创建出来一个节点，创建出来了一个节点。 你看这个时候，这个时候这个节点，有了一些内容了，有了一个节点了。 这是只是把当前的节点传进来？
## 然后当前的元素还会有子元素？
当前的元素呢还会有子元素。 这个子元素在哪搞？ ，当前的元素还有子元素？ 这个子元素是啥？
这个子元素是不是就是这个 element 里面的？ element 里面有个这个，let 一个 child 等于 element，用 v node 吧，v node 点 element 点儿。 看好了，这个里面有个 child node ，这是个原生的，里面就有，原生的里面就有。 这个是每一个元素下的这个 node 节点，原生的下面就是每一个元素都会对应一个 node 节点？
这是这个它下面这个子的这个 node 节点。
## 然后，需要把这些子的节点都给它添加到我的这个孩子里？
我这个孩子这个 children 现在是个空的数组？ 在初始化的时候，这个 children 是个啥？ 看一下，初始化的时候这个 children 是个空的数组？ 我需要把这些子节点挨个的都给它弄进来，怎么办？
for 循环，let 一个 i 等于零，i 小于。 ，child点儿land，加加，然后让什么？ Let child child node，创建一个child node等于construct new node。 看好了，我调的是自己，调的是自己，递归？
深度优先搜索。 vnode，这就是一个深度优先搜索。 自己有多少个孩子，我就循环遍历多少遍。 自己有多少个孩子，我就循环遍历多少遍。
OK吧？ ，那这个下面，假设，有可能给返回出来多种情况，其中一种情况就是if。 child nodes instance of v node？ 给返回的就是一个 node 节点。
那就给它添加进去？ v node 点 children 点 push push，把这个获得到的这个节点给它添加进去。 Else，为什么还有个 else？ 我说你这个 construct v node 返回的不都是节点吗？
比如说下面我返回的不都是这个节点吗？ return node，实际上不一定是不一定，它有可能返回的是个节点数组。 这个是返回单一节点的时候，这种情况呢是返回节点数组的时候，可能会返回节点数组。 之所以什么时情况下会讲会说这个返回节点数组，之后讲微分的时候，它下面可能会因为一个节点创建出来一坨节点。
所以说要在这块儿要先预先的预留上这么一个东西。 点儿，children 等于 we know 的点儿 children 点 concat ，这是数组的一个方法，叫做数组的拼接。 应该都学过？ children knows ，这是把当前的这个 children 和给我返回回来的这个数组进行拼接，啪，给它拼在一块儿，然后，赋值给 children 这里面，赋值给这个 children 这里。
这样的话，就完成了一个深度优先搜索。 就完成了一个深度优先搜索。 好了，可以先看一下这个东西有没有什么逻辑上的问题。 先来创建一个节点，这是当前的节点？
## 然后，我这个当前的节点下有子节点，但是有没有子节点我自己说了不算，我得看实际的这个标签下有没有子节点啊
只要实际的标签下有子节点，我就有子节点。
## 然后最后我会有一个 vnode
下面分析，回过来刷新，报了个错。 它这块有一个这引用，vnode.js，vnode.js。 刷新了之后，来输出一下 test点儿下划线 vnode。 这个就是虚拟倒木树的根节点了？
虚拟倒木树的根节点了？ ，看好了，我这个虚拟倒木树，data为空没啥问题。 element放上去了之后是指的这个整个了？ ，env，这个env呃env还没有初始化。
## 然后那个parent为空，因为我当前是根节点，所以parent为空啊
text div time类的数组为空，text文本为空。
## 然后就是这个children，我这个下面有多少个子节点？
看一下，第一个子节点 text？ 第一个子节点是 text 是吗？ 第一个子节点从这儿到这儿？ 没啥问题？
第一个子节点是跟咱说的一样？ ，我这个这儿？ ，然后，它的这个 tag 是不是井 text 的？ 井 text 的，然后第二个子节点 br 也没啥问题？
第二个节点 br，第三个节点又是一堆文本，是从这儿到这儿的？ 它只有一个换行。 你看好了，虽然只有一个换行，但是，这个 text 的里面只有一个换行，但是，它依然是一个节点，它依然也得是一个节点。 下一个节点 span，然后看，这个 span 里面是有子节点的， span 下面有个 children，这个 children 是 span 里的内容，这个 children 是 span 里的内容，所以说这个。
再三强调，这个串儿是 span 的子节点，而不是 span 的内容的一部分。 ，有的认为这个不带标签就不是节点了，不是这样的。 节点不一定带标签。 这样的话，就基本上啊构建了一个虚拟倒木树的一个雏形。
date 去，text 点 vnode，就构建出来了一个虚拟倒木树的一个雏形。 ，然后现在有了这个虚拟盗墓术的雏形了，其实呢还不够完整。 当然了，现在还有很多东西都没有做？ 比如说这个标签上的一些属性，啊这那的？
## 然后还有一些渲染，还都没有做？
没有关系，先把这个大体的这几个块儿先给建立起来之后，通过 render 一关联就有了，通过 render 一关联就有了。 那下一步，做个什么？ 下一步，继续吧。 下一步。
先写个 render 。 下一步先写个 render，那是在哪儿写？ 刚才记着我提到过了？ ，mount 进行挂载了之后，要进行预备渲染。
为什么要进行预备渲染？ 我得把这个每一个节点里面有没有模板给它给挑出来？ ，到了时候要有一个映射关系。 到了时候有要有一个映射关系。
就比如说我改了一个字段。 ，有的时候你可以仔细想。 我改了一个这个，比如说这个 content ，我把 panda 改成 monkey 了。 你想想，我这个 content ，只可能用在一个地方吗？
不一定？ 它有可能不只用在一个地方，它可能用在很多个地方？ 如果用在很多个地方的话，那它都用在了哪儿？ 那我总不能把这个整个这个盗墓术都遍历一遍吧？
如果都遍历一遍的话，是不是性能也太差了？ 所以必须要建立索引。 建立渲染索引，所以说要在这个里面，实际上进行预备渲染的时候，就是建立渲染索引。 通过模板找 v node，通过 v node 找模板。
你会发现整个这个框架的底层它都是在围绕着各种算法。 到了时候，需要在便利。 这个树形结构了？ ，这不是二叉树了？
这就是个树形结构？ 便利树形结构建立索引，便利树形结构建立索引，这个就是进行预备渲染要做的事情。 那后续来说预备渲染。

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

## 相关资料

- [README.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%B5%84%E6%96%99_toc-component_README~49a84d01.md)
- [笔记.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%B5%84%E6%96%99_%E7%AC%94%E8%AE%B0~12599484.md)
- [README.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_README~6e7be768.md)
- [README.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_toc-component_README~4d2c97b5.md)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%B5%84%E6%96%99_toc-component_package-lock~99bba34a.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%B5%84%E6%96%99_toc-component_package~f508a696.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~9d4d93c6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~0ff95c45.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_toc-component_package-lock~c3ed486e.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.26_%E8%99%9A%E6%8B%9FDOM_1.%20%E8%99%9A%E6%8B%9FDOM%E5%92%8Crender%E5%87%BD%E6%95%B0_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_toc-component_package~b9693147.json)

---

⬅️ 上一篇：[虚拟DOM树-vnode](06-%E8%99%9A%E6%8B%9FDOM%E6%A0%91-vnode.md) ｜ 下一篇：[内容渲染-构建模板节点索引](08-%E5%86%85%E5%AE%B9%E6%B8%B2%E6%9F%93-%E6%9E%84%E5%BB%BA%E6%A8%A1%E6%9D%BF%E8%8A%82%E7%82%B9%E7%B4%A2%E5%BC%95.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
