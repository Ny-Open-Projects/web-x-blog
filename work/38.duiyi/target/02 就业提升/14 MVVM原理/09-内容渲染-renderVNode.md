# 内容渲染-renderVNode
> **合集**：Vue 生态 ｜ **模块**：14 MVVM原理 ｜ **阅读**：约 13 分钟 ｜ **篇目**：1314 / 2037

**导语**：手写 MVVM——正式渲染 **renderNode/renderMixin**：递归虚拟 DOM 树 + 模板取值工具 getValue。

## 本篇路线

- renderMixin 与 _render
- renderNode 递归渲染
- node2Template 反查模板
- getValue：点路径层层推进
- objs 数组的设计预留

## 正文

### 一、renderMixin 与 _render

init 完成后梦想一句 `this._render()` 全量渲染：

```javascript
export function renderMixin(Due) {
  Due.prototype._render = function () {
    renderNode(this, this._vnode);   // 从根节点渲染整棵树
  };
}
```

### 二、renderNode 递归

```javascript
function renderNode(vm, vnode) {
  if (vnode.nodeType === 3) {                        // 文本节点才渲染
    const templates = vnode2Template.get(vnode);     // 反查该节点的模板
    if (templates) {
      let result = vnode.text;                       // 原串不动，产出新串
      for (const t of templates) {
        const value = getTemplateValue([vm._data, vnode.env], t);
        result = result.replace("{{" + t + "}}", value);
      }
      vnode.elm.nodeValue = result;
    }
  } else {
    vnode.children.forEach((child) => renderNode(vm, child));   // 标签向下递归
  }
}
```

**遍历树形结构到处都是递归**。

### 三、objs 数组的设计预留

getTemplateValue 第一参数是**数组**——为什么？模板变量可能来自：**Due 根数据 / 父级节点环境（如 v-for 的 t）/ vnode.env**——先预留多源查找。

### 四、getValue：点路径层层推进

```javascript
// utils/ObjectUtil.js
export function getValue(obj, name) {   // name 可能是 "key.a" 带点路径
  if (!obj) return obj;
  const nameList = name.split(".");
  let temp = obj;
  for (let i = 0; i < nameList.length; i++) {
    if (temp[nameList[i]]) temp = temp[nameList[i]];   // 有就下一层
    else return undefined;
  }
  return temp;
}
```

**for 循环每圈递进一层**——与递归等价，此处用循环（有兴趣可自行改递归）。

## 本篇要点

- **_render → renderNode**：nodeType===3 渲染、否则递归 children
- **vnode2Template 反查**该节点全部模板，replace 生成新串
- getTemplateValue 传 **objs 数组**（多数据源预留）
- **getValue 拆点路径层层推进**（循环版递归）
- 先搭架子，缺什么往上加

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，Hello。 ，前几集，说了这个构建虚拟DOM，然后呢也说了这个创建了一个这个渲染的索引。 在说完这个索引了之后，这一集来正式的来开始渲染，正式来开始渲染。 ，我希望，在这个 init 了之后， init 就是把所有东西都初始化了，初始化了之后，我只要轻轻的调用一下 this 点什么这个下划线 render ，就能进行渲染。
当然，当然了，这只是我的一个梦想？ ，所以，我需要有这么一个 render 的方法，我需要有这么样的一个 render 的方法，所以，此处引入一下 import。 我希望，可以有一个 render mix in，混入一个。 从哪儿混入？
从这个 render .js 里，当然现在还没有。 现在还没有，render mix 传进去的有益。 我希望是以这样的方式来混入进去，mix in。 ，当然这个方法现在还没有？
所以，得来创建一个这个方法，得创建一个这个方法。 ，怎么玩儿？ 还是跟其他的地方一样，先找一个空地儿，从这边。 ，export function叫啥来着？
Render mixed in？ ，把DUE传进来。 给这个DUE的原型上prototype，给它的原型上加一个方法render方法。
## 然后，来调用一个方法啊
我希望来调用一个方法就能帮此处这个进行渲染。 调用哪个？ 调用这个。 Render node. ，传入一个 VM，传入一个 V node. ，就是我给它传进去一个 node. ，它把这个 node 以及这个 node 之下的所有的节点全都给我渲染了. ，我希望是这样的，所以，我就可以 render node this this的 V node？
把这个当前这个 Vue 对象的这个根节点给它传进去。 ，把这个根节点给它传进去，这样的话它就可以来进行渲染了？ ，那看这个 render node ，那这个 render node 怎么写？ 它其实还是要建立一棵树形结构？
建立这个 V node 的这个虚拟 DOM 树？ ，但是只有在一种情况下才渲染。 现在是要渲染什么？ 是不是要渲染这些文本？
要把带有这个模板字符串的文本给它渲染成要的数据。 要把这种文本特殊格式的文本给它渲染成数据。 那前提它本身得是个文本节点？ 如果它不是文本节点，它连文本都没有，就不用渲染？
那前提得是个文本节点。 那得判断 v node 的 node type 得等于三，它是个文本节点，才能渲染，是个文本节点。 否则，否则，我就让它去向下找去？ 就别在这儿了？
否则就让它向下找去。 说明完。 let i 等于零，i 小于 v node 点 children 的 length。 来，佳佳，往下渲染，render node v m v node 点 children。
如果它是文本节点，我就看看能不能有没有需要渲染的。 如果它不是文本节点，那这里除了文本节点那就是标签了？ ，那就往下走去。 ，让它往下走去。
那好了，是文本节点的话怎么办？ 是文本节点的话怎么办？ 是文本节点的话，刚才是不是建了索引了？ 是不是能够通过 node 来找出所有的模板来？
能通过 node 来找出所有的模板了。 templates 等于什么？ we node to template 点 get 。 把这个当前的这个节点传进去。
看看能拿出来一堆模板吗？ ，看看能不能拿出来模板。 If templates，就是我得能拿得出来值，就代表的是我这个节点下是有模板的。 这样的话是代表我这个节点下有模板。
你看一下这个总体的这个情这个结构。 现在代码少还能看得清。 总体的这个结构就是，如果传进来的是文本节点，我就要渲染它啊； 如果传进来的不是文本节点，那我就向下递归。 ，这是个递归，向下递归。
这个便利树形结构的时候，基本上到处都用的是递归。
## 然后，下面分析，let 一个 result 等于 we node 点 text 啊
看好了，这个 text 的是不变的，这个 text 的是原来的这个串，是不变的。 把给它新弄出来一个 result 。
## 然后要干？
把所有的模板的这个形状的东西全都给它怎么样替换了？ ，全都给它替换成值，但是有个前提，这个值我得能拿得到？ 啥意思？ 比如说我要有一个 content，我这个 data 里面得有这个属性，我才能渲染？
没有这个属性，我渲染什么？ ，前提是我得有这个属性。 那我到底有没有这个属性？ 我也不知道。
我写一个方法来获取，此处写一个方法来获取，写一个什么？ 写一个。 function，get template value，传进来一个，obj s吧，然后传进来一个 template那个，传出来这个一堆这个对象，我要从这一堆的对象里面来找到有没有这个东西，来找到有没有这个东西，然后我看一下在哪掉。 ，我那代码？
Render node？ Render node，这块有个，这块有一个这个 result？ 要拿到这个串了，拿到这个串了。 拿到这个串了之后，我希望怎么样？
我希望去 get template value？ ，我要把这个的值给它拿出来，从哪里拿？ 从vm的点儿data里？ 从这个里面呢，看看能不能从这个里面拿出来。
这个是当前这个节点，我看看放错地儿了？ ，这个是这个当前节点的这个位置？ 此处个for循环，因为这个tablets是个啥？ tablets是个数组？
一个节点下可能有多个模板？ ，这样的话，能够拿到一个什么？ 能拿到一个value？ ，template value，这样的话就能拿到一个value。
## 然后，来输出一下，看搜了点log
template y零，来输出一下这个模板的值，咱来输出一下这个模板的值。 ，调 render 我看一下能不能打印出来。 调 render ，看一下我这里面还没写？ ，这里还没写。
这里面为什么是 obj S ？ 有没有注意到为什么要传个数组？ 你直接就从一个地方来拿不就得了吗？ ，是因为这样的，这块是一个预留。
为什么要这么写？ 是因为，当前，当前节点的参数，可以来自于 DOE 对象？ 或者是 VOE 对象，也可以来自于负极节点？ 就是最早的时候说的那个，它有一个参数的问题，比如说，比如说我这块写一个。
l i 有个 v 杠缝 t in list t 的 a，那你说这个 t 点 a 是来自于这个 v u e 对象吗？ ，或者是来自于这个 d u e 对象吗？ 没有？ 这个对象里面根本就没有 t 这么个变量？
所以说这个东西，下面这个节点，它的参数未必是来自于。 根路径，也有可能是来自于它的父级节点，也有可能是来自于它的父级节点，有这种情况。 所以，先给它预留一下，先给它预留一下。 实际上，它还可以来自于 vno 的点儿 env 。
当然了，这个 env 现在是空的，可以先写上。 这个，是来自于我当前的这个变量以及我全局的变量。 ，我当前的变量以及我全局的变量。 好啦，有了这么一个东西，下面分析能不能打印的出来吧？
我不是，还没写？ ，那来写一下。 我要想获取这个里面的值，怎么来获取？ ，负循环？
因为这个 OBJ S 它毕竟有多个？ let 一个 i 等于零，i 小于 OBJ S 点 length，i 加加。
## 然后？
Let一个time。 我希望，我把这个OBJ I和这个名儿放在这儿，就有一个方法能够帮我给它把这个值给拿出来。 我这样的话，我写一个工具。 创建一个包叫Utils，Utils吧。
来创建一个类叫做Object。 util，然后？ 我创建一个方法 export function啊 get value，传进来一个 obj，传进来一个什么？ 传进来一个 obj，传进来一个，那什么 name 吧？
因为这个 name 可能是什么形式？ 可能是比如说刚才的 key .a？ 带点儿。 你要说 key 的话，我就直接看一下有没有就行了。
但你这一带点儿就麻烦了？ ，所以说要能兼容得了这样的情况啊！ 如果这个 OBJ 什么都没有，那就直接 return OBJ 。 如果 OBJ 啥都没有，那你就别拿了？
然后， let 一个 name list 等于 name 的 split，用什么来去来分割？ 用点儿来分割？ ，因为 a 点 b 是 a 这个属性下的 b？ ，然后我这个 name list 的，它就有一个。
集合了，然后我层层推进，看好了。 如果是 key 点 a，那当前属性下如果有的话，那当前这个对象里面是不是一定得有个 key？
## 然后，我在这个 key 这个对象里面再找 a？
所以说我要一层找，先找这个最外层。 let a time 等于 object，for 循环，那这个 i 等于零，i 小于。 name list.点length，来加加，来看一下。 这个if temp是当前这层路径？
看它谁？ name list i。 最开始的时候，这个i为几？ i为零？
那就是这个key？ 相当于就这个key？ 我看这个temp下有没有这个属性，如果有这个属性怎么办？ 我让temp等于。
这个，我就往下走一层。 如果没有这个属性，return undefined。 第一范对，return undefined。 如果最后走到了末尾了，return time就这个值。
这个，也是一个递进的一个双一种方式，它可以用递归，它可以用递归，但是我没有用递归，我用了一个 for 循环，就像这种东西，递归和循环都能做。 你可以，要是有兴趣的话，可以自己想一想这个递归的方式怎么来做。 这个是一层的去找，这个 for 循环每循环一圈儿，这个属性就递进一层，通过这儿来递进。 ，这个 for 循环每循环一圈，这个属性就递进一层。
这个是算法里面很常用的一个、很常见的一种方式。 那我希望，可以 get value？ 我希望我可以 get value，直接就可以拿到它。 那就是 objs 的第一个，然后，拿出来哪个？
template name？ ，如果 type，不等于空，就代表拿出来了？ return type，然后，不然的话就继续往下找。 走到最后了都没有，那就是return，空了，那就是return空了。
这个，就是获取这里面的值，层级以层级递进的方式来获取里面的值，以层级递进的方式来获取里面的值。
## 然后我看一下，刚才在哪儿掉的？
刚才在这儿掉的？ ，下面分析，能不能打印出来这个纸？ obj.点js？ 能够打印出来这个纸？
Panda Panda say hello, Panda say hello？ 打印出来了三个。 打印出来了三个，所以呦我去，这个它给填的位置没有填在最顶上。 ，所以说这个功能上基本上就OK了？
拿出来的这个值了之后，我要做的事情是什么？ 我要做的这事情是不是替换？ 我得先看看有没有这个值，有值才能替换，没有值你就当它没有？ 没有值你就当它没有。
有值的话怎么替换？ result等于result的。 Replace替换方法？ 替换方法把谁给替换了？
带有这个模板的？ 得拼接一下，因为现在这里面只有值了，没有这个模板的这个括号了。 ，把这样的结构的替换成 template value，把这样的结构的替换成 template value。 就OK？
## 最后一圈圈循环都完事儿了之后，这个result的值是不是就是代表的这个当前节点的一个应该有的一个值了？
那就v node的element第二node value还知道这个值吧？ 这个属性吧？ 这个呢就是每一个标签里面都有个node value。 如果你这个是个文本，这个标这个节点是个文本节点，那它这个node value就是你这个里面这个文本的内容。
## 然后重新给它设置一下，设置成新的内容
这样的话就完成了渲染？ 你好，Panda，Panda say hello，Panda say hello，这样的话就完成了最最基本的渲染。 当然了，如果只有这样的话，它这个VUE也就没有什么功能。 实际上这个也没有什么东西。
如果现在还有一些功能没有实现？ 比如说我修改了一下属性，它这个值是不会变的？ 因为在这个Proxy里面还没有做这样的功能。 这个 proxy 里面，当修改了之后，还只是打印，还什么都没有做。
要逐渐的要把这些都给加进来。 还有一些参数？ 比如说这个 v-bar band，v-bar on？ created ，v-for？
讲几个常用的，v-bar model ，这样的这个双向数据绑定。 那后续开始逐渐的来讲。 本篇，就主要的来说一下，当初始化完了之后，如何一次性的进行一次渲染，进行一下渲染。 这个 render node 以后会经常用。
哪个节点改了，就 run the node 哪个节点； 哪个节点改了，就 run the node 哪个节点。 ，那本篇就先到这里。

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

**`frontend-node-master/frontend-node-master/5-4. CSRF攻击和防御/spider/fetchBooks.js`**

```javascript
// 抓取豆瓣读书中的数据信息
const axios = require("axios").default;
const cheerio = require("cheerio");
const Book = require("../models/Book");
/**
 * 获取豆瓣读书网页的源代码
 */
async function getBooksHTML() {
  const resp = await axios.get("https://book.douban.com/latest");
  return resp.data;
}

/**
 * 从豆瓣读书中得到一个完整的网页，并从网页中分析出书籍的基本信息，然后得到一个书籍的详情页链接数组
 */
async function getBookLinks() {
  const html = await getBooksHTML();
  const $ = cheerio.load(html);
  const achorElements = $("#content .grid-12-12 li a.cover");
  const links = achorElements
    .map((i, ele) => {
      const href = ele.attribs["href"];
      return href;
    })
    .get();
  return links;
}

/**
 * 根据书籍详情页的地址，得到该书籍的详细信息
 * @param {*} detailUrl
 */
async function getBookDetail(detailUrl) {
  const resp = await axios.get(detailUrl);
  const $ = cheerio.load(resp.data);
  const name = $("h1").text().trim();
  const imgurl = $("#mainpic .nbg img").attr("src");
  const spans = $("#info span.pl");
  const authorSpan = spans.filter((i, ele) => {
    return $(ele).text().includes("作者");
  });
  const author = authorSpan.next("a").text();
  const publishSpan = spans.filter((i, ele) => {
    return $(ele).text().includes("出版年");
  });
  const publishDate = publishSpan[0].nextSibling.nodeValue.trim();
  return {
    name,
    imgurl,
    publishDate,
    author,
  };
}

/**
 * 获取所有的书籍信息
 */
async function fetchAll() {
  const links = await getBookLinks(); //得到书籍的详情页地址
  const proms = links.map((link) => {
    return getBookDetail(link);
  });
  return Promise.all(proms);
}

/**
 * 得到书籍信息，然后保存到数据库
 */
async function saveToDB() {
  const books = await fetchAll();
  await Book.bulkCreate(books);
  console.log("抓取数据并保存到了数据库");
}

saveToDB();
```

## 技术图示

![hashiqi.jpg](../../assets/img/8b057fa1bda0.jpg.jpg)

*hashiqi.jpg*

## 相关资料

- [资料.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~151340eb.md)
- [资料.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20%E5%89%8D%E7%AB%AF%E5%BC%80%E5%8F%91%20HTML%2BCSS%20%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99_%E8%B5%84%E6%96%99~43adee9d.pptx)

---

⬅️ 上一篇：[内容渲染-构建模板节点索引](08-%E5%86%85%E5%AE%B9%E6%B8%B2%E6%9F%93-%E6%9E%84%E5%BB%BA%E6%A8%A1%E6%9D%BF%E8%8A%82%E7%82%B9%E7%B4%A2%E5%BC%95.md) ｜ 下一篇：[内容渲染-修改属性后自动渲染](10-%E5%86%85%E5%AE%B9%E6%B8%B2%E6%9F%93-%E4%BF%AE%E6%94%B9%E5%B1%9E%E6%80%A7%E5%90%8E%E8%87%AA%E5%8A%A8%E6%B8%B2%E6%9F%93.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/vue.md)
