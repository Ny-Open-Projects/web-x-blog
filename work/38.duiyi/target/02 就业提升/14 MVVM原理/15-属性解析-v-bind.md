# 属性解析-v-bind
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 6 分钟 ｜ **篇目**：1320 / 2037

**导语**：手写 MVVM 框架的 **v-bind 指令解析**——识别 `v-bind:src` 或缩写 `:src`，拆出属性名、从 data 取值、替换到 DOM 元素上。v-bind 是除 v-model/v-for 之外最常用的指令。

## 本篇路线

- HTML 模板中的 v-bind
- checkVBind：识别入口
- 属性名拆分：冒号分隔
- 取值与 DOM 替换

## 正文

### 一、HTML 模板中的 v-bind

```html
<img v-bind:src="imgSrc" />
<!-- 缩写 -->
<img :src="imgSrc" />
```

`v-bind:` 或缩写 `:` 后面跟属性名（src），值是 data 中的表达式。

### 二、checkVBind：识别入口

在挂载节点解析（prepare）阶段，与 v-for/v-model 并列调用：

```javascript
function checkVBind(vm, vnode) {
  if (vnode.nodeType !== 1) return;   // 只有元素节点才解析
  var attrNames = vnode.elm.getAttributeNames();
  for (var i = 0; i < attrNames.length; i++) {
    var name = attrNames[i];
    if (name.indexOf("v-bind:") === 0 || name.indexOf(":") === 0) {
      vBind(vm, vnode, name, vnode.elm.getAttribute(name));
    }
  }
}
```

识别条件：属性名**以 `v-bind:` 开头**或以**缩写 `:` 开头**。

### 三、属性名拆分

```javascript
function vBind(vm, vnode, name, value) {
  var key = name.split(":")[1];       // "v-bind:src" → "src"
  var v = getValue(vm.data, value);   // 从 data 中取表达式值
  vnode.elm.setAttribute(key, v);     // 替换 DOM 属性
}
```

`split(":")[1]` 拆出真实属性名（src）；`getValue` 从 vm.data 中按表达式路径取值。

### 四、扩展预告

`v-bind:class` 可绑定**表达式**（对象/数组语法）——特殊形式下一篇单独处理。本篇先覆盖简单的属性值替换。

## 本篇要点

- v-bind 缩写 `:`；识别条件 = indexOf("v-bind:")===0 || indexOf(":")===0
- split(":")[1] 拆出真实属性名
- getValue(vm.data, 表达式) 从 data 取值
- setAttribute 替换 DOM 元素属性，完成绑定

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，前文说了这个 v 栏缝，修改 list 了之后让它渲染。 ，这一集，来说一个新的，v 栏 band ，绑定 v band ，来绑定一个。
## 然后，来呃导出一个 export function
Uh, check v band, v m, v node. Ah,然后在哪块儿使用这个？ 那肯定是在解析的时候？ ，之前在这个 mount，在挂载节点，生成这个虚拟道路树的时候，之前解析过一个属性？ ，解析过这些 v four， v model之类的？
在这里面再添加一个，在这里再添加一个，再添加一个，相当于是 v band的吧？ ，看看，在哪来添加 vband？ vband 在哪儿来添加？ ，一般都是怎么写？
先把这个 html 来写一下，写一个 img？
## 然后 src ，正常的是这个 src 后面直接就跟着就是路径了？
然后呢不是直接这样写，我粘张图片过来。 有个a点png。
## 然后，我在我这个对象里面写一个url，img src等于冒号a点png？
这就是一个它的地址？ 这是它的一个地址。
## 然后，我希望，我在这个
URL里，SRC我要怎么写？ V杠半的冒号，V杠半的SRC，然后我就可以填我的了？ 我就填，假如说这个IMG SRC？ 我就填成这个。
## 然后此处看一下，怎么办？
怎么来写？ 怎么样来？ 我能把这个属性给它替换了？ ，看看，不在这写了，在上面吧。
我找一下，这个位置，这个位置，上面出来了 v node 了？ ，上面出来了 v node 。 因为，这个的前提，必须得先有 v node 才行，必须得先有 v node 才行。 那在这儿吧，在这块调用一下 check band， check v band 。
## 然后它引入的这些东西，不带点 js，我给它补上啊
check v band，传入一个 v m，传入一个 v node？ 就传入这两个就行。
## 然后，下面分析这个 v node 这里面怎么写？
要想要解析它？
## 首先，它得是一个呃，这个 v node 它必须得是一个什么？
它必须得是一个标签？ 它是个文本节点，是不用解析的？ 所以 if ，v node 点 node type 等于啊不等于不等于一的时候就代表啥？ 它不是标签？
我就直接 return 好吧？ 给它回 return 回去。
## 然后如果它等于一？
我要找到这个属性？ attr names 等于 v node 点 element ，它这个元素 get attribute names ，把它所有的属性的名字给它拿到，然后在这里面找，let 一个 i 等于零，i 小于 attr names。 . Dot lengths. I加加。 如果看这里面这个东西？
如果，这个，先看看。 Get attribute names. 实际上不用便利？ ，没事就便利。 Attr names i，每一个点 index of. 下面分析这个 v 杠半的冒号，它的位置是不是零？
是零是啥意思？ 以这个为起点的？ ，或者是我把它复制过来。 v 杠半的是不是还有个缩写？
还有个缩写就是冒号？ ，它也等于零。 这两种情况下代表啥？ 你这个属性是以 v 杠半的开头的？
代表的这个属性是以 v-band 的开头的。
## 然后，写个 function ，v-band ，传入一个 v-m v-node name ，value ，属性名和属性的 value ，给它传进这里的 v-band v-band ，v-m 这些传，v-node 这些传，name name 是啥？
name。 name就是 attr names 的 i ，直接传个这个。
## 然后 y 六？
y 六就是它这个值？ v node 的 elm 点 get attribute 传入这个 attr names i？ ，这就是那个 key ，那个属性名，这就是那个属性值？ ，传到这个半子里来了，传到这个半子里来了。
## 首先，这是 v 栏慢的冒号？
肯定得用这个冒号来拆分一下，要 split 冒号一，一是啥？ v 栏慢的，一就是 v 栏慢的后面绑定这个属性的？ 这个属性名？ ，然后这个属性名怎么办？
直接来去取这个值？ ，有的说这个这个情况不一样。 ，这块有可能是直接这种值？ 有可能是这种值，还有可能，它就有这种情况？
比如说 v 杠半的 class ，然后这里边传的就是一些表达式？ ，先不考虑这一种，这一种，特殊的这一种，下一集来说。 这一集，就考虑这种，先考虑这个简单的。 这一集先把这个简单的给写出来，就先只说这一种。
那就是这个 key 之后，要把这个值给拿出来了？ ，let 一个 v。 等于 get value ，V杠万？ 我不小心点关了？
Get value，我要把这个添个点JS。
## 首先哪个对象来获取VM点data？
## 然后，Y六是啥？
Y六就是传进来的这个值？ ，用这种方式，把这个值给获取出来，然后。 We node的ALM点set attribute？ 设置这个值，一个key，一个v，给它设置进去，完事儿？
这个看起来还是很简单的？ 这个步骤还是很好理解的？ ，这个value这一块，就直接去取值，取了值了之后，这个key，比如说我是v杠band，我刚才是啥来着？ v杠band这个src？
那它这个用冒号拆分了之后，右边就是 SRC？ 用冒号拆分了之后，零号位是左面的 V 杠 band，一号位就是 SRC？ ，这样的方式就能实现这个绑定这个属性。 来看一下？
暂无图片？ ，给的这张图片就显示出来了。 这呢就是一个简单的一个 band 的一个实现。 当然了，band 还有一些复杂的情况？
就比如说我刚才说的这种，我如果是 V 杠 band class 带括号的这种，该怎么办？ ，这种情况下就需要有一些语法的分析了。 那后续来说这种带有语法分析的这种情况的处理。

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

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~4e3cae3a.md)

---

⬅️ 上一篇：[属性解析-修改数组后自动渲染_batch](14-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-%E4%BF%AE%E6%94%B9%E6%95%B0%E7%BB%84%E5%90%8E%E8%87%AA%E5%8A%A8%E6%B8%B2%E6%9F%93_batch.md) ｜ 下一篇：[属性解析-v-bind-表达式解析](16-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-bind-%E8%A1%A8%E8%BE%BE%E5%BC%8F%E8%A7%A3%E6%9E%90.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
