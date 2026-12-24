# 属性解析-v-bind-自动执行表达式
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 9 分钟 ｜ **篇目**：1322 / 2037

**导语**：手写 MVVM 的 v-bind 完结——**自动执行表达式**：把声明代码、环境代码与 `if (表达式)` 拼成一段 JS，用 eval 执行判断。也附上编译原理的劝退忠告。

## 本篇路线

- GenerateCode：声明代码生成
- 拼组：逗号拆分、冒号分流
- isTrue：拼代码 + eval
- 结果与渲染
- 编译原理忠告

## 正文

### 一、GenerateCode

```javascript
export function generateCode(attr) {
  let code = "";
  for (const t in attr) {
    code += `let ${t} = ${JSON.stringify(attr[t])};`;   // 声明，对象也能序列化
  }
  return code;
}
```

把 v-bind 的对象属性生成一行行 `let` 声明。

### 二、拼组：两层拆分

```javascript
for (let i = 0; i < expressionList.length; i++) {
  const set = expressionList[i].indexOf(":");
  if (set < 0) {
    result += expressionList[i] + ",";        // 无冒号 = 直接引用属性
  } else {
    const expr = expressionList[i].substring(set + 1);  // 冒号后的表达式
    if (isTrue(expr, envCode)) {
      result += expressionList[i].substring(0, set) + ",";  // 成立 → 属性生效
    }
  }
}
if (result.length > 0) result = result.substring(0, result.length - 1);  // 去尾逗号
```

表达式先用**逗号**分隔成项；每项再用**冒号**分流：无冒号直接拼，有冒号（`red: obj.x < 2`）走表达式判断。

### 三、isTrue：拼代码 + eval

```javascript
function isTrue(expression, envCode) {
  let result = false;
  const code = envCode + `if (${expression}) { result = true }`;
  eval(code);            // 环境声明 + 条件判断 → 执行
  return result;
}
```

- 先拼 **envCode**（环境声明）——否则表达式里的变量全不存在；
- 再拼 `if (表达式) { 布尔 = true }`；eval 执行后布尔即结果。

实测：`{red: obj.x < 2}` 随 obj.x 变化在 red/blue 间切换，v-bind 动态渲染达成。

### 四、编译原理忠告

> 不懂编译原理**千万别去专门学**——编译是单独学科（学校要学一学期、成效有限）。等以后有余力再说。当前用「拼代码 + eval」这种快速方式替代即可，效果完全够用。

### 五、收官

肯定不如真源码细，但 v-bind 功能基本实现。下一集 v-on。

## 本篇要点

- GenerateCode：属性 → **let 声明代码**（JSON.stringify 兼容对象）
- 两层拆分：**逗号分项、冒号分流**（无冒号直拼 / 有冒号判表达式）
- isTrue = 环境声明 + `if` 拼串 → **eval** 执行返回布尔
- 成立才把冒号左属性拼入 result；最后**去尾逗号**
- 编译原理：不急学，拼代码 + eval 够用

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello！ 这一集来说这个 code.js ，code 点 js，如何根据一个对象，我给它生成出来上面这个声明的这些东西？ 咱来看一下，这个函数名叫啥来着？ Generate Code？
Export function Generate Code ，Generate Code 。 就来做一个这个方法，做一个这个方法。 我把这个 attr 传进来，我把这个 attr 传进来，然后，我就能给它生成一个 code 代码。 最开始我这个 code 什么都没有，然后，我要遍历它这个对象，let 一个 type，in obj，o attr 吧，然后？
要把这个 code 加进来？ 声明怎么声明？ 是不是 light 一个的名字？ time 加上等于加上 JSON 点 stringify obj 点 time？
attr time？ 加上分号结束，这就是一个声明？ light一个名字等于后面写的这段代码？ 这是一个对象的接参形式？
要不然写对象也是这样写的？ ，这就是它的这个代码，代码。
## 然后最后 return code？
声明这一块没有想象那么难？ 声明这块儿，比如说你这里面有啥？ 我这里面都声明啥了？ 这里面？
要的是一个这种结构？ 他这块声明完了之后就会变成这样。 呦我去！ ，light content 等于 panda 分号，第二行 light description。
等于这个分号，第三行，这种带对象的，light obj 等于这样分号。 后面的呢就先删了，先不写了？ 我只要这个接三点 stringify ，你后面即使是个对象也没有关系。 它也会写在上面，它也会写在上面。
这样的话，就出现了声明的这种声明的代码，声明的代码。 那这个 generate code ，就是在这里面用，给它引进来。 这个好像不在这里了？ import generate code from 上级目录下的上级目录下的 util 下的 code 点 js。
把这个啊 code 弄出来了，然后就开始怎么样准备拼组？ 准备拼组这个准备拼组这块，也有点稍微复杂点的地方。 看一下，此处一个 let 一个 result ，初始化，这是要返回的。 负循环它有两个式子？
它有两个式子。 let 一个 i 等于零，i 小于 expression list。 The lines I加加，它有两个式子。 但是你这两个式子都是基于这个环境的，所以这个生成的是环境代码，ENV code，这是这个环境的代码，并不是执行判断那个对错的代码。
## 然后这样，let一个set，位置expression list I点index of冒号
为啥要有这个冒号？ 是不是你这个里面这个判断的时候？ 是不是因为判断这个判断的时候，你是用冒号隔开的？ 我现在分析的，我这每一个表达式是一段这个？
最开始我是用逗号隔开的，变成了第一个表达式和这样的第二个表达式？ 这个里面有个冒号？ 冒号左面是属性，冒号右面是这个里面的表达式？ ，所以要用冒号再拆分一下？
先找一下冒号的位置，先找一下冒号的位置。
## 然后？
If set 大于负一，代表啥？ 有冒号。 Else 代表的是没有冒号？ 那没有冒号就相当于直接是属性？
如果我这块，如果这块我写的直接就是这个？ 就是括号有花括号，虽然有花括号，但是没有冒号。 那这个 read 我相当于什么？ 直接引用的这个？
相当于直接引用的这个？ ，就直接往上拼就行。 ，所以这样的话就是 result 加等于，这是没有这个冒号的情况下。 express list i 加逗号，因为它这里面可能是多个的？
所以要用逗号隔开。 用逗号隔开，有了一个属性了之后，把这个逗号给加上。 有了这个逗号，有了属多有个属性之后，要把逗号加上。 那有说，你最后不多个逗号吗？
没有关系，我最后再把最后一个逗号给它去掉。 result 的 length 是大于零的。 ，那就 result 等于 result 的 substring 零到 result 的 length 减一，把最后这个逗号给它去掉，再 return result。 ，把这个括号给它去掉。
## 然后，再看另一种情况，刚才说的是没有冒号的，然后看有冒号，这就不好弄了？
有冒号的时候是个表达式，然后，这个表达式先拿拿出来一部分，let一个code等于什么？ expression list i 点 substring 点 substring set 加一，为啥 set 加一？ set 是这个冒号的位置？ 加一是它冒号下一个部分的位置？
冒号的下一个部分就是这个的开始了？ 这个表达式的开始了？ ，set加一，逗号，expression，expression list i点lines，把这个冒号的后半段给它截取下来，把这个冒号的后半段给它截取下来，这个是的这个code？ 截取下来之后是这一段。
是这一段，就拿到了这个 code ，拿到了这个 code 了之后，我希望怎么样？ 结合上面的环境声明代码，然后来验证这个结果，这个表达式是否成立？ 所以我这个时候我希望 code 里面我有一个。 export function，判断个 is true。
我希望有个这么一个神奇的方法，可以让我判断是否 is true。
## 然后表达式 expression，然后呢传进来一个环境，环境的代码啊
怎么判断？ 先假定默认的时候都是 false。 看了，假定，就是刚才这种情况。 先假定默认的时候是 false ，布尔是 false 。
## 然后 let 一个 code
最开始用 ENV 初始化？ 为啥用 ENV ？ 是不是最开始得先声明？ 要不然你这里面用到所有的变量我这里都没有？
然后？ Code 看此处这块，加等于什么？ 声明上面都有了？ ，if 左括号加上 expression 加上括回花括号布尔。
等于处？ 你把这块拼起来？ if这个表达式成立的话，我就把布尔给它赋成处，看到了吗？ 变成了一段这样的代码，然后我让它执行if code return 布尔就行了。
这块如果成立了的话，这个布尔就被改成处了； 如果不成立的话，还是它的false，我就return 布尔就行。 我写了个这么个方法。 是不是挺好玩的这玩意儿？ 如果不自己来写编译的这些功能，如果不自己写来不自己不自己来写这个编译的功能，最好的利用的方式就是把它拼成代码，然后用evil。
## 然后，如果你没有学过编译原理的话，我建议你，不用去学，千万不要去学，不要在这个上面浪费大量的时间啊
等你以后这些东西都很熟悉了之后，有足够的充足的时间的话，你再想学再去学去。 否 否则的话，你会把大量的时间都弄在这个上面。 编译不是你一天两天就能学的学得了的。 在学校里要学一个学期，而且还没有什么特别大的成效。
你就像我毕业设计，我就写了一套编译的一个，我的编译是编译的接口，我写了一套编译器，非常的复杂，非常的复杂。 所以，课堂里呢也没有办法讲这个编译，它毕竟和前端这个知识也不太挂钩。 它是编译是个单门的一个学科方向。 所以，你不用去啊想这个编译上是怎么写的？
就用这个 if 这种方式来用一个比较快速的方法来替代，就好。
## 然后，来说这个 if 这块，然后就是 if 就判断了？
Is true ？ 先传进去表达式 expression？ 表达式是 code？ ，然后环境变量是 env code？
然后如果成立？ 如果成立？ 成立就把它左面这个属性给它填进去？ 把它左面这个属性给填进去？
result 加等于它左面这个还记着吗？ 成立的话就把这个 right 给它附在这儿？ 这个式子只要成立，那我就把这个属性给它填上去？ ，如果成立的话，那就是 express list i 点 sub list 零到 set。
别忘了最后加个逗号！ 因为最后把这个逗号给删掉。 这个就是一个让它执行这一块的内容，让它来执行这一块的内容，判断这个东西需不需要设置上去的？ 需要需不需要设置上去？
来执行一遍看看。 Console点log result。 来执行一下？ 这会儿打印了一个 red？
给返回了一个 red，那这面就是这会儿肯定是 is true 了？ ，肯定是 is true 了。 那来改一下这个里面的值，让它我让它不入成立，让它不入这个成立。 它也是一个复杂的式子？
也是个复杂的式子。 它就变成蓝色的。 可以用这样的方式来把这个东西给它完成。 可以用这样的方式来把这个属性重新的进行渲染，重新进进行渲染。
这就是 V 杠半的这一块，V 杠半的这一块，大概就是这么一个实现的逻辑。 肯定没有人家真正的源码写的那么细，但是把这个功能基本上实现，把这个功能基本上实现。 ，那就是 V 杠半的了。 那下一集来说这个 V 杠 on 好吧？
下一集来。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-mvvm-master/frontend-mvvm-master/core/util/Code.js`**

```javascript

export function generateAnnoCode(obj) {
    let code = "";
    for (let temp in obj) {
        code += "let " + temp + "=" + JSON.stringify(obj[temp]) + ";";
    }
    return code;
}

export function isTrue(expression, env) {
    let bool = false;
    let code = env;
    code += "if(" + expression + ") {bool = true;}";
    eval(code);
    return bool;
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

![douyu.png](../../assets/img/cae1c5081675.jpg.jpg)

*douyu.png*

![main_bg.jpg](../../assets/img/7ab9c001dcfe.jpg.jpg)

*main_bg.jpg*

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~5e24c2b5.md)

---

⬅️ 上一篇：[属性解析-v-bind-表达式解析](16-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-bind-%E8%A1%A8%E8%BE%BE%E5%BC%8F%E8%A7%A3%E6%9E%90.md) ｜ 下一篇：[属性解析-v-on绑定事件](18-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-on%E7%BB%91%E5%AE%9A%E4%BA%8B%E4%BB%B6.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
