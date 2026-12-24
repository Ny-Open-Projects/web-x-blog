# 属性解析-v-bind-表达式解析
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 12 分钟 ｜ **篇目**：1321 / 2037

**导语**：手写 MVVM——v-bind 升级：**对象语法解析**（`{red: obj.x < 2, blue: obj.x > 2}`），三步流水线拆解。

## 本篇路线

- 对象语法与正则识别
- 三步流水线
- 第一步：环境变量合并
- 后两步预告
- 逐层解决问题的范式

## 正文

### 一、对象语法与识别

```html
<span v-bind:class="{red: obj.x < 2, blue: obj.x > 2}">文字</span>
```

- 无花括号 → 直接引用变量（上节已实现）；
- **花括号包裹 → 对象语法**，正则识别：`/{[^{}]+}/`。

### 二、三步流水线

```javascript
// 提取花括号内内容（trim 防手滑空格）
const str = value.substring(1, value.length - 1).trim();
// 逗号拆成表达式集合
const expressionList = str.split(",");
// 解析表达式 → 结果写回属性
const result = analysisExpression(vm, vnode, expressionList);
vnode.elm.setAttribute("class", result);
```

**每层只解决一个小问题**——写代码的通用范式。

### 三、第一步：环境变量合并

表达式里要用 `obj.x`——变量从哪来？新建 util：

```javascript
export function getEnvironmentAttr(vm, vnode) {
  const result = mergeAttr(vm._data, vnode.env);     // data + 当前环境
  result = mergeAttr(result, vm._computed);          // computed 也要（架子先搭）
  return result;
}
```

**需要什么往上添什么**——架子搭好后扩展就很容易（methods 等同理）。

### 四、后两步预告

- **判断表达式是否成立**：提取符号（>/</!=…）与前后值再比较——下节细讲；
- 成立则把对应属性（red/blue）拼进 result。

### 五、范式

写这种「解析器」式代码：**一层解决一个小问题、层层递进**，最后把小问题逐个击破——每层都简单可测。

## 本篇要点

- v-bind 对象语法 = **花括号 + 逗号分隔的「类名: 表达式」**
- 流水线：**substring+trim → split(",") → analysisExpression**
- 环境变量 = **mergeAttr(data, env, computed…)**——按需往上添
- 每层只解决一个小问题
- 下节：表达式真假判断

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello！ 这一集来说一些这个特殊的一些情况。 ，昨天前文，只说了一个 v 栏杠 span 的一个普通的情况，就是后面直接是这种直的。 那这一集呢来说一种复杂的，就是这个带个样式。
那我这个带个样式，这个时候怎么办？ 带个样式。 ，那我在这个页面上我写点特殊的吧，我写点特殊的吧，来一个 span，一二杠。 ，随着这个往后，咱这个页面上的这个东西也越来越多了，复杂了起来了。
到现在为止，它还是好使的？ ，来个我的天，我的天！ 再来一个我的地，我的地！
## 然后这个我的天，我给它绑定一个属性，看好了，这个v-bar半v-bar半的class
getElementClass给它绑那个什么？ 把给它绑那个哈哈。 写个样式，写个样式，style点儿哈，呸，点red吧，color red，给它设置个字体，然后，来一个属性哈，值是red。 ，这个哈哈，我让这个我的天，用这个哈哈这个属性，然后那个哈哈这个属性值是红的，下面分析能不能显示的出来。
## 然后这块再添个非常第二，第二？
我的天，是红的，没啥问题？ ，然后再看这个我的地，我写个复杂点的，玩个复杂点，玩简单的就没意思了。 v杠半的冒号class，也不一定有多复杂，就是一般的。 看好了，red这个？
冒号什么情况下成立？ ob接点x小于二，这个复杂了吧？ 这个复杂了。 这回我这个东西应该就不好使了，他就懵了？
我刷新了一下，它不动，它不识别这种语法。 ，它不识别这种语法，为啥？ 它也不是个属性值，我去 get y 六的时候，这种值我也 get 不到？ 我 get 不到，我怎么来执行？
没有办法。 我用的这个得是中文，得是英文。 我看是不是英文，我再重新输入一下，是英文。 ，那这种时候语法该怎么写？
这种时候代码该怎么写，才能把这个东西给分析出来？ 这个时候，就稍微会。 复杂一些了，这就要复杂一些了。 看，本篇，应该是一节不好讲完，可能要分几节来讲。
首先看这个微杠杆的，我要首先看它是不是带语法结构的。 如果没有花括号这种引着的，它就是去访问一个变量。 那有花括号引着的才特殊。 那来判断一下花括号。
那前文写的这种数学是 else 里的这种情况？ ，不带花括号的。 带花括号是怎么写？ 正则？
正则以什么为开始的？ 以尖为开始的，以什么为结束的？ 这个可以，逗号符，一对花括号，就代表是用花括号括着的。 这个里面随便，字符、非字符都可以，多个，这样的 test value 。
就是有模板的，否则的情况下就是没有模板的。 有模板的怎么办？ 有模板的怎么办？
## 首先，我要把这里面的内容先给它弄出来？
我先把它里面的这个东西给它弄出来。 ，把这个花括号相当于给它去掉，let一个s t r等于value点substring，跳过开头，跳过结尾。
## 最后，别忘了点儿 trim ？
为啥？ 因为它有的时候这块会写了很多的空格。 这样这种地方，它会写空格，看到吗？ 这块有个空格。
你不 trim 的话，就带着空格这块。 其实不 trim ，反正也没什么大问题。 但是为了规范，为了避免一些问题，尽量 trim 它。 ，为了避免一些问题，尽量 trim 它。
然后，来试验一下，来看一下这个后面的这些东西。 ，如果有两个的话，比如说有两个的话，逗号，blue，冒号，o b间的x大于二？ 这个比刚才更复杂一点了吧？ ，就玩这种。
color，blue，这样的话它的颜色会。 ，再变一下。
## 然后，看，它这个变了？
blue冒号。
## 然后，各种属性之间呢用的是逗号隔开？
现在是在用逗号隔开。
## 然后先用逗号来进行拆分啊
它用逗号隔开了，就先得用逗号来进行拆分。 let一个，现在是，let一个expression list。 ，表达式，表达式的一个集合。 Split，逗号。
先把它用逗号给拆分开，先把它用逗号拆分开。
## 然后，我希望干一件事儿，就是解析表达式，analysis expression
analysis expression, vm vnode expression list.，来解析这个表达式。 ，这是个表达式的集合？ 来解析。
## 然后解析了之后，我希望能够 let一个result等于analysis expression, vm vnode expression list
这是一个表达式的集合？ ，然后 v node 的 elm 点 set attribute ，就给它设置这些属性就得了。 ，设置这个，它有一堆表达式？ 这个表达式最后会有一个结果，那我就给它设置这个结果就得了。
一个是 key，一个是，不知道，反正我不管，我最后我要的就是一个结果，我不管的是这个里面。 你后面写了多大串儿？ 不管我最后要的就是我这个class等于啥？ 我要的就是这个class等于啥？
那这个result就希望解析出来的就是这个class等于啥？ 这回就把这个矛头集中在这儿了，集中在这个方法里。 你会发现，写这个代码都是一层解决一个小问题，一层解决一个小问题，层层的这样递进。
## 然后，最后把这个小问题一个的给解决
然后？ 现在？ 我需要两个东西。 你看，它这里面在执行里吧？
这里面在执行，它用的啥？ obj 的 X ，这那的？ 一个我需要啥？ 一个是我需要的是这个变量？
我得要这个变量，把变量给我弄出来，把变量给我弄出来，因为这个变量，有我这个全局的，整个这个 VOE 的这个对象的变量，还有什么？ 还有，如果我这个东西是在这个 list 里面。 ，那还有我当前的这个变量？ 我还有可能有当前的变量。
那我要把这个变量弄出来，获取当前环境的变量，这是第一个。 获取出来变量了之后，然后怎么办？ 你会发现这边是什么？ 这个是一个生效的？
其实就是判断一个 if？ 其实就是一个 if 条件。 就这个if条件，我要判断这个表达式成不成立，我要判判断的是不是就是这个表达式成不成立？ ，然后，我要做一个东西，就是来判断表达式是否成立，判断这个表达式是否成立，然后，就可以来怎么样了？
来来这个我看一下code，判断表达式是否成立。 成立，然后就来拼组 result ，然后就来拼组这个 result ，这么三个步骤，其实每一个步骤都挺难，每一个步骤呢都不是很简单的。 那挨个来做一下吧，好吧。
## 首先来第一个，获取当前环境变量， let 一个 attr ，就相当于是我要用一个对象
我要有这个对象进做这个属性，我希望是 get environment attr，然后我只需要给它传进去我当前的整个的对象以及当前的节点就OK，我希望通过这个方法能够弄到，然后，我建立一个工具吧，好吧，我想想这个在哪儿建比较划比较合适，是在这个 object 的 UTL 里。 在 object 对应它有零，来个 export function 这个，一个 vm，一个 vnode ，如何能够把这个变量给它组合起来？ 其实这个很简单，之前就写了这个方法了？ Let 一个 result 等于什么？
Merge attr 看什么？ 合并 vm 的下划线 data，逗号 v node 的 env。 是不是简单？ 因为之前写过这个 merge h t a 这个 a t t r，所以这个感觉简单。
## 然后 let 一个 result 等于 merge a t t r 啊
刚才的这个 result ，这不用再 let 了。 result v m 的下划线 computed ，现在还没有这个 computed？ ，还没写这些额外的一些属性呢。 先把这些东西给加上。
你要需要什么就加。 这块，这个 master 的 computer 的，你就需要什么你就往上加。
## 然后，我就先加这么一个东西， return result ， return 一个 result 啊
这样的话，这个东西就放在这儿了？ ，就放在这儿。 好，这个情况来了之后，然后看一下该怎么弄。 get attr，把这个东西导进去，逗号控制这个，它是个工具，所以在哪都能引。
这样的话，能拿到这个attr？ 就可以拿到这个attr了。 其实之后，再还会再给最后加上这个什么 computed methods ，然后 create 方法，然后呢这些往里面判断参数的时候，现在都没有往上填，之后呢你需要什么你就往上填什么就行。 ，你需要什么往上添什么就行了。
现在先把这个架子搭起来。 架子搭起来之后，以后需要什么你就自己往上添，就会变得很容易。
## 然后，这个判断表达式是否成立，你说这个怎么判断？
判断表达式是否成立？ 你说，此处解析一下中间的符号是不等于，还是大于号，还是小于号？ 把前面这个、后面这个都把它变成。 值？
我有说，我先把这个值提取出来，再判断这个是大于号还是小于号，然后再把后面那个值提取出来。
## 然后有的时候你还得判断这后面这个是值吗？
你看这个，这个二它是个值吗？ 它什么都不是？ ，这块还有可能我写给你表达式，我还给你写个复杂点的二加一，你就说你怎么判断吗？ 不好判断？
根本就不好判断。 所以这种情况还怎么办？ 所以人家才有编译。 人编译原理，它可以识别你的整个 JS ，可以编译你的 JS，然后，然后再执行？
所以他们要写一个非常复杂的编译器。 但是要想不写编译器，用一种简单的方式给它做出来，怎么做？ 用一个简单的方式给它做出来怎么做？ 你看，这一块代码我能取出来吧？
这一块代码我能取出来吧？ ，我回来，这一块代码我能取出来吧？ 我站在这儿？ 我给它组成一个执行环境，我给它组成一个执行环境，组成一个什么执行环境？
就是 if 这个 return 出？ else return first？ 我给它写好一块代码，然后只有这一块代码怎么样？ 我写好一块代码，只有这一块的代码让人填进来，然后怎么执行？
比如说这块是一串代码，这块现在是一串代码了，这块现在是一串代码。 那你说这串代码怎么执行？ 这串代码怎么执行？ 是不是一我就执行了？
一我就执行了，然后我就能获取到了？ ，我用这样的类似于这样的方式，我要构建一个执行环境，我要构建一个执行环境！ 我希望呢可以有一个方法，我希望可以生成一个方法，比如说 generate code、let 一个 code ，生成一个 generate code。 Generate code这个方法，把这个attr传进去，把这个刚才这个属性传进去，就可以有刚才这个环境，就可以有刚才以上的这个部分的这个环境。
## 然后再来搞下面的这个代码，然后再来搞这个下面的代码啊
下面分析，这种东西该怎么写？ 那新建一个。 ，新建一个，新建一个 code 。 这个代码最后相当于怎么样的？
就像我刚才这样的代码，我在这里面就直接写了，比如说 if 这个？ 但是这个时候，比如说我在上面这个布尔，一个啥？ 布尔一个 flag 等于 first。 ，然后？
如果它这个成立了，我就让 flag 等于 true，如果不成立，我就让 flag 等于 false？
## 然后最后我就看这个 flag 成不成立就行了？
我就看这个 flag 成不成立就行了。 ，然后但是这个 OBJ X 没有？ ，所以我前面得构建一些东西？ 比如说构建一个 var 一个 OBJ 等于什么玩意儿。
我得构建这种东西？ 那你说这种环境变量哪来？ 这种环境变量哪来？ 把这块现在全都注释掉。
这种环境变量是不是就从这儿来？ 就从这个给传进传东西的这个地方来？ 刚才他拿出来了环境变量，刚才是不是在这个里面取出来了环境变量？ 给我组装成一个对象。
那我现在就要把这个对象给解析开，把它给解析成代码的形式给它写上来。 那这个过程如何解析？ ，这是一套这样的算法。 后续来说。
后续来说这个 code 这个 js 到底该怎么写？ 如何把它挨个给解析下来？
## 然后如何最后给它做成一个可以判断这个执行的这种情况？
来执行一下它那段代码，然后下面分析是否能够成立？ 后续来讲这个 code js ，这块还是稍微有点复杂。 后续来说。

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

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~69371970.md)

---

⬅️ 上一篇：[属性解析-v-bind](15-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-bind.md) ｜ 下一篇：[属性解析-v-bind-自动执行表达式](17-%E5%B1%9E%E6%80%A7%E8%A7%A3%E6%9E%90-v-bind-%E8%87%AA%E5%8A%A8%E6%89%A7%E8%A1%8C%E8%A1%A8%E8%BE%BE%E5%BC%8F.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
