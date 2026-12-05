---
disableNunjucks: true
title: "作用域插槽"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 作用域插槽
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 29 分钟 ｜ **篇目**：1783 / 2037

**导语**：作用域插槽——从"AsyncContent 组件"的真实需求出发：**子组件里的数据（Promise 结果），父组件的插槽里怎么拿到？** 答案：**子组件在 slot 上 v-bind 数据，父组件用 v-slot 接收**。本质：**作用域插槽会把插槽内容编译成一个函数**。

## 本篇路线

- **场景**：模拟 Ajax（返回 Promise，1 秒后随机成功给商品数组/失败给 Error）；组件显示三态：**①加载中 ②商品列表 ③错误**——**这是所有 Ajax 组件的共性**（文章页/详情页/列表页都要）
- **提取公共**：mixin 能提 loading/data 状态，**但模板里的重复代码提不了** → **做一个组件 AsyncContent**
- **设计**：传 `content` 属性（Promise）；组件内三个具名插槽 **loading（默认"加载中"）/ default（默认显示数据）/ error（默认显示错误）**——**由组件根据 Promise 状态决定显示哪个**；封装了三态逻辑、**免写 v-if/v-else 样板代码**、有默认值
- **实现**：data 里 `isLoading: true / content / error`；**错误判断放前面**（有时服务器没给数据但也没错误）；**created 里等 Promise**：成功 → content=数据、error=null；失败 → content=null、error=错误对象；**finally 里 isLoading=false**
- **问题：数据插槽没法自定义**——**父组件插槽里拿不到 Promise 的结果**（它既不是子组件的 props 也不是 data；再调一次就重复请求）
- **作用域插槽 = 子组件把状态通过插槽位置绑定出去，父组件的插槽模板可以使用**：**子组件 `<slot v-bind="content" />`；父组件 `<template #default="data">` 接收 → data 里循环渲染**
- **这个数据只能在插槽里用**
- **error 同理**：`<slot name="error" v-bind="error" />` → `#error="err"` → `err.message`
- **坑：Error 对象无法被响应式化**（赋值时 Vue 会把对象转响应式，Error 对象转不了，属性遍历不到）→ **包一层普通对象 `{ message: error.message }`**；**v-bind:user 这种写法 = v-bind="{ user }" = 一定绑定普通对象**——天然解决 Error 问题
- **官方例子**：user 组件显示 firstName/lastName/fullName——**子组件绑 user，父组件 #default="slotProps" → slotProps.user.lastName**
- **特殊写法**：**组件只有一个默认插槽时，v-slot 可以直接写在组件标签上**
- **原理：作用域插槽的插槽内容会被编译成函数！**——`default(data) { return [vnode...] }`；**函数传给子组件，子组件调用它并传入 `{ content: 值 }`，拿到 vnode 放到对应位置**
- **本质是函数 → 参数可解构**：`#default="{ content }"`、`#error="{ error }"`（函数解构语法）；**v-bind 可绑多个数据，也可省略**
- **this.$slots**：普通插槽生成的 **vnode 数组**（普通插槽 = 无参函数）；**this.$scopedSlots**：**所有插槽都是函数**，调用结果为 vnode 数组——开发底层公共组件才用得到，普通开发会用即可

## 正文

### 一、AsyncContent 组件

```html
<!-- 子组件 -->
<div>
  <slot name="loading">加载中...</slot>
  <slot v-bind="content">{{ content }}</slot>
  <slot name="error" v-bind="error">出错了</slot>
</div>
```

```js
export default {
  props: ['content'],     // 一个 Promise
  data: () => ({ isLoading: true, content: null, error: null }),
  created() {
    this.content
      .then(data => { this.content = data; this.error = null; })
      .catch(error => { this.content = null; this.error = error; })
      .finally(() => { this.isLoading = false; });
  }
};
```

### 二、父组件消费

```html
<AsyncContent :content="fetchProducts()">
  <template #loading><Spin /></template>

  <template #default="{ content }">
    <ul><li v-for="item in content" :key="item.id">
      {{ item.name }}（库存 {{ item.stock }}）
    </li></ul>
  </template>

  <template #error="{ error }">
    <p style="color:red">{{ error.message }}</p>
  </template>
</AsyncContent>
```

**Error 对象的坑**：直接 `this.error = new Error(...)` 后模板遍历不到属性——**Error 无法被转成响应式对象**。**两个解法**：①包普通对象 `{ message }`；②**v-bind:user 写法**（绑定到对象属性，最终一定是普通对象）。

### 三、原理：插槽即函数

编译后，父组件传给子组件的不再是 vnode，而是：

```text
{
  default: (data) => [vnode, vnode/* … */],  // 作用域插槽 = 函数
  error: (data) => [/* … */],
  loading: () => [/* … */]  // 普通插槽 = 无参函数
}
```

**子组件决定何时调用、传入什么数据**：`this.$scopedSlots.default({ content: this.content })` 的返回值（vnode 数组）被放进对应位置。**所以父组件才能"拿到"子组件的数据——数据是调用函数时以参数形式递过来的**。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

来聊一聊这个插槽，从一个问题出发来讲这个作用与插槽，看一下吧，因为之前在步骤的第一节还记得吧？
## 第一节，当时说了组件的通信，还有一种就是插槽和作用于插槽，这也是一种组件通信的方式
本篇也把作用于插槽讲了，可以参考它的官方文档，一会儿看官方文档吧。 现在主要是通过一个问题来，看一下这个问题。 这里呢有个函数，这个函数呢是模拟阿加克斯的函数。 当然我这里没有服务器，就模拟吧。
我就返回了一个 Promise，因为是异步的，所以说我就模拟一下。 一秒钟之后，我就根据情况呢得到，要么就是成功，要么就失败。 模拟网络通信有可能失败？ 要么成功，成功的话我就给他一个数组吧，数组里边有一些商品，零点五，有可能成功，有可能失败。
如果说失败的话，我就给他一个。 error对象，好了，这就是的阿加克斯的魔力函数。 当然，在真实项目里边，是把它保存在某一个文件夹、一个模块里边的吧？ 魔力函数就这样子吧。
现在，我要做一件事儿，就是我要在这个组件里边呢显示通过这个函数得到一些商品来显示这些商品。 所以说，这里呢肯定会涉及到设写一个message。 ，这个message呢非常简单，就是get就是fetch，products这个函数呢也非常简单。 我要做的事情就是 return ，get products ，通过 API 函数啊来拿到所有的商品，然后返回。
当然它有可能会报错？ 它有可能会报错的那么返回的是一个什么？ 返回的肯定是一个 promise？ 那的界面上要显示啥？
界面上，希望这样子显示，分成三种情况，三种情况。 ，第一种情况呢是正在加载中，情况一。 正在加载中。 那么这个时候，可能会显示一个一个正在加载中，那么几个字，有可能会显示一个图片，转圈圈都有可能。
然后，情况二，可能要显示，显示商品
然后情况三，情况三，要显示错误？
一共就这么三种情况。 那么这种情况其实其其实挺好写的，用 v if 啊 v else if 以及 v else，来确定到底是哪一种情况，然后把它显示出来就行了。 但是要考虑的是，这种现象，它不仅仅出现在显示商品这一块儿，它有可能会出现在任何阿加克斯请求。 你看很多组件不是都有这样子情况吗？
有这么几种情况，之前在入门步骤的时候是不是遇到过？ 你看的文章页、文章详情页以及的首页以及的。 ，还有就是项目列表页？ 那么这些页面，很多组件它都会出现有这么一个共同的需求，就是我要远程获取数据，获取数据拿到数据之前，可能要显示一个加载中； 拿到数据之后，要根据不同的情况来显示不同格式的一个页面，显示不同格式的数据。
然后，如果说是发生错误，当然之前没有考虑错误啊
如果说发生错误的错误的话，可能要显示一些别的东西。 那么这个共同的功能，能不能提取出去？ ，之前是咋提取的？ 之前呢是提取的方式呢是通过一个 mixing？
通过一个混合，把一些共同的数据，什么 loading 这个状态，的真实数据啊 data ？ 提取到一个混合里边儿，那通过混合呢就可以避免重复代码，把这些共同的状态呢混合到我当前的组件里边。 但是如果说你只用混合，混合让都行不行？ 当然可以，之前也实现过。
但是你如果说只用混合的话，它有一个不好的地方在哪儿？ 不好的地方在于模板中会出现重复代码。 因为混合只能是混合这个组件配置？ 模板中的重复代码，你要混合的话就不是那么方便了。
那么模板中的重复代码怎么办？ 也就很麻烦。 因此，能不能想一些别的办法？ 于是，我打算呢用一个组件来搞定。
这个组件，我把它名名字叫做命名叫做 a sync content。 这个组件要做的事情就是，你给我传一个东西，比方说你给我传一个 promise。 因为异步数据，它得到的东西就是一个 promise？ 这里呢传一个内容进来，content就是内容 promise，它的类型呢就是一个 promise那么这边呢我就去使用这个组件。
我希望达成一个什么效果？ 我就希望有这么一个组件，assign components。 这个组件，它里边给我提供了一些插槽，比方说有这么一个插槽 templates。 这个插槽，它的它是一个具名插槽，之前学过的，这个不再重复讲了。
居民插槽通过一个名字，比方说叫楼顶那么这里边，就是当它处于一个楼顶效果的时候，当它处于一个就是正在加载中的时候，它要显示啥？ 我通过这个给它传过去。 比方说显示一个加载中。 如果说你不传的话，可能它会有一个默认值，一个默认显示。
假设啊有这么一些插槽，然后呢还有一个默认插槽，template，default，当然default的话可以不写的？ 默认插槽，那么这里边呢又显示的什么？ 显示数据，就数据加载出来了，我就显示这个。
然后，还有一个插槽是呃就是 error 显示错误？
给它传三个插槽体，就是我希望达成这么一个效果。 那么由这个组件来决定到底显示哪一个插槽。 那么是不是我要把一个数据传给他？ 什么数据？
就是这个属性 contents promise，给它传一个什么？ 来给它传一个 promise。 你看，传一个调用函数 fetch product。 那么这个函数返回的是不是不是一个 promise？
是不是把一个 promise 传过去了？ 那么传过去 promise 过后，这个组件是不是可以根据 promise 的状态来决定写到底显示哪一个？ 我传过去的插槽有可能显示它，有可能显示它，有可能显示它。 那么这样子做的做法，它就不仅是封装了那些数据，就通过这个组件就封装了这个什么 loading 效果，还有什么 data 数据，还有什么那个。
error错误的数据，用它来封进行封装。 而且，还可以减少样板代码，就是这个模板里面的代码？ 就避免的去写什么v if，v else啊那些东西？ 那些判断？
只需要把插槽传过去就行了。 而且它还有默认值，明白这意思吧？ 现在要做这么一件事儿。 那么这件事情能不能做？
当然可以做，非常的简单。 ，用以前学过的知识，其实就可以完成了。 那怎么来做？ 比方说这里，有个div，div里边呢有三个插槽，slot。
第一个这个插槽，用于显示错误，那么就是默认加载中的效果。 ，如果说你不传递的它的话，我就显示它，给它一个插槽的一个名字，叫做 loading还有两个插槽，这个呢是 default，这是默认数据，默认数据显示。 ，这个呢是默认的加载中，默认不，这是默认的错误，默认错误显示。 那么就是不是写三个叉叉？
当然，这三个叉叉，你看，现在其实效果就已经出来了。 目前的显示是不是三个都传过去了？ 加载中，你看，把这个就传递给了谁？ 传递给了他？
所以说，我这里显示加载中。
然后，这里显呃这边把这个显示数据呢就传给了他？
那如果说你不传递的话，那么自然而然就是，就是这里就其实就是三个叉叉。 它，它？ 三个插槽传过去了。 如果当然，如果说你不传递的话，它就使用的是默认值。
比方说，我这个加载中不传递，你看是不是默认加载中的效果那么现在，还要进一步完善它，因为这三个插槽并不是全部都显示的，它只一每种情况下只显示一个？ 那么我怎么来控制它们到底显示哪一个？ 其实非常简单，我在这个组件里边，我就去写一个数据。 因为他给我传了一个属性进来，一个 promise，我可以根据这个 promise 的状态，来到决定到底显示哪一个那么可以在这里呢写一个数据 return，有三种情况，第一种情况呢是 loading，或者叫 is loading，是否正在加载中，默认为 true 吗？
一开始就是正在加载中，然后，数据 data 就 content 吧，的内容是哪？
然后的错误消息呢也是那，有这么三个数据
那么这三个数据，我就这里呢就可以根据这三个数据的值来决定到底显示哪一个。 比方说这里的可以加加个什么 if，如果说它是 is loading 的话，那我就显示它再加个 value if。 如果说是不是，那么肯定就是不是它。 如果说它为 true 的话，肯定显示它。
如果说它不不为 true，为 false 的话，那么不在加载中了。 不在加载中的话，就根据这两个的值，比方说有错误。 ，问，比方说有内容，有内容，那么这个时候，我就显示内容来吧，那么我就显示它。 如果说 v else 有错误的话，那么我就显示错误？
没有内容，或者是有错误，把它写前面，把错误判断在前面。 因为有的时候，阿加克是从远程可能就拿不到数据，服务器没给我数据，但是他通知没有错误，就看。 如果说有错误的话。 这样，V LC L有错误的话就显示错误，没有错误的话就是没有加载中，也没有错误，那就正常数据了，我就显示数据，没问题吧？
那么显示错误的时候，先先这样吧，就先这样那么现在，目前呢肯定是只显示加载中，因为另外两个插槽虽然传过来了，但是它没有显示，这两个传过来但是没有显示但是这个状态不能永远是这样子，是不是要有可能会改变？ 那么这个改变又怎么来处理？ 写写一个生命周期钩子函数。 可以在可以通过这个 promise 来进行确定状态，怎么来弄？
你看，非常简单，我就等待这个 promise content promise this？ 它是个 promise ，是不是可以等待它如果说成功了，是不是它会返回一个东西？ 它会返回一个什么？ 成功的之后的数据，这是基础。
然后成功之后的数据，我就可以怎么样？
我就可以把 this content 设为这个成功之后的数据，看没？ 那么这样 content 是不是有值了？ 但是它有没有可能有错误？ 有可能有错误，所以说可以用个 try catch。
如果说它成功了，那么就把它设为这个，然后，同时把这个 error 呢设为 now ，有可能之前有值catch。 如果说它有错误的话，那么我就干嘛？ 我就把 content 是 content 设为 now，然后，把这个错误呢 error 这个错误数据呢设为这个错误对象。 最终，无论是成功还是失败。
我最终呢要把这个 is loading 设为 force，明白这意思吧？ 你看，是不是这个逻辑？ 那么这个逻辑，我就把它封装到这个组件里边。 它等待 promise 完成，完成了过后，我就把内容设为完成，把错误呢设为 none。
如果说是失败了，那我就把内容设为 none，错误设为一个错误对象？ 那边会用 reject 的时候会抛出一个错误，最终完成过后，我就把它 loading 效果呢设为 force。 那你看现在目前。 加载中显示错误，加载中显示数据？
那么我这里呢是用了一个随机数，来确定到底是成功还是失败。 总之这个是模拟的，它到时候会有一个真实的废弃函数。 是不是这样子效果就已经格式就已经出来了？ 但是有没有问题？
还有一些问题，要把一问题一个完善。 楼顶效果，这里就没有什么问问题。 这个给它一个默认的楼顶效果，然后，如果说你传过来就用你的，那这里可以传任何东西，你可以传一个p元素，可以传任何东西。 都行，然后数据？
那如果没有，如果说有错误？ 如果说有错误的情况下？ 我应该就显示一个什么？ 不是显示几个字，我是不是应该把这个错误显示出来呀这里，就比方说，用一个表达式把这个 error 是不是可以显示出来呀如果说我不传递这个错误的话，不传递这个错误插槽的话，看，你看是不是把这个错误显示出来了？
我这里真的一个错误，表示这个地址找不到，老子放的。 魔力这个错误，明白这意思吧？ 那如果说有数据的话，我是不是应该把数据显示出来？ 那么这里显示数据是不是 content？
把数据显示出来？ 那么这边如果说我不传递这个插槽的话，你看它是不是默认就要显示数据？ ，运气还挺不错的，现在就显示数据了，没问题吧？ 你看可以显示加载中，可以显示错误，可以显示数据。
你看可以显示数据，但是现在问题来了。 加载中的效果倒是没什么问题。 你只要什么加载中效果，如果说你不喜欢我那个默认效果的话，你可以给我传进来，你比方传个图片，传个一些别的东西，什么都可以自定义。 那问题是数据和错误怎么自定义？
## 首先你在这边能不能去去写？
这边可以写个默认的，但是，这个默认效果它没法定制。 那你这里，比方这个内容，你也不知道这个组件里边它是一个通用的组件，你也不知道它是啥内容。 错误的话，你也不知道它是啥错误。 我只能这样子显示，我还能咋显示？
没法显示的。 比方说它是一个数组的话，我可能会生成一个 UL LI，也可能会生成一个很多 DIV，说不准它会啥显示啥。 错误的话，可能我会根据不同的错误状态要显示不同的东西，我也不知道要显示啥，那么我只能给它一个默认的。 那我希望的是什么？
如果说你觉得我这个显示不爽，那肯定不爽。 这个错误做错误显示和这个数据显示肯定不爽。 那你自己去定义。 那么问题来了，我怎么自己定义？
比方一个来吧我要显示错误的话，我比方说我要显示数据，那我这里要自己定义。 定义的时候怎么定义？ 那比方说，我这里数据拿到了过后，我要显示一个什么？ 要显示一个 UL LI，要遍历这个 LI，生成，因为我这里要得到，我知道我这个副组件，我知道。
这里边肯定是会生成很多的商品，是一个商品的数组，因为这边它并不知道这个数据到底是啥，它是通用的，任何组件都可以用它，它只是来管理一个 promise 的不同状态，不同的 promise 状态呢显示不同的东西，它只是来管理这个东西的。 但是具体显示啥，我要通过插槽去传过去。 比方说，我这里我知道它显示的，它得到的是一个数组，我是不是应该用个 for 循环这个数组？ 那问题来了，我这个数组从哪哪来？
拿不到。 也就是说，我这个数据哪来了？ 拿不到这个数据，你看没？ 是不是拿不到这个数据？
哪里可以拿到这个数据？ 这个数据既不是我这个组件的属性，既不是我这个组件的属性，这个组件没有属性，也不是这个组件的数 data？ 它是谁的数据？ 这数据哪来的？
是不是这边这个组件的数据？ 这边这个组件是不是可以拿到这个数据？ 但是我这边拿不到，明白这意思吧？
注意，你这里不能使用 content ，你这个在这个组件里边只能使用这个组件里边的东西，这个组件上下文里边的东西
这个组件上下文里边的东西，要么就是 props，就这个组件实例里边的东西，要么就是 props，要么就是 data ，要么就是没设置？ 你没法拿，拿不到。 那如果说你在这里加个 data 的属性，再重新调用一下这个方法的话，你就获这边就获取了一次，这边传过去的时候又获取了一次，所以这个地方呢还挺麻烦的。 那怎么办？
这个时候就要用作用域插槽了。 作用域插槽什么意思？ 就是把这个组件子组件它里边的一些状态。 比方说，它根据不同的情况显示不同的插槽。
我把这个状态呢传递到副组件里边去，让副组件使用这个状态。 那怎么具体怎么做？ 其实非常简单。 比方说我在定这个插槽的时候，我就可以我希望把这个数据啊传递到副组件这个插槽的一个位置，让插槽那个位置呢可以用这个数据。
因为现在用不了？ 要知道这个问题的地方。 那怎么来传过去？ 就特别简单。
我这里，只需要一个 V Band。 绑定，绑定什么？ 绑定这个数据到父元素，父元素那个插槽那个位置。 绑定什么数据？
就绑定这个 content那么这样子，就通过了，通过 v-bind 将子组件的数据，的插槽数据绑定到了父。 组件插槽的位置，就在通过这么一种方式。 那么，副组件那边就可以用这个数据了。 怎么用？
到副组件这边来，它就可以这样子使用。 要就不能用这个缩写了。 这个知道都知道它是缩写，它的全写是什么？ 是 v slot冒号那么当然了，这个默认插槽这个 default ，可以省略的。
然后这个后边还可以继续写，我这个插槽里边
我这个是对应到这个默认插槽？ 对应到这边这个默认插槽。 那么默认插槽里边，它会给提供了一个数据。 我这边要用这个数据，我希望把这个数据呢传递给我这边的一个临时变量吧。
比方说就 data？ 那么这样子一来的话，辅助键渲染它，支柱键渲染它的时候，当支柱键要渲染它的时候，它就知道了，我要绑定个数据，它就会把这个数据，也就是这个东西传递给这边定义的这个临时变量 data 是。 那么这边，是不是就可以通过 data 层来进行循环？ 当然，这个名字呢也可以命名任意命名，随便命名什么都可以传过来的那么这边，就可以绑定 key ，key 是 item 点 id，然后这里边，就可以写商品名，然后是 item 点 name，然后是库存 item 点 stock？
这都是在这里边的数据，stock name id接下来。 保存一下，看一下正常情况。 耶，你看是不是就可以显示我这边定义的插槽？ 刚才定义插槽没法定义，因为我拿不到数据。
现在是不是可以拿到数据了？ 这就是作用域插槽。 那么这个数据其他地方不能用，只能在这个插槽里边用，明白这意思吧？ ，一会儿我再说这个插槽的原理是什么？
简单说一下就行了另外错误这边也是一样。 ，错误这边，我这边也是不是也可以用v band绑定这个错误对象到里面去然后，这边呢是不是就可以拿到这个错误对象了？ 通过这个什么v slot，插槽名字就是error。 那么我他给我的数据是什么？
给我的数据是这个，那么我把它保存到一个变量里边，临时变量里边。 那么于是，这个变量在这个插槽位置就可以使用了啊这里呢就显示一个 P 元素吧，给它一个样式， color 对的，最好写成这样式。 ，这边我就显示一个 error 点 message保存，看一下错误这里遇到个问题，就这个错误呢显示不出来，为什么？ ，这里有一个问题就是这个东西是响应式数据，这个东西是响应式数据，比方说给它一个错误，给它的是什么？
给它的是一个 error 对象。 一个 error 对象，因为我那边抛出的是一个 error ，那么给它一个 error 对象，但是， error 对象呢是没法，因为它给它赋值的时候，知道了响数据响应式，它会把这个对象变成响应式的，但是 error 对象这个，它就没法变成响应式的，它没法变成响应式的，因此，怎么办？ 它就没它就没有对它进行响应式处理，没有进行响应式处理的，它里边的很多属性，它就遍历不到。 其实这个对象传过去了，但是很多属性它遍历不到。
这里边是一些细小的细节。 ，那么这里，就可以简单处理一下，把这个 error 对象呢放到一个普通的对象里边。 比方说，叫 orange error，把它放到一个普通对象里边，然后，给它一个 message 属性，就是 error 点 message，只是这里一个情有出现这么一种特殊的情况，因为这个 error 对象太特殊了那么这样。 这样子放过来了，那么它就是个普通对象了？
那么就可以正常传过去了。 这个普通对象就可以正常传过去，所以这里捉龙与草草，就尽量给它一个普通对象那么给它一个普通对象过后了，这边来是不是就可以拿到这个数据了？ ，就显示这个 error 点 message，就显示了这个数据保存，再看一下，你看是不是显示个 not found？ 于是这个都就做好了，加载中，错误消息，错误消息，正常的？
这就是作用于插槽。 作用插槽的本质就是在子组件里边能够通过插槽位置绑定一些数据，让父组件这个插槽那个位置可以用这个数据，这就是作用于插槽OK。
然后，下面分析官方文档吧
你看，他就这里就说了，比方说有一个组组件，这个组件，它用于显示用户的名字，它有可能会显示用户的 first name，有可能会显示 last name，有可能会显示 full name，也不知道会显示啥。 ，于是，做这个组件的时候，我给它定一个默认的插槽，给它一个默认值，然后，默认显示 last name，显示姓。
然后副组件呢可以通过这个插槽来进行更改
比方说副，当前用的时候，用用这个组件的时候，用这个 create user 的时候，希望不想显示 last name 了，我想想显示 first name，怎么办？ 我给他传一个 first name，但是这样子是不会这个代码是无法正常工作的。 为什么？ 因为这个 user。
是子组件里边的父组件拿不到这个 user，于是怎么办？ 你看子组件它就这样子写，它默认显示 last name 吧？ 同时给它绑定一个作用域，绑定一个 user，绑定进去。 ，它是通过这个 v-bind 的某一个属性来进行绑定的。
它通过绑定到一个属性里边去，这也是一种写法。 当然也可以直接绑定整个对象，把整个 user 绑定进去。 不同的写法，写的不一样，一一个看吧那么如果说通过这个东西绑定进去的话，就相当于是怎么写？ 就相当于是用 v band 啊绑定的 v band 等于了一个普通对象，对象里边有个 user ，明白这意思吧？
这种写法就相当于是这种写法。 那这种写法，好处在于，就是最终生成的一定是一个普通对象。 刚才你看那个 error 对象是不是遇到问题了？ 所以说，这里呢就可以生成一个普通对象。
那来改造一下吧。 这里呢就可以用 v band error，这里呢可以用 v band content，这样子，我这里这边就不用这样子写法了，就是 error，因为它这样子通过这种方式，就绑定到一定是一个普通对象了。 你看现在就这个东西就相当于是之前这样子写的。 你看，之前是绑定的是 error？
是直接绑定 error 对象，那么现在呢绑定的是。 ，这样子写的写法，那么就相当于是什么？ 相当于是下面这个写法，绑定了一个对象，空对一个普通对象，这个对象里边呢有一个 error 属性，明白这意思吧？ ，这种写法了，这种写法就是往一个普通对象里边加个属性 error，明白这意思吧？
好，那么这样子绑定过来，它这边接收的时候，你要注意一下。 接收的时候，这里呢应该怎么接收？ 就是它传递的是一个普通对象进来，普通对象里边有一个属性叫做康天值。 那么这里边，应该循环，这是个拿到这个整个对象，拿到整个对象里边的康天值那么这边 l l ，拿到的是整个对象，拿到是整个对象，我要使用整个对象里边的那个 l 属性，要使用这个 l 属性那么这边，我就应该是 l 点 l 点 message。
效果是一样的。 错误数据？ 都是一样的。 那你看这里用的时候，你看绑定了一个U字进去，名字属这是一个普通对象，普通对象一个属性叫做U字儿，U字的值等于它那么这边用的时候，你看这就是插槽，对应的是默认插槽。
你看这边是默对应的默认插槽，然后它传了一个数据过来，就可以把这个数据拿到，拿到是个普通对象，个普通对象里面一个属性U字儿，你看普通对象一个属性U字儿。 这值，就是它这边传过来的值？ 就可以使用了。 这就是作用于插槽。
那么下面，还有可以说了一些特殊的写法，比方说你这个插槽里一个组件插槽里边只有一个插槽，就是只有一个默认插槽，没有别的插槽了。 那么你用的时候，可以把这个 v-slot 呢直接用到组件上面去，就是把个 v-slot 直接写到哪，写到这上面来。 但是前提条件，它只有一个默认插槽，只有一个默认插槽，没有别的，你才能这样子写，明白意思吧 然后，我接下来要说一下这个作用域插槽，功能已经做出来了。 作用域插槽的它的原理是什么？
其实它的原理呢也很简单，它就是把这个插槽，当你是一个作用域插槽的时候，它会把这个东西呢当成一个函数。 也就是说，下边这个v六的节点的生成，它不是直接生成的，它是作为一个函数调用。 也就是说，这个地方的代码它相当于是什么？ 相当于是这个，看着，它会把这一坨。
变成一个函数，这个函数的格式大概是这样子：default 一个函数。 为什么是 default ？ 因为它插槽的名字是 default。 这个默认插槽传过去的时候，传的是一个函数过去。
这个函数有一个参数 data。 这个函数的作用是返回一个 vload ，就是返回 vload。 但这个 vload 可以是一个节点，可以是多个节点，无所谓。 那么这个函数会是传到哪儿？
传到子组件，子组件会调用这个函数，然后把这个数据传过去。 ，子组件怎么调用函数？ 子组件调用这个 default 函数，默认，比方说我现在目前要渲染这个默认插槽，于是我就会调用这个函数。 调用这个函数的时候，我就会把这个传一个对象进去，在对象里边有个属性 content，属性的值呢就这个值，给它传过去，是不是调用这个函数？
调用这个函数是不是拿到一个vload来进行把这个vload呢放了相应的位置，明儿这意思吧？ 它是用这种方式来处理的。 因此，它本质上是由于它本质上是一个函数的话，其实在这里，还可以解构。 你这是函数的参数？
你看，这是函数的参数？ 那么这里是不是可以对参数进行解构？ 它就不是对象的语法，是函数解构的语法。 我解构出来一个什么？
解构出来一个content？ 这里是不是可以这样用？ 那同样道理，这边 error 其实这边一个就也就是个函数，查找名字叫 error 方形，啊 error，那么这边调用的时候，它就会传一个对象进来？ 它传的是什么对象？
error 到时子组件调用的时候，它会传一个对象。 你看这边怎么写的？ 传的对象？ 它就是一个普通对象，里边有个属性叫 error， error 一个属性。
来自于一它这里边的数据，它里边的数据一个 error那么这边是不是可以对这个传那个对象进行解构？ 解构出来，只需要用这个 error？ 所以说这里呢就可以解构一个 error 出来，是不是可以这样？ ，当然，这边也可以绑定多个数据，绑定 v8 的多个绑定多个数据进去，明白这意思吗？
当然 v8 呢也是可以省略的啊保存。 放心，你看有数据有错误，是不是都可以了这就是这个作用域插槽。
然后最后，我说一下两个属性，就是当一个组件里边它有插槽的情况下，它你会拿到两可以通过两个属性来拿到它的插插槽相关信息
一个属性呢是this，来写一下，叫做this scope，不叫做slot，this slot。 一个属性呢叫做scope slot。 Scott, snort.来自于 Scott, snort.好，来打印出来，看一下这两个属性。 简单说一下，这个平时也不怎么会用的刷新。
第一个属性 snort，这里边传递的是什么？ 传递的是那些普这里边记录的是哪些普通插槽？ 你看传过父元素传过来的插槽是不是有三个？ 哪个是普通插槽？
是不是它？ 普通插槽它其实里面记录的是普通插槽里边生成的微漏的，因为普通插槽的话，它不需要调用函数。 其实它本质最终还是会调用函数，它只是没有传过东西过来。 它也是，你可以把普通插槽理解为这样一个东西，普通插槽。
比方说刚才还还有一个楼顶？ 楼顶有这么一个插槽，它就是一个普通函数，它没有参数，明白意思吧？ 它没有参数，然后，这边调用的时候就直接调用它，不不传递任何东西，这是普通插槽。 ，它里边这但是这个它会记录到这个属性slots里边得到的是普通插槽，而且拿到的是什么？
拿到的是这个普通插槽生成的vload。 如果说你以后开发一些高级组件的话，特别是些底层的一些公共组件的话，有可能需要这些东西。 那么下面分析，深看一下是不是一个数组？ 为什么是数组不是单个对象？
因为它这里边可能会传多个，你也不知道它会传几个vload？ 所以它会生成一个数组。 这数组里边第一个vload是不是就这个文本？ 加载中？
这是 slots 这个属性，还有一个属性叫做 scoped slots，表示作用域插槽。 实际上，本质上你可以把所有东所有的插槽都理解为作用域插槽，都是一个函数传过去了。 那么这个作用域插槽里边，它会记录所有的插槽。 你看每个插槽名字 default 是一个函数，看没？
error 是一个函数，看没？ loading 是一个函数，看没？ 你看，是不是都是一个函数？ 那么它都会拿到。
那么这些函数调用的结果？ 调用之后。 调用的结果是什么？ 调用的结果就是一个vector的数组。
为什么是数组？ 因为它有可能多个vector节点。 比方说这里还有一个那么这就是关于这个作用与查找。 最核心的是要知道它能解决什么样的问题？
当然这些东西，你之后可能用也用的比较少一点，因为一般这些东西，都是开发一些通用组件的时候才会用到。 你开发普通组件的时候，你可能只会用别人的，就是你至少能会用。 比方说这个组件，它告诉你它有些作用于插槽，那么你根据它的示例，你要知道怎么去用，怎么去拿到它的数据。 比方说，我这里边要拿到这个数据，我渲染一些东西，显示这个插槽的时候，我要拿一些数据先渲染一些东西，你看对？
你至少要会用。 OK，这是本篇的内容。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/07. 你不知道的computed/课堂代码/test.html`**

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
      <h1 v-if="showName">{{fullName}}</h1>
      <button @click="firstName='abc', showName = !showName">toggle</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data: {
          firstName: "yuan",
          lastName: "jin",
          showName: true,
        },
        computed: {
          fullName: {
            get() {
              console.log("getter");
              return this.firstName + this.lastName;
            },
            set(val) {
              var parts = val.split(" ");
              this.firstName = parts[0];
              this.lastName = parts[1];
            },
          },
        },
        methods: {
          a() {},
          b(...args) {},
        },
      });
      console.log(vm);
    </script>
  </body>
</html>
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/08. nuxt-layout/layouts/default.vue`**

```markup
<template>
  <div id="components-layout-demo-basic">
    <a-layout>
      <a-layout-header>Header</a-layout-header>
      <a-layout-content>
        <nuxt/>
      </a-layout-content>
      <a-layout-footer>Footer</a-layout-footer>
    </a-layout>
  </div>
</template>

<script>
export default {

}
</script>

<style>
#components-layout-demo-basic {
  text-align: center;
}
#components-layout-demo-basic .ant-layout-header,
#components-layout-demo-basic .ant-layout-footer {
  background: #7dbcea;
  color: #fff;
}
#components-layout-demo-basic .ant-layout-footer {
  line-height: 1.5;
}
#components-layout-demo-basic .ant-layout-sider {
  background: #3ba0e9;
  color: #fff;
  line-height: 120px;
}
#components-layout-demo-basic .ant-layout-content {
  /* background: rgba(16, 142, 233, 1); */
  /* color: #fff; */
  min-height: 120px;
  line-height: 120px;
}
#components-layout-demo-basic > .ant-layout {
  margin-bottom: 48px;
}
#components-layout-demo-basic > .ant-layout:last-child {
  margin: 0;
}
</style>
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

**`frontend-element-source-master/frontend-element-source-master/2.e.测试组件/src/App.vue`**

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

export default {
  name: 'app',
  components: {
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

**`frontend-element-source-master/frontend-element-source-master/2.d.重写scss--col组件/src/App.vue`**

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

export default {
  name: 'app',
  components: {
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

## 相关资料

- 笔记.md
- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_09.%20%E4%BD%9C%E7%94%A8%E5%9F%9F%E6%8F%92%E6%A7%BD_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~dc6bfbe3.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_09.%20%E4%BD%9C%E7%94%A8%E5%9F%9F%E6%8F%92%E6%A7%BD_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~14622316.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[filter过滤器](/2026/12/05/duiyi/1782-interview-m08-008/) ｜ 下一篇：[过渡和动画](/2026/12/05/duiyi/1784-interview-m08-010/) ➡️ ｜ 返回模块 ｜ 所属合集
