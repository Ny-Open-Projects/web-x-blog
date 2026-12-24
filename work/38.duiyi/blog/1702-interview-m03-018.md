---
disableNunjucks: true
title: "JavaScript 深浅拷贝：五种浅拷贝与三种深拷贝实现"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 深浅拷贝：五种浅拷贝与三种深拷贝实现

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 28 分钟

「深拷贝和浅拷贝的区别是什么，分别怎么实现」几乎是前端面试必考题。这篇先把概念钉牢：浅拷贝复制基本类型的值、复制引用类型的地址，深拷贝在堆中重新分配内存做到完全隔离；然后逐一验证五种浅拷贝方式和三种深拷贝方式，重点手写递归版的每一行判断。

## 你将学到

- 用栈区与堆区的模型解释为什么浅拷贝会互相影响
- 直接赋值、Object.assign、扩展运算符三种对象浅拷贝的共性与差异
- 数组 slice 与 concat 复制数组时为什么仍然是浅拷贝
- jQuery $.extend 如何通过第一个布尔参数切换深浅拷贝
- JSON.parse 加 JSON.stringify 的深拷贝写法与函数丢失缺陷
- 原生递归 deepClone 的完整分支：数组、null、RegExp、Date、普通对象
- 如何用测试用例验证深浅拷贝是否真的隔离
- 面试答题的完整结构与常见追问

## 一、为什么深浅拷贝是高频面试题

这道题看起来只是背方法，实际考的是对 JavaScript 数据类型的理解。原始类型存在栈里，拷贝就是拷贝一份值，改副本不影响原值；对象、数组、函数等引用类型变量里存的是地址，真正的内容在堆里，拷贝变量只是拷了地址，两个变量指向同一块堆内存。

理解了这一点，就能推出来为什么 JSON 方式的深拷贝会丢函数，为什么扩展运算符看起来能复制对象却还是浅拷贝，为什么数组里塞了对象之后 slice 出来的副本一改就串。面试官连续追问两三层，问的其实都是同一个内存模型，而不是让你背五个 API 名字。

## 二、用栈与堆的模型看懂拷贝

先在纸上画出变量和对象的关系：

```text
栈区                         堆区
+--------+                 +----------------------+
| stu    | ---地址 0x1001-->| { name: "细节",       |
+--------+                 |   age: 18 }          |
                           +----------------------+

浅拷贝 stu2 = { ...stu } 之后：

+--------+                 +----------------------+
| stu    | ---地址 0x1001-->| { name: "细节",       |
+--------+                 |   stuInfo: 0x2001 }  |
                           +----------|-----------+
                                      |
+--------+                            v
| stu2   | ---地址 0x2002-->  +------------------+
+--------+                   | { number: 1 }    |
                             +------------------+

两个顶层对象已经分开，但 stuInfo 指向同一块堆内存。
```

把这段图记住，后面所有现象都能解释：直接赋值时连顶层对象都没新建，两个变量写着同一个地址；扩展运算符和 Object.assign 新建了顶层对象，所以改 `stu2.name` 不影响 `stu`；但嵌套的 `stuInfo` 仍然是同一个地址，所以改 `stu2.stuInfo.number` 会连带修改原对象，这就是浅拷贝。

深拷贝的目标是让每一层嵌套对象都拥有新的堆地址：

```text
深拷贝之后：

stu  ---> 0x1001 { name: "细节", stuInfo: 0x2001 }
                        |
stu2 ---> 0x3002 { name: "细节", stuInfo: 0x5002 }
                                          |
                                        0x2001 { number: 1 }
                                        0x5002 { number: 1 }
```

两个 stuInfo 落在不同的堆地址上，无论怎么改副本都不会影响原对象。

## 三、浅拷贝与深拷贝的定义

浅拷贝：只拷贝基本类型的值，遇到引用类型拷贝的是引用地址也就是指针，新旧对象共享同一块内存，修改新对象的引用类型属性，旧对象会跟着变化。

深拷贝：在堆中重新分配内存，把原对象所有层级的所有属性都新建拷贝，新对象和原对象完全隔离，修改新对象对旧对象没有任何影响。规范一点的描述是深拷贝产生的对象图不包含任何原对象或者原对象图上的对象。

判断一份拷贝是浅还是深，用一句话测试：改副本里嵌套的对象属性，看原对象是否变化。变了就是浅拷贝，没变才是深拷贝。

## 四、浅拷贝方式一：直接赋值

最容易被忽略的浅拷贝就是直接赋值：

```js
const stuOrigin = { name: "细节", age: 18 };
const stuRef = stuOrigin;

stuRef.name = "张三";
console.log(stuOrigin.name);
console.log(stuRef === stuOrigin);
```

输出是张三和 true。变量 `stuRef` 里存的是 `stuOrigin` 的地址副本，两者指向同一个堆对象，所以 `===` 为 true，任何一边的属性修改都会反映到另一边。严格来说这甚至不算「拷贝对象」，只是拷贝了地址，但面试列举浅拷贝方式时把它作为第一种很常见，因为它能最直接地说明引用类型的赋值语义。

## 五、浅拷贝方式二：Object.assign

`Object.assign` 的作用是把所有可枚举属性的值从一个或多个源对象分配到目标对象，并返回目标对象。基本用法与同名覆盖规则：

```js
const targetObj = { gender: "female" };

const merged = Object.assign(targetObj, {
  name: "张三",
  age: 18,
  gender: "male",
});

console.log(merged);
console.log(targetObj === merged);
```

后面的对象同名属性会覆盖前面的，所以 gender 最终是 male。第一个参数是目标对象，方法和属性会被合并进去并直接修改原目标对象。实际做拷贝时为了不影响原对象，通常传一个空对象作为目标：

```js
const studentInfo = {
  name: "细节",
  age: 18,
  stuInfo: { number: 1 },
};

const copiedStudent = Object.assign({}, studentInfo);

copiedStudent.name = "张三";
copiedStudent.stuInfo.number = 2;

console.log(studentInfo.name);
console.log(studentInfo.stuInfo.number);
console.log(copiedStudent.stuInfo.number);
```

第一行输出原对象的 name 仍然是细节，说明基本类型 name 被独立拷了一份；后两行输出都是 2，说明 stuInfo 这个引用类型只拷了地址，副本和原对象共享同一个嵌套对象，这就是浅拷贝的证据。结论要记住：Object.assign 做对象合并时是浅拷贝。

## 六、浅拷贝方式三：ES6 扩展运算符

扩展运算符可以展开可迭代对象里的元素。数组场景下：

```js
const arrBase = [1, 2, 3];
const arrMerged = [3, 4, 5, 6, ...arrBase];

console.log(arrMerged);
```

`...arrBase` 会把 1、2、3 依次取出来放到新数组里，结果合并成 3、4、5、6、1、2、3。对象字面量里也可以展开对象：

```js
const profile = {
  name: "细节",
  age: 18,
  stuInfo: { number: 1 },
};

const profileCopy = { ...profile };

profileCopy.name = "张三";
profileCopy.stuInfo.number = 2;

console.log(profile.name);
console.log(profile.stuInfo.number);
console.log(profileCopy === profile);
```

顶层属性 name 改完原对象不变，说明顶层确实新建了一个对象；但 stuInfo.number 两边都变成 2，说明嵌套对象仍然共享地址，所以扩展运算符同样是浅拷贝。它和 Object.assign 的差别主要是语法更简洁、可读性更好，拷贝深度上没有区别。

## 七、浅拷贝方式四：数组 slice 与 concat

数组的 `slice` 本意是截取区间，不传参数时从开头截到结尾；`concat` 本意是拼接数组，不传参数时相当于拼接一个空数组，两者都能快速复制出一个新数组：

```js
const listA = [1, 2, 3];
const listB = listA.slice();
const listC = listA.concat();

listB[0] = 100;
listC[1] = 200;

console.log(listA);
console.log(listB);
console.log(listC);
```

对基本类型元素的修改互不影响，看起来像是复制成功了。但数组里如果放的是对象：

```js
const listWithObj = [1, 2, 3, { name: "细节", age: 18 }];
const listCopy = listWithObj.slice();

listCopy[3].name = "张三";

console.log(listWithObj[3].name);
console.log(listWithObj[3].age);
```

输出两边都变成张三。原因是 slice 和 concat 只复制了数组这一层，数组元素如果是对象，复制进去的仍然是对象地址。所以这两种方法都是浅拷贝，使用前提是明确数组里没有引用类型元素，或者引用类型允许共享。

## 八、浅拷贝方式五：jQuery 的 $.extend

项目里如果引入了 jQuery，可以用 `$.extend` 做深浅拷贝。它接收多个参数：

```text
$.extend([deep], target, source1, source2, ...)
第一个参数可选，布尔值：true 表示深拷贝，false 或不传表示浅拷贝
第二个参数是目标对象
第三个及之后的参数是被拷贝的源对象
```

浅拷贝写法省略第一个布尔参数或者传 false：

```js
const sourceStudent = {
  name: "细节",
  stuInfo: { number: 1 },
};
const targetStudent = {};

$.extend(targetStudent, sourceStudent);
targetStudent.stuInfo.number = 100;

console.log(sourceStudent.stuInfo.number);
```

在浏览器里通过 script 标签引入 jQuery 后运行，输出 100，说明嵌套对象被共享，省略布尔参数的 $.extend 是浅拷贝。注意这里如果调用 `$.extend(sourceStudent)` 只传一个参数，会把属性合并到 jQuery 自身或者第一个对象上，拷贝时要显式传一个空对象作为目标更清晰。

## 九、五种浅拷贝方式对比

把五种方式放在一张表里：

| 方式 | 示例 | 层级 | 适用场景 |
|---|---|---|---|
| 直接赋值 | `const b = a` | 只复制地址 | 仅需要传递引用，不产生副本 |
| Object.assign | `Object.assign({}, a)` | 顶层新建，嵌套共享 | 合并对象默认值、拷贝扁平配置 |
| 扩展运算符 | `{ ...a }` | 顶层新建，嵌套共享 | 写起来最短的扁平对象拷贝 |
| 数组 slice 与 concat | `arr.slice()` `arr.concat()` | 顶层新建，元素对象共享 | 复制元素为基础类型的数组 |
| jQuery $.extend | `$.extend({}, a)` | 省略 true 时为浅拷贝 | 老项目已有 jQuery 的合并需求 |

面试回答时能主动说出这五种，并补一句「它们都只处理第一层，遇到嵌套对象要小心」，就已经比只答 Object.assign 和扩展运算符完整很多。

## 十、深拷贝的定义

深拷贝和浅拷贝的核心差别在内存分配：深拷贝会在堆中为副本重新分配内存，把原对象所有层级的属性全部新建拷贝，两个对象完全隔离，修改副本任何深度都不会影响原对象。

实现深拷贝有三条常见路径，分别适合不同场景：JSON 序列化写法最简单但有功能缺陷，jQuery 的 $.extend 加 true 可以保留方法，原生 JS 手写递归最灵活但需要理解递归和类型判断。

## 十一、深拷贝方式一：JSON.parse 与 JSON.stringify

思路是先序列化成字符串，再反序列化回新对象：

```js
const studentBase = {
  name: "细节",
  age: 18,
  stuInfo: { number: 1 },
  sayHello: function () {
    console.log("hello");
  },
};

const studentJsonCopy = JSON.parse(JSON.stringify(studentBase));

studentJsonCopy.stuInfo.number = 1000;

console.log(studentBase.stuInfo.number);
console.log(studentJsonCopy.stuInfo.number);
```

嵌套对象的修改没有互相影响，说明实现了深拷贝。但再看方法有没有保留：

```text
原对象有 sayHello 方法
JSON 拷贝后的副本 sayHello 是 undefined
```

原因是 JSON 本身是一种纯数据格式，不允许出现函数，stringify 序列化时会直接忽略对象里的函数属性，parse 回来自然就没有了。所以 JSON 方式只适合纯数据对象，比如接口返回的配置、表单提交的普通字段，一旦对象里有方法、undefined 值、Symbol 键或者循环引用，就会出现丢失或者抛出错误。另外 RegExp 会被序列化成空对象，Date 会变成字符串，使用时必须确认对象的形态。

## 十二、深拷贝方式二：jQuery 的 $.extend 传 true

回到 jQuery 的三参数调用，第一个参数传 true 就切换为深拷贝：

```js
const personSource = {
  name: "细节",
  stuInfo: { number: 1 },
  sayHello: function () {
    console.log("hello");
  },
};

const personDeep = $.extend(true, {}, personSource);

personDeep.stuInfo.number = 1000;

console.log(personSource.stuInfo.number);
console.log(personDeep.sayHello !== undefined);
```

输出原对象仍然是 1，并且副本保留了 sayHello 方法。`$.extend(true, {}, source)` 的内部逻辑是递归合并，遇到源对象的嵌套对象会继续创建新的目标对象，遇到函数等普通属性直接赋值，因此方法不丢且引用隔离。需要留意的是，如果源对象里有 Date、RegExp 这类特殊内置对象，不同版本 jQuery 的处理细节可能有差异，简单数据对象比较稳。

## 十三、原生手写 deepClone：完整实现

不使用 JSON、也不依赖 jQuery 时，原生 JS 实现深拷贝就要老老实实写递归。完整代码如下：

```js
function deepClone(target) {
  let result;

  if (typeof target === "object") {
    if (Array.isArray(target)) {
      result = [];
      for (const key in target) {
        result.push(deepClone(target[key]));
      }
    } else if (target === null) {
      result = null;
    } else if (target.constructor === RegExp) {
      result = target;
    } else if (target.constructor === Date) {
      result = target;
    } else {
      result = {};
      for (const key in target) {
        result[key] = deepClone(target[key]);
      }
    }
  } else {
    result = target;
  }

  return result;
}
```

逐段拆解这个函数：

第一层判断 `typeof target === "object"`。如果是原始类型，比如 number、string、boolean、undefined、symbol、function 里的非 object 情况，直接进入 else，把 target 原样赋给 result 返回。注意函数 typeof 是 function，不属于 object 分支，也会直接赋值返回，这意味着对象里的方法会被保留为同一个函数引用，一般满足需求。

进入 object 分支后，先判断数组。`Array.isArray(target)` 是可靠判断数组的方法，不能只靠 typeof，因为数组的 typeof 也是 object。数组分支新建空数组，用 for in 遍历下标，每一项都递归调用 deepClone 再 push 进去。这里必须递归，如果写成 `result.push(target[key])`，数组里嵌套的对象还是会共享地址。

接着单独判断 `target === null`。因为 typeof null 的结果是 object，如果不先处理，进入 else 分支去读取 `target.constructor` 时会抛出类型错误。null 的拷贝结果就是 null 本身。

然后判断 `target.constructor === RegExp` 和 Date。正则和日期在这里直接赋值返回，也就是共享同一个引用。课程里这样写是为了简化，如果要求完全隔离，可以改成新建实例，比如正则用 `new RegExp(target.source, target.flags)`，日期用 `new Date(target.getTime())`。

最后进入普通对象分支，新建空对象，用 for in 遍历所有可枚举属性，每个属性递归 deepClone 后挂到结果对象上，返回结果。for in 会沿原型链遍历，如果不想拷贝原型属性可以加上 `Object.prototype.hasOwnProperty.call(target, key)` 判断。

## 十四、验证手写 deepClone

先测对象：

```js
const stuSource = {
  name: "细节",
  stuInfo: { number: 1 },
};

const stuCloned = deepClone(stuSource);
stuCloned.stuInfo.number = 1000;

console.log(stuSource.stuInfo.number);
console.log(stuCloned.stuInfo.number);
console.log(stuCloned === stuSource);
```

输出原对象为 1，副本为 1000，两者不相等，嵌套对象完全隔离。再测数组里嵌对象：

```js
const arrSource = [1, 2, 3, { name: "细节", age: 18 }];
const arrCloned = deepClone(arrSource);

arrCloned[3].name = "张三";
arrCloned[3].age = 28;

console.log(arrSource[3].name);
console.log(arrCloned[3].name);
```

原数组里的对象仍然是细节和 18，副本变成张三和 28。把这两个测试保留下来，以后改 deepClone 时先跑一遍，能快速发现回归问题。这个函数本身可以直接收进自己的工具库。

## 十五、手写递归的边界与增强方向

课程里的 deepClone 能覆盖普通对象、数组、null、正则、日期这几类考试常见情况，但现代前端业务还会遇到更复杂的对象图，了解边界有助于面试追问时展开：

第一，循环引用。如果对象自己引用自己，比如 `const a = {}; a.self = a;`，上面代码会无限递归导致栈溢出。解决方法是使用 WeakMap 记录已经拷贝过的对象，遇到重复引用直接返回缓存。下面是一个增强版本：

```js
function deepCloneWithCache(target, cache = new WeakMap()) {
  if (typeof target !== "object" || target === null) {
    return target;
  }

  if (cache.has(target)) {
    return cache.get(target);
  }

  if (target instanceof Date) {
    return new Date(target.getTime());
  }

  if (target instanceof RegExp) {
    return new RegExp(target.source, target.flags);
  }

  if (target instanceof Map) {
    const mapCopy = new Map();
    cache.set(target, mapCopy);
    target.forEach((value, key) => {
      mapCopy.set(deepCloneWithCache(key, cache), deepCloneWithCache(value, cache));
    });
    return mapCopy;
  }

  if (target instanceof Set) {
    const setCopy = new Set();
    cache.set(target, setCopy);
    target.forEach((value) => {
      setCopy.add(deepCloneWithCache(value, cache));
    });
    return setCopy;
  }

  const result = Array.isArray(target) ? [] : {};
  cache.set(target, result);

  for (const key in target) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      result[key] = deepCloneWithCache(target[key], cache);
    }
  }

  return result;
}
```

第二，Map 和 Set。课程原版没有单独判断 Map 和 Set，它们会被当成普通对象遍历，而 Map 和 Set 的内部数据不可直接枚举，结果往往变成空对象，所以需要单独用 instanceof 分支处理。

第三，不可枚举属性和 Symbol 键。for in 只遍历可枚举字符串键，会漏掉 Symbol 属性与不可枚举属性。如果业务需要完整拷贝，可以改用 `Reflect.ownKeys(target)` 配合 `Object.getOwnPropertyDescriptor` 处理，不过面试手写时按课程版本回答即可，追问再补即可。

第四，现代浏览器提供了 `structuredClone` API，可以处理循环引用、Map、Set、Date 等，但不能拷贝函数和 DOM 节点。它适合纯数据深拷贝，不能替代全部场景。

## 十六、面试答题模板

这道题建议按三段回答，结构清晰又不容易漏：

第一段，概念区别。浅拷贝只拷贝基本类型值，引用类型拷贝地址，新旧对象共享同一块内存；深拷贝在堆中重新分配内存，把所有层级的属性都拷贝出来，两个对象完全隔离。

第二段，浅拷贝方式。直接赋值、Object.assign、ES6 扩展运算符、数组 slice 和 concat、jQuery $.extend 不传 true，一共五种，并补充它们都只处理第一层。

第三段，深拷贝方式。JSON.parse 加 JSON.stringify 简单但会丢函数；jQuery $.extend 传 true 保留方法；原生 JS 递归 deepClone，按数组、null、正则、日期、普通对象的顺序分支，数组和对象内部继续递归。能顺手说出循环引用要用 WeakMap 解决，基本就覆盖了追问。

## 十七、递归基础：手写 deepClone 前的热身

课程里提到写递归深拷贝的前提是递归这一关已经过了。递归函数的结构其实只有两部分：基准条件决定什么时候停止调用自己，递归步骤把问题拆成规模更小的同类问题。用最简单的求和来复习：

```js
function sumArray(numbers) {
  if (numbers.length === 0) {
    return 0;
  }
  return numbers[0] + sumArray(numbers.slice(1));
}

console.log(sumArray([1, 2, 3, 4]));
```

基准条件是数组为空时返回 0；递归步骤是取第一个元素，加上剩余数组的和。每次调用都会让数组长度减一，最终一定会到达基准条件。手写 deepClone 也是同一套思路：基准条件是遇到非对象、null、RegExp、Date 这些不需要继续展开的值直接返回；递归步骤是遍历数组或对象的每个属性，对每个属性再次调用 deepClone。

理解递归的另一个关键是调用栈。每进入一层 deepClone 就会压入一个栈帧，保存当前的 result 和遍历到的 key，直到遇见基础类型开始逐层返回，再把这些返回值赋给上一层的数组项或对象属性。对象有循环引用时会无限压栈导致栈溢出，这也解释了为什么增强版要用 WeakMap 做事先记录。

## 十八、JSON 方式的完整限制清单

JSON 序列化看似万能，实际上对不少 JavaScript 类型都有损。写一段代码逐个观察：

```js
const trickyValue = {
  num: 1,
  text: "str",
  flag: true,
  empty: null,
  undef: undefined,
  fn: function () {
    return 1;
  },
  date: new Date("2026-01-01T00:00:00Z"),
  reg: /abc/gi,
};

const serialized = JSON.stringify(trickyValue);
const parsedBack = JSON.parse(serialized);

console.log(serialized);
console.log(parsedBack);
```

序列化后的字符串里，`fn` 和 `undef` 两个键会直接消失，因为 JSON 只支持对象、数组、字符串、数字、布尔值和 null；日期会被转成 ISO 格式的字符串；正则会变成空对象 `{}`。解析回来后这些类型都无法还原为原样。对应的限制可以整理成表：

| 原类型 | JSON 拷贝后的结果 | 说明 |
|---|---|---|
| 普通对象 | 新对象 | 正常深拷贝，符合预期 |
| 数组 | 新数组 | 正常深拷贝 |
| 函数 | 属性消失 | JSON 不支持函数 |
| undefined 属性 | 属性消失 | 序列化时忽略 |
| Symbol 键 | 属性消失 | 序列化时忽略 |
| Date | 字符串 | 丢失 Date 类型 |
| RegExp | 空对象 | 丢失正则内容 |
| NaN、Infinity | null | 变成 JSON 允许的值 |
| 循环引用 | 抛出 TypeError | 不能序列化循环结构 |

所以 JSON 方式只适合确定是纯 JSON 数据的场景，比如存进 localStorage 前的配置、表单提交的普通字段。拿不准对象结构时，宁可自己写递归或者用 WeakMap 增强版。

## 十九、手写 deepClone 的逐行执行轨迹

为了看清递归怎么一层层展开，选一个同时含数组、普通对象和 null 的输入，手动走一遍调用过程：

```js
const trickyInput = {
  title: "demo",
  tags: ["a", "b"],
  meta: { count: 2, extra: null },
};

const trickyOutput = deepClone(trickyInput);
trickyOutput.meta.count = 99;
trickyOutput.tags.push("c");

console.log(trickyInput.meta.count);
console.log(trickyInput.tags.length);
console.log(trickyOutput.meta.count);
console.log(trickyOutput.tags.length);
```

调用 `deepClone(trickyInput)` 时：

1. 传入的是普通对象，typeof 为 object，不是数组，不是 null，constructor 是 Object，进入最后的普通对象分支，新建 result 空对象。
2. 遍历第一个键 title，值是字符串，递归 deepClone 后走非对象分支直接返回字符串，挂到 result.title。
3. 遍历第二个键 tags，值是数组，递归进入数组分支，新建空数组，对 a 和 b 分别递归返回基础类型并 push，再到 push c 时只影响新数组。
4. 遍历第三个键 meta，值是普通对象，递归新建对象，count 递归返回数字 2，extra 递归遇到 null 走 null 分支返回 null。
5. 所有键遍历完成，逐层返回 result，得到和输入结构一致但地址完全独立的新对象。

运行结果前三行分别是 2、2、99、3，原对象的 meta.count 和 tags 长度都没有变，证明嵌套层被正确隔离。把手动调用栈写出来，比盯着代码空想更容易发现自己漏掉哪一层递归。

## 二十、Object.assign 合并多源对象的细节

Object.assign 除了用于拷贝，更常用于配置合并，这里再补充几个与面试相关的行为：

```js
const defaultConfig = { theme: "light", size: "medium" };
const userConfig = { theme: "dark", lang: "zh-CN" };
const mergedConfig = Object.assign({}, defaultConfig, userConfig);

console.log(mergedConfig);
console.log(defaultConfig.theme);
```

输出里 theme 是 dark，因为后面的源覆盖前面的同名属性；defaultConfig 没有被修改，因为目标是第一个空对象。如果直接把 defaultConfig 当目标，原始默认配置就会被改掉，这是使用 Object.assign 时最容易犯的错。

还要注意 Object.assign 只拷贝可枚举的自有属性到目标对象，并且遇到源里的引用类型只拷地址。如果配置里带嵌套对象，比如 `{ a: { b: 1 } }`，合并后改结果里的 a.b 仍然会影响原配置，这本质上还是浅拷贝。做嵌套配置合并时要么手写深合并，要么用专门的深合并工具。

## 二十一、如何自己设计拷贝测试用例

验证一个拷贝函数是否可靠，不要只测一个 name 字段，建议按下面五组用例检查：

1. 基础类型字段：修改副本的字符串、数字属性，原对象应保持不变。
2. 嵌套对象字段：修改副本里第二层、第三层对象，原对象任何一层都不应变。
3. 数组里嵌套对象：修改副本数组中的对象元素，原数组元素不应改变。
4. 特殊类型字段：传入包含日期、正则、函数、null 的对象，确认类型和内容都保留。
5. 循环引用：对象引用自己时不应无限递归，应能返回结构完整的新对象，增强版用 WeakMap 处理。

把这几组用 console.log 或断言库写成小测试，每次修改 deepClone 后跑一遍，比靠肉眼看代码可靠得多。尤其团队协作时，新增一个分支就补一个用例，能避免改好一个场景却弄坏另一个场景。

## 二十二、深浅拷贝与数据不可变

前端框架里经常强调不要直接修改状态对象，背后的原因和本篇的拷贝模型直接相关。以 React 的状态更新为例，判断是否需要重新渲染时比较的是引用地址，如果直接改原对象的属性，地址没变，框架可能认为状态没有变化而不触发更新；用扩展运算符或者 Object.assign 创建顶层新对象，再修改新对象，地址变化才能让更新生效。

这也是为什么浅拷贝在日常业务里用得比深拷贝多：更新扁平状态时只需要顶层新对象，嵌套结构可以通过拆分 reducer 逐层更新，既避免深层递归的开销，也让状态变化路径清晰。真正需要深拷贝的场景集中在三类，一是把配置对象存起来做备份防止被其他代码改坏，二是把数据传给不受控的第三方库前做隔离，三是复制含临时可变字段的数据做历史快照。

理解这个区别后，面试官追问「什么时候用深拷贝什么时候用浅拷贝」就有话可说了：不是越深越安全，浅拷贝成本低，深拷贝有递归和特殊类型处理成本，按是否需要隔离嵌套引用选择即可。

## 二十三、面试白板手写的节奏建议

如果面试要求现场手写 deepClone，时间通常只有五分钟左右，建议按下面的节奏走：

1. 先用二十秒把主干写出来：声明 result，判断 typeof target 是否 object，不是就直接赋值返回。
2. 写数组分支：Array.isArray 判断，新建数组，for in 遍历，push(deepClone(当前项))。
3. 写 null 分支：放在读取 constructor 之前，直接返回 null。
4. 写 RegExp 和 Date 分支：用 constructor 判断后返回当前 target。
5. 写普通对象分支：新建空对象，for in 遍历，属性递归赋值。
6. 最后补 return result，口头说明循环引用可以用 WeakMap 优化。

写的时候边写边讲每一行为什么这样判断，比闷头写完再解释更有效。如果面试官追问「数组里套对象为什么还要递归」，可以回答不递归就只拷贝了第一层，里面的对象还是共享地址。如果追问「null 为什么要单独判」，回答 typeof null 是 object，不判的话访问 constructor 会报错。把这两个追问提前准备好，基本就能顺利通过。

## 二十四、一句话记住判定与实现

最后用三句话收口：判断深浅看改副本的嵌套属性会不会影响原对象；浅拷贝记住五种方式，顶层新建但嵌套共享；深拷贝记住三种方式，JSON 简便但丢函数，jQuery extend 传 true 保留方法，原生手写递归按数组、null、正则日期、普通对象逐层判断。

把这三句话和前面的代码对应起来，面试时无论从概念问起还是从手写代码问起，都能顺着同一个内存模型讲清楚，不会出现概念和实现两张皮的情况。

## 常见坑

- **只看第一层就判定是深拷贝**：改 `obj.name` 不互相影响不代表深拷贝，必须改嵌套对象的属性验证。
- **忘记 `typeof null === "object"`**：手写 deepClone 不单独判 null，访问 constructor 直接抛错。
- **数组分支直接 push 元素**：不递归的话，数组里嵌套对象仍然是浅拷贝。
- **JSON 拷贝带方法的对象**：函数会静默消失，Date 变字符串，RegExp 变空对象，循环引用直接抛错。
- **jQuery extend 参数顺序写错**：第一个参数是布尔值 deep，第二个才是目标对象，漏了目标对象会把属性混到别处。
- **slice 和 concat 以为能拷贝对象数组**：元素是对象时只拷地址，改副本会污染原数组。
- **深拷贝死递归**：对象存在循环引用时必须用 WeakMap 缓存已拷贝节点。

## 面试官会问什么

**问：深拷贝和浅拷贝的区别是什么？**

答：浅拷贝只复制基本类型的值，引用类型复制的是内存地址，新旧对象共享同一块堆内存，改一个会影响另一个；深拷贝在堆中重新分配内存，递归拷贝所有层级，两个对象完全隔离，互不影响。

**问：浅拷贝有哪些实现方式？**

答：直接赋值、Object.assign、ES6 扩展运算符、数组的 slice 和 concat、jQuery $.extend 的浅拷贝模式。其中 Object.assign 和扩展运算符会新建顶层对象，但嵌套引用类型仍然共享；slice 和 concat 对对象数组也是浅拷贝。

**问：JSON.parse(JSON.stringify()) 有什么缺陷？**

答：它是深拷贝，但 JSON 是纯数据格式，函数属性会丢失，undefined 属性会被丢弃，Date 会变成字符串，RegExp 会变成空对象，存在循环引用时直接报错。只适合纯数据对象。

**问：手写 deepClone 的思路是什么？**

答：先判断是否对象，不是对象直接返回；是对象后依次判断数组用 Array.isArray 新建数组并递归推入，null 直接返回 null，RegExp 和 Date 用 constructor 判断后处理，剩下普通对象新建空对象遍历属性递归赋值。遇到循环引用可以用 WeakMap 缓存已拷贝对象。

**问：为什么数组的 typeof 也是 object，怎么区分数组和普通对象？**

答：typeof 对数组返回 object，不能靠它判断。用 Array.isArray 最可靠，也可以用 Object.prototype.toString.call 判断类型标签。手写深拷贝时必须先单独处理数组分支，否则会按普通对象遍历，得到错误结构。

## 总结

本篇把深浅拷贝从内存模型到实现方式完整走了一遍。浅拷贝复制基本类型值和引用地址，新老对象共享嵌套内存，五种常见方式是直接赋值、Object.assign、扩展运算符、数组 slice 与 concat、jQuery $.extend 省略 true。

深拷贝在堆中重新分配内存实现完全隔离，三种方式是 JSON 序列化、jQuery $.extend 传 true、原生递归手写。手写时按顺序判断是否为对象、是否数组、是否 null、是否 RegExp 或 Date，最后遍历普通对象属性递归拷贝；遇到循环引用、Map、Set 等边界时再用 WeakMap 和类型分支增强。掌握这些，这道高频题就能从容作答。

实际业务里选择拷贝方式时，先看数据结构是不是纯 JSON，再看需不需要保留方法或者处理循环引用，最后再决定用浅拷贝、JSON、递归还是 structuredClone，必要时再补上 WeakMap 与类型分支处理边界情况。

⬅️ 上一篇：[WeakSet 和 WeakMap](/2026/12/05/duiyi/1701-interview-m03-017/) ｜ 下一篇：[函数柯里化](/2026/12/05/duiyi/1703-interview-m03-019/) ➡️ ｜ 返回模块 ｜ 所属合集
