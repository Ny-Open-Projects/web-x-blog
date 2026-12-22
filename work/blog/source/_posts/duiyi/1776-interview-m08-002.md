---
disableNunjucks: true
title: "Vue 虚拟 DOM 面试题：从对象描述到 patch 与模板编译"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# Vue 虚拟 DOM 面试题：从对象描述到 patch 与模板编译
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 31 分钟

「如何理解 Vue 的虚拟 DOM」是一道很宽泛的面试题，考官想听的是你到底理解了多少。这篇按四块来答：它是什么、为什么需要、怎么变成真实 DOM、和模板是什么关系。别背定义，把每块背后的原因讲清楚，再用自己的语言串起来。

## 你将学到
- 虚拟 DOM 本质上是怎样的一个对象
- 为什么每个组件都有自己的虚拟 DOM 树
- render 调用频繁会带来什么性能问题
- 首次渲染和更新时分别走哪条路径
- elm 属性和 patch 最小量更新怎么配合
- 模板字符串为什么要编译成 render 函数
- 预编译为什么能省掉运行时开销

## 一、先把回答拆成四块

宽泛题最怕只答一句「普通 JS 对象」。更稳的答法是主动分层：第一，虚拟 DOM 是什么；第二，为什么需要它；第三，它怎么变成真实 DOM；第四，它和模板是什么关系。每一层都能往下讲两三句，内容自然就丰满了。

先看它的结构。虚拟节点就是一个普通对象，tag 描述标签名，data 描述属性，children 描述子节点。它只负责描述界面长什么样，本身不显示任何东西。

```js
const vnode = {
  tag: "div",
  data: { a: 1, b: 2, id: "app" },
  children: []
};

console.log(vnode);
```

## 二、虚拟 DOM 是一个普通 JS 对象

验证方法很简单。在任意组件的 mounted 里打印 this._vnode，就能看到这棵树。下划线开头的属性是内部属性，项目里别依赖它，但拿出来观察完全没问题。

```js
export default {
  mounted() {
    console.log(this._vnode);
  }
};
```

看到的结构里，tag 是 div，data 里记着 a、b、id 这些属性，children 数组里放着 img 和 HelloWorld 这样的子节点。组件树是什么形状，虚拟 DOM 树就是什么形状。

## 三、每个组件都有一棵自己的树

Vue 里每个组件都有 render 函数，render 通过 h 函数创建虚拟 DOM。一个组件负责描述自己那一部分界面，所以父组件和子组件各自有一棵树，互相对应。

```js
export default {
  render(h) {
    return h("div", { class: "hello" }, [
      h("h1", "标题一"),
      h("h2", "标题二")
    ]);
  }
};
```

组件更新时也只重新渲染自己的虚拟 DOM。某个子组件的数据变了，就重跑这个子组件的 render，不会把整棵组件树都拖进来。这一点在回答里值得单独提一句。

## 四、为什么不用 render 直接建真实 DOM

Vue 的设计是这样的：组件创建时运行一次 render，之后只要视图依赖的数据变了，就重新运行 render。调用频率很高。如果每次 render 都直接创建真实 DOM，代价会非常大。

真实 DOM 对象上的属性多得惊人，属性里还套着属性，背后还有一长串继承链。更麻烦的是创建、更新、插入都可能触发重排重绘。有个简单对比：循环一千万次创建普通 JS 对象只要一百多毫秒，创建真实 div 要四秒多，差了四十多倍，而且这里还没把节点插进页面。

```html
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>DOM 对比</title></head>
<body>
<script>
var times = 10000000;
console.time("js object");
for (var i = 0; i < times; i++) { var obj = {}; }
console.timeEnd("js object");
console.time("dom object");
for (var j = 0; j < times; j++) { var div = document.createElement("div"); }
console.timeEnd("dom object");
</script>
</body>
</html>
```

所以虚拟 DOM 的意义是用轻量对象替代真实 DOM 去反复计算，把昂贵的真实 DOM 操作尽量推迟、尽量减少。

## 五、首次挂载与更新时的两条路径

虚拟 DOM 不会自己显示出来，最终还是要生成真实 DOM。这要分两种情况说。

首次渲染时，运行 render 生成虚拟 DOM 树，按照树创建真实 DOM，挂到页面合适的位置。每个虚拟节点通过 elm 属性记住自己对应的真实 DOM。这一步省不掉创建，所以首次渲染其实不如直接操作真实 DOM 快，因为多了一步生成虚拟 DOM。

```js
function mount(vnode, container) {
  const elm = document.createElement(vnode.tag);
  elm.textContent = vnode.children[0];
  vnode.elm = elm;
  container.appendChild(elm);
}
```

更新时才是虚拟 DOM 的主场。数据变了，重新 render 得到一棵新树。它是纯 JS 对象，一个组件通常也就一两百个节点，生成极快。接下来拿新树和旧树对比属性与子节点，找到变化点，只更新旧树里变化的部分，这个过程叫 patch。

```js
function patch(oldVnode, newVnode) {
  const elm = oldVnode.elm;
  elm.textContent = newVnode.children[0];
}
```

elm 在这里发挥作用：找到变化节点后，通过它定位到真实 DOM，只改必要的地方。这就是所谓的最小量更新。

```text
首次渲染：render → 虚拟 DOM → 真实 DOM → 挂载 → 记录 elm
更新渲染：数据变 → 新虚拟 DOM → 与旧树对比 → patch 变化点
```

## 六、模板只是 render 函数的另一种写法

Vue 的核心模块里有响应式模块、运行时模块和 compile 编译模块。模板本质上就是字符串，工具只是把这段字符串放到文件顶部看着舒服。真正能产出虚拟 DOM 的只有 render 函数，编译模块的任务就是把模板变成 render。

编译分两步：模板字符串先转成 AST，也就是用 JS 树形结构描述原始代码；AST 再转成 render 函数。AST 有点像虚拟 DOM，但不是同一个东西，中间还有很多处理。

```text
模板字符串 → AST 抽象语法树 → render 函数 → 虚拟 DOM
```

模板里的语法在虚拟 DOM 里根本不存在。插值会直接算出值，冒号绑定的属性会变成 attrs，@click 会变成 on 里的函数，静态 class 会记成 staticClass。下面两种写法是等价的。

```vue
<template>
  <div class="hello" :a="message" @click="handle">{{ message }}</div>
</template>
```

```js
export default {
  render(h) {
    return h("div", {
      class: "hello",
      attrs: { a: this.message },
      on: { click: this.handle }
    }, [this.message]);
  }
};
```

## 七、预编译省掉运行时开销

如果用传统 script 标签引入 Vue，模板会在组件第一次加载时才编译，这叫运行时编译，会直接拖慢运行时性能。Vue CLI 则把编译放到打包阶段，npm run build 时模板就已经变成 render 函数，产物里再也搜不到原来的标签字符串。这叫模板预编译。

```js
module.exports = {
  runtimeCompiler: false
};
```

字符串转 AST 非常耗性能，所以预编译的价值很明显。CLI 还会把 compile 模块从打包结果里排除，因为运行时不需要它，顺带减小了体积。

这里有个容易混淆的行为差异：Vue CLI 里 template 和 render 同时存在时，预编译生成的 render 会覆盖你手写的那个；纯 Vue 里两者同时存在，则认 render 不认模板。

```text
传统 script 引入：组件首次加载时编译，运行时有开销
Vue CLI：打包时预编译，运行时只有 render 函数
```

## 常见坑

在组件配置里写 template 字符串选项，CLI 没法对它做预编译。默认没开运行时编译时，页面会报编译器不可用，并建议你使用预编译。

```js
export default {
  template: "<div>{{ message }}</div>"
};
```

正确做法是把模板写在单文件组件的 template 块里，让它参与打包阶段的预编译。

```vue
<template>
  <div>{{ message }}</div>
</template>
```

确实需要运行时编译才能把 runtimeCompiler 打开，但除非迫不得已别这么做，打包体积和运行时性能都要付出代价。另一个坑是记混首次渲染和更新的效率对比，面试里说虚拟 DOM 一定比直接操作真实 DOM 快是不准确的，快在后续更新。

## 面试官会问什么

Q：什么是虚拟 DOM？
A：它是一个普通的 JS 对象，用 tag、data、children 这类字段描述视图结构。它不负责显示界面，只负责描述界面应该长什么样。

Q：为什么 Vue 需要虚拟 DOM？
A：render 在组件创建和更新依赖数据时都会被重复调用。真实 DOM 属性多，创建和更新还可能触发重排重绘。用轻量 JS 对象先做计算和对比，最后只改必要的真实 DOM，能显著降低开销。

Q：首次渲染和后续更新有什么不同？
A：首次渲染要多生成一次虚拟 DOM，再创建真实 DOM，效率并不占优。更新时通过新旧树对比找到变化点，借助 elm 只更新对应的真实节点，这才是优势所在。

Q：模板和虚拟 DOM 是什么关系？
A：模板只是字符串，是为了方便开发而存在的。编译模块先把它转成 AST，再转成 render 函数。只有 render 函数执行后才能得到虚拟 DOM，模板语法本身在虚拟节点里并不存在。

Q：为什么推荐用 Vue CLI 而不是传统 script 引入？
A：CLI 会在打包时做模板预编译，运行时直接执行 render 函数，省掉字符串转 AST 的开销，还会排除编译模块减小体积。传统方式则在组件加载时现场编译，性能更差。

## 总结

回答这道题可以按四块走：虚拟 DOM 是描述视图的普通 JS 对象；它解决的是 render 高频调用下真实 DOM 太贵的问题；首次渲染靠 elm 建立对应关系，更新靠新旧树对比和 patch 做最小量更新；模板只是字符串，最终要编译成 render 函数，CLI 把这一步提前到打包阶段。理解之后用自己的话组织，比背定义更有说服力。

⬅️ 上一篇：[组件通信总结](/2026/12/05/duiyi/1775-interview-m08-001/) ｜ 下一篇：[v-model](/2026/12/05/duiyi/1777-interview-m08-003/) ➡️ ｜ 返回模块 ｜ 所属合集
