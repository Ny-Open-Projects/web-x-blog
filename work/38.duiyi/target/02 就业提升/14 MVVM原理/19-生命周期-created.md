# 生命周期-created
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 4 分钟 ｜ **篇目**：1324 / 2037

**导语**：给手写 MVVM 框架补上 **created 生命周期**：初始化完成后、渲染之前调用用户传入的 created 钩子；顺带把 computed 按"当成 data 用"的思路初始化。

## 本篇路线

- created 的挂载：options.created → vm._created
- computed 的初始化策略
- 调用时机：init 之后、渲染之前
- 其他生命周期的处理思路

## 正文

### 一、created 的挂载

```javascript
if (options && options.created) {
  vm._created = options.created;
}
```

把用户配置里的 created 存到实例的 `_created` 上。

### 二、computed 的初始化

计算属性可以**直接当成 data 用**——它比 data 还简单，不需要依赖分析，直接执行即可：

```javascript
if (options.computed) {
  vm._computed = options.computed;
}
```

### 三、调用时机

按生命周期语义：**初始化（init）之后、渲染之前**执行 created：

```javascript
if (vm._created) {
  this._created.call(this);   // call(this) 保证钩子内 this 指向实例
}
```

`call(this)` 是关键——让钩子函数内部的 this 指向整个 MVVM 实例。

### 四、其他生命周期

created 是实际开发中用得最多的钩子；其余生命周期（mounted、updated 等）在**各自对应的时间点上调一下**即可，模式完全相同。

## 本篇要点

- created 存于 vm._created，init 后渲染前以 `call(this)` 调用
- computed 按 data 同级处理，直接初始化
- 生命周期 = 在正确的时间点调用用户钩子
- 验证方式：跑通既有 demo，确认"创建完成"日志出现

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，hello。 ，之前写的这个代码，还剩一点东西？ 还剩了一些什么 create 方法什么的没有加？ 那这一集就给它加上。
比如说我在这个外面定义的时候，我定义了一个 create ，它是个方程？ ，那比如说我在这个里面，剩一个创建完了。 ，我希望打印这个，但是现在这个还没有办法来执行？ ，那其实就是初始化这块儿，来初始化这块儿。
初始化这一块儿，要来先定义一下，要来先定义一下。 初始化 if 还是我得看它定没定义 created 方法。 if options 点啊且 options 点 created ，如果它有这两个方法，那其实就是 vm 点。 created下划线created等于options点created就完事儿，给它赋个值。
Computed的这块呢也是，计算属性呢一直都没说。 你其实就把计算属性当成一个date就好，你就把计算属性当成一种这个date就好。 当然了，这里也都没有怎么调这个计算属性，因为它这种你就跟这个date是很像的，它比date还简单。 ，它也不用什么分析，你就执行它就行。
options 点 computed ，看看它有没有这个属性。 如果有这个属性的话，那就让 vm 的下划线 computed 等于 options 的 computed 。 这样就是初始化，然后在什么时候调用？ 你看，这个时候，在 init 了之前，init 了之后？
初始化了之后，初始化了之后，在还没有渲染的时候，是不是按照它的生命周期来说就要来执行 created 了？ 来执行这个初始化完成的了？ ，if ，在这个位置，上面它就是初始化了？ 下划线 created 不等于空。
那我就执行 this 点下划线 create 点看好了 call this ，这样的话才能让它知道它这里面的 this 是指向的是这个整个 DUE 这个对象。 生命周期里面，用这个其实用的最多。 其他的东西，几乎就可以忽略了。 如果有其他的话，你就在不同的时间点上去调它一下就行。
其他的这种生命周期的话，就是在不同的时间点上去调它一下就行。 这个呢就是 create 这个方法，就像这个，来刷新一下。 创建完了，在创建完成的时候就会调用一下这个 create 的方法。 这样的话，基本上这个功能，就大多数的情况下就实现了。
基本上大多数的情况下就实现了。 这就是一个完整的一个稍微比较完整的一个小框架了。
## 然后，可以看一下引入一下之前的
之前的 desktop 吧，在哪儿来着？ ，是不是在这里演示的 chat 的 test du e new window ？ 这个里面呢有一个 chat 这个吧，还有这个 extras 。 看好了，我给它都粘过来。
挨个数字，不用管。 我把这个都close掉。
## 然后有个test d o e？
这个里面呢用的都是d o e的对象了？ 没有用到这个，没有用那个这个v o e的东西？ 我把v o e直接就是引入的地方直接给注掉。 这个test的group，我把引那个v o e的地方直接就给注掉。
这个是我看，这个是 DUE 的代码？ 用 DUE 的方式写，来执行一下，看看行不行？ 看会不会报什么错儿？ 它这个 X 运算子也能正常的执行？
下一个数自己能正常的执行，这些请求也能发得出去，这些请求也能发得出去。 那后续，就结合这个实际，来结合这个实际，下面分析，把这个程序给它调通，让它能够在基于之前写的这些代码上让它运行起来，好吧？ 后续来调试一下这个。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-mvvm-master/frontend-mvvm-master/core/instance/index.js`**

```javascript
import {initMixin} from "./init.js";
import {renderMixin} from "./render.js";


function Due(options) {
    this._init(options);
    if (this.created != null) {
        this.created.call(this);
    }
    this._render();
}

initMixin(Due);
renderMixin(Due);

export default Due;
```

**`frontend-mvvm-master/frontend-mvvm-master/core/instance/init.js`**

```javascript
import {mount} from "./mount.js";
import {constructProxy} from "./proxy.js";

let uid = 0;

export function initMixin(Due) {
    Due.prototype._init = function (options) {
        const vm = this;
        vm.uid = uid ++;
        vm._isVue = true;
        if (options && options.data) {
            vm._data = constructProxy(vm, options.data, "");
        }
        if (options && options.created) {
            vm.created = options.created;
        }
        if (options && options.methods) {
            vm._methods = options.methods;
            for (let temp in options.methods) {
                vm[temp] = options.methods[temp];
            }
        }
        if (options && options.computed) {
            vm._computed = options.computed;
            for (let temp in options.computed) {
                vm[temp] = options.computed[temp];
            }
        }
        if (options && options.el) {
            let rootDom = document.getElementById(options.el);
            mount(vm, rootDom);
        }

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

## 技术图示

![页面引导示意图.jpg](../../assets/img/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](../../assets/img/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](../../assets/img/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

## 相关资料

- [README.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_README~805503f4.md)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)

---

⬅️ 上一篇：[属性解析-v-on绑定事件](18-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-on%E7%BB%91%E5%AE%9A%E4%BA%8B%E4%BB%B6.md) ｜ 下一篇：[示例调试](20-%E7%A4%BA%E4%BE%8B%E8%B0%83%E8%AF%95.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
