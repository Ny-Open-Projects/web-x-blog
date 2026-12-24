# 代理Data对象-基本方式
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 13 分钟 ｜ **篇目**：1308 / 2037

**导语**：手写 MVVM 数据代理第一课——**defineProperty 代理 data**：捕获「哪个属性被改了」。递归是必备算法。

## 本篇路线

- 需求与方案：defineProperty
- constructProxy 三参数
- 类型分流：只收对象和数组
- 代理原理回顾
- 遍历造 get/set

## 正文

### 一、需求与方案

要实现「data 变 → 页面变」，必须先**捕获哪个属性被修改**——JS 没有任何原生事件能监听对象属性修改 → 用 **Object.defineProperty 代理**（Vue 同款方案）。

### 二、constructProxy 三参数

```javascript
export function constructProxy(vm, obj, namespace) {
  // vm:        Due 对象（谁的数据）
  // obj:       要代理的对象
  // namespace: 命名空间（先埋伏笔，后面讲）
}
// init 里调用：
vm._data = constructProxy(vm, options.data, "");   // 根级命名空间为空串
```

### 三、类型分流

**只能代理对象或数组**——string/number 代理无意义：

```javascript
if (obj instanceof Array) { /* 数组代理（后续） */ }
else if (obj instanceof Object) { /* 对象代理 */ }
else { throw new Error("只接收对象和数组"); }
```

**算法提醒**：这里大量用递归（Vue 源码同样）——算法薄弱先补。

### 四、代理原理回顾

data = {a:1, b:2} 被代理后生成新对象 proxyObj：**自己没有 a/b 属性**，但有 **getA/setA/getB/setB**——get 时返回原值、set 时改原值**并干点别的事**（监听到修改！）。这就是代理模式的必然结构。

### 五、遍历造 get/set

```javascript
function constructObjectProxy(vm, obj, namespace) {
  const proxyObj = {};                     // 最后 return 的代理对象
  for (let prop in obj) {                  // 遍历每个属性
    Object.defineProperty(proxyObj, prop, {
      get() { /* 返回 obj[prop] */ },
      set(value) { /* 修改 obj[prop] + 触发监听 */ },
    });
  }
  return proxyObj;
}
```

**每个属性造一对 get/set 放进新对象**——下一集实现细节。

## 本篇要点

- 属性修改无原生事件 → **defineProperty 代理捕获**
- **constructProxy(vm, obj, namespace)** 三参数；根级 namespace 空串
- **只收对象/数组**；递归必备
- 代理 = **新对象 + 每属性 get/set 对**
- 遍历 for...in 逐属性 defineProperty

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，上一集，说到了这个程序的入口？ ，然后，列了一个小小的目录。 这一集来开始来说第一个，初始化 date 。
## 首先，必须得有一些保证，要写一些这个严谨性的判断啊
options 这个对象得有？ ，然后，这个 options 里得有这个 date 这个属性？ ，如果你这个 options 里面没有 date，我初始化谁？ ，这两个东西必须得有。
## 然后呢
希望，能把这个东西给它初始化出来。 ，也之前学这个 Vue 的时候，你也知道，就像这个 Vue 啊，有一些属性，你只要改了这个属性，页面就变。 页面改了这个属性了之后，你这个，比如说我这个输入框，输入框里的值我改变了之后，我这个属性的值也变。 那这个输入框里的值改变了之后，我的属性的值变，我还能好说？
我给输入框添个事件，比如说 on change 或者是 on key down。 那你说我反过来，我这个属性值变了，我这个页面就会变。 这个属性值是怎么？ 我是怎么知道它变的？
这个属性的值我是怎么知道它变的？ 就比如说，我这块有一个对象，var了一个date，是一个叫a冒号一逗号b冒号二。 你说我忽然在后面做了一个操作，date的a等于三，是不是它就直接就执行了？ ，那我怎么知道这个 a 的这个值变了？
总不能用一个循环一直的去重复的去调用？ ，是不会去用一个循环去调用的。 用的方法，就是代理。 会用代理的方式来把这个东西给它截获出来。
你在学习这个 ES 六的时候，是不是应该已经讲过了？ 思通哥也好，还是我上课的时候也好，不知道是不是听了我上的课？ 肯定会来讲的一个功能，叫做 Define Property ，叫做这个 Define Property 。 其实 Vue ，它也是用这个东西来实现的。
Vue 的这个主要的这个代理的功能也是用这个来实现的。 所以，也建一个代理的这个 JS ，也建一个代理。
## 然后，我在这个里面呢写一个主要的一个方法吧，写一个主要的方法就是，构建一个代理
Export function, ah, construct, is it proxy? I let外界啊传过来三样东西。
## 第一个 · VM啊
我要知道给哪个对象来进行这个啊代理？ ，然后呢这个不是，这个是给哪个这个模板？ 给哪个VOE对象？ 给哪个这个或者这个DUE对象来进行代理？
## 然后呢代理的是哪个属性？
代理的是哪个属性？ ，然后？ 我先写一个这个东西，叫做 namespace。 ，这个，我先不来讲。
待会儿写的时候你就知道了。 我，先在这块儿呢写上点注释。 VM呢表示这个 DUE 对象，然后，OBJ 表示要进行代理的对象。 namespace 。
现在先这个给他一个保密，后面就会说到这个 namespace 。 我现在说，你可能也想象不到，主要是，所以说后来啊能用到它的时候，我再来来说这个 namespace 的重要性。 ，那好了，那我在外面就调用它？ 我是不是在这个 inet 这一块，我就可以来调用它了？
来设置一个 vm 的下划线 vnode。 ，这个 date 下划线 date ，要让所有的代理的属性都放在这个 date 上？
## 然后就 construct，哎呦，construct proxy ，然后，它就自动引入了啊
这是我这个编辑器的功能。 我只要调用这个方法，如果它没有引用的话，它就会自动给我引入。 但是我还得在后面添个点 js 。
## 然后，我把这三个属性给它传出去？
vm必须得传，再一个是 options 点 date，这个是我要代理的对象？ ，namespace ？ 最开始传一个空，因为它也没有什么命名空间，它是根级的？ ，它在这个对象的这个根路径下。
## 然后，来想，这个这样的一个对象，我该如何对它来进行代理？
这样的一个对象，我该如何的来对它进行代理？ 如何的对它来进行代理？ ，我这块呢会用到一些算法，用到一些算法上的一些知识，主要呢会用到一些递归，递归。 如果你去看这个 Vue 的源码的时候，你也会发现，它也有很多地方会用到了递归。
递归这个算法，其实是个不会不行的。 ，如果算法比较薄弱的，建议去补一补算法。 如果算法比较薄弱的话，建议去比较建议去这个补一补算法。 那好了，下面分析，来对一个东西来进行代理。
## 首先，我要知道这个东西是个什么类型？
我得知道这个东西是一个什么类型？ ，首先，我不可能对一个string来进行代理？ 我也不能对一个数字来进行代理，这样都没有意义？ 我能代理的是啥？
我代理的要么是对象，要么是数组？ 要么是对象，要么是数组，就像。 这个页面上传进来的是什么？ 是不是个对象？
这个 data 是个对象？ 有一个 content 值为 panda，有一个 description 值为 panda say hello。 所以说这块要区分一下。 我需要知道，我需要知道这个 object instance of array，判断这个对象是否为数组。
else if。 Object instance of object.，判断这个对象是否为对象。 ，再否则？ 再否则我就给它报个错就得了？
我只接收对象和数组，OK吧？ ，我只接收对象和数组。
## 然后再回过头来说一下，这个写这个类是目的是干嘛？
别有的看着就懵了，不知道要干嘛啊！ 要知道哪个属性被修改了，才能对页面上的内容进行更新。 所以。 所以，必须先能够捕获修改的这个事件，捕获这个事件。
但是，实际上这个JS的时候，你又不知道哪个事，从来没有见过哪个事件是对象里的属性修改了的？ 你见过on change on click down什么这个on click之类的？ 没有说哪个JS对象修改了之后有个事件的？ ，所以说，所以需要用代理的方式啊来实现监听属性修改。
要用代理的方式来监听属性修改，主要会用到这个 define property 。 那先来说一个简单的，如果传进来的是个对象，如果传进来的是个对象。 那我先给它 light 一个 proxy object 啊 proxy object 。 要知道一个，就是这个代理模式的这个原理是什么？
不知道当年在学这个 ES 六的时候学的怎么样？ 代理的这个原理是啥？ 是不是？ 比如说，你传入了一个数据，这个是的data。
比如说，a等于一，这个b等于二？ 比如说，这个data，a等于一，b等于二。 这样的一个对象，然后一旦给它代理了之后是怎么样？ 创建出来一个新的对象？
这个对象，管它叫做 proxy，然后，它既没有属性一 a ，也没有这个属性 b，它在，但是它有什么？ 它有 get a，然后，还有 set a，然后，有 get b，还有 set b，你调这个 proxy 的 get a 的时候。 他把他的这个a的值返回给你。 你调他的set a的时候，他把他的这个b的这个值，把这个a的这个值给修改了。
你调它get b的时候，他把这个date的这个b的值返回给你。 你调它这个set b的时候，他就修改这个date的这个b。
## 然后就能拿到调用它的这个时候的这个动作了？
你调set就是要修改，就可以来干点别的事儿了。 这是这个代理这个模式的一个。 ，必然得有了一个结构。 这是为了防止很多已经忘了，所以来回过头来再稍微说一下。
## 然后， proxy ，obj ，我希望呢调一个方法就完事儿了，来一个 construct object 吧，对象代理啊
当然了，我现在还没有这个方法，所以，我准备来创建一个。 function，把这个对象放进去，还是给它三个属性，vm obj name space，vm obj name space，三个属性。
## 然后下面分析，这个东西该怎么写？
要代理对象？ ，这个 O B 接就是即将要代理的一个对象。
## 首先，先来创建一个 let 一个 Pro CO B 接啊 O B 接，然后最后要 return 的就是这个 Pro CO B 接啊
这个就是要创建出来的这个代理对象？ 就是这个？ 传进来的这个 O B 接就代表的是这个 date？ ，然后，要给它创建代理。
要把 OBJ 里的每一个属性，我把这个 OBJ 里的每一个属性都要造出来两个方法，一个是 get 方法，一个是 set 方法。 ，放到这个新的对象里？ ，这个 a 我得在这里面有对应的 get a 和 set a ，这面有 b 我呀这面要有对应的 get b 和 set b ，所以说要便利这个 OBJ 这个对象，一个 for 循环， let 一个 prop in OBJ。 ，这样的方式，可以先输出一下。
可以看一下，来输出一下。 ？ 能够打印出来两个属性？ 一个是 content，一个是 description 。
这个就是 OBJ 里面有的两个属性？ ，然后我要对这两个属性来进行代理，我要对这两个属性来进行代理。 Object. Define property, is吧？ ，把它代理给哪个对象？
Proxy object, is吧？ 哪个属性？ Prop这个属性，然后？
## 然后？
## 然后就是一个花括号了？
给它传参数？ A attribute, is吧？ ，首先来设置一下configurable处。
## 然后刚才说了啊
要在这个里面给它创建两个方法？ 一个是 get 方法，一个是 set 方法？ 那先来了一个简单的 get，就直接 return obj 的 prop 这个属性就 OK 了？ get 方法其实没有什么可说的，主要的是 set 方法，主要是 set 方法。
当需要给它设置值的时候，是不是这个值就要发生变化了？ 值发生变化了，是不是它对应的节点也要发生相应的变化？ 值发生变化了，希望对应的节点也会发生相应的变化。 它对应的这个倒母节点？
比如说我这个里面这个值，比如说我这个 content 的这个值现在是 panda，我希望这个里面会显示的是 panda？ ，所以说重要的是这个 set 方法，要知道新传进来的这个东西是啥？ 新传进来的这个东西是啥？ 所以，来这样写，set 它是个方法，function ，它会新传进来一个 value ，新传进来一个 value，然后主要来做的事情是啥？
是把这个 ob 接的这个 p r o p ，ob 接这个对象的这个属性，这种写法应该会？ 给它赋上新的值，但是与此同时，要能够在这块做一些事情，比如说此处打印一下我修改了哪个属性。 比如说，此处打印一下我修改了哪个属性。 在这会儿来 return 一下， return 一下 proxy object。
看一下这个 test 点 date。 这个时候，这个 date 里面就会有两个参数了？ 一个是 content，我一点，这是调用了一下 get 方法？ 这个 description 我一点它调了一下 get 方法？
我也可以修改？ test 下的 data 下的 content 之前是 panda？ 我要给它改成 monkey？ 我按回车，它就会打印一下这个字段？
打印一下这个字段名。 也就是说，如果想要操作一些事情的话，我可以在这个位置，在这个 console 点 log 这个位置，这一行这块。 加上很多的代码，让它在修改了这个属性了之后，会把这个对应的节点的值给它渲染。 但是，现在什么都不干。
现在，暂时先什么都不干。 这个，就是一个最简单的一个渲染？ 但是都知道，Vue，在使用的时候，在用Vue的时候，直接就这个，比如说这个text的是这个Vue对象，我直接就text的点content就OK了。 没有什么时候还得这个点late？
那是因为它做了一个优化？ 它不但要给这个 proxy 来设置了一个啊代理，它还往这个 VM 上面，也就是往它的这个本身方面设置了一个代理。 也来写一下：define property VM prop，configurable 出，然后，还是啊 get 不变。 ，然后？
size？ size其实也不变。 ，主要是要往两个地方来设置值？ 一个是这个啊代理这个对象上，另一个呢是这个实体本身，VM本身。
这样的话，再来刷新一下，test点content？ 就已经可以拿到这个内容了，就是 test 点 content 等于 monkey 。 我这里面的改了之后，那 test 点 data 里的 content 是不是也跟着就改了？ ，所以说这样的话，就能实现了一个基本的一个代理吧，可以实现了一个基本的代理。
## 然后？
这个之后？ 还会有很多一些特殊的情况，特殊的情况，比如说对象里面套对象，再就是比如说数组，数组这个 Vue，你把这个数组给修改了，实际上 Vue 也能监测得到的。 比如说你调 push ，调 pop 方法， Vue 是能监测得到的。 那 Vue 是如何来实现这些功能的？
后续，下一集一集的来讲。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-mvvm-master/frontend-mvvm-master/core/instance/proxy.js`**

```javascript
import {renderData} from "./render.js"
import {rebuild} from "./mount.js";
import {getValue} from "../util/ObjectUtil.js";

const arrayProto = Array.prototype // 获取Array的原型
function defArrayFunc (obj, func, namespace, vm) {
    Object.defineProperty(obj, func, {
        enumerable: true,
        configurable: true,
        value: function(...args) {
            let original = arrayProto[func];
            const result = original.apply(this, args);
            rebuild(vm, getNameSpace(namespace, ""));
            renderData(vm, getNameSpace(namespace, ""));
            return result;
        }
    });
}

function proxyArr(vm, arr, namespace) {
    let obj = {
        eleType: "Array",
        toString: function() {
            let result = "";
            for (let i = 0 ; i < arr.length ; i ++) {
                result += arr[i] + ", "
            }
            return result.substring(0, result.length - 2);
        },
        push() {},
        pop() {},
        shift() {},
        unshift() {}
    }
    defArrayFunc.call(vm, obj, 'push', namespace, vm);
    defArrayFunc.call(vm, obj, 'pop', namespace, vm);
    defArrayFunc.call(vm, obj, 'shift', namespace, vm);
    defArrayFunc.call(vm, obj, 'unshift', namespace, vm);
    arr.__proto__ = obj;
    return arr;
}

function constructObjectProxy(vm, obj, namespace) {
    let proxyObj = {};
    for (let prop in obj) {
        Object.defineProperty(proxyObj, prop, {
            configurable: true,
            set: function (value) {
                // console.log("set:" + getNameSpace(namespace, prop));
                obj[prop] = value;
                renderData(vm, getNameSpace(namespace, prop));
            },
            get() {
                return obj[prop];
            }
        });
        Object.defineProperty(vm, prop, {
            configurable: true,
            set: function (value) {
                // console.log("set:" + getNameSpace(namespace, prop));
                obj[prop] = value;
                let val = getValue(vm._data, getNameSpace(namespace, prop))
                if (val instanceof Array) {
                    rebuild(vm, getNameSpace(namespace, prop));
                    renderData(vm, getNameSpace(namespace, prop));
                } else {
                    renderData(vm, getNameSpace(namespace, prop));
                }
            },
            get() {
                return obj[prop];
            }
        });
        if (obj[prop] instanceof Object) {
            proxyObj[prop] = constructProxy(vm, obj[prop], getNameSpace(namespace, prop));
        }
    }
    return proxyObj;
}

export function constructProxy(vm, obj, namespace) {
    let proxyObj = null;
    if (obj instanceof Array) {
        proxyObj = new Array(obj.length);
        for (let i = 0 ; i < proxyObj.length ; i ++) {
            proxyObj[i] = constructProxy(vm, obj[i], namespace);
        }
        proxyObj = proxyArr(vm, obj, namespace);
    } else if (obj instanceof Object) {
        proxyObj = constructObjectProxy(vm, obj, namespace);
    } else {
        throw new Error("error");
    }
    return proxyObj;
}

function getNameSpace(nowNameSpace, nowProp) {
    if (nowNameSpace == null || nowNameSpace == "") {
        return nowProp;
    } else if (nowProp == null || nowProp == "") {
        return nowNameSpace;
    } else {
        return nowNameSpace + "." + nowProp;
    }
}
```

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

---

⬅️ 上一篇：[程序的起点](02-%E7%A8%8B%E5%BA%8F%E7%9A%84%E8%B5%B7%E7%82%B9.md) ｜ 下一篇：[代理Data对象-对象嵌套情况](04-%E4%BB%A3%E7%90%86Data%E5%AF%B9%E8%B1%A1-%E5%AF%B9%E8%B1%A1%E5%B5%8C%E5%A5%97%E6%83%85%E5%86%B5.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
