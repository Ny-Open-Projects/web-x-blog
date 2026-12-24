---
disableNunjucks: true
title: "JavaScript this 指向五种情况与 call、apply、bind 手写"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript this 指向五种情况与 call、apply、bind 手写

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 20 分钟

this 指向是面试里出现频率最高的问题之一，既能直接问有几种情况，也能给一段代码让你说输出。本篇把五种指向规律讲透，用可运行的例子覆盖取出方法、事件回调、显式绑定与箭头函数，最后手写一版 bind。

## 你将学到

- 判断 this 指向的完整分类：五种调用方式对应什么结果
- 严格模式与非严格模式下普通函数调用的差异
- 为什么把方法取出来再调用会丢失原对象
- 上下文对象调用与多层嵌套时的真实指向
- call、apply、bind 三者的参数差异与适用场景
- 箭头函数没有自己的 this 这一点如何推导出来
- 手写 bind 时如何锁定 this 并拼接参数

## 一、this 的五种指向总览

面试题常问：this 的指向有几种？先记住一个前提，在非严格模式下 this 总是指向一个对象，在严格模式下普通函数调用时 this 指向 undefined。完整分类如下表：

| 调用方式 | this 指向 |
| --- | --- |
| 函数形式调用（显式或隐式） | 严格模式为 undefined，非严格模式为全局对象 |
| new 调用构造函数 | 新创建的那个对象 |
| call、apply、bind 显式绑定 | 传入的第一个参数对应的对象 |
| 上下文对象调用，即对象点方法加括号 | 点号左边的那个对象 |
| 箭头函数 | 由外层作用域决定，没有自己的 this |

这张表看起来简单，但真正做题时错得最多的是第一行和第二行，因为代码往往把函数取出来赋给变量，看上去像是在用对象调用，实际上已经变成普通函数调用。判断的唯一依据不是函数定义在哪里，而是调用那一刻的语法形态。

下面按调用方式逐类展开，每一类都给一个可以直接在控制台运行的例子。

## 二、全局调用与严格模式

最基础的例子：函数直接声明后调用，前面没有任何对象。

```js
function fn1() {
  console.log(this);
}

fn1();
```

在浏览器非严格模式下，控制台打印的是 window。原因是普通函数被单独调用时，引擎会把 this 设为全局对象。如果脚本顶部加了 `"use strict"`，同样代码打印的就是 undefined，因为严格模式禁止把 this 自动回退到全局对象。

```js
"use strict";

function fn2() {
  console.log(this);
  console.log(this && this.name);
}

fn2();
```

这段代码输出两行 undefined：第一行 this 本身是 undefined，第二行访问 `this.name` 要么被短路写成 undefined，要么直接抛错。实际写代码时为了避免报错会写成 `this && this.name`，但更好的方式是在严格模式下先判断 this 是否为空。

这里再补充一个容易忽略的细节：在浏览器全局作用域里用 var 声明变量，变量会成为 window 的属性；在 Node 的模块作用域里用 var 声明变量，变量只属于模块作用域，不会挂到 global 对象上。所以同样的代码放在浏览器控制台和 Node 里运行，访问全局属性可能得到不同结果，这考察的是宿主环境差异，与 this 规则本身无关。

## 三、取出方法再调用：最常见的陷阱

看一段典型的变形题：

```js
function logThis() {
  console.log(this);
}

const person = {
  bar: 10,
  func() {
    console.log(this, this.bar);
  },
};

const fn3 = person.func;

fn3();
person.func();
```

输出结果分别是：

1. `fn3()` 打印全局对象，后面的 `this.bar` 是 undefined。
2. `person.func()` 打印 person 对象，后面的 `this.bar` 是 10。

为什么第一行不是 person？因为 `const fn3 = person.func` 只是把函数对象赋给了一个变量，函数内部并没有记住自己来自哪个对象。真正决定 this 的是调用表达式：`fn3()` 是普通函数调用，而 `person.func()` 是上下文对象调用。换句话说，谁点的它才是谁。

再来看一道多层嵌套的变形题，考察的是最后真正执行的那个函数挂在哪里：

```js
const o1 = {
  text: "o1",
  fn() {
    return this.text;
  },
};

const o2 = {
  text: "o2",
  fn() {
    return o1.fn();
  },
};

const o3 = {
  text: "o3",
  fn() {
    const inner = o1.fn;
    return inner();
  },
};

console.log(o1.fn());
console.log(o2.fn());
console.log(o3.fn());
```

逐行分析：

- `o1.fn()` 直接以 o1 为上下文调用，返回 "o1"。
- `o2.fn()` 内部返回 `o1.fn()`，虽然外层是 o2 在调用，但真正执行的是 o1 的 fn 方法，这次调用是 o1 点的，所以 this 是 o1，返回 "o1"。
- `o3.fn()` 内部先把 `o1.fn` 取出赋给 inner，再执行 `inner()`，这是普通函数调用，this 指向全局对象，全局没有 text 属性，返回 undefined。

结论很直接：不要顺着调用栈往上看 this 属于谁，只看真正执行的那一行代码是以什么语法调用的。注释再多、嵌套再深都不影响。

## 四、上下文对象调用与连续调用

上下文对象调用的基本形态是 `对象.方法()`，this 指向点号左边的对象。如果有连续多个点呢？

```js
const company = {
  name: "渡一",
  department: {
    name: "前端组",
    getDepartmentName() {
      return this.name;
    },
  },
};

console.log(company.department.getDepartmentName());
```

这里执行的是 `company.department.getDepartmentName()`，点号左边紧邻的对象是 `company.department`，所以 this 是 department，返回 "前端组"，而不是 company 的名字。

把方法再取出来一次，又会变成普通调用：

```js
const getter = company.department.getDepartmentName;
console.log(getter());
```

返回 undefined，原因与上一节相同。考试时看到这种题，先在代码里找到实际执行的那一行，标出它前面有没有对象、对象是谁，答案就出来了。

赋值表达式也可以改变调用上下文：

```js
const holder = { name: "临时对象" };
holder.get = company.department.getDepartmentName;
console.log(holder.get());
```

此时点号左边是 holder，this 指向 holder，返回 "临时对象"。函数本身没有变，只是挂到了另一个对象上。

## 五、new 调用构造函数

用 new 调用函数时，会经历创建新对象、设置原型、绑定 this、返回对象这几个步骤，函数内部的 this 指向这个新创建的对象。

```js
function Student(name, age) {
  this.name = name;
  this.age = age;
  this.introduce = function () {
    return "我是" + this.name + "，今年" + this.age + "岁";
  };
}

const s1 = new Student("张三", 18);
const s2 = new Student("李四", 19);

console.log(s1.introduce());
console.log(s2.introduce());
console.log(s1.introduce === s2.introduce);
```

前两行分别输出对应学生的信息，因为每次 new 都有一个新的 this，两个对象的属性互不影响。第三行输出 false，因为 introduce 是在构造函数里每次新建的函数，每个实例各有一份。

如果写成 `Student("王五", 20)` 不加 new，非严格模式下 this 是全局对象，相当于往 window 上写 name 和 age，返回值 undefined。严格模式下会直接报错，因为 this 是 undefined，不能给 undefined 添加属性。这也是很多面试题问函数和构造函数的区别时想听到的点。

## 六、DOM 事件处理函数中的 this

事件处理函数里的 this 指向绑定事件的那个元素，而不是触发事件的元素。这两个概念在直接点击元素时看起来一样，在事件委托时就不同了。

```js
const container = document.getElementById("container");

container.onclick = function (event) {
  console.log("绑定元素的 this", this);
  console.log("触发事件的 target", event.target);
};
```

当点击 container 内部的某个子元素时，事件冒泡到 container 上触发处理函数。此时 this 仍然是 container，因为处理函数绑在 container 上；而 `event.target` 是实际被点击的那个子元素。这个区别在事件委托里非常关键：要判断用户点了什么，读 target；要操作当前监听容器，用 this。

常见困扰是处理函数内部又有回调函数：

```js
const box = document.getElementById("container");

box.onclick = function () {
  const self = this;

  setTimeout(function () {
    console.log("普通回调里的 this 丢了，但 self 还在", self.id);
  }, 0);

  setTimeout(() => {
    console.log("箭头函数继承外层 this", this.id);
  }, 0);
};
```

第一个定时器里直接用 this 会变成全局对象，所以提前在事件函数顶部用 `const self = this` 保存一份。第二个定时器用箭头函数，它没有自己的 this，会沿作用域链找到外层处理函数的 this，也就是绑定的元素。两种解法都可以，箭头函数写起来更简洁。

## 七、嵌套回调保存 this 的两种方案

在浏览器外层函数里保存 this 的惯用模式就是上面说的 `const self = this`。也可以用 bind 的方式：

```js
const panel = {
  name: "信息面板",
  items: ["甲", "乙", "丙"],
  printAll() {
    this.items.forEach(
      function (item) {
        console.log(this.name + "：" + item);
      }.bind(this)
    );
  },
};

panel.printAll();
```

`forEach` 接收的函数在调用时，引擎内部以普通函数形式调用它，所以原本 this 指向全局对象。这里用 `.bind(this)` 把回调的 this 锁死成外层 panel，于是每一项都能正确打印面板名称。如果不加 bind，就会打印 undefined，因为全局对象没有面板的 name 属性。

再看箭头函数版本：

```js
const panel2 = {
  name: "导航栏",
  items: ["首页", "关于"],
  printAll() {
    this.items.forEach((item) => {
      console.log(this.name + "：" + item);
    });
  },
};

panel2.printAll();
```

箭头函数继承外部作用域的 this，这里外层是 `printAll` 方法，调用时 this 是 panel2，所以输出正确。注意如果把箭头函数写在普通函数里面，外层 this 又变成普通函数自己，箭头并不能救回来，关键还是看外层作用域里的 this 是什么。

## 八、call 的用法与借用原生方法

`call` 的作用是显式指定函数执行时的 this，第一个参数是目标对象，后面的参数按顺序传给函数。

```js
function sum(a, b) {
  return this.base + a + b;
}

const obj = { base: 100 };

console.log(sum.call(obj, 1, 2));
```

这里 `sum.call(obj, 1, 2)` 返回 103，this 被绑定到 obj，a 是 1，b 是 2。如果第一个参数传 null、undefined 或不传，在非严格模式下会绑定到全局对象；传入原始值比如 true 时，非严格模式下会转成对应的包装对象再去用，严格模式则不会自动包装。

call 的一个经典应用是调用被覆盖的原生方法：

```js
const target = {
  name: "对象",
  toString() {
    return "被覆盖的 toString";
  },
};

console.log(target.hasOwnProperty("toString"));
console.log(Object.prototype.hasOwnProperty.call(target, "toString"));
console.log(Object.prototype.toString.call(target));
```

第二行写的是 `Object.prototype.hasOwnProperty.call(target, "toString")`。这句的意思是：把 Object.prototype 上的 hasOwnProperty 函数取出来，通过 call 把它的 this 指定为 target，再传入参数判断。为什么要这么绕？因为对象自己可能重写了 hasOwnProperty、toString 这些原型方法，直接调用会走到被覆盖的版本。通过 `Object.prototype.xxx.call` 可以确保调用到原型链最顶端那一份原生实现。

这类写法在前端源码里非常常见，比如写类型判断工具函数时会用 `Object.prototype.toString.call(value)` 来得到形如 `[object Array]` 的结果，比 typeof 更可靠。

## 九、apply 与数组参数、类数组转换

apply 和 call 唯一区别是参数形式：call 逐个传，apply 把参数放进数组或类数组里传。

```js
const numbers = [3, 7, 1, 9, 4];
console.log(Math.max.apply(null, numbers));
```

`Math.max` 不接收数组，只接收一串数字，利用 apply 可以把数组拆开当参数传进去，返回最大值 9。第一个参数传 null 表示不关心 this，在非严格模式下 Math.max 内部也不依赖 this。

第二个经典应用是类数组转真数组：

```js
const slice = Array.prototype.slice;

const arrayLike = { 0: "a", 1: "b", 2: "c", length: 3 };
const converted = slice.call(arrayLike);
console.log(converted);
console.log(Array.isArray(converted));
```

arrayLike 是一个带 length 属性的对象，看起来像数组但没有数组方法。通过 `slice.call` 借用数组原型上的截取方法，它按 length 从下标 0 开始截，生成一个新的真数组，所以 `Array.isArray` 返回 true。

为什么 slice 能转换类数组？因为 slice 的实现会读 this 的 length 属性，再按下标依次取值放大新数组里。任何有 length 的对象都可以借它转成数组，不一定要传参数，不传参数相当于从头截到尾。需要说明的是，ES6 之后更常见的是 `Array.from(arrayLike)`，但 call 和 apply 的借用思想依然是面试重点，很多老代码里也还在用。

## 十、bind 的用法与永久绑定

bind 和 call、apply 的最大区别是它不立即执行函数，而是返回一个新函数，新函数的 this 被永久锁定，之后不管怎么调用都改不回来。

```js
function greet(suffix) {
  return this.name + "，" + suffix;
}

const person = { name: "小王" };

const boundGreet = greet.bind(person);
console.log(boundGreet("你好"));

const boundWithArg = greet.bind(person, "早上好");
console.log(boundWithArg());
```

`greet.bind(person)` 返回的函数里 this 永远是 person。带第二个参数起是预设参数，bind 时会先拼进去，之后调用传的参数再往后接，这叫偏函数应用。

bind 解决的典型问题是回调里丢 this：

```js
const counter = {
  count: 0,
  inc() {
    this.count += 1;
  },
  bindInc() {
    return this.inc.bind(this);
  },
};

const inc = counter.bindInc();
inc();
inc();
console.log(counter.count);
```

把 `this.inc` 取出来传递给别处时，原本的 this 会丢失，用 `bind(this)` 绑定回 counter 后，无论谁调用这个返回函数，里面的 count 都在递增。

还有一个看起来很绕的用法，用 bind 改写方法调用形式：

```js
const slice = Function.prototype.call.bind(Array.prototype.slice);
const sourceList = [10, 20, 30];
console.log(slice(sourceList, 0, 2));
```

这行代码做了什么？`Function.prototype.call` 本身是一个函数，调用方式是 `call.call(thisArg, ...args)`。用 bind 把它的 this 绑定为 `Array.prototype.slice` 之后，得到的 slice 函数再被调用时，第一个参数会成为原 call 的 thisArg，也就是 Array.prototype.slice 要操作的 this，后面的参数作为 slice 的起止位置传入。所以 `slice(numbers, 0, 2)` 等价于 `Array.prototype.slice.call(numbers, 0, 2)`，返回数组前两项。理解这个例子能帮你彻底弄清 call 和 bind 的关系。

## 十一、箭头函数的 this 规则与限制

箭头函数没有自己的 this，函数体内的 this 在定义时就被确定为外层作用域的 this，而且不会因为调用方式改变。

```js
const outer = {
  name: "外层对象",
  normalFn() {
    return this.name;
  },
  arrowFn: () => {
    return this && this.name;
  },
};

console.log(outer.normalFn());
console.log(outer.arrowFn());
```

`normalFn()` 以 outer 为上下文调用，输出 "外层对象"。而 `arrowFn` 是在对象字面量的外层作用域里定义的，普通脚本里外层 this 是全局对象，全局没有 name，输出 undefined。注意这里的箭头函数虽然挂在 outer 上，但调用时它不接收 outer 作为 this，这就是箭头函数最反直觉的地方。

箭头函数还有几个限制来自它没有自己的 this 和 arguments：

- 不能用 new 调用，会抛 TypeError，提示不是构造函数。
- 没有 prototype 属性。
- 没有自己的 arguments 对象，需要参数列表时用剩余参数。
- 不能被 bind 改变 this，bind 只能固定参数。

在 Node 环境下运行类似代码还会发现全局变量不挂到全局对象上，例如在模块里写 `const name = "node"` 再用箭头函数访问 `this.name` 得到 undefined。这跟浏览器里 var 声明的变量挂到 window 不同，定位问题时不要把它误当成箭头函数规则变化。

## 十二、手写 bind 的完整推演

理解了规则之后，手写一版 bind 是高频加试题。核心要求三条：返回新函数、新函数的 this 固定为传入对象、调用新函数时支持预设参数和后续参数拼接。

```js
Function.prototype.myBind = function (target, ...presetArgs) {
  if (typeof this !== "function") {
    throw new TypeError("绑定的目标不是函数");
  }
  const originalFn = this;
  const context = target === undefined || target === null
    ? globalThis
    : Object(target);

  return function bound(...laterArgs) {
    return originalFn.apply(context, [...presetArgs, ...laterArgs]);
  };
};
```

逐行拆解这段实现：

1. `Function.prototype.myBind` 定义在原型上，这样任何函数都能调用。
2. 检查调用者是不是函数，如果不是直接抛错，和原生 bind 行为一致。
3. 把原函数保存到 `originalFn`，后面返回的函数依赖它。
4. 处理 target 为空的情况，统一落到全局对象上；把原始值转成对象，模拟包装行为。
5. 返回的新函数收集调用时的参数，与预设参数合并成一个数组，用 apply 传给原函数，同时把 context 作为 this。

验证一下效果：

```js
function describe(a, b) {
  return this.label + "：" + a + "-" + b;
}

const bound = describe.myBind({ label: "记录" }, "第一项");
console.log(bound("第二项"));
```

输出 "记录：第一项-第二项"，预设参数和后续参数按顺序拼接，this 指向绑定对象。

进阶版本还要考虑新函数被 new 调用的情况。原生 bind 有一个规则：如果返回的函数当构造函数用，绑定的 this 会被 new 出来的实例覆盖，但预设参数依然生效。这种场景较少见，面试时说出这个边界即可，如果要写完整版可以在 myBind 内部判断是否 `new.target`：

```js
Function.prototype.myBind2 = function (target, ...presetArgs) {
  const originalFn = this;
  return function bound(...laterArgs) {
    const isNew = new.target !== undefined;
    const context = isNew ? this : target;
    return originalFn.apply(context, [...presetArgs, ...laterArgs]);
  };
};
```

这里 `new.target` 在通过 new 调用时指向构造函数，普通调用则是 undefined，以此区分两种使用方式。

## 十三、答题模板与快速推导

遇到 this 相关的题目，可以按下面的步骤推：

1. 找到实际执行的那一行表达式。
2. 如果箭头函数在左侧，往外找定义它的外层作用域，取那一层的 this。
3. 如果不是箭头函数，看它前面有没有 new，有就是新对象。
4. 看它有没有被 call、apply、bind 绑定，有就看第一个参数。
5. 看它是不是以 `对象.方法()` 的形式执行，是则指向点号左边的对象。
6. 以上都不是，就是普通调用，按严格模式判断 undefined 或全局对象。

这个顺序覆盖了所有情况。做题时还可以顺手把每题改写成“会把函数取出来再调用”的形式，就能快速验证自己的判断。

## 十四、高频真题逐行推演

把前面规则组合起来做几道模拟题。第一题看定时器里的 this：

```js
const timerObj = {
  name: "定时器对象",
  start() {
    setTimeout(function () {
      console.log(this === timerObj, this.name);
    }, 0);
  },
};

timerObj.start();
```

输出是 false 和 undefined。`start` 以 timerObj 为 this 调用，但定时器回调是普通函数，它在宏任务里被引擎单独调用，没有点号、没有绑定，所以 this 变成全局对象。如果在 `start` 里先用 `const self = this` 保存，再在回调里打印 `self.name`，才能得到 "定时器对象"。

第二题看赋值后立刻调用：

```js
const source = {
  tag: "source",
  read() {
    return this.tag;
  },
};

const box = { tag: "box" };
box.read = source.read;

console.log(source.read());
console.log(box.read());
console.log((box.read = source.read)());
```

前两行分别输出 "source" 和 "box"。第三行是重点：赋值表达式 `box.read = source.read` 的结果是函数本身，外面包一层括号后再加括号调用，仍然是普通函数调用，所以输出 undefined。这种题故意把赋值与调用写在一起，眼睛容易把 box 当作调用上下文，但真正执行的表达式没有点号左侧对象。

第三题看 call 链式绑定：

```js
const a = { label: "a" };
const b = { label: "b" };

function labelOf() {
  return this.label;
}

console.log(labelOf.call(a));
console.log(labelOf.call(a).call === undefined);
console.log(labelOf.call(b));
```

第二行里 `labelOf.call(a)` 返回字符串 "a"，字符串上访问 call 属性得到 undefined，再和 undefined 比较结果为 true。这题本身不复杂，考的是不要看到 `.call` 就以为结果还是函数，先算出中间值再继续。

第四题看 apply 传 null 与 bind 传 undefined：

```js
const ctx = { value: 42 };

function readValue() {
  return this && this.value;
}

console.log(readValue.apply(null));
console.log(readValue.bind(undefined)());
console.log(readValue.bind(ctx)());
```

在非严格模式下，前两行都得到 undefined，因为 null 与 undefined 都会被回退成全局对象，全局对象没有 value 属性；第三行得到 42。严格模式下前两行 this 为 null 和 undefined，访问属性会抛错或者按短路返回 undefined，取决于代码写法。面试时遇到这类题要主动说明是否开启严格模式。

第五题看嵌套对象与箭头函数混用：

```js
const root = {
  name: "root",
  children: {
    name: "child",
    arrow: () => (typeof this === "undefined" ? "none" : this.name),
    normal() {
      return this.name;
    },
    mixed() {
      return [1].map(() => this.name);
    },
  },
};

console.log(root.children.normal());
console.log(root.children.mixed());
```

第二行输出 "child"，因为 normal 由 children 调用，内部箭头函数继承 mixed 的 this。第一行输出什么取决于运行环境，浏览器普通脚本里箭头函数定义在对象字面量外层，this 是全局对象，通常得不到 "child"。这个对照提醒我们：箭头函数写法更短，但它并不是把方法里的 this 自动修正，真正起作用的是它所在外层作用域。

## 十五、手写 call 与 apply

面试常循序渐进：先写 bind，再顺手写 call 和 apply。理解了显式绑定的本质，手写实现比想象中简单，核心就是让目标函数在指定对象上执行。

```js
Function.prototype.myCall = function (context, ...args) {
  if (typeof this !== "function") {
    throw new TypeError("调用者必须是函数");
  }
  const ctx = context === undefined || context === null ? globalThis : Object(context);
  const key = Symbol("fn");
  ctx[key] = this;
  const result = ctx[key](...args);
  delete ctx[key];
  return result;
};
```

原理是把函数临时挂到目标对象上，再用对象方法调用的形式执行，这样 this 自然指向目标对象。用完立即删掉临时属性，避免污染对象。用 Symbol 做键名能降低撞名概率，旧环境没有 Symbol 时通常用不会冲突的字符串键名并加随机数。

```js
Function.prototype.myApply = function (context, args) {
  if (typeof this !== "function") {
    throw new TypeError("调用者必须是函数");
  }
  const ctx = context === undefined || context === null ? globalThis : Object(context);
  const key = Symbol("fn");
  ctx[key] = this;
  const result = ctx[key](...(args || []));
  delete ctx[key];
  return result;
};
```

apply 与 call 的区别只在参数收集方式，用展开运算符把数组拆成实参。没传第二个参数时按空数组处理，否则展开 undefined 会报错。注意这两个 polyfill 里都用了 Symbol 和展开运算符，属于现代语法写法，面试时如果要求兼容旧环境，改写成循环和字符串键名即可。

用前面学过的 bind 也能反过来推导 call。前面写过一行 `Function.prototype.call.bind(Array.prototype.slice)`，它说明 call 本身也是一个普通函数，可以通过 bind 把它固定成别的函数。把这条思路反过来理解，就能明白为什么手写 call 的关键是把函数放到正确对象上再调用，而不是有什么魔法。

## 十六、DOM 事件委托里的 this 实战

前面讲过基础规则，这里给一个完整可用的例子，把 this 与 target 的区分落到实际代码。

```js
const list = document.getElementById("list");

list.addEventListener("click", function (event) {
  const item = event.target.closest("li[data-id]");
  if (!item) {
    return;
  }
  console.log("当前列表容器", this.id);
  console.log("被点中的条目", item.dataset.id);
  this.dataset.lastClicked = item.dataset.id;
});
```

这里 click 监听绑在列表容器上，点击内部 li 时事件冒泡到容器，处理函数的 this 是容器元素。`event.target` 才指向真正被点击的元素，用 closest 往上找最近的 li 才能拿到目标条目。如果把 `this.dataset.lastClicked` 改成 `event.target.dataset.lastClicked`，点在 li 内部的 span 上时就会把标记打到 span 上，行为出错。

配合箭头函数时要注意：

```js
list.addEventListener("click", (event) => {
  console.log("箭头处理函数的 this", this);
});
```

箭头监听里的 this 是外层作用域的 this，不会指向 list 元素。要拿到绑定元素可以用 `event.currentTarget`，它就是当前处理函数绑定的元素，等价于普通函数里的 this。记住这个替代品，写箭头函数处理事件时就不用担心拿不到容器。

## 十七、原始值包装与严格模式边界实验

显式绑定时传入原始值会发生什么，是另一个常考的细节。先看非严格模式：

```js
function showType() {
  return typeof this + " / " + Object.prototype.toString.call(this);
}

console.log(showType.call(true));
console.log(showType.call(123));
console.log(showType.call("abc"));
```

输出三行分别是 `object / [object Boolean]`、`object / [object Number]`、`object / [object String]`。传入布尔值、数字、字符串时，引擎会把它们包装成对应的对象再作为 this，所以 typeof 得到 object。这也解释了为什么在函数内部给 this 添加属性不报错，因为拿到的是包装对象而不是原始值。注意非严格模式下给包装对象加属性不会影响外部原始值，包装是临时创建的。

再看严格模式：

```js
"use strict";

function showStrictType() {
  return typeof this + " / " + String(this);
}

console.log(showStrictType.call(true));
console.log(showStrictType.call(123));
console.log(showStrictType.call(null));
```

严格模式下 this 原样使用，输出 `boolean / true`、`number / 123`、`object / null`。也就是说严格模式下没有任何自动包装与回退，传什么就是什么。记住这组对比，面试问到 call 的第一个参数是原始值时就不会答错。

再看普通函数单独调用在两种模式下的差别：

```js
function readGlobal() {
  return this === undefined ? "undefined this" : "has this";
}

console.log(readGlobal());
```

非严格模式下返回 "has this"，严格模式下返回 "undefined this"。这也说明同一段代码写不写 use strict 可能输出不同结果，分析题目时如果题干没写，一般默认非严格模式，但回答时主动补充严格模式的情况会更完整。

最后一个容易混淆的点是箭头函数与普通函数在 call 中的差别：

```js
const arrow = () => this;
const normal = function () {
  return this;
};

const target = { name: "目标" };
console.log(arrow.call(target));
console.log(normal.call(target) === target);
```

第二行输出 true，普通函数被 call 成功绑定到 target。第一行箭头函数忽略 call 传入的 target，仍然返回定义时外层作用域的 this。判断箭头函数时永远不要被 call、apply、bind 干扰，它们对箭头函数的 this 全都没有效果。

## 十八、把判断规则压缩成口诀

最后用一组极简代码把五种判断再串一遍，适合面试前快速自测：

```js
const host = { tag: "host" };

function who() {
  return this && this.tag;
}

const cases = {
  plain: who(),
  viaCall: who.call(host),
  viaApply: who.apply(host),
  direct: function () {
    return this.tag;
  }.call(host),
};

console.log(cases.plain);
console.log(cases.viaCall === "host");
console.log(cases.viaApply === "host");
console.log(cases.direct === "host");
```

非严格模式下 `cases.plain` 取全局对象的 tag，通常是 undefined；后面三项都显式绑定了 host，所以都是 true。把这段代码改一改就能派生出各种变形题，比如把 plain 放进 setTimeout 里、把 who 挂到对象上再取出来调、把箭头函数当作 who。练习时每改一处先自己预测输出，再运行对照，比死背概念有效得多。

口诀可以记成：普通调用看严格，new 调用看实例，显式绑定看首参，对象调用看左边，箭头函数看外层。口诀只是索引，真正稳的是每次回到“执行那一行调用表达式长什么样”去判断。

## 常见坑

- **把箭头函数挂在对象上当成对象方法用**：箭头函数的 this 看外层定义位置，不看是否挂在对象上。
- **回调里忘保存 this**：事件处理函数内部写普通函数回调时 this 会丢失，用 self 变量、bind 或箭头函数都能解决。
- **call 传原始值以为 this 还是原始值**：非严格模式下会被包装成对象，严格模式下保持原值。
- **apply 第二个参数写成非数组**：apply 要求数组或类数组，传别的类型会报错或行为异常。
- **bind 后再次 bind 想改 this**：第一次 bind 之后 this 就定死了，第二次 bind 只影响参数，改不了 this。
- **事件回调混淆 this 与 event.target**：this 是绑定监听器的元素，target 是真正触发的元素，事件委托时必须区分。
- **写手写 bind 时直接返回原函数**：必须用 apply 返回新的执行结果，并合并预设参数。

## 面试官会问什么

**问：this 指向有哪几种情况？**  
答：函数形式调用按严格模式指向 undefined 或全局对象；new 调用指向新创建的对象；call、apply、bind 显式绑定指向传入的这对象；上下文调用指向点号左边的对象；箭头函数由外层作用域定义时决定。判断依据是调用语法而不是函数位置。

**问：为什么把对象方法取出来再调用，this 就变了？**  
答：this 不是在函数定义时绑定的，而是在调用时根据调用形式确定。取出方法后的调用是普通函数调用，没有点号左侧的对象，所以按普通调用规则取全局对象或 undefined。

**问：call、apply、bind 有什么区别？**  
答：三者都能指定 this。call 立即执行，参数逐个传；apply 立即执行，参数放在数组里传；bind 不立即执行，返回一个 this 永久固定的新函数，并支持预设参数。常见场景里 apply 用于展开数组参数或借用数组方法处理类数组，bind 用于回调固定 this，call 用于借用原型上的原生方法。

**问：箭头函数能改变 this 吗？**  
答：不能。箭头函数定义时就把 this 绑定到外层作用域，没有自己的 this，也没有 prototype 和 arguments，不能作为构造函数。call、apply、bind 对箭头函数都改不了它的 this，bind 只能固定参数。

**问：手写 bind 需要处理哪些要点？**  
答：校验调用者是函数，保存原函数和绑定对象，返回新函数；调用新函数时把预设参数与调用时参数合并后通过 apply 执行；空绑定对象要回退到全局对象。进阶要处理被 new 调用的场景，用 new.target 判断是否用新实例替代绑定对象。

## 总结

this 的规则只有一句：看调用形式。普通调用取全局对象或严格模式下的 undefined，new 调用取新实例，显式绑定取第一个参数，对象点方法取点号左边对象，箭头函数取外层作用域的 this。把五种情况与本节每个示例都手敲一遍，尤其是取出方法、事件回调和手写 bind 三段，再遇到变形题时就能沿着调用表达式一步步推导，而不是凭感觉猜。

⬅️ 上一篇：[作用域和作用域链](/2026/12/05/duiyi/1692-interview-m03-008/) ｜ 下一篇：[闭包（新）](/2026/12/05/duiyi/1694-interview-m03-010/) ➡️ ｜ 返回模块 ｜ 所属合集
