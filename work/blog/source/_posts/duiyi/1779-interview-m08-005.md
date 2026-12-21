---
disableNunjucks: true
title: "diff"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# diff
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 51 分钟 ｜ **篇目**：1779 / 2037


# 笔面试题·Vue（5）：Vue 的 diff 算法

面试题："阐述一下 Vue 的 diff 算法"——大题，尽可能多地说出你的理解。参考答案不用背，先听懂再自己复述。

## 一、diff 是什么、发生在什么时候

**diff = difference（找差异）**：render 生成新树，与旧树对比并更新。

**时机**：数据更新导致重渲染时发生 diff——但更确切地说，它发生在 **update 函数的运行过程中**。界面是怎么出来的？

1. 组件创建、或组件的属性/数据（都是响应式的）变化 → 触发重渲染；
2. 运行一个函数（不是 render 本身），它做两件事：①调用**\_render**（核心是调用你配置的 render / 编译模板生成的 render）得到**虚拟 DOM 树（根节点）**；②把新树传入 **update 函数**完成真实 DOM 更新；
3. 这个函数还包了一层 **watcher**：watcher 监听这个函数的执行，函数执行期间用到哪些响应式数据，就把 watcher 收集为依赖——将来数据变化重新运行 watcher = 重新运行该函数 = 重新 render + update。**这就是数据变化能自动更新界面的原因**（收集的是整个函数而不是 render 本身）。

**update 函数做什么**：通过 `this._vnode` 拿到**旧树**（每次生成的树都会记录在这里）；先把 \_vnode 重新赋值为新树（虚拟 DOM 立即正确），再暂存旧树进行对比。**对比的目的是控制真实 DOM**——虚拟 DOM 已经正确了，但界面看不到变化，因为真实 DOM 没变。

**Vue 的 diff 由一个叫 patch 的函数完成**，所以 Vue 的 diff 也叫 patch 算法。

## 二、旧树不存在（首次渲染）

\_vnode 为 null/undefined → 不涉及对比：**按新虚拟 DOM 树递归遍历**（深度/广度都行），每个节点按其记录的信息（标签名、属性、事件）**创建真实 DOM**，挂到 vnode 的 **elm/element 属性**上（初始 null），设置好父子关系，把根真实节点挂到组件的挂载元素（el）位置。首次渲染不是面试考察重点。

## 三、术语（源码里对应 sameVnode 函数）

- **相同**：两个虚拟节点的**标签类型和 key 值均相同**（input 元素还要看 **type 属性**）。**文本节点也按此判断**——"ABC" 和 "BCD" 算相同（tag/key 都是 undefined，不看 text 内容）！**为什么不完全比较？** 因为"相同"决定后续处理方式：相同就**复用改动**（改 text 就完事），不删除不重建；不相同才销毁/新建；
- **新建元素**：根据虚拟节点信息创建真实 DOM 并挂到节点的 elm 属性；
- **销毁元素**：把旧节点 elm 关联的真实元素移除；
- **更新**：对比两个**相同的**虚拟节点，把有变化的属性更新到真实 DOM；
- **对比子节点**：两个节点的子节点数组进行对比。整体是**深度优先遍历**：先比自己 → 相同则更新 → 再递归比各自的子节点 → 再回到兄弟节点。

## 四、详细流程

## 1. 对比根节点

- **不相同**（key 不同或标签变了）：按新树递归创建全新真实 DOM 树，旧的真实元素直接销毁——特别简单；
- **相同**（组件根节点绝大部分情况相同）：进入**更新流程**：①新节点的 elm 指向旧节点已有的真实 DOM（**复用，不删**）；②循环对比新旧 vnode 的属性（class/样式/自定义属性……），把有变化的更新到真实 DOM；③继续**对比子节点**（递归）。

## 2. 对比子节点（核心，面试答出关键点：双指针）

**Vue 的原则**：虚拟 DOM 已经好了不用改，要改的是真实 DOM，而真实 DOM 操作耗时——**能不动就不动 → 尽量改属性 → 尽量移动而不要删除创建 → 实在不行才新建/销毁**。

新旧子节点数组，**各自用两个指针指向头和尾**（真实 DOM 顺序与旧虚拟树一致）：

1. **比较两个头指针**：相同 → 进入更新流程（复用真实 DOM、更新属性、递归比子节点）→ 两个头指针后移；
2. 头不同 → **比较两个尾指针**：相同 → 更新流程 → 两个尾指针前移；
3. 头尾都不同 → **比较"旧尾 vs 新头"（或对应交叉比较）**：相同 → 复用更新，并把该真实 DOM **移动**到对应位置（insertBefore）；
4. 都不同 → **拿新头节点去旧数组里找相同 key 的节点**：找到 → 复用+更新+移动；**找不到 → 新建元素**插入到正确位置；
5. **新数组处理完（新头超过新尾）→ 循环结束**；此时若旧指针之间还有剩余节点 → **全部销毁**（销毁的是真实 DOM）。

整个过程体会：**往往只新建了一个元素，其余全部复用，实在不行才移动**。

## 五、参考回答

> 组件创建和更新时，Vue 会执行内部的 update 函数，该函数使用 render 生成的虚拟 DOM 树与新旧两棵树进行对比，找到差异最终更新到真实 DOM，**对比差异的过程叫做 diff**；Vue 内部通过 **patch 函数**完成该过程（所以 Vue 的 diff 也叫 patch）。对比时采用**深度优先、同层比较**（不会跨层比较）；判断两个节点是否相同依据 **key 和 tag**（input 还看 type）。具体：先对比根节点——相同则复用真实 DOM、按需更新属性、再递归对比子节点；不相同则创建新的、销毁旧的。对比子节点时使用**双指针（头尾指针向中间靠拢）**，目的是**尽量复用真实 DOM、减少销毁和创建**；相同时进入更新流程，不同时移动真实 DOM 到合适位置，递归遍历完整个树。

## 六、对开发的影响（重点：key）

**例 1：循环生成元素要加 key**。数组 [1,2,3,4,5] 渲染成 5 个 li，做 reverse（翻转）和 unshift（头部插入 100）：

- **不加 key**：新旧节点都是 li、key 都是 undefined → 被判为**相同节点** → 进入更新流程 → **子元素全部逐个改动**（5→1、4→2……）。列表项内部如果有 div/p/img/子组件、条件显示的元素，改动量巨大——本来移动顺序就行的操作变成了全量改内容，效率极低；
- **加唯一 key**（如数据 id）：diff 能识别哪个节点对应哪个节点 → **变成移动操作**，真实 DOM 内容一个都没改，只挪位置；头部插入 100 时**只新建一个 li**，其余连移动都没有（尾部相同的直接复用）——效率高很多；

**例 2：切换登录方式输入残留**。账号登录/手机号登录两个 div 用 v-if 切换，切过去后输入框内容还在——因为两个 div tag/key 都相同被判为相同节点，内部 input（type 都为 text）也相同 → **复用节点**导致内容残留。**解决：给两个 div 加不同的 key（key="1"/key="2"）**——key 不同 → 不相同节点 → 旧的销毁新的创建，内容清空。key 加在外层 div 影响范围是整个 div 销毁重建，按需选择加的位置。

**总结：开发中绝大部分场景就是循环时给元素加上 key。** 本篇完。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/一些伪代码.js`**

```javascript
function update(vnode) {
  // vnode: 新
  // this._vnode: 旧
  var oldVnode = this._vnode;
  this._vnode = vnode;
  // 对比的目的：更新真实dom

  if (!oldVnode) {
    this.__patch__(this.$el, vnode);
  }
}

/**
 * 什么叫「相同」是指两个虚拟节点的标签类型、`key`值均相同，但`input`元素还要看`type`属性
 *
 * <h1>asdfdf</h1>        <h1>asdfasfdf</h1>
 *
 * <h1 key="1">adsfasdf</h1>   <h1 key="2">fdgdf</h1>
 *
 * <input type="text" />    <input type="radio" />
 *
 * abc        bcd
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "abc"
 * }
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "bcd"
 * }
 *
 *
 */
```

**`frontend-interview-vue-master/frontend-interview-vue-master/10. 过渡和动画/课堂代码/test.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <ul>
      <li>title 1</li>
      <li>title 2</li>
    </ul>
    <button>交换</button>

    <script>
      var btn = document.querySelector("button");

      // 当浏览器下一次渲染之后，调用回调
      function raf(callback) {
        requestAnimationFrame(() => {
          requestAnimationFrame(callback);
        });
      }

      function getY(dom) {
        return dom.getBoundingClientRect().top;
      }

      function applyTransition(dom, initY) {
        var curY = getY(dom); //记录变化后的位置
        var dis = initY - curY; //计算位置的差值
        dom.style.transform = `translateY(${dis}px)`;
        // 渲染之后
        raf(() => {
          dom.style.transition = ".5s";
          dom.style.transform = "none";
          dom.addEventListener(
            "transitionend",
            () => {
              dom.style.transition = "none";
            },
            {
              once: true,
            }
          );
        });
      }

      btn.onclick = function () {
        var ul = document.querySelector("ul");
        var li1 = document.querySelector("ul li:nth-child(1)");
        var li1Y = getY(li1); // 拿到li1的初始位置
        var li2 = document.querySelector("ul li:nth-child(2)");
        var li2Y = getY(li2); // 拿到li2的初始位置
        ul.insertBefore(li2, li1); // 没有任何过渡效果的变化

        applyTransition(li1, li1Y);
        applyTransition(li2, li2Y);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app" style="width: 500px; margin: 0 auto; line-height: 3">
      <div>
        <a href="" @click.prevent="accoutLogin=true">账号登录</a>
        <span>|</span>
        <a href="" @click.prevent="accoutLogin=false">手机号登录</a>
      </div>
      <div v-if="accoutLogin" key="1">
        <label>账号</label>
        <input type="text" />
      </div>
      <div v-else key="2">
        <label>手机号</label>
        <input type="text" />
      </div>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          accoutLogin: true,
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo1.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <ul>
        <li v-for="n in numbers" :key="n">{{n}}</li>
      </ul>
      <button @click="numbers.reverse()">翻转数组</button>
      <button @click="numbers.unshift(100)">头部插入</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          numbers: [1, 2, 3, 4, 5],
        },
      });
    </script>
  </body>
</html>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/src/App.vue`**

```markup
<template>
  <div id="app">
    <div id="nav">
      <router-link to="/">Home</router-link> |
      <router-link to="/about">About</router-link>
    </div>
    <router-view/>
  </div>
</template>

<style>
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: #2c3e50;
}

#nav {
  padding: 30px;
}

#nav a {
  font-weight: bold;
  color: #2c3e50;
}

#nav a.router-link-exact-active {
  color: #42b983;
}
</style>
```

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <div>
      <el-link @click="handleClick" href="https://element.eleme.io" target="_blank">默认链接</el-link>
      <el-link @click="handleClick" type="primary">主要链接</el-link>
      <el-link type="success">成功链接</el-link>
      <el-link type="warning">警告链接</el-link>
      <el-link type="danger">危险链接</el-link>
      <el-link type="info">信息链接</el-link>
    </div>
    <div>
      <el-link disabled>默认链接</el-link>
      <el-link @click="handleClick" type="primary" disabled>主要链接</el-link>
      <el-link type="success" disabled>成功链接</el-link>
      <el-link type="warning" disabled>警告链接</el-link>
      <el-link type="danger" disabled>危险链接</el-link>
      <el-link type="info" disabled>信息链接</el-link>
    </div>
    <div>
      <el-link :underline="false">无下划线</el-link>
      <el-link>有下划线</el-link>
    </div>
    <div>
      <el-link icon="el-icon-edit">编辑</el-link>
      <el-link>查看<i class="el-icon-view el-icon--right"></i> </el-link>
    </div>
  </div>
</template>

<script>

export default {
  name: 'app',
  methods: {
    handleClick() {
      console.log('xxx');
    },
  },
};
</script>

<style>
  .el-link {
    margin-right: 10px;
  }
</style>
```

**`frontend-element-source-master/frontend-element-source-master/8.b.编写Link组件功能/src/App.vue`**

```markup
<template>
  <div id="app">
    <div>
      <el-link href="https://element.eleme.io" target="_blank">默认链接</el-link>
      <el-link type="primary">主要链接</el-link>
      <el-link type="success">成功链接</el-link>
      <el-link type="warning">警告链接</el-link>
      <el-link type="danger">危险链接</el-link>
      <el-link type="info">信息链接</el-link>
    </div>
    <div>
      <el-link disabled>默认链接</el-link>
      <el-link type="primary" disabled>主要链接</el-link>
      <el-link type="success" disabled>成功链接</el-link>
      <el-link type="warning" disabled>警告链接</el-link>
      <el-link type="danger" disabled>危险链接</el-link>
      <el-link type="info" disabled>信息链接</el-link>
    </div>
    <div>
      <el-link :underline="false">无下划线</el-link>
      <el-link>有下划线</el-link>
    </div>
    <div>
      <el-link icon="el-icon-edit">编辑</el-link>
      <el-link>查看<i class="el-icon-view el-icon--right"></i> </el-link>
    </div>
  </div>
</template>

<script>

export default {
  name: 'app',
  methods: {
    handleClick(e) {
      console.log(e);
    },
  },
};
</script>

<style>
  .el-link {
    margin-right: 10px;
  }
</style>
```

**`frontend-element-source-master/frontend-element-source-master/2.c.重写scss--row组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <h1>基础布局</h1>
    <el-row tag="h4">
      <el-col tag="p" :span="23"><div class="grid-content bg-purple-dark"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="12"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="12"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <h1>分栏间隔</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>混合布局</h1>
    <el-row :gutter="20">
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>分栏偏移</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" :offset="12"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="6" :push="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" ><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="12" :pull="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>对齐方式</h1>
    <el-row type="flex" class="row-bg">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="center">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="end">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-between">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-around">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>响应式布局</h1>
    <el-row :gutter="10">
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
    </el-row>
    <h1>基于断点的隐藏类</h1>
    <el-row :gutter="10">
      <el-col class="hidden-xs-only" :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
    </el-row>
    <br>
    <br>
    <br>
    <br>
    <br>

  </div>
</template>

<script>
// import ElRow from '@element/Row.js';
// import ElCol from '@element/Col.js';

export default {
  name: 'app',
  components: {
    // ElRow,
    // ElCol,
  },
};
</script>

<style lang="scss">
.el-row {
    margin-bottom: 20px;
    &:last-child {
      margin-bottom: 0;
    }
  }
  .el-col {
    border-radius: 4px;
  }
  .bg-purple-dark {
    background: #99a9bf;
  }
  .bg-purple {
    background: #d3dce6;
  }
  .bg-purple-light {
    background: #e5e9f2;
  }
  .grid-content {
    border-radius: 4px;
    min-height: 36px;
  }
  .row-bg {
    padding: 10px 0;
    background-color: #f9fafc;
  }

</style>
```

## 技术图示

![前端学习主线.png](/images/duiyi/0e5af1dc3ba1fbdd1826f4f047f5d0f3.jpg)

*前端学习主线.png*

![页面引导示意图.jpg](/images/duiyi/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](/images/duiyi/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](/images/duiyi/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

![前端学习主线.png](/images/duiyi/983916c540aa.jpg.jpg)

*前端学习主线.png*

---

⬅️ 上一篇：[数据响应原理](/2026/12/05/duiyi/1778-interview-m08-004/) ｜ 下一篇：[生命周期详解](/2026/12/05/duiyi/1780-interview-m08-006/) ➡️ ｜ 返回模块 ｜ 所属合集
