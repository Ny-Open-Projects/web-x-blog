---
disableNunjucks: true
title: "导航守卫"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 导航守卫
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 22 分钟 ｜ **篇目**：1794 / 2037

**导语**：Vue Router 面试题——**导航守卫**。本篇的真实主题是**如何读官方文档**：文档不举生活化例子（保概念精准）、内容求全所以繁杂；正确心态是「**有没有是一回事，用不用是另一回事**」——先知道有什么，用时再查。顺带理清全部守卫类型与执行顺序。

## 本篇路线

- **读文档心态**：不逐字抠；先扫目录知道「给了哪些东西」；**没明说的细节后面一定补**（如守卫执行顺序）
- **全局前置 beforeEach(to, from, next)**：**next 必须调用**——next() 放行 / next(false) 中断 / next(路径) 重定向 / next(Error) 触发导航错误（router.onError）
- **细节别背**：next 只能调一次（if 分支要 else）；if 单语句省大括号是不好的写法
- **四类守卫**：全局（beforeEach / beforeResolve / **afterEach 无 next 参数**）/ **路由独享 beforeEnter** / **组件内 beforeRouteEnter·Update·Leave**
- **完整执行顺序**（理解一次，用时查阅）：Leave→beforeEach→**Update（组件复用）**→beforeEnter→**解析异步组件**→Enter（无 this）→beforeResolve→导航确认→afterEach→DOM 更新→**Enter 的 next 回调**

## 一、文档阅读方法论

很多人抵触官方文档——它不像教程：**①绝不举生活化例子**（比喻便于理解但让概念不精准，官方不敢）；**②求全所以细**，简单的东西也讲得非常深。正确心态：**它给了这么多，不代表你都要用**——家里东西一大堆，常用的就电视电脑那几样，**「有没有」是一回事，「用不用」是另一回事**。第一次看只需要有个印象：导航守卫这块它给了哪些灵活功能；**将来真遇到不够用了，再回箱子（文档）里翻**——因为看过有印象，二次查阅会很快。看的时候**不逐字抠**，大体裁量即可。

## 二、全局守卫与 next 的四种用法

**全局前置守卫 beforeEach**——代码示例一眼就认出是之前用过的：进入任何路由前运行，**三个参数**：**to**（即将进入的目标路由对象，类型标注 to: Route 表示是 Route 构造产生的对象）、**from**（离开的路由对象）、**next**（**必须调用**，否则导航进不去）：**next()** 无参=确认放行；**next(false)** 中断、回到 from；**next(字符串或对象)**=重定向到别处；**next(Error 实例)**=导航终止并触发错误——配合 **router.onError(回调)** 可在导航出错时执行逻辑。**文档里的细节别背**：① **next 在一个守卫里只能被调用一次**——常见错误是 if 里调了 next、下面又写一行 next（某些路径调两次）；正确做法是**补上 else 保证任何情况只调一次**。② 顺带一提：**if 只有一条语句时省略大括号是不好的写法**，很多公司明令禁止，一律加大括号。**beforeResolve（全局解析守卫）**：文档只说「与 beforeEach 类似、调用时机不同」——信息量少没关系，**能吸收多少吸收多少**，知道「用法一样、时机不同、名字叫 beforeResolve」就够，后续再看。**afterEach（全局后置钩子）**：**只有 to、from 两个参数，没有 next**——推理：它叫 after，导航**已经完成切换**才运行，时间不能倒流，给 next 已经不符合逻辑——文档没明说的逻辑自己推通了。

## 三、路由独享与组件内守卫、执行顺序

**路由独享守卫 beforeEnter**：直接配置在 routes 的某条路由里——**只有进入该路由时才运行**（全局是任何路由都运行）；场景：想知道「谁从哪里进的这个路由」时用它。**组件内守卫**：beforeRouteEnter / beforeRouteUpdate / beforeRouteLeave 三个钩子写在组件选项里——**有的能拿到 this、有的不能**：拿不到 this 说明**运行时机很早、组件实例还没创建**。**完整执行顺序**（第一次看理解一遍即可，不背；出问题时回来查）：**①导航被触发** → **②失活组件里 beforeRouteLeave**（实例还在，能拿 this）→ **③全局 beforeEach** → **④重用组件里 beforeRouteUpdate**——「重用」指**路由变了但组件被复用**：动态参数路径（/user/1 → /user/2，同一组件不销毁重建）或查询参数变化时才会运行 → **⑤路由配置里 beforeEnter** → **⑥解析异步路由组件**——路由配置里 `component: () => import(...)` 是远程加载，网络差时要等它 → **⑦新组件里 beforeRouteEnter**（**不能访问 this**——实例未创建）→ **⑧全局 beforeResolve**（原来「解析」是指组件解析完之后）→ **⑨导航被确认** → **⑩全局 afterEach** → **⑪触发 DOM 更新**（浏览器看到页面）→ **⑫beforeRouteEnter 传给 next 的回调**——**访问组件实例的唯一入口**：`beforeRouteEnter(to, from, next) { next(vm => {...}) }`，一切结束后运行。**面试策略**：笔试开卷——直接查官网这段流程对照题目找答案（百度不出原题没关系）；面对面聊——大方回答：「导航守卫我完整理解并试验过，流程细节多了会忘，工作中要解决时打开官网对照流程处理即可」——这个回答没有任何问题。

## 常见疑问

- **怎么读官方文档？** 先知道「有没有」这个守卫、再看细节；「有没有是一回事，用不用是另一回事」——文档没明说的细节后面一定会补，带着问题读。
- **`next` 有哪四种用法？** 直接 `next()` 放行、`next(false)` 中断、`next('/path')` 跳转、`next(error)` 传错误；记住「next 必须调用」，否则导航卡住。
- **四类守卫分别在哪？** 全局前置/后置、路由独享 `beforeEnter`、组件内守卫；`afterEach` 没有 next 参数——分类记忆，别混。
- **执行顺序怎么记？** 完整顺序含组件复用时 `Update`、解析异步组件、Enter 的 next 回调等；细节别死背，用到时对照文档和实测。

## 本篇要点

- **读文档心态：有没有≠用不用**；不逐字抠，先建立「有什么」的索引，用时二次查阅
- **beforeEach 三参**；**next() 放行 / next(false) 中断 / next(路径) 重定向 / next(Error) + onError**
- **next 只能调一次**（if 必带 else）；**afterEach 无 next**（导航已完成，逻辑自洽）
- **守卫顺序 12 步**：Leave→beforeEach→**Update（复用）**→beforeEnter→解析异步组件→Enter（无 this）→beforeResolve→确认→**afterEach**→DOM→**Enter 的 next(vm) 回调**
- 面试答法：**理解过、忘了、用时查官网**——完全成立

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/pages/login.vue`**

```markup
<template>
  <a-form
    id="components-form-demo-normal-login"
    :form="form"
    class="login-form"
    @submit="handleSubmit"
  >
    <a-form-item>
      <a-input
        v-decorator="[
          'userName',
          { rules: [{ required: true, message: 'Please input your username!' }] },
        ]"
        placeholder="Username"
      >
        <a-icon slot="prefix" type="user" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-input
        v-decorator="[
          'password',
          { rules: [{ required: true, message: 'Please input your Password!' }] },
        ]"
        type="password"
        placeholder="Password"
      >
        <a-icon slot="prefix" type="lock" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-checkbox
        v-decorator="[
          'remember',
          {
            valuePropName: 'checked',
            initialValue: true,
          },
        ]"
      >
        Remember me
      </a-checkbox>
      <a class="login-form-forgot" href="">
        Forgot password
      </a>
      <a-button type="primary" html-type="submit" class="login-form-button">
        Log in
      </a-button>
      Or
      <a href="">
        register now!
      </a>
    </a-form-item>
  </a-form>
</template>

<script>
export default {
  middleware: 'login',
  beforeCreate() {
    this.form = this.$form.createForm(this, { name: 'normal_login' });
  },
  methods: {
    handleSubmit(e) {
      e.preventDefault();
      this.form.validateFields(async (err, values) => {
        if (!err) {
          // console.log('Received values of form: ', values);
          const {userName, password} = values;
          try {
            const val = await this.$axios.post('/login', {userName, password});
            this.$message.success(val.msg);
            this.$store.commit('setUser', val.name);
            this.$store.commit('setLogin', true);
            const url = this.$route.query.url || '/home';
            this.$router.push(url);
            // console.log(val);
          } catch (error) {
            this.$message.error(error.msg);
          }
        }
      });
    },
  },
};
</script>
<style>
.login-form {
  max-width: 300px;
  margin: 0 auto;
}
.login-form-forgot {
  float: right;
}
.login-form-button {
  width: 100%;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/server/index.js`**

```javascript
const express = require('express');
const server = express();
const fs = require('fs');
const { resolve } = require('path');
const { createBundleRenderer } = require('vue-server-renderer');
const serverBundle = require('../dist/vue-ssr-server-bundle.json');
const clientManifest = require('../dist/vue-ssr-client-manifest.json');

server.use(express.static(resolve('../dist'), { index: false }));


server.get('*', async (req, res) => {
  // /demo, req.url /demo
  try {
    const url = req.url;
    // 2. 创建渲染器
    const render = createBundleRenderer(serverBundle, {
      template: fs.readFileSync('./index.ssr.html', 'utf-8'),
      clientManifest
    });
    const html = await render.renderToString({url});
    res.send(html)
    // 3. 利用渲染器将vue实例转化成html字符串
  } catch (error) {
    console.log(error);
    if (error.code == 404) {
      res.status(404).send('页面去火星了，找不到了，404啦');
      return;
    }
    res.status(500).send('服务器错误');
  }

  // res.send('hello');
});

server.listen(12306, () => console.log('server is run at 12306'));
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack/webpack.client.js`**

```javascript
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { default: merge } = require("webpack-merge");
const base = require('./webpack.base.js');
const { resolve } = require('path');
const VueSSRClientPlugin = require('vue-server-renderer/client-plugin');

module.exports = merge(base, {
  entry: {
    'client': './src/entry/client.entry.js'
  },
  plugins: [
    new VueSSRClientPlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: resolve('./public/index.html')
    })
  ]
});
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack.config.js`**

```javascript
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { resolve } = require('path');
const { VueLoaderPlugin } = require('vue-loader');

module.exports = {
  entry: './src/main.js',
  output: {
    filename: 'bundle.js',
    path: resolve('./dist')
  },
  module: {
    rules: [
      {
        test: /.vue$/,
        use: 'vue-loader',
      },
      {
        test: /.js$/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        },
        exclude: /node_modules/
      },
      {
        test: /.css$/,
        use: ['vue-style-loader', 'css-loader']
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: resolve('./public/index.html')
    })
  ]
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

⬅️ 上一篇：[路由切换动画](/2026/12/05/duiyi/1793-interview-m08-019/) ｜ 下一篇：[React人事管理系统学前必读](/2026/12/05/duiyi/1795-project-m01-001/) ➡️ ｜ 返回模块 ｜ 所属合集
