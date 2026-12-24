# 代理Data对象-数组变化
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 11 分钟 ｜ **篇目**：1310 / 2037

**导语**：手写 MVVM 数据代理第三课——**代理数组**：下标修改无法捕获，只能**重写数组方法**（push/pop/shift/unshift）。

## 本篇路线

- 数组的捕获难题
- 代理容器：真数组
- defineProperty 重写方法
- toString 重写
- 挂载与验证

## 正文

### 一、难题

`list[0] = xxx`（下标赋值）**set/get 都捕获不到**——能捕获的只有**方法调用**：push / pop / shift / unshift。

### 二、代理容器

```javascript
const proxyObj = new Array(obj.length);       // 用真数组承载
for (let i = 0; i < obj.length; i++) {
  proxyObj[i] = constructProxy(vm, obj[i], `${namespace}[${i}]`);  // 元素也要代理（嵌套）
}
```

### 三、重写方法（核心）

```javascript
function defineArrayFunction(obj, which, namespace, vm) {
  Object.defineProperty(obj, which, {
    enumerable: true,
    configurable: true,
    get() {
      const original = Array.prototype[which];   // 原生方法
      return function (...args) {
        const result = original.apply(this, args);
        // 关键：在这里监听到「哪个数组、被什么方法改了」
        console.log(`我对list进行了修改：${which}`);
        return result;
      };
    }
  });
}
["push", "pop", "shift", "unshift"].forEach((m) => defineArrayFunction(...));
```

**思路**：push 只是属性名，它的值是 function——用 defineProperty 拦截**取值**，返回一个包装函数：先执行原生方法、**再触发渲染监听**、返回结果。

### 四、toString 重写

数组直接输出是 [object Object]——重写 toString 拼串（每项后跟逗号空格，`substring(0, len-2)` 去尾），当娱乐。

### 五、挂载与收尾

`arr.__proto__ = proxyObj` 挂代理 → `test.list.push({...})` 触发监听。**Vue 本质也是这么做的**。代理章完结：基本属性 / 嵌套对象 / 数组——下一集 create 与 methods（简单）。

## 本篇要点

- 下标赋值无法监听；**只能重写 push/pop/shift/unshift**
- 用**真数组**承载 + 逐元素递归代理
- **defineProperty get 返回包装函数**：原生执行 + 触发监听 + 返回结果
- 每个函数都传 vm（随时找到本体）
- 数组代理章收官

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，上一集，说了代理，对象嵌套对象的情况。 这一集，来说如何来。 我把另一个给关了吧，他老捣乱。
这一集，来说如何代理一个数组？ 如何来代理一个数组？ 比如说我在这里面创建一个数组，叫什么名？ 叫List吧。
List，数组为List，然后，给它两个属性。 比如说，里面是个对象，a对象，判断，b属性？ ，a代表的是名字，b代表的是年龄？ 好吧。
## 然后，创建两个，第二个的a是 monkey，b是二十
monkey比panda要岁数大一点。 现在这样的一个对象，下面分析，代理之后会变成什么样？ 代理了之后，我还是来修改，修改content，不变？ ，它还是能够这个打印出来修改的哪个属性？
## 然后来修改obj点x等于六，它也能够打印出来这个？
这个时候，如果往输出一下，test点list？ 它首先是没有的，为啥？ 因为我压根就没有代理它？ 当它是当它是这个数组的情况的时候，现在相当于什么都没有做。
当它是这个数组情况的时候，现在什么都没有做。 所以说，要对这个数组来进行一下代理。 要对这个数组来进行代理。 数组代理主要是代理它的啥？
数组代理，主要是代理它的这些方法，主要是代理它的这些方法，比如说 pop 方法、 push 方法？ 因为要想你要想直接通过下表标这个索引来修改对象，这种情况下啊是基本上无法捕获的。 value 它也捕获不了。 但是，可以捕获到一些事件，比如说 push 事件、 pop，然后呢这个 shift and shift ，类似于这样的东西，都是可以捕获得到的。
那来这儿写一下吧，proxy obj 啊等于 new 一个 array，马上创建个数组。 数组有多长？ obj 的 length？ 我要用一个数组去代理它，我要是用用一个数组去代理它。
然后，上面这个呢是一个的节点？ 那下面这个是不是也得是？ let i 等于零，i 小于 obj 的 length ，i 加加。 这样的话，就能便利OBJ？
这个OBJ里的每一个数组，数组里的每一个元素都要对应到我这个代理数组里的每一个元素？ Construct Proxy，VM OBJ的第i个Namespace？ ，数组里的每一个元素的修改也得知道？ 数组里的每一个元素的修改也得知道。
## 然后最后？
这个是数组里的每一个元素的修改？ ，然后，要写一个对数组的修改，也得能监听到。 希望这个 proxy obj 啊等于一个 proxy ar 啊传入 vm obj namespace 。 有说还没有这个 ar，对，这就是我即将要写的一个，这就是我即将要写的一个。
写在哪儿？ 写在上面吧。 哟，传入这么几个属性，哪儿去了？ 这儿？
传入了这么几个属性。 那这个 proxy r 是干嘛的？ ，就主要是通过这种方式来重写一个对象，来重写它的代理对象。 看好了，我写一个代理对象，let一个obj。
我最后，就是用这个东西要来代理它，我写ar吧。 ，这个是代表的是传进来是个数组。 我要用一个对象去代理它，怎么来代理它？ 看好了，array type。
先来指定一个这个，是 array。
## 然后，来写一个 toString 方法啊
先写头一个吧，toString 方法。 数组的 toString ，希望是怎么样？ 是一个的这个 a，逗号 b，逗号 c，逗号 d ，这样的打印的？ ，一个对象这样打印的。
那来一个 result。 ，便利？ ，不希望打印出来那种对象的形式？ ，图此祝愿希望打印的是一个字符串。
i等于零，i小于arr点length，i加加，然后result加等于arri？ 因为便利了这个数组？ 便利了这个数组，其实这块就干的是啥事儿？ 就是拼串儿？
就是拼串，然后 return result 点 substring ，截取一下，截取一下。 ，我这块做的是一个逗号空格，为了美观一点。 那就是从第零位截取到哪儿？ 截取到 result 点 length 减二，为什么要减二？
因为我后面有两位？ 一个是空格，一个是逗号。 要把这两位给它去掉。 这就是的吐词韵。
这个，说一个，这个就当娱乐了。 正式的，要写的就是 push 方法，pop 方法，然后 shift 方法，最后是 unshift 方法。 ！ 我要重新代理这几个方法！
我要重新代理这几个方法！ 那就挨个添加代理？ ，此处写一个方法，来挨个来给他们添加代理。 放个神，define array array function，重新呢来对他们来进行代理。
传入一个obj，传入一个这个方法。 传入一个这个命名空间，最后把这 VM 传进来。 这个每一个方法里面传 VM 要形成一个规范，就是这个就是这个小的这个项目的一个规范。 每个项目里就都尽量有这个 VM ，这样的话他们时时刻刻都能找到自己的本体在哪。
## 然后来这样，定义一个 Array Proto
定一个数，找到这个数组的这个原型。 ，找到这个数组原型。 看好了，我这块要怎么写？ 看好了这块怎么写？
比如说要重写 shift 方法，比如说要重写 shift 方法。 define array function 点 call ，因为要这个有这个 this 指向，传进去一个 vm 啊 vm obj 这是要是啥？ 这个是不是就是要代理的这个对象？ ，代理的这个对象。
## 然后，哪个方法？
复式 namespace vm。 ，我把这些东西都传进去？ ，我把这些东西都传去。 看好了，这块该怎么代理？
我直接来写 object 点 define property。 ，给哪个对象进行代理？ 给这个对象进行代理！ 给哪个属性进行代理？
给这个属性进行代理！ 代理的东西是啥？ 看好了！ 我代理的是，我先设置两个值，可枚举的。
## 然后，再设置一个可配置的
我要代理的是谁？ 我要代理的是 value 。 在当它调用这个 value 这个属性的时候，不是这个 value 的这个属性，因为你这个 push 我这个是个名字？ push是一个名字？
它的value是那个对象，它的value是那个function？ 对于obj来说，对于obj这个对象来说，push只是个名字？ 它对应的这个push的这个值是个对象，它相当于是这么写的？ push冒号function？
相当于是这样的，所以说这个push，它只是个名字。 我要对这个名字重新的来。 进行一个代理，传入一个 function，因为你可以能可能往这个 push 里面传入很多的参数？ ，好了，此处获得一个 original 等于 array proto 的 func，就像来对它进行操作，比如说是 push 操作，最后是不是还是得用的是 array 的 push？
只不过在中间可以干点别的事儿而已？ ，他之前用的是 array 的 push，那现在其实也得用 array 的 push， a play 吧， this a r g s，因为它可以直接传入一个数组作为参数？ ，来 const。 一个什么？
Cons 的一个 result，这就是进行了这个操作了之后的返回结果？ ，给它 return 回去。 ，但是这个做了这个操作了之后，就能在这块拿到什么了？ 就能在这块拿到了操作的是哪一个数组？
用这种方式就能获得到它修改了数组。 怎么进行修改的？ 是 push ，还是 pop 啊之类的？ 能在这儿能获得到它是否修改的数组，在这获取到它是否修改的数组。
再来调一下 get namespace 吧。 ，看一下当前的这一个啊 namespace 是什么？ 这是 push 方法？ 把这四个挨个写一下，那就是复制。
第一个是 push，第二个是 pop，第三个是 shift，第四个是 unshift。 ，然后，我要 return 回去的是啥？ return 回去的是这个 a r？ ，我把这个数组代理完了之后，我要 return 回去这个 a r，但是我这个时候 a r 是啥？
a r 还是我原来的那个？ 我要怎么给它附上去？ 我让这个 AR 的这个 proto 等于 obj ，用这样的方式来对数组来进行代理，用这样的方式来对数组进行代理。 这一块稍微比较绕，这块稍微比较绕，尤其是对这个 obj 这个代理的这一块。
这个 push 它只是个名字，你要想象的是 obj 是个对象，它是个对象。 push 是个属性，它的值是个 function ，所以对它的这个值来进行代理。 ，对它的这个值来进行代理。 push只是个属性，value是它的值。
对它的这个属性来进行代理。 如果你调用的是这个属性，那实际上走的是这个。 这个，中间就会打印一行这个。 来试一下运行一下，比如说我要执行 test 点 list 点 push ，再来一个，比如说再来个 dog b。
二十一，看？ 它会打印出来。 我对list的进行了修改，它会打印出来。 我对list的进行了修改？
这样的话，就能监听到数组的变化。 在这儿，就能监听到数组的变化了。 这块，其实主要是对数组的一个方法的代理。 这个v o e，它本质上它也是这么做的。
v o e它的本质上也是这么做的。 所以，主要是来了解一下这个proxy这一块。 ，Proxy 这一块，除了这个有简单的代理一个基本的属性之外，还可以代理属性嵌套，对象嵌套对象？ 还能够代理这样的数组。
当然了，它还代理了其他的方法，比如说造的方法，咱就不一一往上写了。 其实写法都一样，只要你在这块调用一下就行。 所以说咱就不一一往上写了，写四个最基本的就 OK 了。 还有个 toString 的？
那这个，就是代理数组这一块的内容。 本篇后，希望能能在这块儿开始，把前三节，从第一节的代理到第二节的代理对象、嵌套对象，到本篇的代理数组，来看一下，仔细的来看一下。 Proxy了之后，就要来说挂载了。
说挂载的时候，就会有这个虚拟DOM了。 那块，就是另一个大块了，这一个代理的这一块。 主要就这么多。 代理的这块，主要是来监听这个对象数据对象的变化，监听这个数据对象的变化，以及我监听的是哪一个对象发生了变化？
是根目录下的，比如说这个 container 啊发生了变化，还是我这个目录下的对象里的，比如说 ob 节点 x 发生了变化？ ，现在基本上已经实现了这个代理这个对象的这个功能？ ，然后把它复制到了这个data里。 那下一集开始，来，下一集能说一个简单的？
create方法，create方法、method的什么的都比较简单。 那下一集来说，好吧？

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

⬅️ 上一篇：[代理Data对象-对象嵌套情况](04-%E4%BB%A3%E7%90%86Data%E5%AF%B9%E8%B1%A1-%E5%AF%B9%E8%B1%A1%E5%B5%8C%E5%A5%97%E6%83%85%E5%86%B5.md) ｜ 下一篇：[虚拟DOM树-vnode](06-%E8%99%9A%E6%8B%9FDOM%E6%A0%91-vnode.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
