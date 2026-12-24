# 属性解析-v-model
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 9 分钟 ｜ **篇目**：1316 / 2037

**导语**：手写 MVVM 的 **v-model**——以为难、写起来超简单：`setValue` 反向取属性路径 + change 事件回写 + analysisAttr 挂载时识别指令，实现双向联动。

## 本篇路线

- vModel 三个输入
- setValue：循环到倒数第二层
- change 回写与联动链
- analysisAttr：挂载时识别 v-model
- 踩坑实录

## 正文

### 一、vModel 的三个输入

```javascript
export function vModel(vm, element, data) {   // vm对象 / 元素 / 绑定的属性名
  element.addEventListener("change", () => {
    setValue(vm._data, data, element.value);
  });
}
```

元素一修改，就把对应属性改掉。

### 二、setValue：与 getValue 对称但不相同

```javascript
export function setValue(obj, attr, value) {
  if (!obj) return;
  const attrList = attr.split(".");   // data.obj.x → ["data","obj","x"]
  let t = obj;
  for (let i = 0; i < attrList.length - 1; i++) {   // 循环到倒数第二层！
    if (!t[attrList[i]]) return;
    t = t[attrList[i]];
  }
  if (t[attrList[attrList.length - 1]] != null) {
    t[attrList[attrList.length - 1]] = value;
  }
}
```

与 getValue 的区别：**循环到倒数第二层就停**——要修改的是「上一层的属性」，拿到最后一层的值没有用（又不能改字符串）。

### 三、联动链

输入框回车 → change 事件 → setValue 改 data（如 `test.obj.x = 123`）→ 属性触发 **set 方法** → 触发 runner 渲染 → 视图更新。数据驱动视图 + 视图驱动数据，双向打通。

### 四、analysisAttr：何时调用 vModel

在**挂载生成 DOM 树之前**分析每个节点的属性：

```javascript
function analysisAttr(vm, vnode, parent) {
  if (vnode.nodeType !== 1) return;                    // 文本节点没有属性
  const names = vnode.elm.getAttributeNames();
  if (names.indexOf("v-model") > -1) {                 // 含 v-model 指令
    vModel(vm, vnode.elm, vnode.elm.getAttribute("v-model"));  // 传绑定的属性名
  }
}
```

### 五、踩坑实录

- **change 拼错**（onChange 漏了 d）→ 事件不触发；
- `split is not function` → vModel 实参传错（第三个参数应是元素当前 value 新值、第二个是绑定的属性名）——参数顺序对照三个形参排查。

## 本篇要点

- vModel 三输入：vm / 元素 / 绑定属性名；change 回写
- setValue 循环到**倒数第二层**，最终赋值给末层属性
- 联动链：change → setValue → set → runner → 视图
- analysisAttr：nodeType===1 才分析；getAttributeNames 找 v-model
- 下一节 **v-for** 是这块最难的部分

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，上一集的最后，说到，这一集来讲这个 V Guard Model？ ， V Guard Model 啊是一个非常简单的一个功能。 感觉这种可能稍微比较难，可能想起来比较复杂，但是写起来真的超级简单。
这样，来新建一个路径， Grammar 啊语法，然后，我新建一个 JS 文件，就叫 V Model 。 这个文件干嘛的？ 就是来做什么的？ 来做这个 V 标 model ，就是来做这个 V 标 model。
## 然后，此处 export 一个 function ，V in model
我得让人传进来一些东西？ 一个是整个这个 VOE 对象，再一个是 element ，哪个元素？ 对？ 哪个元素进行监听？
## 然后，它跟哪一个值进行绑定？
要有这么三个东西啊：元素、对象对应的属性。 元素对象对应的属性，然后其实就很简单？ 我给它来添加一个 onChangeEvent，啊 onChangeEvent，好吧？ 它只要一修改，怎么样？
我就把这个对应的值给改了就行了？ 我就把这个对应的值给改了就行？
## 然后，写一个 setValue，之前我在这里面有个 getValue？
我在这块来一个 setValue。 ，再次来，这块得传三个东西？ 一个是OBJ，哪个对象？
## 然后，哪个属性？
## 然后，值是什么？
比如说，比如说这个对象是这样的，一个OBJ对象，OBJ等于，别OBJ了，这个属性啊是content。 等于 panda ，然后 description 等于 a b c d ，然后呢 o b j 等于 o b j 又是个对象？ x 为一，y 为二？ 你如果说如果，你给我传的头一个 o b j 啊是杠 date，然后呢第二个 date 你给我传 content。
这玩意儿我好找？ 就是 date（括号 content）的就行了？ ，但是如果你给我传的是 obj 点 x，我是不是就不好找了？ 我是不是就不是很容易的能找到这个值了？
所以得怎么办？ ，所以需要有这样的一个 set value ，跟这个 get value 很像，跟这 get value 很像，但是有点不一样。 看一下，此处写一下。
## 首先，如果 obj 什么东西都没有，那就 return obj
反正或者是 return 一个空，都无所谓，就给它 return 就回去了，就 OK 。
## 然后，用点儿来拆分这个，因为它毕竟是可以谁点儿谁的，没有点儿也不要紧，没有点儿就拆不开？
attr list date 的 split 点儿。 ，给它拆成一个这个，给它拆成那个一一对儿，这个一块儿一块儿的。
## 然后，还是跟那个上面这个很像，跟上面这个 get value 很像啊
get value 呢是通过 for 循环一层的往下找。 这个也是通过 for 循环一层的往下找。 但是，他们两个还是有点区别的。 你说你这个找到最后一层了，就找到啥了？
这找到最后一层都找到值了？ 我又不要修改，我又我要那个值又没有用？ 我要的是它上一层的那个属性，我要的是它上一层的那个属性，所以我不能到最后，我得减个一！ 我到倒数第二层我就停，当然了，我到倒数第二层我就停，其他的跟它一样。
我倒数倒到这个倒数第二层就停。 ，没有问题了？ 我这一层如果有这个属性，我就 type 等于 type 的这个属性？ 往下走一层，如果下一层还有这个属性，我就再往下走一层，一直走到倒数第二层。
我后面能有能让你走，我也不走了，能让你走我也不走了。
## 然后此处看这个属性它到底为不为空？
type type 哪个属性的 attr list。 这 i i 这里访问不到？ ，attr list 的 length 减一，要它的最后一个属性，要它的这个最后的一个值，因为 time 呢现在是最后一层了，我就看一下这个有没有这个属性就完事儿了。 这个 time 比如说是 obj 点 a 点 x ，那这个时候这个 time 都已经相当于是 a 了，我最后看看有没有这个 a a 下面有没有这个 x 就行了。
我看看它，如果要是不等于空的话。 那这个就得给它设置值了？ 不等于空的话，就代表现在已经有值了？ 那我就让它设置为 y 六，我就给它设置为 y 六，这就是 set value。
## 然后，在这个 v module 里边来引入一下 set value set value，传入 v m 对象，传入 element
传入data？ 把这三个一传进去就OK。
## 然后，光有这个V model不行？
得分析？ 在哪儿分析？ 在挂在生成这个盗墓树的时候就开始分析。 在这不是要生成盗墓树？
在这个之前，在这样的位置，然后分析什么？ 来分专门来分析它的属性，专门来分析它的属性。 应该需要一个方法。 写一个吧，function analysis attr？
分析属性 vm element parent ，来分析它这个东西的属性。 analysis attr vm element parent ，就是把这三个属性都给透传下去。 ，然后，要判断的是什么？ If,，if啥？
我得是个标签儿，我才能有属性？ 我如果是个文本节点，我根本不可能有属性？ 所以，我要看它 node type 是不是等于一？ node type 为一的时候是标签？
然后，下面分析 light attr names 等于 element 的 get attribute。 Names. Hey, uh, attribute names. Get attribute names. I didn't write it wrong. Element get attribute names. I'll output it.？ 没写错？ 能打印出来一堆？
然后？ 要看什么？ 我要看一下这个里面包不包含 v杠 model index of v杠 model 是否是大于负一的？ 如果大于负一，就代表有？
那怎么办？ v-model 调用它，这个节点？
## 然后要调用什么来着？
element？ 传入一个元素，然后以及这个元素对应的值？ ，喂，他想要的是啥？ 他要的是data？
比如说这个v-model，我想要的是它关联的这个属性？ ，那我就把这个属性的值读出来给它，好吧？ 读读出来怎么读？ element。
点儿 get tribute 传个参数？ v杠 model ，这样的话就传给他了。 这样的话 v杠 model 就关联上了？ 来试一下，看看好不好使？
不一定好使。 这块得有点js 好，好了？
## 然后？
比如写一个，a s c date的split is not function。 看看这是哪儿？ date的split is not function。 它第二个，它这个传的是这个，传的是element九。
我第二年传的是date。 第三个传的是 element 的 value？ 这三个非兵对呢是 Vue 对象，然后，以及它这个该元素绑定的属性，最后一个是该元素的 value，的新 value。
## 然后，要从这个对象里面找到这个属性，或者我这个点儿，放上这个也行
从这个对象里面找到这个属性，然后把它的值给设置成这个，这样应该就OK。 再看一下，输入一个AS D？ 这块就跟着变了？ 我输入一个一、二、三。
结果就变了？ 当我这边一按回车的时候，触发了 on change 事件，触发了 on change 事件了之后，它这个对象就被改变了？ 现在是一二三，你看这个 test 点 obj 点 x 它就是一二三，test date 点 obj 点 x 它也是一二三？ 当一输入这个的时候，它就触发了 on change 事件，change 了之后，就把这个值给改了。
这边值一旦给改了，就调用了它的 set 方法，然后就触发了新的 runner。 就把这个属性给渲染了，所以，它就实现了这个联动，实现了这个联动。 这样的话，就实现了一个非常基本的一个 V-Graph Model 。 比如说，要把这个 panda 给改了，比如说这个 test 点 content ，不再是 panda 了，panda 了，而是 monkey ，它也能改？
之前的功能都是好使的。
## 然后，新加了一个 V-Graph Model ，新加了一个 V-Graph Model 啊
好了，这就是 V 栈 model ， V 栈 model ，实际上没有什么难的？ ，还是比较简单的。 后续开始来说一个稍微难一些的。 后续的这个东西应该说是比较难的了，是 V four ， V four 你可以看到，就写一个节点，它要给你生成很多的新的节点，这个基本上是这一块比较难的了。
那后续来说 V four。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

## 相关资料

- [readme.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-mongodb-master_frontend-mongodb-master_3.%20schema%E5%92%8Cmodel_readme~edf30bfe.md)
- [笔记.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-mongodb-master_frontend-mongodb-master_3.%20schema%E5%92%8Cmodel_%E7%AC%94%E8%AE%B0~07fdb6b2.md)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-mongodb-master_frontend-mongodb-master_3.%20schema%E5%92%8Cmodel_package-lock~37e0c3b2.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-mongodb-master_frontend-mongodb-master_3.%20schema%E5%92%8Cmodel_package~70e95ec8.json)

---

⬅️ 上一篇：[内容渲染-修改属性后自动渲染](10-%E5%86%85%E5%AE%B9%E6%B8%B2%E6%9F%93-%E4%BF%AE%E6%94%B9%E5%B1%9E%E6%80%A7%E5%90%8E%E8%87%AA%E5%8A%A8%E6%B8%B2%E6%9F%93.md) ｜ 下一篇：[属性解析-双向数据绑定](12-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-%E5%8F%8C%E5%90%91%E6%95%B0%E6%8D%AE%E7%BB%91%E5%AE%9A.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
