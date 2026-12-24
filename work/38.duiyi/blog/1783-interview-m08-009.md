---
disableNunjucks: true
title: "Vue 作用域插槽：把子组件的数据交给父组件的插槽渲染"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# Vue 作用域插槽：把子组件的数据交给父组件的插槽渲染

> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 16 分钟

普通插槽解决的是「父组件把模板塞进子组件」，作用域插槽解决的是反方向的问题：**子组件手里的数据，怎么交给父组件写的插槽模板去渲染**。这篇从一个真实的异步组件需求出发，讲清 `v-bind` 与 `v-slot` 的配对关系、编译后的函数本质，以及 Error 对象为什么不能直接用。

## 你将学到

- 异步组件「加载中 / 数据 / 错误」三态为什么要抽成公共组件
- 普通插槽为什么拿不到子组件内部的数据
- `slot v-bind` 与 `v-slot` 的完整配对写法
- 解构写法与绑定多个数据的写法
- 作用域插槽编译后其实是函数
- Error 对象无法响应式化的坑及解法
- Vue 2 与 Vue 3 在插槽 API 上的差别

## 一、先看需求：一个显示三态的异步组件

几乎每个页面都有异步数据：请求发出去之后要显示「加载中」，成功显示列表，失败显示错误提示。文章页、详情页、列表页都要写一遍这三态判断，模板里全是重复的 `v-if / v-else`。

抽公共逻辑时，mixin 能提走 `loading`、`data` 这些**状态**，但**模板里的重复代码提不走**。这时候就需要一个组件，把三态判断封装起来，同时把每态的渲染方式留给使用方决定。

设计如下：

- 组件名叫 `AsyncContent`，接收一个 `promise` 属性；
- 内部维护三个插槽：`loading`、`default`、`error`，各自有默认内容；
- 由组件根据 Promise 的状态决定渲染哪个插槽。

## 二、先做出没有作用域插槽的版本

先看子组件：

```vue
<template>
  <div>
    <slot name="loading">加载中...</slot>
    <slot>{{ content }}</slot>
    <slot name="error">出错了</slot>
  </div>
</template>

<script>
export default {
  props: ["promise"],
  data() {
    return {
      isLoading: true,
      content: null,
      error: null
    };
  },
  created() {
    this.promise
      .then(data => {
        this.content = data;
        this.error = null;
      })
      .catch(error => {
        this.content = null;
        this.error = { message: error.message };
      })
      .finally(() => {
        this.isLoading = false;
      });
  }
};
</script>
```

几个细节值得注意：

- **错误判断要能独立表达**。有时服务端没返回数据但也没报错，所以 `content` 和 `error` 分开存；
- `.finally()` 里统一关掉 `isLoading`，成功失败都执行；
- 错误信息包成**普通对象** `{ message }`，不要直接塞 `Error` 实例，原因在后面的「常见坑」里讲。

父组件先用普通插槽消费：

```vue
<AsyncContent :promise="fetchProducts()">
  <template #loading>正在加载商品...</template>
</AsyncContent>
```

这已经能用了吗？不能。默认插槽里只有子组件提供的兜底内容 `{{ content }}`，父组件**无法自定义数据部分的渲染**——它想渲染成商品列表，想显示库存，但拿不到 `content`。

## 三、问题：父组件的插槽里拿不到子组件的数据

原因很直接：插槽内容写在**父组件**的模板里，编译时用的是**父组件的作用域**。而 `content` 是 `AsyncContent` 内部的数据，既不是父组件的 `data`，也不是通过 props 传下去的。

能在父组件里再请求一次吗？技术上可以，但那就重复请求了，组件封装的意义也没了。

正确的思路是：**子组件在插槽出口处把数据绑出去，父组件在插槽入口处接收**。

## 四、作用域插槽：`slot v-bind` 与 `v-slot` 配对

子组件在 `<slot>` 上用 `v-bind` 暴露数据：

```vue
<template>
  <div>
    <slot name="loading">加载中...</slot>
    <slot v-bind="content">{{ content }}</slot>
    <slot name="error" v-bind="error">出错了</slot>
  </div>
</template>
```

父组件用 `v-slot`（简写 `#`）接收：

```vue
<AsyncContent :promise="fetchProducts()">
  <template #loading>
    <span>正在加载商品...</span>
  </template>

  <template #default="data">
    <ul>
      <li v-for="item in data.content" :key="item.id">
        {{ item.name }}（库存 {{ item.stock }}）
      </li>
    </ul>
  </template>

  <template #error="err">
    <p style="color: red">{{ err.message }}</p>
  </template>
</AsyncContent>
```

配对关系非常整齐：

- 子组件 `<slot v-bind="content">` → 父组件 `#default="data"` → `data.content`；
- 子组件 `<slot name="error" v-bind="error">` → 父组件 `#error="err"` → `err.message`；
- 没有 `name` 的插槽就是默认插槽，用 `#default` 接收。

如果只绑定一个字段，也可以直接写 `v-bind:user="user"`，父组件里拿到的是 `{ user }` 这个对象。注意 `v-bind:user="user"` 等价于 `v-bind="{ user: user }"`，**绑定的一定是普通对象**——这一点恰好能绕开 Error 对象的坑。

## 五、原理：插槽内容会被编译成函数

作用域插槽不是什么魔法。编译后，父组件传给子组件的不是已经生成的 vnode，而是**函数**：

```js
const slots = {
  "default": (data) => [data.content], // 作用域插槽 = 带参数的函数
  "error": (data) => [data.message],   // 同上
  "loading": () => ["加载中"]          // 普通插槽 = 无参函数
};
```

子组件决定**什么时候调用**、**传什么参数**：

```js
const vnodes = this.$scopedSlots.default({ content: this.content });
```

调用返回的 vnode 数组被放到 `<slot>` 所在的位置。所以父组件「拿到」子组件数据的真相是：**子组件调用父组件提供的函数，把数据当参数传了进去**。

既然本质是函数，参数就可以解构：

```vue
<template #default="{ content }">
  <p>共 {{ content.length }} 件商品</p>
</template>
```

`v-bind` 也可以一次绑多个字段，父组件按需解构即可。

## 六、两个实用写法

**只有一个默认插槽时**，`v-slot` 可以直接写在组件标签上：

```vue
<AsyncContent v-slot="{ content }" :promise="fetchProducts()">
  <p>{{ content.length }} 件商品</p>
</AsyncContent>
```

**插槽数据只在该插槽内有效**。`#default="data"` 里的 `data` 出了这个 `<template>` 就访问不到——它是函数调用的形参，不是组件实例上的属性。想在别处用，就通过事件把数据交回父组件的 `data`。

Vue 3 保留了 `v-slot` / `#` 写法，但底层 API 有变化：Vue 2 里可以用 `this.$scopedSlots` 拿到所有作用域插槽函数，Vue 3 统一通过 `this.$slots` 访问，且 `$scopedSlots` 已移除。写底层公共组件时要留意版本。

## 常见坑

**直接把 `Error` 实例放进响应式数据。** Vue 2 在赋值时会尝试把对象转成响应式，但 `Error` 实例的属性不可枚举，转完之后模板里 `error.message` 可能取不到。解法是包一层普通对象：`{ message: error.message }`。这也是上面子组件代码里 `this.error = { message: error.message }` 的原因。

**在父组件的插槽里访问子组件变量。** 写 `{{ content }}` 会拿到父组件作用域里的 `content`（多半是 undefined），因为插槽内容编译在父组件作用域。必须通过 `#default="props"` 接收。

**忘记给具名插槽加 `name`。** 子组件 `<slot name="error">` 必须用 `#error` 接收；写成 `#default` 是拿不到的。

**把 `v-slot` 写在普通 HTML 元素上。** 它只能用在 `<template>` 上（唯一例外是「组件只有默认插槽」时的简写）。

**以为作用域插槽能替代 props。** 它解决的是「渲染权在父组件、数据在子组件」的场景。单纯传数据给子组件，用 props 更直接。

## 面试官会问什么

**Q：什么是作用域插槽？解决了什么问题？**
A：普通插槽的内容编译在父组件作用域，拿不到子组件的数据。作用域插槽让子组件在 `<slot>` 上用 `v-bind` 把数据绑定出去，父组件用 `v-slot` 接收，从而「父组件写模板、子组件提供数据」。

**Q：作用域插槽的原理是什么？**
A：编译后插槽内容不是 vnode 而是一函数，比如 `default: (data) => [vnode]`。子组件调用这个函数并传入数据，拿到的 vnode 放到 `<slot>` 位置。父组件之所以能用子组件的数据，是因为数据是函数调用时的参数。

**Q：`v-bind:user="user"` 和 `v-bind="{ user }"` 有区别吗？**
A：没有，两者等价，父组件拿到的都是 `{ user: ... }`。这个写法还有一个附带好处：绑定值一定是普通对象，不会有直接传 `Error` 实例导致的响应式问题。

**Q：Vue 2 的 `$scopedSlots` 在 Vue 3 里还能用吗？**
A：不能。Vue 3 移除了 `$scopedSlots`，所有插槽统一走 `$slots`，且都是函数形式。日常用 `v-slot` 不受影响，只有直接操作插槽 API 的底层组件需要改。

**Q：你做过哪些用作用域插槽的场景？**
A：异步组件的三态渲染是典型场景——组件内部请求数据并判断状态，使用方通过作用域插槽决定「加载中、成功、失败」各自长什么样。表格组件、列表组件暴露单行数据也是同类用法。

## 总结

- 作用域插槽解决**数据在子组件、模板在父组件**的矛盾：子用 `v-bind` 绑出，父用 `v-slot` 接收。
- 完整配对：`<slot v-bind="content">` ↔ `<template #default="data">`；具名插槽同理用 `#error="err"`。
- 本质是**函数**：插槽内容编译成 `(data) => [vnode]`，子组件调用并传参，所以父组件能拿到数据。
- 参数是函数形参，可以解构：`#default="{ content }"`；数据只在该插槽内有效。
- `Error` 实例不能直接进响应式数据，包成 `{ message }` 或用 `v-bind:user="user"` 写法规避。
- Vue 3 保留 `v-slot` 语法，但 `$scopedSlots` 已并入 `$slots`。

---

⬅️ 上一篇：[filter过滤器](/2026/12/05/duiyi/1782-interview-m08-008/) ｜ 下一篇：[过渡和动画](/2026/12/05/duiyi/1784-interview-m08-010/) ➡️ ｜ 返回模块 ｜ 所属合集
