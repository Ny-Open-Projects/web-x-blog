---
disableNunjucks: true
title: "filter过滤器"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# filter过滤器
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 13 分钟 ｜ **篇目**：1782 / 2037

**导语**：Vue 面试题——**filter 过滤器**：插值/属性绑定里的格式化管道，可串联可传参。附金额格式化实战（正则前瞻 + 三位一逗号）。

## 本篇路线

- 过滤器是什么、为什么有
- 局部与全局注册
- 串联与传参
- 实战：金额格式化
- 过滤器无缓存

## 正文

### 一、过滤器是什么、为什么有

用在 **Mustache（大胡子）语法**里：显示 message 前想格式化（首字母大写）。可以调方法、可以用计算属性——但如果**很多组件都要用**，抽模块再导入太麻烦，于是有了过滤器：

```vue
{{ message | capitalize }}
```

本质就是**函数调用**——render 函数里它就是 `this.capitalize(message)`。函数写在组件的 **filters 配置**里：

```javascript
export default {
filters: {
  capitalize(value) {
    if (!value) return "";
    value = value.toString();
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
};
```

**属性绑定**里也能用：`:title="message | capitalize"`。

### 二、局部与全局注册

- **局部**：组件 filters 配置（建议默认用它，与组件同理）；
- **全局**：`Vue.filter("capitalize", fn)`——注册后所有组件免注册直接用。

通用过滤器可抽成独立模块（如 filter/moneyFilter.js）export，按需导入。

### 三、串联与传参

```vue
{{ message | filterA | filterB }}          <!-- 串联：A 的结果作为 B 的入参 -->
{{ message | filterA(arg1, arg2) }}        <!-- 传参：函数收 3 个参数（message + 两个自定义） -->
```

### 四、实战：金额格式化

需求：1234567.89 → "1,234,567.89"（每三位加逗号，分隔符可配）。

```javascript
export function formatMoney(money, symbol = ",") {
  let str = money.toFixed(2).toString();       // 金额保留两位小数（位数可传参）
  const parts = str.split(".");                 // [整数, 小数]
  parts[0] = parts[0].replace(/(?=(\d{3})+$)/g, symbol);   // 正向前瞻
  return parts[0] + "." + parts[1];
}
```

正则要点：**正向前瞻 `(?=...)` 不消耗字符**——匹配「后面紧跟 3 的倍数个数字直到结尾」的位置，在该位置插入逗号。两个踩坑：①三的倍数可能出现多次 → `(\d{3})+`；②必须**加结束锚 `$`**——否则中间"恰好后面有三位"的位置也会误插。

### 五、过滤器无缓存

过滤器**没有缓存**——每次数据变化重新渲染时就**重新运行**（区别于计算属性的缓存）。逻辑简单可接受；重逻辑还是用计算属性。

## 本篇要点

- 过滤器 = 插值/属性绑定里的**格式化管道**，本质函数调用
- **filters 局部 / Vue.filter 全局**；可抽通用模块
- **串联**（前一个输出作后一个输入）与**传参**（第一个参数是原值）
- 金额格式化：**toFixed(2) + split(".") + 正向前瞻 `(?=(\d{3})+$)`**
- **过滤器无缓存**，每次渲染重跑

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，讲过滤器。 过滤器这一块愉快一点，非常简单。 来首先看一下官网文档，看一下官网文档，然后，来做一个小的练习就OK了进去，过滤器看一下吧，非常简单。 ，啥意思？
它的用的地方，它是用在大胡子语法，就是Mustache语法里边。 就我比方说，这里呢要显示一个数据叫做message。 ，然后，在这个 message ，可能把它要格要格式化一下，比方说我要把它的首字母呢转化成大写，于是，我可以去调用一个方法？ 可以这样子写，调用一个方法叫做，比方说叫做 capitalize，假设有这么一个方法，然后把这个 message 传进去？
是不是可以这样子？ 当然，也可以利用计算属性来做这件事情，比方说到调用方法吧。 但是，如果说这个事情，不仅仅是这个组件这一个地方要做，可能很多个地方都要做类似的事情。 那么于是，这个方法就希望它重用。
当然，重用的办法，也可以想到，可以把它分解成一个模块出去？
然后，再把它导入进来，把它放到当前这个组件的 methods 里边，也是可以做这件事情的
但是，毕竟有点不方便，于是，不用了，给你搞出来这么一个东西叫做过滤器。 他就来，可以非常方便来做这件事。 看怎么做的？ ，比方说在这儿，把这个数据读出来，然后，希望把这个数数据呢经过一个过滤器处理，处理完了过后，把处理的结果放这儿。
于是，它的写法语法就变成这个样子了。 其实这个东西，在的最终的虚拟节点里边，它会变成什么样子？ 就最终在 render 函数里边，在 render 函数里边，其他就写关键代码，就这一块东西呢就会变成。 ，this capitalize，然后把这个 message 放进去，它就变成这个样子了，就非常简单，就这样子就没了。
所以说，这个，本质上也就是一个函数。 它写到哪儿？ 它写到这个 filter base 里边，filters 表示这个配置这个组件里边要用到的过滤器。 于是这里呢就可以写成一个函数。
当然，你可以把这个函数提成提取到一个单独的模块里边去使用。 你看这个函数的做法就是接受一个值，这个值呢就是前边传过来的这个值，然后，如果说这个值，就做一些处理吧。 如果说它不为空，它没有这个值，没有这个为空，然后呢就返回一个空字符串。 不为空的时候，把它转换成字符串，然后呢把它第一个字母呢转换成大写，拼接上后边的，就这么简单。
于是，这样子，这个数据里边的第一个字母就大写了。 这是在 Mathematica 语法里边，有的时候呢在属性绑定的时候呢也可以做这件事情。 就是在属性绑定的时候，也可以让它经过一个过滤器来处理，就把这个数据呢交给他啊来进行处理，就这么简单。 当然这里它没有写这个过滤器，好，你要学会看文档。
这里呢是局部定义，就是把过滤器呢定义到那个组件的一个配置里边儿，其实也可以全局定义。 你看这里跟组件是一样的，通过 view 点 filter 就是个静态方法，可以进行全局定义。 那么同样的，给它一个函数，当然这个函数也可以分成一个模块来写。 非常简单。
那你看它下面有个例子。 有了这个过滤器之后，在文本框里边的输入。 那么这个文本框里边是怎么用的？ 这文本框里边，文本框里边就可以用这种方式，就是比方说这个 input，这里一个 way mode，这里一个数据，比方说 name 吧，加上一个过滤器，过滤器是什么？
capitalize，明儿的意思？ 就这么简单，好。 ，然后，它告诉你过滤器呢也可以串联，就比方说可以用多个过滤器，这个这是原始数据，然后经过它，再再经过它，那么什么意思？ 就调用这个方法把 message 传进去，然后把这个方法返回的结果呢作为参数就传到这个方法里边？
依次传递，先让它经过它得到一个值，然后再把这个值呢经过它来得到最终的值，然后显示到这儿？ 可以传多个过滤器，而且，过滤器呢也可以传参数，比方说有些方法呢它有一些参数也需要可以传递。 那么你比方说这个过滤器，传了两个参数进去。 那么也就是说这个方法，它要接收三个参数，第一个参数就是它传过来，然后呢还有两个自定义的传过来？
非常简单，这是过滤器。
然后来做一个例子吧
比方说在这里呢有个组件，这个组件呢啥都没有，看到吧，啥都没有。
接下来呢希望这里呢有一个什么这么一个文本框吧，呃或者就是一个那么给它个数据
Return,比方说 money，比方说先来一个一千啊一一千，然后，这边呢有一个文本框，一个文本框，这个文本框呢要绑定这个 money money ，它也不会 number，为了让它是一个数字，在这里加上一个修饰符，那么这样子。 文本框里边输入的结果，它就不会是字符串了，就变成一个数字了来看一下吧，非常简单吧，一个数字嘛那么这个数字输入多少？ ，它会改变这个文本框的值，改变这个数据的值。
接下来，下边呢有一个元素，比方说显示一个 P 元素吧，这 P 元素里边就显示这个盲点，是不是很简单那么现在我要做的事情就是我要把这个地方的东西呢转换成一个
金钱的格式，金额的格式，什么叫金额的格式？ 就是每三个字符，前面加上一个逗号，或者是加上一个空格之类的东西于是，这里可以写方法来完成吗？ 当然可以，就可以在这里写个方法，每首字，比方说这里 format money ，你给我传一个 money 进来，然后，我负责呢把它转换成一个合适的格式。 那么这样子，就可以在这里呢去调用这个方法？
把调用方法的返回结果，放到这个位置？ 非常简单。 但是也可以利用本篇学习的过滤器来完成这个事，就是 filters 配置一下，给它加上一个 format money你给我传一个金额进来。 那么如果说是你写成过滤器这种格式的话，你在模板里边用的时候，过滤器它只会影响模板，它在 render 函数里边它其实就是方法调用，然后呢把它传递给这个过滤器 format money？
就完事儿了。 那它不会把这个方方法的返回结果呢放到这儿。
然后如果说你觉得这个过滤器呢是通用的，因此，你也可以写成一个通用的模块，比方说放到一个文特殊的文件夹 filter 里边啊
比方说这里，给它写个 money filter 。 这里面导出一个啊 format money format money ，你给我传一个值进来，我给你返回一个东西。 那么如果写成这种格式通用的格式的话，那么这边你是不是需要导入进来？ 这里导入进来啊 format。
这边导入一下，import uh from filter，导入一下这个 format money ，把配置到这儿？ 局部注册，当然你可以全局注册。 全局注册过后，每个组件里面就不用注册了，你直接用就行了。 但是，我跟组件一样，能够如果说不是那么大范围的使用的话，我建议还是局部注册那么这样子就可以使用这个过滤器了。
下面分析吧，比方说这个过滤器里边返回一个一二三，返回一个一二三，然后这里输出一下，filter raw保存，你看一下这里有没有显示出来？ 你看这里是不是显示一二三了？ 它运行了这个方法，它会把这个方法的返回结果显示出来，就这么简单，就这么简单。 你看每一次每一次数据变化，它都会重新渲染出渲渲染这个界面，渲染界面的时候，它就会重新运行这个过滤器。
过滤器是没有什么缓存的啊这是关于这个这一块儿，然后，这就把这个方法写完就完事儿了。 那么这个方法怎么写？ 就顺便学学复习一下基础知识。 这里肯定要用到正则表达式，怎么弄？
就是把这个呢转换成一个字符串儿，然后在合适的位置呢给它加一个逗号。 当然它不一定是加逗号，有可能是加别的符号，比方说加空格，或者加一些别的特定语言的符号。 那么这里，你可以做一个参数传进来，比方说加一个 split。 ，就是到底用什么来分割，默认呢是用一个逗号。
当然，你可以传递一些别的，比方说这里呢可以传递一个空格？ 那么它就会把这个东西作为第一个参数传进去，把这个呢作为第二个参数传进去，对，变成这个样子。 那么把这个方法写完就完成了。 来吧，写一下吧。
首先呢把这个 money 呢转换成一个字符串，把这个 money 转换成字符串 to，这是一个 number ，打个注释吧，这是个 number 类型
这是一个字符串类型那么这边，就智能提示了。 To fixed，首先把它保留两位小数吧，因为金额，它一般都有两位小数，都会有两位小数。 当然，你要保留几位小数的话，你可以在这里做一个参数传进来？ ，fixed，digit 等于二，你把这个东西传进来，保留几位小数？
保留两位小数？ 默认是两位，你当然也可以传更多的那么这样子一传进来的话，下面分析，return，是不是保留两位小数了？ 那如果说你要保留多位的话，你是不是不是可以再传一个参数？ 五个？
你自己定然后，这边把这样子得到了得到了一个数字，然后，我再把这个数字呢转换成一个字符串，to string。 当然，我你最好做一些边界检查，比方说是不是NaN，这些乱七八糟的啊然后，这里是不是得拿到一个字符串？ 拿到这么一个字符串，拿到字符串之后，可以把这个字符串截取一下。 用什么截取？
用点儿来截取。 左边的是一坨，右边的是一坨？ 来截取一下。 parts str split，按照点儿来分割。
分割之后，它就有左右两边了。 有了左右两边的话，左边那一块是整数部分？ ，右边那一块是小数部分。 那么把左边那一部分搞定，左边那一部分呢就是 pass 零，右边那一部分呢就是 pass 二就左右两边，左边整数，这是右边小数。
我就没有做太多的边界检查。 如果说这个零的话，它就没有小数。 ，你自己去自己去搞定左边那一部分整数的那一部分，就可以怎么弄？ ，这样吧，先把这个函数测试一下，多测试一下。
来一次模拟，给它一个数字，result，输出一下result，测试好了过后再拿出去用。 ，好，目前返回的是二点半的左边的小左边整数下面分析，part一。 输出一下，左边整数是一个字符串，然后，就要用利利用一个正则表达式，在合适的位置加上一个逗号。 那整个正则表达式怎么写？
好像我记得讲基数的时候是写过这个的。 replace 替换就是替换一个正则表达式，然后，右边替换的什么？ 替换成这个 split，把什么位置替换？ 就是那个位置，它有这么一个特点，那个位置前后边一定是。
三个或者是三个的倍数，三个、六个、九个数字？ 整数部分，它后边一定是三、六、九，也就是三的倍数的数字。 把那个位置呢替换成一个逗号。 那这个东西怎么写？
其实就是一个前瞻？ 正向前瞻，问号等号就是这里这个位置，这个位置后边，因为正向前瞻呢是不会消耗字符的？ 它后边只会匹配，它不会消耗字符，啥意思？ 就比方说这个位置，你看，这个位置，我现在这个鼠标指着这个位置，这个位置呢后边有三个数字，杠D三？
那么于是这个位置能匹配，就我鼠标这个位置能匹配，这个位置是不是也能匹配？ ，这个位置就匹配不了，后边不是三的倍数的数字，这个位置也匹配不了，所以说就能匹配到这个位置，这个位置。 就这么简单！ 你把它替换一下就完事儿了返回的话，这就返回。
重新拿这个 part 一返回拿到这个 part 一过后，再来输出一下这个 part 一，这边这样子了。 我看一下哪里出了问题？ 后边有这里三个数字，这个地方能匹配，这个地方为什么匹配到了？ 三个，三个数字，对，这里还有一个问题，它有可能是三个，有可能是六个，有可能是九个？
也就是说，这个三个数字，它可能出现一次或多次。 ，还有问题？ 我看一下，大还有什么问题？ ，那应该就是这个问题了，后边应该要接上一个结束。
应该要加上一个结束符号。 ，对了，因为刚才那个为什么不行？ 你看，这个数字它为什么不行？ 因为它会发现这个数这个位置，就是我鼠标指的这个位置，这个位置后边呢也是有三个字符的，一二三？
你不加结束的话，它就不会匹配到结束。 不光有三个字符，三个字符、六个字符、九个字符、倍数个字符之后，它有一个结束。 ，就把这个加上就OK了。 好了，那么就搞定了？
整数部分搞定了，过后，再把小数部分拼接一下就完事儿了！ 拼接一下，Part 一，第二，然后，Part 二，好了，再看？ 是不是？ ，拼接成这个合适的样子了当然这个地方呢也可以使用其他字符，它是可以串行的。
把导出导入出去，导出去下面看一下页面。 刷新，你看现在是空格？ 是不是变成金额格式了？ ？
就写成了这么一个 filter，好，就这么就这么简单！ 可以下去写一写，我一会儿就行了。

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

**`frontend-element-source-master/frontend-element-source-master/7.h.测试Button组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <!-- <el-row>
      <el-button>默认按钮</el-button>
      <el-button type="primary">主要按钮</el-button>
      <el-button type="success">成功按钮</el-button>
      <el-button type="info">信息按钮</el-button>
      <el-button type="warning">警告按钮</el-button>
      <el-button type="danger">危险按钮</el-button>
    </el-row> -->
    <!-- <el-row>
      <el-button plain>朴素按钮</el-button>
      <el-button type="primary" plain>主要按钮</el-button>
      <el-button type="success" plain>成功按钮</el-button>
      <el-button type="info" plain>信息按钮</el-button>
      <el-button type="warning" plain>警告按钮</el-button>
      <el-button type="danger" plain>危险按钮</el-button>
    </el-row> -->
    <!-- <el-row>
      <el-button round>圆角按钮</el-button>
      <el-button type="primary" round>主要按钮</el-button>
      <el-button type="success" round>成功按钮</el-button>
      <el-button type="info" round>信息按钮</el-button>
      <el-button type="warning" round>警告按钮</el-button>
      <el-button type="danger" round>危险按钮</el-button>
    </el-row>
    <el-row>
      <el-button icon="el-icon-search" circle></el-button>
      <el-button type="primary" icon="el-icon-edit" circle></el-button>
      <el-button type="success" icon="el-icon-check" circle></el-button>
      <el-button type="info" icon="el-icon-message" circle></el-button>
      <el-button type="warning" icon="el-icon-star-off" circle></el-button>
      <el-button type="danger" icon="el-icon-delete" circle></el-button>
    </el-row>
    <el-row>
      <el-button disabled>默认按钮</el-button>
      <el-button type="primary" disabled>主要按钮</el-button>
      <el-button type="success" disabled>成功按钮</el-button>
      <el-button type="info" disabled>信息按钮</el-button>
      <el-button type="warning" disabled>警告按钮</el-button>
      <el-button type="danger" disabled>危险按钮</el-button>
    </el-row>
    <el-row>
      <el-button plain disabled>朴素按钮</el-button>
      <el-button type="primary" plain disabled>主要按钮</el-button>
      <el-button type="success" plain disabled>成功按钮</el-button>
      <el-button type="info" plain disabled>信息按钮</el-button>
      <el-button type="warning" plain disabled>警告按钮</el-button>
      <el-button type="danger" plain disabled>危险按钮</el-button>
    </el-row> -->
    <!-- <el-button type="text">文字按钮</el-button>
    <el-button type="text" disabled>文字按钮</el-button>
    <el-button type="primary" icon="el-icon-edit"></el-button>
    <el-button type="primary" icon="el-icon-share"></el-button>
    <el-button type="primary" icon="el-icon-delete"></el-button>
    <el-button type="primary" icon="el-icon-search">搜索</el-button>
    <el-button type="primary">上传<i class="el-icon-upload el-icon--right"></i></el-button>
    <el-button type="primary"><i class="el-icon-upload el-icon--left"></i>上传</el-button>
    <el-button type="primary" :loading="true">加载中</el-button>
    <el-row>
      <el-button>默认按钮</el-button>
      <el-button size="medium">中等按钮</el-button>
      <el-button size="small">小型按钮</el-button>
      <el-button size="mini">超小按钮</el-button>
    </el-row>
    <el-row>
      <el-button round>默认按钮</el-button>
      <el-button size="medium" round>中等按钮</el-button>
      <el-button size="small" round>小型按钮</el-button>
      <el-button size="mini" round>超小按钮</el-button>
    </el-row>
    <el-row>
      <el-button type="primary" icon="el-icon-edit" circle ></el-button>
      <el-button type="success" icon="el-icon-check" circle size="medium"></el-button>
      <el-button type="info" icon="el-icon-message" circle size="small"></el-button>
      <el-button type="warning" icon="el-icon-star-off" circle size="mini"></el-button>
    </el-row> -->
    <!-- <el-button-group>
      <el-button type="primary" icon="el-icon-arrow-left">上一页</el-button>
      <el-button type="primary">下一页<i class="el-icon-arrow-right el-icon--right"></i></el-button>
    </el-button-group>
    <el-button-group>
      <el-button type="primary" icon="el-icon-edit"></el-button>
      <el-button type="primary" icon="el-icon-share"></el-button>
      <el-button type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
    <el-button-group>
      <el-button type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
    <el-button-group>
      <el-button round type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
     <el-button-group>
      <el-button circle type="primary" icon="el-icon-delete"></el-button>
    </el-button-group> -->
    <el-button autofocus type="primary">按钮</el-button>
    <el-button @click="handleClick" native-type="submit" type="primary">按钮</el-button>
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
  .el-button-group {
    margin-right: 10px;
  }
</style>
```

**`frontend-element-source-master/frontend-element-source-master/7.g.默认聚焦-原生type属性-点击事件/src/App.vue`**

```markup
<template>
  <div id="app">
    <!-- <el-row>
      <el-button>默认按钮</el-button>
      <el-button type="primary">主要按钮</el-button>
      <el-button type="success">成功按钮</el-button>
      <el-button type="info">信息按钮</el-button>
      <el-button type="warning">警告按钮</el-button>
      <el-button type="danger">危险按钮</el-button>
    </el-row> -->
    <!-- <el-row>
      <el-button plain>朴素按钮</el-button>
      <el-button type="primary" plain>主要按钮</el-button>
      <el-button type="success" plain>成功按钮</el-button>
      <el-button type="info" plain>信息按钮</el-button>
      <el-button type="warning" plain>警告按钮</el-button>
      <el-button type="danger" plain>危险按钮</el-button>
    </el-row> -->
    <!-- <el-row>
      <el-button round>圆角按钮</el-button>
      <el-button type="primary" round>主要按钮</el-button>
      <el-button type="success" round>成功按钮</el-button>
      <el-button type="info" round>信息按钮</el-button>
      <el-button type="warning" round>警告按钮</el-button>
      <el-button type="danger" round>危险按钮</el-button>
    </el-row>
    <el-row>
      <el-button icon="el-icon-search" circle></el-button>
      <el-button type="primary" icon="el-icon-edit" circle></el-button>
      <el-button type="success" icon="el-icon-check" circle></el-button>
      <el-button type="info" icon="el-icon-message" circle></el-button>
      <el-button type="warning" icon="el-icon-star-off" circle></el-button>
      <el-button type="danger" icon="el-icon-delete" circle></el-button>
    </el-row>
    <el-row>
      <el-button disabled>默认按钮</el-button>
      <el-button type="primary" disabled>主要按钮</el-button>
      <el-button type="success" disabled>成功按钮</el-button>
      <el-button type="info" disabled>信息按钮</el-button>
      <el-button type="warning" disabled>警告按钮</el-button>
      <el-button type="danger" disabled>危险按钮</el-button>
    </el-row>
    <el-row>
      <el-button plain disabled>朴素按钮</el-button>
      <el-button type="primary" plain disabled>主要按钮</el-button>
      <el-button type="success" plain disabled>成功按钮</el-button>
      <el-button type="info" plain disabled>信息按钮</el-button>
      <el-button type="warning" plain disabled>警告按钮</el-button>
      <el-button type="danger" plain disabled>危险按钮</el-button>
    </el-row> -->
    <!-- <el-button type="text">文字按钮</el-button>
    <el-button type="text" disabled>文字按钮</el-button>
    <el-button type="primary" icon="el-icon-edit"></el-button>
    <el-button type="primary" icon="el-icon-share"></el-button>
    <el-button type="primary" icon="el-icon-delete"></el-button>
    <el-button type="primary" icon="el-icon-search">搜索</el-button>
    <el-button type="primary">上传<i class="el-icon-upload el-icon--right"></i></el-button>
    <el-button type="primary"><i class="el-icon-upload el-icon--left"></i>上传</el-button>
    <el-button type="primary" :loading="true">加载中</el-button>
    <el-row>
      <el-button>默认按钮</el-button>
      <el-button size="medium">中等按钮</el-button>
      <el-button size="small">小型按钮</el-button>
      <el-button size="mini">超小按钮</el-button>
    </el-row>
    <el-row>
      <el-button round>默认按钮</el-button>
      <el-button size="medium" round>中等按钮</el-button>
      <el-button size="small" round>小型按钮</el-button>
      <el-button size="mini" round>超小按钮</el-button>
    </el-row>
    <el-row>
      <el-button type="primary" icon="el-icon-edit" circle ></el-button>
      <el-button type="success" icon="el-icon-check" circle size="medium"></el-button>
      <el-button type="info" icon="el-icon-message" circle size="small"></el-button>
      <el-button type="warning" icon="el-icon-star-off" circle size="mini"></el-button>
    </el-row> -->
    <!-- <el-button-group>
      <el-button type="primary" icon="el-icon-arrow-left">上一页</el-button>
      <el-button type="primary">下一页<i class="el-icon-arrow-right el-icon--right"></i></el-button>
    </el-button-group>
    <el-button-group>
      <el-button type="primary" icon="el-icon-edit"></el-button>
      <el-button type="primary" icon="el-icon-share"></el-button>
      <el-button type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
    <el-button-group>
      <el-button type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
    <el-button-group>
      <el-button round type="primary" icon="el-icon-delete"></el-button>
    </el-button-group>
     <el-button-group>
      <el-button circle type="primary" icon="el-icon-delete"></el-button>
    </el-button-group> -->
    <el-button autofocus type="primary">按钮</el-button>
    <el-button @click="handleClick" native-type="submit" type="primary">按钮</el-button>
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
  .el-button-group {
    margin-right: 10px;
  }
</style>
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
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_08.%20filter%E8%BF%87%E6%BB%A4%E5%99%A8_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~9f67649c.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_08.%20filter%E8%BF%87%E6%BB%A4%E5%99%A8_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~78887036.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[你不知道的computed](/2026/12/05/duiyi/1781-interview-m08-007/) ｜ 下一篇：[作用域插槽](/2026/12/05/duiyi/1783-interview-m08-009/) ➡️ ｜ 返回模块 ｜ 所属合集
