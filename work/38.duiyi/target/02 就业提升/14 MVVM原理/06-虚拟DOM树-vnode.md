# 虚拟DOM树-vnode
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 14 分钟 ｜ **篇目**：1311 / 2037

**导语**：手写 MVVM 渲染前奏——**VNode 虚拟节点类**：与真实 DOM 一一对应的树形结构设计（children/parent/environment 等字段逐一定义）。

## 本篇路线

- 为什么需要虚拟 DOM 树
- VNode 必备字段
- 预留字段思想
- environment 环境变量
- mount 挂载入口

## 正文

### 一、为什么需要虚拟 DOM 树

data 已被代理并装配到 `vm._data` 与 vm 自身——但 Vue 对象要与 HTML 关联时，必须先**分析出页面里有哪些节点、节点间什么关系**，才能判断哪些节点带模板、需要渲染。这个用 JS 节点模拟出来的树形结构，就是**虚拟 DOM 树**（MVVM 框架标配）。

它与真实 DOM **一一对应**：body → div → div/span……是树形结构。与二叉树不同——每个节点的子节点**数量不确定**，所以用 **children 数组**记录。

### 二、VNode 必备字段

```javascript
export default class VNode {
  constructor(tag, element, children, text, data, parent, nodeType, environment, instructions, template) {
    this.tag = tag;                 // 标签类型：DIV/SPAN/INPUT；文本节点是 "#text"（大写）
    this.element = element;         // 对应的真实 DOM 节点
    this.children = children;       // 子节点数组（树形结构必备）
    this.text = text;               // 文本——只有文本节点才有！
    this.parent = parent;           // 父节点（双向指，开发方便）
    this.nodeType = nodeType;       // 节点类型：标签/注释/……
  }
}
```

**text 的归属**：`<span>abc</span>` 里 "abc" 不是 span 的 text，而是 span 的**子节点**（一个 #text 节点）——span 自己没有文本。另外页面里的换行符也占字符，也是一个文本节点。

### 三、预留字段思想

**data 字段暂不赋意义**——预留字段，觉得节点将来会有数据但不知道是什么。类比语言的**保留字 vs 关键字**：关键字正在用，保留字"以后可能用、现在不给你用"。产品提新需求时大量改动会麻烦，预留字段是工程习惯。同类的还有 **template**（节点涉及到的模板）、**instructions**（存放指令如 v-for）——用不到最后删掉即可。

### 四、environment 环境变量（自创技巧）

节点里访问的变量不一定来自 data：`v-for="key in list"` 里的 **key 是哪来的**？它是节点**身处环境**里的变量——生命周期里创建的变量。规则：

- 节点的环境变量**继承外层节点**的；
- 子节点可以**覆盖**外层的变量。

所以每个 VNode 都要有 **environment** 存放自己声明的变量，让所有子节点继承——后面渲染时全靠它找变量。

### 五、mount 挂载入口

```javascript
export function mount(vm, element) {
  if (vm && vm.$options && vm.$options.el) {
    vm.$rootDom = document.getElementById(vm.$options.el);   // 真实根节点
  }
  console.log("begin mount");   // 开始挂载——内部需要遍历 DOM 的算法，后续详解
}
```

一调 mount 就完成挂载：先拿到挂载点根节点，再遍历 DOM 构建虚拟树——遍历算法下一集展开。

## 本篇要点

- 虚拟 DOM 树 = **用 JS 节点模拟、与真实 DOM 一一对应的树**
- VNode 字段：**tag（#text）/ element / children / text / parent / nodeType**
- **text 只属于文本节点**；换行符也是文本节点
- **预留字段**（data/template/instructions）是工程习惯
- **environment**：节点环境变量，**继承外层、可被覆盖**
- mount：拿根节点 → 遍历建树（算法后述）

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，上一集，基本上说完了这个代理。 ，下面分析，可以用这个 proxy 这个文件里的这些代码，把的一个 date 对象，给别把传进来的 options 点 date 这个对象给代理了。 代理了之后，一共给它装载到了两个地方？
一个是这个下划线 date 里 test 下划线点儿。 下划线 date ，一个是在这里，另外一个呢是直接就给它装配到了这个 test 的这个 DUE 对象上？ ，直接给它装配到了这个 DUE 的对象上，给它装了上去。 这个呢是前文说的这个 proxy ，说的这个 proxy，然后这一集呢来说这个挂载，因为光能够这个代理这些数据还不行，当 的这个 Vue 对象也好，还是 DUE 对象也好，和实际的 HTML 这一块代码啊进行关联的时候，实际上和它进行关联的时候，必须得能先分析的出来这一块代码里面都有哪些节点，然后，节点之间的这种关系是怎么样？
## 然后，才能分析每个节点里面有没有模板，然后，又需不需要给它这个把这个模板这一块给它渲染上的这个数字，或者是这些值
所以说这一集，来说，开始渲染这一部分了，相当于，就是关于这个节点的挂载，关于这个节点的挂载。 ，一提到这个节点的挂载，必须得提到一个这个VOE里面的一个非常经典的一个东西，叫做虚拟盗墓术。 这个，其实不止VOE里面有，很多的这个MV M框架里面基本上都有。 虚拟盗墓术，虚拟盗墓术是用来干嘛的？
虚拟盗墓术，就是用来模拟标签之间关系的。 比如说，你看我这个最外层呢是一个DIV？ ，那在这个虚拟倒模树里，它就相当于是一个节点。 它会认为这个页面是形式是什么样的？
最外层啊是个body，好了，最外层呢是个body，或者是你认为HTML也行。
## 然后这个body下呢可能有几个DIV？
这个body下可能有几个DIV，然后呢这个某一个DIV下，比如说挂载到某一个这个DIV下，这是要挂载的这个点，我给它换个色。 ，挂载到这个点下，这个div下，可能又有div，可能有span什么的。 会发现这是一个什么样的结构？ 这是一个树形结构？
这是一个树形结构。 我把上面这个移的远一点，这是一个树形结构。 这个body呢有三个叉，然后那中间这个div呢又有两个叉，这是一个树形结构。 所以，这个node节点也是。
要用的 node 节点来模拟出来一个树形结构，和这个倒母节点上是一一对应的，和这个倒母节点是一一对应的。 ，然后一提到这个用节点来模拟这个树形结构，就必须得有两个值？ ，就是这个节点里面，所谓的 v node ，管的这个 v 叫窝头？ 这个虚拟的 node ，虚拟的节点，那它要么想模拟一棵树形结构，模拟一个树形结构，它必须得有什么样的？
我看看这个格式怎么调？ 它必须得有什么样的一个参数，或者是它必须得有什么样的前提？ 你看，这个包的，作为一个根节点？ 它会有很多个子节点？
这一层的DIV都是它的直属子节点？ 都是它的直属的子节点。 但是会有多少个？ 不一定？
所以，这棵树和二叉树不太一样。 二叉树，只有两个叉，这个它的叉呢是固定的，你所以你就声明好了，一个左一个右就得了。 但是这棵树不一定，一个节点下可能有多个节点，多个子节点，它这个节点下也有可能没有子节点？ 这是不一定的？
它可能有多个子节点，也有可能只没有子节点，所以说它有没有子节点，无法确定。 所以说它的子节点一般会有一个东西叫做 children。 会用一个叫做“丘准”的东西，这个“丘准”呢是一个数组，这个“丘准”呢是一个数组，必须得有这个东西，这个用来记录着我有哪些子节点的，我有哪些子节点的。 那提到这个虚拟盗墓树了，那就先来创建一个，先来创建一个，在 call 下，来创建一个路径吧，叫 v down ，然后，来创建一个文件叫做 v node v node。
可以先来想象一下，先来想象一下，这个 V Node 到底需要哪一些属性？ V Node 需要哪些属性？ 直接导出 export default class V Node？ 直接导出这个类，然后 constructor tag tag 是什么？
是的类型，标签类型。 ，如果是 DIV 是啥？ DIV 就是这个？ 如果是 span ？
就是这个？ ，如果你要是经常看这个打印的这个内容的话，你会发现它这个 tag 打出来的都是大写字母，都是大写字母。 如果是 input 的，那就是这个？ ，如果是个文本节点的，咱来先来看一下，看一下这个就这一块代码，你说有几个节点？
咱来查一下，这样一个？ 外面这个 id ，这个 text 的是一个？ ，然后你看，从这儿。 到这儿，是不是一个节点？
也是？ 这是不是一个文本节点？ 这是不是一个文本节点？
## 然后，这是一个 br 这么一个节点？
## 然后从这儿到这儿，是不是也是一个节点？
虽然我这块只有一个换行，但是，它也占了一个字符。 虽然我这块只有一个换行，但是它也占了一个字符。 这个，是不是也是一个文本节点？
## 然后，是这个 span 标签啊
这个 span 标签之下还有一个文本节点。
## 然后你看，这个 span 标签儿到这个 div 之间还有个文本节点，所以说这个文本节点一共是有很多个的啊
当提到了这种文本节点的时候，这种文本节点的时候，它的 tag 是什么？ 它的 tag 是什么？ 就是文本节点的时候，它的 tag 是井号 text ，井号 text 。 不信的话，你可以去打印一下看看，你可以去打印一下看看。
第一个参数 tag ，然后，第二个参数呢 element ，要记录一下，它对应的真实节点？ 既然它这个虚拟盗墓树是和真实的盗墓是一一对应的，那么每一个节点就得有它对应的真实节点？ ，这个 element 呢就是对应的真实节点。
## 然后下一个，就是既然是树形结构，就得有树形结构必然得有的一个字段，叫做 children 啊
就是当前节点下的子节点，子节点，当前，当前节点下的子节点，揪准。
## 然后 text text 啥？
如果是文本节点的话，它这里面得有文本的？ ，当前虚拟节点中的文本。 ，用来存字儿的？ 那你这个节点如果是这个 span，那它有文本节点吗？
我说，有的人说有，这不里面就是它的文本节点吗？ 不是，这个里面的这个东西是它的子节点。 这个文本节点是在 span 内部的一个节点，所以是它的子节点。 对于 span 来说，它没有文本。
对于 span 来说，它没有文本。 text text 之后，说的是 date 。 date呢是一个认为它是 v node date ，但是呢现在暂时保留，暂时保留，暂无意义，留一个这个用来存放这个节点的数据的，但是用来存放什么？ 现在可以暂时先先来不放，现在也暂时不给它设定一些意义，你以后在工作中一般呢也会声明出来一些这样的节点。
我感觉呢有用，但是，我现在可能还用不着。 这种呢就叫做这个，这种的是经常出现的。 以免什么？ 以免万一哪一天产品提了一个需求，然后，这个为了这个需求要改代码。
如果要是大量的改代码的话，这个就会很麻烦。 所以，会一般的写出来一些预留字段，预留字段，就像这个语言里面，他们也会有这个保留字和这个关键字。 关键字是啥意思？ 就是现在正在使用的这些。
保留字？ 还有一些保留字是我觉得我以后会用，所以我现在就不给你用。 这就是保留字，像这种就是一个保留字段，一个保留字段。 我觉得每一个节点会有它的数据，但是，现在可能会有什么数据？
我也不知道，所以我先写了一个这么一个data。
## 然后，这边来一个parent，parent这个呢
不用说了？ 父级节点，这个和二叉树这种树形结构，还是有点不一样的？ ，呢不能只指只找向自己的孩子，也同时找向的父级，这样的话在开发的过程中呢会方便一些，会快一些。
## 然后 node type ，node type 节点类型，你是个标签，还是个注释？
还是个什么地？ 这是 no time，先来这么些吧，好吧，先来这么些吧。
## 然后，给他们赋值，this 的 tag 等于 tag，然后 this 的 element 等于 element，this 的 children 等于 children
This text等于text. This date等于date. This parent等于parent. This node type等于node type.，然后再来写两个this event. Environment，环境，看好了，这个东西可有的玩了！ 这个东西是比较重要的。 这个东西，我是一个我自己设定的一个技巧。 这个，因为这种设置，也调研了一下，还有很多比较好理解。
就是，叫做什么？ 叫做环境变量，叫做当前节点的环境变量，当前节点的环境变量。 这什么意思？ 观察一下。
你看这个到目节点，这里面的每一个节点，我都可以直接啪这样写一个，代表的是访问的谁的属性？ 代表访问谁的属性？ 是不是访问这个 data 里的属性？ 代表它访问 data 里的属性。
但是有的时候，你看会有这种情况，比如说来个 li，来个 v-bar four，比如说这个 key in list，然后这边里面写一个。 k 点 a，看这种情况，这种情况，你说这里面这个 k 点 a 这个 key 是哪儿来的？ 这个 key 肯定不是 data 里的？ ，那如何能找到这个 key ？
这就是这个节点身处在什么环境里？ 这个节点身处在什么环境里？ 你看，我在后面再写一个，再写一个 div ，我还 v 杠缝，v 杠缝。 ，这个 DIV ，我还是维刚缝。
这维刚缝，我还是这个来个 temp in list temp 点？ 我这么写是不是也不违法？ 是不是合理的？ 那这个 temp 也是哪来的？
是不是也不是也不是 data 里的？ ，那这个每一个节点，它们其实都有自己的环境变量，也就是它们的这个生命周期里的这个变量，生命周期里的这个变量。 ，那你看，这个节点的生命周期继承谁的？ 是不是继承它的外层的？
这个 time 是对于是在哪儿创建的？ 相当于是在这个 div 里这边创建的？
## 然后，每自己的子节点，自己的所有的子节点都继承自己的变量？
当然了，他们也能怎么样？ 他们也能这个覆盖我的变量？ ，他们也可以覆盖我外层的变量。 所以说，这个每一个节点这块儿都得有一个自己的。
环境变量用来存放自己声明的，用来存放自己声明的啊变量。
## 然后，让所有的子节点去继承，让所有的子节点去继承
这个是 environment ，之后会有用到。
## 然后，下一个，this is the instruction instructions ，这个呢是用来存放指令的
用来存放指令，就比如说刚才写的这种，刚才写的这种，这其实就是一个指令？ ，这就是一个指令。
## 然后具体的这块怎么用？
之后再来说，之后来说。 这个，用处不是特别的大。 到了时候后面写到，如果用到的时候，来具体的来说。
## 然后最后一个，this的 template
这个是什么意思？ 就是当前这个节点涉及到的模板。 当前这个节节点涉及到的模板，可能用不到。 也是一个预留的，如果最后用不到，就给它删了。
如果最后用不到，就给它删了。 ，当前节点涉及到的涉及到的模板。 ，大概吧，大概先定义这么些？ ，如果不够，再加啊； 如果多了，到了时候最后再给它删掉。
这时候是定义的一个 v node，定义的一个 v node ，一个 v node 是一个虚拟节点，一个虚拟节点和一个真实节点相互对应。
## 然后接下来要干什么了？
就得来构建一个虚拟盗墓树和真实的盗墓树一一对应？ 我先把这一段先给删掉，之后再把历史的之类的给加上来。 我要构建一棵虚拟盗墓树，和这个真实的这个盗墓，一一对应。 怎么来玩？
那这个时候其实就得先得有什么，先得有挂点的节点？ 先得有挂点节点。 ，来创建一个呃mount，来创建一个mount。 这个，就是一个挂载的意思，就是一个挂载的意思。
然后这个 mount 里面，需要写一些东西？ ，必须得初始化。 ，先不说这三个，先不说这三个，先来一个初始化啊 element ，并挂载。 ，我希望的是，我在这个 mount 里面一调一个 mount 方法就能挂载了。
我希望呢是一调一个 mount 方法就能挂载了。 那这个怎么调？ 完了，先给它导出一下 export function。 mount，告诉我哪个对象，告诉我哪个 element，然后我就给它挂在。
## 然后我在这个里面是不是就只需要，如果我得先判断人家传的这个属性？
他如果不传，我给人也不能挂？ if options 且。 options. dot el. ，得有这个方法。 light root dom？
根节点，的根节点是什么？ document. dot get element by id。 把这个 options. dot el 传进去。 ，这是的真实的 dom 的根节点？
## 然后用 mount 方法来进行挂载
mount 方法进行挂载。 vm。 root down，比如说我在这边打印一下，begin mount，来看一下，它会不会这么执行？ begin mount，开始进行挂载，然后具体的挂载的过程是什么样的？
这里面需要一些算法。 ，起码你得便利盗墓节点？ 便利这个盗墓节点？ ，这里面呢就会涉及到很多的这个算法，涉及到一些这个算法，具体的算法，后续详细的来说。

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

**`frontend-node-master/frontend-node-master/4-26. 场景 - 富文本框/public/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
    <link rel="stylesheet" href="1.asfdasdf.css" />
    <style>
      .editor {
        width: 80%;
        height: 400px;
        border: 1px solid #ccc;
        margin: 0 auto;
      }
    </style>
  </head>
  <body>
    <h1>添加一本书籍</h1>
    <p>书籍名称：<input type="text" id="name" /></p>
    <div>
      书籍描述：
      <!-- 富文本框 -->
      <div id="editor"></div>
    </div>
    <p>
      <button>提交</button>
    </p>
    <script src="//unpkg.com/wangeditor/release/wangEditor.min.js"></script>
    <script>
      var E = window.wangEditor;
      var editor = new E("#editor");
      editor.customConfig.uploadImgServer = "/api/upload";
      editor.customConfig.uploadFileName = "img";
      editor.customConfig.uploadImgHooks = {
        customInsert: function (insertImg, result) {
          insertImg(result.data);
        },
      };
      editor.create();
      editor.txt.html("<p>这是默认的内容</p>");
      function $(selector) {
        return document.querySelector(selector);
      }
      async function addBook() {
        const name = $("#name").value;
        const description = editor.txt.html();
        const resp = await fetch("/api/book", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            name,
            description,
            publishDate: Date.now(),
            author: "袁进",
          }),
        }).then((resp) => resp.json());
        console.log(resp);
      }
      $("button").onclick = addBook;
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

⬅️ 上一篇：[代理Data对象-数组变化](05-%E4%BB%A3%E7%90%86Data%E5%AF%B9%E8%B1%A1-%E6%95%B0%E7%BB%84%E5%8F%98%E5%8C%96.md) ｜ 下一篇：[虚拟Dom树-建立虚拟DOM树](07-%E8%99%9A%E6%8B%9FDom%E6%A0%91-%E5%BB%BA%E7%AB%8B%E8%99%9A%E6%8B%9FDOM%E6%A0%91.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
