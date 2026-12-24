# 代理Data对象-对象嵌套情况
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 6 分钟 ｜ **篇目**：1309 / 2037

**导语**：手写 MVVM 的数据代理进阶——**对象嵌套**时，仅代理外层不够，`data.obj.x` 的修改监听不到。解法：**递归代理**——属性值为对象时，对该属性继续执行代理逻辑。

## 本篇路线

- 问题：嵌套对象代理失效
- 根因：只代理了外层
- 修复：递归代理 + namespace 路径
- Vue 的 Proxy 方案对比

## 正文

### 一、问题

```javascript
var data = { content: "hello", obj: { x: 1, y: 2 } };
// 代理后：
test.content = "monkey";   // ✅ 触发 setter
test.obj.x = 3;            // ❌ 不触发 —— 嵌套对象未被代理
```

### 二、根因

defineProperty 只代理了 **data 的顶层属性**。`obj` 属性的值是一个**嵌套对象**，其内部的 x、y 并未被劫持。

### 三、修复：递归代理

在 setProperty 中检查：如果属性值**本身是对象**，对它递归调用代理函数：

```javascript
if (typeof val === "object" && val !== null) {
  proxy(vm, val, namespace + prop + ".");   // namespace 记录路径
}
```

**namespace 路径**（如 "obj."）确保深层属性能正确映射回数据源——这是路径系统设计的核心。

### 四、Vue 的 Proxy 方案

Vue3 用 **Proxy** 替代 defineProperty——Proxy 可以代理整个对象的所有操作（包括新增属性、嵌套访问），无需递归。Vue2 的 defineProperty 方案必须递归处理嵌套对象，这是 Vue3 换用 Proxy 的重要原因之一。

## 本篇要点

- defineProperty 只代理顶层 → 嵌套对象需**递归代理**
- namespace 路径记录深层属性的映射关系
- 递归调用自身处理嵌套对象/数组
- Vue3 的 Proxy 方案天然解决嵌套问题

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，上一集，上一集说了一个最基本的一个代理？ ，最基本的代理。 但是也说了，有一些特殊的情况，比如说什么对象套对象，比如说数组？
这一集就来说其中的一种，就是对象里面套对象。 比如说我再定义一个，定义一个Object，定义一个Object。 ，这个Object，我给它点属性吧，a冒号一，b冒号二。 ，别A B了，X Y吧。
A和B之后可能还会有用。 ，X一，这个，Y是二。 这是一个典型的这个Date对象，下面还要套这个对象。 如果按照上一集说的这种方式来代理，按照上一集的方式来代理，看一下，比如说我要打印Date点儿Obj点儿X等于三。
它是没有变化的？ 它不像这个 test 点 content 等于 monkey。 ，我是不是把什么东西给删了？ 怎么都不打印了？
这儿 console 点 log，我先打一行小等号吧，好吧？ ，我 content ，test content 我给它改为 monkey，它不但会把这个值改了，还会打印一行等号？ 执行了一个别的事情。 可以在这个代码的位置呢之后，来让它改变这个页面上渲染的内容。
但是，我如果修改 test 点 obj 点 x 让它等于三？ 它就不会打印这行等号？ 因为只对外面这个整个这个对象进行了代理。 没有对它其中的每一个属性都进行代理？
所以说还差了点东西。 那这个东西差在哪儿？ 其实很简单。 如果你听过我的算法课的话，就比较简单了。
当然了，现在的算法课呢都是这个之前这个下午这个直播的？ ，当你能看到这个视频的时候，基本上我就已经在开始了来录制算法的录播了。 ，所以说你在不久的将来就能看到算法的录播了。 好了，话说回来，这个东西到底该如何进行代理，才能让它能够把它的子对象也进行代理上？
希望的是不止代理外面的这个对象，下面这一层也代理上。 看好了，在这块呢是代理这个属性，在这块呢是代理这个属性。 如果这个属性它是个对象。 就是说，如果这个属性 obj 的 prop 这个东西是个对象的时候，如果这个东西是个对象的时候，要怎么办？
要再继续进行代理！ 要再继续进行代理。 prog.call obj 第二，prop 调谁？ 记住，调外面这个。
因为你现在不确定，这个东西是一个对象还是一个数组？ 你现在不确定这个东西是个对象还是数组，你就调外面这个。 外面这个会去判断它是不是对象还是数组。 把vm传进去，obj的prop传进去。
这个时候，这个name space，它就要起作用了。 ，这个时候这个 namespace 就要起作用了。 ，刚才这个，刚才这个 content，我直接就叫做 content 就行？ 因为它直接就挂在这个 DUE 的这个或者是 VUE 这个对象的下面？
它直接就挂在这个对象的下面。 但是如果再下一层，这个 X，它能直接挂在到外面的下面吗？ 不能？ 它是 OBJ 下面的？
所以，它呀在往下传的时候。 它就有了它的命名空间，它就有了它的命名空间。 它的命名空间是什么？ 是上一级给你传进来的命名空间加上当前这一级的属性名，你看最开始来传进来的时候，这个命名空间是空？
因为它没有上一，它就在根目录下，但是在这里不一样了？ 在这里，我要想再往下掉，是基于当前的这个名去往下掉，基于当前的名是谁？ OBJ？ 当前的名是 OBJ ，所以说是基于这个 OBJ 再去往下调。
这样的话，就需要来修改一下它的命名空间。 来写一个方法， get namespace ，来传一下当前的这个 namespace，然后呢再传一下当前的这个属性，传一下当前的命这个 namespace ，传一下当前的属性。 如果。 如果当前的 name space 等于空的时候，那就 return 直接 return 当前的属性就行了。
如果当前的属性为空的时候，别只为空了，或上一个吧。 no space 等于空串儿，或者是 no prop 等于空串儿。 就直接 return 当前的这个 namespace ，否则的话，这是一个 else if 的关系。 ， else ， else else 怎么样？
要进行拼起来？ 就像这个 x 它的全名是啥？ 是 OBJ 点 x？ 这个x的全名就得是OBJ点x，那所以它的这个name space是什么？
是呃no name space加上点儿加上no prop。 像在这儿要是往下掉，像在这块儿直接往下掉，第一层的时候这个name space是啥？ 因为它刚才的这个no name space为空，所以这个。 no prop是啥？
是OBJ？ ，是OBJ。 所以，传入两个？ 一个是 name space，另一个是 prop。
这个，用来作为的这个命名空间，用来做这个作为这个命名空间。 这样的话，下面分析，这样的话下面分析，应该就OK了。 我再修改 test的点 content，我把它改成。 monkey，这是不会变的，不会因为这个来出错。
当我修改 obj 点 x 等于六的时候，看它也会出现一行等号。 这样的话，我就能够知道它什么时候修改了它下面这个属性，它修改了它下面这个属性。 那比如说我这打印的时候，别再修改，别再打印这个等号了。 我打印 namespace，打印什么？
打印 get namespace。 是传进去一个 namespace 加上当前的 prop 。 我再打印等号了。 这个就相当于是打印一下我修改的是哪个属性。
看好了，我如果修改的是 test 点 content 等于 monkey，他说我修改的啥？ 修改的是 content？ ，我如果修改的是 obj 点 x 让它等于六。 这块他是说我修改的什么？
是 obj 的 x？ 这就是命名空间，这就是命名空间，来表示着我当前修改的这个东西是个啥？ 这就是本篇主要来说的内容。 的代理要层层代理，不能只代理这个根路径下，要不然的话，你一修改它的子属性，你这个东西就捕获不到了。
所以，它其实也是个递归的方式，递归到它的父类父级去，递归到它的父级去。 这就是一个来代理这个对象套对象的这种情况。 下一集来说代理数组。 下一集来说代理数组，代理数组还是比较复杂的。
下一集单集来说。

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

---

⬅️ 上一篇：[代理Data对象-基本方式](03-%E4%BB%A3%E7%90%86Data%E5%AF%B9%E8%B1%A1-%E5%9F%BA%E6%9C%AC%E6%96%B9%E5%BC%8F.md) ｜ 下一篇：[代理Data对象-数组变化](05-%E4%BB%A3%E7%90%86Data%E5%AF%B9%E8%B1%A1-%E6%95%B0%E7%BB%84%E5%8F%98%E5%8C%96.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
