---
disableNunjucks: true
title: "v-model"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# v-model
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 14 分钟 ｜ **篇目**：1777 / 2037

**导语**：高频面试题——**v-model 原理**：一句话答「语法糖」只能及格；答出「按表单类型生成不同属性/事件 + 自定义组件可 model 配置改名」才能拿高分。

## 本篇路线

- 一句话答案与高分答案
- 虚拟节点取证：value + input
- 按类型生成：多选框是 checked+change
- 作用于自定义组件
- model 配置改名

## 正文

### 一、一句话答案与高分答案

> v-model 是**语法糖**：生成**一个属性 + 一个事件**。文本框下是 value 属性 + input 事件——但**不一定是这俩**！

高分要点：①既能作用于**表单元素**也能作用于**自定义组件**；②Vue **按元素类型生成合适的属性与事件**；③自定义组件下可通过 model 配置改名。

### 二、虚拟节点取证：value + input

mounted 里 console.log vnode 找到带 v-model 的 input：指令记录里 v-model 还在（已无意义），**真正起作用的是编译结果**：

- 属性 **value**（v-model 绑定的数据，如 loginId = "abc" 就显示 abc）；
- 事件 **on.input**（改变时把新值写回数据）。

（旁边还有个 blur——那是 .lazy 修饰符用的，失焦才同步，不用管。）语法糖实锤。

### 三、按类型生成：多选框是 checked+change

换成**多选框**再取证：生成的变成 **checked 属性 + change 事件**——不再是 value/input！

> Vue 根据表单元素类型自动判定生成什么：文本框 → value+input；单选/多选 → checked+change。**平时举例多用文本框才让人误以为永远是 value+input**。答出这一条就能超越大部分面试者。

### 四、作用于自定义组件

数字加减器组件（− 按钮 / 数字 / + 按钮）：

```vue
<number-container :value="formData.age" @input="newVal => formData.age = newVal" />
<!-- 等效于 -->
<number-container v-model="formData.age" />
```

组件内部：

```javascript
export default {
props: ["value"],                 // 接收 value（属性不可改！）
methods: { handleClick() { this.$emit("input", this.value + 1); } }   // 抛 input 事件带新值
};
```

**属性是别人传来的，组件内不能改 → 只能 $emit 抛出去让父组件改**——父组件事件里赋值 → 数据变化重渲染 → 新 value 传入。vnode 取证：组件的 props 有 value、listeners 有 input——一个属性一个事件，语法糖坐实。

### 五、model 配置改名

默认的 value/input 可以改：

```javascript
export default {
model: { prop: "number", event: "change" }
};
```

改后使用方写 v-model 时，实际传的是 **number 属性 + change 事件**（vnode 里 listeners 变成 change）——影响所有使用该组件的人写 v-model 时的生成结果。一般不改，需要时可用。

## 本篇要点

- v-model = **语法糖：一个属性 + 一个事件**
- **按类型生成**：文本框 value+input；单选/多选 **checked+change**
- 自定义组件：默认 **value 属性 + input 事件**；组件内**属性不可改 → $emit("input", 新值)**
- **model 配置**可改属性名/事件名
- 面试高分点：「不一定是 value+input」

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来聊一个非常基础的也非常常见的面试题，就让你阐述一下 V model 的原理。 这个，其实要回答的话，一句话其实也就 OK 了。 就是之前常说的，V model 呢是一个语法糖，它能生成一个属性一个事件。 什么属性？
input 属性，不 value 属性。 事件？ input 事件。 但是，这样子回答的话，你拿不到高分，也不能从其他的面试者里边脱颖而出。
所以说，尽量的把它回答。 全面一点，来，下面分析怎么回答。 v model它既可以作用于表单元素，什么叫表单元素？ 之前有个例子？
做了一个v model这个例子，还记得吗？ 这个表单元素是有文本框、密码框、多选框，还有这些下拉列表，是不是都是表单元素？ 它既可以作用于表单元素，也可以作用于自定义组件。 ，自定义组件也可以用v model，这之前没有用过？
以后用一下。 但是无论是作用于表单元素，还是自作用于自定义组件。 无论是哪一种情况，它都是一个语法糖。 就它这个，它最终会生成一个属性和一个事件。
属性，很多情况下都是白漏属性，那不是一定的； 事件，很多情况下都是 input 事件，但不是一定的。 那怎么来证明这一点？ 看着，这里做之前做了这么一个表单，这里边有用了很多的 V model ，用了很多的。
接下来下面分析，因为知道模板里边的东西，它最终会生成什么虚拟节点？
V node。 那下面分析 v node 里边还有没有这个，就知道了下面分析，在这里边 mounted，输出一下当前的 v node保存。 现在打开检查，看一下控制台是不是一个 v node 出来了？ v node 里边展开，目前呢有两个，一个左边的一个 form 元素，右边一个 div。
展开左边的 form 元素，然后里边有一个 children ，有很多的 div，每个 div 其实就是一行首先看第一行吧。 第一行这个 DIV 里边有两个切入点，其中有一个 input，关键就看这个 input，因为我在 input 上面用了一个什么 v model。 那么在虚拟节点里边编译成虚拟节点过后，那个 v model 还在不在？ 打开这个 data，在不在？
其实它还是有记录的，在哪里？ 在这里，就是这个节点里边有哪些指令，它会把指令全部放这儿。 那么这个指令，其实已经意义不大了。 在这里，这个指令已经意义不大了，真正起作用的是在这儿。
它这个指令会编译成为什么？ 编译成为一个 value a b c，看到没有？ 这个 a b c 哪来的？ 是不是通过这个 model 绑定进来的？
这个 login id 读出来是不是就 a b c？ 你看 login id ，读出来是不是 a b c？ 它把放到它的 value 属性里边了。 因此，这个文本框看上去是不是一开始就一个 a b c？
是起这在这里起作用的。
然后当文本框改变的时候，要改变数据，你看是不是要改变数据？
那么这个改变数据为什么可以改变数据？ 是因为它注册了一个看 on。 事件 input事件，有的说这里为什么有个blur？ ，这个blur不用去管它，因为它考虑到一些修饰符，比方说之前说过，这个model呢它有一个什么lazy？
那么也就是说，它不是立即改变，将来之后才改变。 那么这个时候，就需要用弄到那个呃blur事件，让它失去焦点的时候再改变。 这个东西不用关心，因为最核心的model会编译成什么？ 会编译成一个value。
一个 input，它会编译成这么两个东西。 真正起作用的是这两个，所以这从这一点呢可以看出它是一个语法糖。 这是把这一点回答上。 ，当它作用于表单元素的时候， Vue 它会根据表单元素类型，这到底是一个文本框还是一个多选单选，而生成合适的属性和事件。
刚才看到了一个文本框的话，它生成的是什么？ 生成的是一个 value 属性和一个 input 事件。 但是不是所有的都是 Y6 属性和 Input 事件？ 那不一定下面分析，如果是多选框会怎么样？
找一找，这是第一个行，第二行，第三行，第三行就是个多选框，里边呢有很多的 label，随便找一个 label 吧。 这里 Input ，这是个多选框，下面分析是不是？ 你看页面上是不是多选框啊下面分析多选框的时候，使用了 We Model。 你看多选框，使用了 We Model。
那么它会生成什么？ 它会生成data里边找生成的属性是不是变了？ 变成什么属性？ 变成了一个check属性和一个嵌级属性，嵌级事件是不再是一个value和input了？
那么这一点呢是五又自动完成的，它会根据你v model作用的表单元素的类型来判定到底应该生成什么样的属性和什么样的事件。 只不过，平时举例的时候，文本框用的多一点，所以说，它生成的东西呢是input和 Value,但是不是一定的？ 你把这一点回答上，是不是就已经打败很多的面试者了，那么下面可以举个例子。 作用于文本框的时候生成什么？
作用于单选和多选的时候生成什么接下来，下面分析自定义组件的情况。 刚才是作用于表单元素？ 现在它也可以作用于自定义组件。 当它作用于自定义组件的时候，默认情况下，也就是它可以改的，它会生成一个 value 属性和一个 input 事件，啥意思？
比方说一个自定义组件。 你看，使用了 v model ，绑定一个数据，那么它就等效于给它传了一个 value 属性进去，然后，注册了一个事件，把事件里边抛出来的数据，赋值给这个数 data 绑定的数据，啥意思？ 我举个例子吧，比方说我这里，希望把年龄改一下，把这个年龄呢改成不用文本框，就是一个数字，左边一个加号，右边一个减号，左边一个减号，右边一个加号，那么可以写个自定义组件给它写个 number 吧，自定义组件。 这个自定义组件，要做的事情很简单。
它要做什么事儿？ 就写个 div 吧。 ，我看一下。 ，这里边，尽量把它变成一个行盒。
那就用个 div 吧，用内样式吧。 number container 写一下。 number container。 把它设置为 display inline block里边，设置一下，就三个东西，一个是 button 减，一个是 button 加，中间要显示一个数字。
那么中间显示这个数字，我是不知道显示啥的。 这里边再写一个，随便稍微的做一下样式，左右呢设置为五个像素吧。 中间这个十边元素里边显示啥？ 是不是要传过来？
到底我就这里就是显示一个数字，左边一个减，右边一个加，中间显示个数字，这个数字是啥？ 我这里肯定做不了主，因为它可能是任何东西，有可能是显示库存，有可能显示年龄，我也不知道显示啥。 那么你传过来，是不是要定义一个属性？ 属性，我就懒得去去写验证了。
你给我传一个什么？ number，传进来。 那么这里是不是显可以显示？ number我接下来来用一下。
app里边，找找到这儿导入。 import number from number，注册一下 components number。 现在把 number 替换掉这个，跑哪去了？ 年龄这一块，不再使用 import 元素了，而改为使用什么？
使用这个 number 组件这个 number 组件里边是不是有一个有个属性要传递？ 什么属性？ 就是 number ，把它改成 value 吧，改成个属性的名字叫 value你给我传一个 value 进来，为什么？ 是不是为 form data 第二 h 好，来看一下，保存。
你看这个年龄，没显示出来了。 他说咋？ ，这个模板里边，模板里边只要改成 value 好，放心，你看这个年龄是不是显示到这儿了？ 是不是这整个这一块就是一个组件那么这个组件出来了过后，接下来。
现现在是要改变它，点了这个按钮，呦，这是一个普通按钮，type，我也把它，不然它点了过后就提交表单了。 ，点了过后，希望呢改变这个年龄怎么办？ 改变这个数字，那么是不是要注册点击事件？ 那注册点击事件吗？
点击的时候我要干嘛？ 我这里是不是要改变 y六减减？ 但是我这里能改吗？ 它是别人传过来的属性，是不是改不了？
那怎么办？ 我只能扔出去，抛出一个事件！ 我这就不写了啊！ 或者说写一个吧，message 运行一个函数 handle，handle handle click ，或者是 handle click。
你给我传一个吧，六百六，你给我传一个新的值。 希望，这里调用这个函数。 看，当然这直接写到这里也可以 handle click。 那么期望的是把百六减一传进去。
我希望，把这个值之前是十八，那我传一个十七进去。 我希望把这个值改为十七。 那么这里，我就希望把这个值呢改为十九，就这么个意思。 它原来的当前的值呢加一，就是它期望改变的值。
但是我这里能改吗？ 我那这里能不能写这个东西？ 不行，因为它是属性，它是不能改的，就是属性不可更改。 那怎么办？
那这种就非常基础的问题了，是不是要扔出去？ 让上边的组件来改？ 属性是从上边的组件传过来的，这个数据不属于我，那么属于谁？ 扔出去！
你自己去自己去处理，是不是？ 这里要抛出事件，那么抛出一个事件，emit。 事件的名字，我就给他取一个名字，叫做 input input 事件这个事件，给他一个数据，什么数据？ 就是六百六。
我希望呢把这个值改成这个样子，明白吧？ 一个属性一个事件，只不过属性名呢我随便取了一个白六，事件名呢我随便取了一个 input接着到这边来。 这边是不是可以注册这个事件？ 是不是什么 input 事件？
是不是可以注册？ 它那边有一个事件，点了按钮过后，它就会触发这个事件。 事件里边是不是有个数据？ 数据扔过来的，这个数据是不是可以通过 event 来获取这个数据？
那么要做的事情是不是很简单？ 把这个数据呢复制给谁？ 复制给 form data 的 age？ 把新的数据重新给它复制。
这数据一变化，那么这个是不是重新渲染？ 一重新渲染，那这里是不是就换了新的属性进去？ 新的属性传进去了，过后这里显示新的值了？ 就形成这么一个效果保存，看一下行不行？
点击，点击，点击，点击，点击，点击，是不是可以了？ ，那么现在可以看到的现象就是，给它传了一个按钮属性，给它传了一个 input 事件，像自定义组件传了这么一个东西，而且进事件里边的写法呢是固定的，就这种写法。 那这一句话，就等效于用一个语法糖的做法。 Number, yeah. Number,就是v mode form data h,一模一样的来看一下吧。
刷新，你看是不是效果一样的？ 再来用最好的方式来证明，就是看它这个v load。 展开这个v load，然后找到这一行，第几行？ 一二三四五，第五个，左边的form元素里边第五个子元素，下标为四。
这个 DIV 里边呢有一个组件，组件就这个，看是不是 number 组件？
然后展开它，这个 VLog 是一个组件啊
要看哪儿？ 看这儿，components options 就我向组件传递的配置。 来展开看一下，你看的展开这个属性里边是不是有一个 y6 元素？ ，y6 的值是不是十八？
是不是 y6 传进去了？ 而且，它传递传是不是传递了一个 listeners，是不是传递了一个监听函数？ 是不是 input ？ 函数？
也就是说，向 input 层呢传递了一个函数，就通过这种方式向 input 层传递了一个函数，然后，通过 value 的传递了一个数据，所以这个东西就是一个语法糖，明白这意思吧这就是这个 v model 它作用于自定义组件的时候它的情况，但是这是默认情况，这种情况能不能改？ 实际上是可以改的。 你可以改啥？ 你可以改它生成的就 v model 生成的这个 value 属性的，就属性的名字和 input 的，就事件的名字。
怎么改？ 需要这里在组件里边配置一下这个 model。 那这种情况，一般也不用去改它。 如果需要改的话，你可以改。
怎么改？ 你可以这样子改。 在组件里边，我希望，你这个 v model 传递给我的时候，生成的属性名字我把它改一下，默认是 value？ 生成的属性名字是 value，那么可以把这 prop 呢改成其他的，比方说改成 number。
再把事件。 改成change，你看，这样就改改了。 那么改了过后，现在还有效果吗？ 你看一下，现在还有效果吗？
是不是没效果了？ 它传递了value吗？ 它没有传递value。 下面分析value的，左边第五个 children，你看传递过来的东西，op形式。
你看listener传递的是什么？ 传递的是change，而不再是input了。 prop data，传递的。 ，因为我这里没有声明这个 prop ，它这里没有传过来，实际上传递的是那个 number，所以把 prop 来声明一下。
你看，现在就可以看得清楚了。 没关系，报错跟它报错吧。 ，这个这里打开第五个这里 options，好，你看传递的是不是 number 和 chunk？ 那么这个，会影响别人用这个组件的时候，使用 V model 的时候，它生成的属性名和事件名。
就起这么一个作用那么现在，要改成正确的话，就这里要用什么 number 啊 number。 ，那么生成的事件，事件名字呢要用全体，好就完事儿了保存，现在就可以了这就是本篇要讲的东西，非常的简单。 为 model，那么面试的时候把这些东西打出来就 OK 了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/test2.html`**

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
      <h1>obj.a = {{obj.a}}</h1>
      <p>
        <button @click="$delete(obj, 'a')">delete a</button>
        <button @click="$set(obj, 'b', Math.random())">add b</button>
      </p>
      <ul>
        <li v-for="n in arr">{{n}}</li>
      </ul>
      <button @click="arr.sort(()=>Math.random()-0.5)">resort</button>
      <!-- <button @click="arr[0].name='莫妮卡'">change first</button> -->
      <button @click="k++">change k</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data() {
          return {
            obj: { a: 1, c: 111 },
            arr: [1, 2, 3, 4],
            k: 3,
          };
        },
        mounted() {
          console.log(this);
        },
        render(h) {
          console.log("render");
          return h("div", [
            h("h1", `obj.a = ${this.obj.a}`),
            h(
              "button",
              {
                on: {
                  click: () => {
                    // this.$delete(this.obj, "c");
                    this.k++;
                  },
                },
              },
              "add b"
            ),
          ]);
        },
      });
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

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/测试题2.html`**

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
      <h1 id="title">{{a}}, {{b}}, {{c}}, {{d}}</h1>
      <button @click="handleChange">change all</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      new Vue({
        el: "#app",
        data() {
          return {
            a: 1,
            b: 2,
            c: 3,
            d: 4,
          };
        },
        methods: {
          handleChange() {
            this.a = 10;

            this.$nextTick(() => {
              var app = document.getElementById("title");
              console.log(app.innerText);
            });

            this.b = 11;
            this.c = 12;
            this.d = 13;
          },
        },
        render(h) {
          console.log("render");
          return h("div", [
            h(
              "h1",
              { attrs: { id: "title" } },
              `${this.a},${this.b},${this.c},${this.d}`
            ),
            h(
              "button",
              {
                on: {
                  click: this.handleChange,
                },
              },
              "change all"
            ),
          ]);
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/测试题1.html`**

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
      <h1>{{msg}}</h1>
      <h2>{{obj.a}}</h2>
      <button @click="count++">increase</button>
      <button @click="$set(obj, 'b', 1)">new Prop</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      new Vue({
        el: "#app",
        data() {
          return {
            count: 0,
            msg: "Hello Vue",
            obj: {},
          };
        },
        render(h) {
          console.log("render");
          return h("div", [
            h("h1", this.msg),
            h("h2", this.obj.a),
            h(
              "button",
              {
                on: {
                  click: () => {
                    this.count++;
                  },
                },
              },
              "increase"
            ),
            h(
              "button",
              {
                on: {
                  click: () => {
                    this.$set(this.obj, "b", 1);
                  },
                },
              },
              "button2"
            ),
          ]);
        },
      });
    </script>
  </body>
</html>
```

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/07. nuxt-router/pages/index.vue`**

```markup
<template>
  <div>
   <el-collapse v-model="activeNames" @change="handleChange">
  <el-collapse-item title="一致性 Consistency" name="1">
    <div>与现实生活一致：与现实生活的流程、逻辑保持一致，遵循用户习惯的语言和概念；</div>
    <div>在界面中一致：所有的元素和结构需保持一致，比如：设计样式、图标和文本、元素的位置等。</div>
  </el-collapse-item>
  <el-collapse-item title="反馈 Feedback" name="2">
    <div>控制反馈：通过界面样式和交互动效让用户可以清晰的感知自己的操作；</div>
    <div>页面反馈：操作后，通过页面元素的变化清晰地展现当前状态。</div>
  </el-collapse-item>
  <el-collapse-item title="效率 Efficiency" name="3">
    <div>简化流程：设计简洁直观的操作流程；</div>
    <div>清晰明确：语言表达清晰且表意明确，让用户快速理解进而作出决策；</div>
    <div>帮助用户识别：界面简单直白，让用户快速识别而非回忆，减少用户记忆负担。</div>
  </el-collapse-item>
  <el-collapse-item title="可控 Controllability" name="4">
    <div>用户决策：根据场景可给予用户操作建议或安全提示，但不能代替用户进行决策；</div>
    <div>结果可控：用户可以自由的进行操作，包括撤销、回退和终止当前操作等。</div>
  </el-collapse-item>
</el-collapse>
  </div>
</template>

<script>
export default {
   data() {
      return {
        activeNames: ['1']
      };
    },
    methods: {
      handleChange(val) {
        console.log(val);
      }
    }
}
</script>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/02. SSR基本API/server.js`**

```javascript
const express = require('express');
const serverRender = require('vue-server-renderer');
const Vue = require('vue');
const fs = require('fs');

const server = express();

// 定义一个配置对象，表示页面相关信息，title，meta
const desc = {
  title: '这是一个ssr页面',
  meta: '<meta name="description" content="Vue.js 服务端渲染指南"></meta>'
}


server.get('*', async (req, res) => {
  try {
    // 1. 创建vue实例
    const app = new Vue({
      data() {
        return {
          msg: 'hello SSR'
        }
      },
      template: `<div>
                  <span>{{ msg }}</span>
                  <input v-model="msg">
                 </div>`
    });
    
    // hope 有一个方法，可以将vue实例转化为html字符串。
    // vue-server-renderer
    
    // a. 创建一个渲染器, 支持页面模板
    const render = serverRender.createRenderer({
      template: fs.readFileSync('./index.html', 'utf-8')
    });
    
    // b. 调用renderToString(vue实例， 回调函数)
    // render.renderToString(app, (err, html) => {
    //   res.send(html);
    // });
    const html = await render.renderToString(app, desc);
    // 1. 页面失活！
    // 2. 开发，组件怎么写
    res.send(html);
  } catch (error) {
    console.log(error);
  }
});

server.listen(12306, () => {
  console.log('server is running at 12306')
});
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/layouts/default.vue`**

```markup
<template>
  <a-layout id="components-layout-demo-fixed">
    <a-layout-header class="layout" :style="{ position: 'fixed', zIndex: 1, width: '100%' }">
      <div class="logo" />
      <nuxt-link to="/home">首页</nuxt-link>
      <nuxt-link to="/about">关于</nuxt-link>
      <nuxt-link to="login" v-if="!isLogin">登录</nuxt-link>
    </a-layout-header>
    <a-layout-content :style="{ padding: '0 50px', marginTop: '84px', height: '80vh' }">
      <nuxt/>
    </a-layout-content>
    <a-layout-footer :style="{ textAlign: 'center' }">
      Ant Design ©2018 Created by Ant UED
    </a-layout-footer>
  </a-layout>
</template>
<script>
import {mapState} from 'vuex';
export default {
  computed: {
    ...mapState(['isLogin'])
  }
}
</script>
<style>
#components-layout-demo-fixed .logo {
  width: 120px;
  height: 31px;
  background: rgba(255, 255, 255, 0.2);
  margin: 16px 24px 16px 0;
  float: left;
}
.layout .nuxt-link-active {
  color: #fff;
}
.layout a {
  color: #40a9ff;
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

## 相关资料

- README.md
- 资料.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_3.%20%E9%9D%9E%E5%AE%9E%E6%97%B6%E7%BB%91%E5%AE%9A%E7%9A%84%E8%A1%A8%E5%8D%95%E9%A1%B9_package-lock~1302f5ef.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_3.%20%E9%9D%9E%E5%AE%9E%E6%97%B6%E7%BB%91%E5%AE%9A%E7%9A%84%E8%A1%A8%E5%8D%95%E9%A1%B9_package~260979c2.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[虚拟DOM详解](/2026/12/05/duiyi/1776-interview-m08-002/) ｜ 下一篇：[数据响应原理](/2026/12/05/duiyi/1778-interview-m08-004/) ➡️ ｜ 返回模块 ｜ 所属合集
