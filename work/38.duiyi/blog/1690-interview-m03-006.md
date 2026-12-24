---
disableNunjucks: true
title: "JavaScript 原型与原型链：三角关系、属性查找与完整链路"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 原型与原型链：三角关系、属性查找与完整链路
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 44 分钟

原型和原型链是 JavaScript 面试里几乎躲不开的一题。题目可能问「谈谈你对原型和原型链的理解」，也可能问「构造函数实例化之后，原型链指向什么」。两种问法考的是同一张图。这篇从 Object.create 出发，一路推到完整的原型链，并把最容易记错的 Object 与 Function 关系单独拎出来纠正。

## 你将学到

- 说清 JS 为什么是基于原型的语言，以及它和类式语言的区别
- 用 Object.create 观察原型对象与属性查找过程
- 解释属性描述符参数里 enumerable 的作用
- 理解构造函数如何模拟类，以及方法为什么要挂在原型上
- 背下实例、构造函数、原型对象之间的三角关系三条等式
- 顺着链条找到终点 null，并画出函数自身的原型链
- 用答题模板回答两道高频面试题

## 一、为什么这道题总出现在面试里

JavaScript 最初由布兰登·艾奇设计，借用了 Self 和 Smalltalk 两门基于原型的语言。他没有打算加入 Java、C++ 那种「所有对象都由类实例化」的传统类系统，因为当时这门语言的定位是给网页设计者用的工具，做点弹窗和图片效果就够。

如今标准文档的第一句话已经把 ECMAScript 定义成一门通用的编程语言，但整个对象系统仍然建立在原型之上。对象的产生靠原型对象，属性查找靠一层层往上找，这就是原型链。语言越发展，这块底层设计反而越常考，因为它决定了继承、方法复用、实例属性查找这些基础行为。

```text
基于类：先有类，再由类实例化出对象
基于原型：先有原型对象，再由它派生出新对象
```

两种系统的差别不只是写法。基于类的语言里，对象和它的行为由类定义约束；基于原型的语言里，对象直接以另一个对象为模板，运行时还能改原型。JS 后来加了 class 语法，但那只是语法糖，底层还是这一套原型机制。

## 二、Object.create 让你直接摸到原型

ES5 提供的 `Object.create(proto)` 可以创建新对象，传进去的对象就是新对象的原型对象。先造一个描述「人」的对象，再以它为原型创建一个具体的人。

```js
function createByPrototype() {
  const person = { arms: 2, legs: 2 };
  const zhangSan = Object.create(person);
  console.log(zhangSan);
  console.log(zhangSan.arms);
  console.log(zhangSan.legs);
  console.log(zhangSan.__proto__ === person);
}

createByPrototype();
```

打印 `zhangSan` 时控制台里看起来是空对象，因为 `arms` 和 `legs` 不是它自己的属性，而是从原型对象上找到的。访问 `zhangSan.arms` 时，引擎先在自己身上找，没找到就去原型对象上找，于是得到 2。`__proto__` 可以访问到这个原型对象，和 person 全等。

```text
zhangSan 自己：空
zhangSan 的原型：person { arms: 2, legs: 2 }
查找 arms：自己没有 → 原型上有 → 得到 2
```

「看起来是空的，却能读到属性」，这句话就是原型最直观的体验。很多面试回答只背定义，讲不出这个现象，就是把最有力的证据丢掉了。

## 三、第二个参数是属性描述符

`Object.create` 还能接收第二个参数，它是一个对象，里面的每个键对应新对象的一个属性，值则是属性描述符。不写 `enumerable: true` 时，用赋值方式 addition 的属性不会被 `Object.keys` 列出来，控制台看着像没加上。

```js
function createWithDescriptors() {
  const person = { arms: 2, legs: 2 };
  const zhangSan = Object.create(person, {
    name: { value: "张三", enumerable: true },
    age: { value: 18, enumerable: true }
  });
  console.log(zhangSan.name);
  console.log(Object.keys(zhangSan));
  console.log(zhangSan.__proto__ === person);
}

createWithDescriptors();
```

这里的关键不是背描述符字段，而是知道第二个参数的存在。平时用对象字面量加属性，`enumerable` 默认是 true；用 `Object.create` 的第二个参数加属性，默认却是 false。两者混用时若不留意，就会出现「属性明明能读到，却遍历不出来」的情况。

```js
function describeEnumerable(value) {
  if (value) {
    return "可枚举，会出现在 keys 结果里";
  }
  return "不可枚举，能访问但不会被遍历";
}

function demoEnumerable() {
  console.log(describeEnumerable(true));
  console.log(describeEnumerable(false));
}

demoEnumerable();
```

属性描述符是独立的知识点，这里只用到 enumerable 这一项。面试追问到这一层时，能说出「第二个参数是描述符，默认不可枚举」就已经超过大多数候选人。

## 四、多层链条与属性查找规则

再往上叠一层。以张三为原型创建张小三，张小三的原型是张三，张三的原型是 person，一条三层链就出来了。

```js
function createChain() {
  const person = { arms: 2, legs: 2 };
  const father = Object.create(person, {
    name: { value: "张三", enumerable: true }
  });
  const child = Object.create(father, {
    born: { value: "北京", enumerable: true }
  });
  console.log(child.name);
  console.log(child.arms);
  console.log(child.gender);
  console.log(child.__proto__ === father);
  console.log(child.__proto__.__proto__ === person);
}

createChain();
```

`child.name` 自己没有，去 father 找，得到「张三」；`child.arms` 自己没有，father 也没有，再去 person 找，得到 2；`child.gender` 一路找到顶都没有，返回 undefined。如果 child 自己定义了同名属性，就直接用自己那个，遮蔽原型上的版本。

```text
查找 child.name   → child 没有 → father 有 → "张三"
查找 child.arms   → child 没有 → father 没有 → person 有 → 2
查找 child.gender → 三层都没有 → undefined
```

把规则写成一句话：查找一个对象的属性，自己没有就去原型对象上找，原型对象也没有就继续往它的原型对象找，一层层向上，直到找到或者走到链尾。这就是原型链的全部查找逻辑。

## 五、构造函数模拟类，批量生产对象

一层层克隆写起来太麻烦，开发者更希望像其他语言那样用类批量生产对象。早期 JS 的做法是用构造函数模拟类：写一个普通函数，用 `new` 调用它，每次调用生成一个新对象。

```js
function Computer(name, price) {
  this.name = name;
  this.price = price;
}

function buildComputers() {
  const apple = new Computer("苹果", 15000);
  const huawei = new Computer("华为", 12000);
  console.log(apple.name, apple.price);
  console.log(huawei.name, huawei.price);
}

createComputers();
```

每次 `new Computer(...)` 都会生成一个新对象，`this` 指向这个新对象，于是 name 和 price 被写在实例自己身上。

```js
function Computer(name, price) {
  this.name = name;
  this.price = price;
}

function createComputers() {
  const apple = new Computer("苹果", 15000);
  const huawei = new Computer("华为", 12000);
  console.log(apple.name, apple.price);
  console.log(huawei.name, huawei.price);
}

createComputers();
```

虽然写法像类，底层仍然是原型：new 出来的对象也有自己的原型对象，属性查找照样顺着原型链走。构造函数只是把「克隆哪个对象」和「初始化哪些属性」包装成了一个函数调用。

## 六、方法为什么要挂在原型上

属性值每个对象都不一样，苹果和华为的 name、price 各自独立，写在构造函数里很合理。方法却不一样，`showPrice` 的逻辑对所有实例都一样，写进构造函数会让每个实例都存一份一模一样的函数。

先看浪费的版本。每次 new 都在实例上新建一个 showPrice 函数，两个实例各存一份，内容完全相同。

```js
function WastefulComputer(name, price) {
  this.name = name;
  this.price = price;
  this.showPrice = function () {
    console.log(this.name + " 的价格是 " + this.price);
  };
}

function demoWaste() {
  const first = new WastefulComputer("苹果", 15000);
  const second = new WastefulComputer("华为", 12000);
  console.log(first.hasOwnProperty("showPrice"));
  console.log(first.showPrice === second.showPrice);
}

demoWaste();
```

这份代码里第二个实例换成了 `Computer`，只是为了避免重复声明类名，重点在第一行检查：方法确实成了实例自己的属性。实例越多，浪费的函数对象越多。

正确做法是把方法挂到构造函数的 `prototype` 上。实例自己没有 showPrice，查找时顺着原型链找到原型对象上的那一份，所有实例共用。

```js
function SharedComputer(name, price) {
  this.name = name;
  this.price = price;
}

SharedComputer.prototype.showPrice = function () {
  console.log(this.name + "的价格为" + this.price);
};

function demoSharedMethod() {
  const apple = new SharedComputer("苹果", 15000);
  const huawei = new SharedComputer("华为", 12000);
  apple.showPrice();
  huawei.showPrice();
  console.log(apple.showPrice === huawei.showPrice);
}

demoSharedMethod();
```

两个实例调的是原型上同一个函数，所以最后一行返回 true。方法只存一份，实例只存各自的数据，这就是「方法挂原型」的意义。

## 七、三角关系，三条等式必须背下来

构造函数、原型对象、实例对象三者构成一个三角，关系可以写成三条等式。这是整篇最重要的一块，面试里所有变形题都从这三条推出来。

```text
             构造函数 Computer
            /                ▲
  prototype │                 │ constructor
            ▼                 │
       原型对象 ◄──__proto__── 实例 apple
```

第一条：每个对象都有原型对象，通过 `__proto__` 可以访问。第二条：构造函数的 `prototype` 属性指向一个对象，这个对象就是该构造函数实例化出来的对象的原型对象。第三条：原型对象的 `constructor` 属性指回构造函数。

```js
function verifyTriangle() {
  function Device(name) {
    this.name = name;
  }
  const phone = new Device("手机");
  console.log(phone.__proto__ === Device.prototype);
  console.log(Device.prototype.constructor === Device);
  console.log(phone.constructor === Device);
  console.log(phone.hasOwnProperty("constructor"));
}

verifyTriangle();
```

前三条都是 true，最后一条是 false。实例对象自己并没有 `constructor` 属性，它访问到的是从原型对象上找到的那一个。很多人以为实例上也有 constructor，一旦被追问就说不清来源。

```text
1. 实例.__proto__ === 构造函数.prototype
2. 构造函数.prototype.constructor === 构造函数
3. 实例.constructor === 构造函数（从原型上找到的）
```

把三条等式抄写几遍，再对着图指一遍箭头方向，比盲目刷题有效。后面所有链条都是把这个三角向上继续延伸得到的。

## 八、内置构造函数也遵守同一规律

自定义构造函数如此，内置的 Array、Date、String、Number、Boolean 也一样。

```js
function verifyBuiltins() {
  const list = [];
  console.log(Array.prototype === list.__proto__);
  console.log(list.constructor === Array);
  console.log(Array.prototype.constructor === Array);
  console.log(Date.prototype.constructor === Date);
  console.log(String.prototype.constructor === String);
}

verifyBuiltins();
```

更进一步，这些内置构造函数的原型对象，它们的 `__proto__` 都指向同一个对象，也就是 `Object.prototype`。自定义构造函数也不例外：实例链再往上走一层，都会汇入对象原型。

```js
function compareBuiltinPrototypes() {
  function Custom() {}
  console.log(Array.prototype.__proto__ === Object.prototype);
  console.log(Date.prototype.__proto__ === Object.prototype);
  console.log(Custom.prototype.__proto__ === Object.prototype);
}

compareBuiltinPrototypes();
```

这说明三角关系不是自定义构造函数的特殊现象，而是整个语言对象系统的通用结构。记住这一点，遇到任何构造函数都能按同一套方法推。

## 九、原型链的终点是 null

沿着实例的 `__proto__` 一层层往上走，最终会到达 `Object.prototype`。再往上取一次 `__proto__`，得到 null，链条到此结束。

```js
function traceToEnd() {
  function Gadget(name) {
    this.name = name;
  }
  const item = new Gadget("台灯");
  console.log(item.__proto__ === Gadget.prototype);
  console.log(item.__proto__.__proto__ === Object.prototype);
  console.log(Object.prototype.__proto__);
}

traceToEnd();
```

如果在 null 上继续取属性就会报错，因为 null 没有任何属性和方法。面试问「原型链的终点是什么」，答 null，并补一句「Object.prototype 的原型是 null」，就完整了。

```text
实例 → 构造函数.prototype → Object.prototype → null
```

这条链解释了为什么所有对象都能调用 `toString`、`valueOf`、`hasOwnProperty`：这些方法定义在 Object.prototype 上，任何对象沿链向上都能找到。查找终点是 null，找不到就返回 undefined。

## 十、完整链路图：两条链都要看

很多人只记住实例那条链，一被问到「构造函数自己是不是对象」就卡住。构造函数本身也是对象，也有 `__proto__`，指向 `Function.prototype`。把两条链并排画出来，整张图就完整了。

```text
实例链：
apple ──__proto__──► Computer.prototype ──__proto__──► Object.prototype ──__proto__──► null

函数链：
Computer ──__proto__──► Function.prototype ──__proto__──► Object.prototype ──__proto__──► null
```

两条链在 `Object.prototype` 汇合，最后都到 null。验证函数链只需顺着 `Computer.__proto__` 走一层。

```js
function traceFunctionChain() {
  function Laptop(name) {
    this.name = name;
  }
  console.log(Laptop.__proto__ === Function.prototype);
  console.log(Laptop.__proto__.__proto__ === Object.prototype);
  console.log(Laptop.__proto__.__proto__.__proto__ === null);
}

traceFunctionChain();
```

注意区分 `prototype` 和 `__proto__`：前者是构造函数身上的属性，指向「它实例化出来的对象的原型」；后者是每个对象身上的链指针，指向「自己的原型」。函数同时拥有两者，所以容易混。

```text
prototype：构造函数 → 实例将来要用的原型对象
__proto__：任意对象 → 自己的原型对象
```

## 十一、Object 与 Function 的特殊位置

这一节要纠正一个常见错误说法。精写资料里曾写过 `Object.prototype.constructor === Function`，并解释成 Object.prototype 是 Function 造出来的。这个结论是错的。按规范，Object.prototype 的 constructor 指向 Object 本身。

```js
function verifyObjectAndFunction() {
  console.log(Object.prototype.constructor === Object);
  console.log(Object.prototype.constructor === Function);
  console.log(Object.constructor === Function);
  console.log(Function.__proto__ === Function.prototype);
  console.log(Function.prototype.constructor === Function);
}

verifyObjectAndFunction();
```

正确结果是：第一行 true，第二行 false，第三行 true，第四行 true，第五行 true。也就是说，`Object.prototype.constructor` 是 Object，而 `Object` 这个构造函数自身的 constructor 才是 Function。把这两层分开，就不会再把对象原型误认为由 Function 造出来。

```text
Object.prototype.constructor === Object     正确
Object.constructor === Function             正确，因为 Object 也是函数
Function.__proto__ === Function.prototype   特殊设定，函数原型指向自己
```

`Function.__proto__ === Function.prototype` 是整个体系里最特殊的一处：函数自己的原型就是 Function.prototype，形成自指。面试一般追问不到这里，但如果你能顺手说出来，说明确实看懂了完整图。

```js
function verifyCrossLinks() {
  function Vehicle() {}
  console.log(Vehicle.__proto__ === Object.prototype.constructor.__proto__);
  console.log(Vehicle.prototype.__proto__ === Object.prototype);
  console.log(Object.prototype.__proto__ === null);
}

verifyCrossLinks();
```

第一行把 Function.prototype 的两种表达放在一起比较，结果是 true；后两行验证原型链汇合与终点。顺着图找，每条等式都能验证。

## 十二、把验证表达式逐条推演

面试里喜欢给一串等式让你说对错，比如 `apple.__proto__.constructor === Function`。按图推：apple 的 `__proto__` 是 Computer.prototype，它的 constructor 指回 Computer，而 Computer 是个函数，它的 constructor 是 Function 吗？这里要小心，`Computer.prototype.constructor` 是 Computer，不是 Function；`Computer.constructor` 才是 Function。

```js
function evaluateExpressions() {
  function Computer() {}
  const apple = new Computer();
  console.log(apple.__proto__.constructor === Computer);
  console.log(Computer.constructor === Function);
  console.log(Computer.__proto__ === Function.prototype);
  console.log(Computer.prototype.__proto__ === Object.prototype);
  console.log(Computer.__proto__.__proto__ === Object.prototype);
}

evaluateExpressions();
```

五条全是 true。推这类题的方法固定：先把每个 `__proto__` 和 `prototype` 替换成图上对应的节点，再看最后比较的是不是同一个对象。不要在脑子里跳步，写出中间节点名字最稳。

```text
apple.__proto__                 → Computer.prototype
Computer.prototype.constructor  → Computer
Computer.constructor            → Function
Computer.__proto__              → Function.prototype
Function.prototype.__proto__    → Object.prototype
```

资料里有一句 `Object.prototype.constructor === Function`，前面已经指出它不准确。看资料时带着验证意识很重要：遇到反直觉的结论，写三行代码跑一下，比背下来更安全。

## 十三、属性遮蔽与自有属性判断

原型上的属性不是复制给实例，而是一条查找路径。实例可以定义同名属性把原型上的版本遮住；删掉实例自己的属性后，原型上的版本又会露出来。这个现象能证明查找是动态的，而不是创建时拷贝。

```js
function demoShadowing() {
  const source = { color: "蓝色" };
  const item = Object.create(source);
  console.log(item.color);
  item.color = "红色";
  console.log(item.color);
  console.log(item.hasOwnProperty("color"));
  delete item.color;
  console.log(item.color);
}

demoShadowing();
```

`hasOwnProperty` 用来判断属性是不是对象自己的，它不会去原型链上找。前面三角关系里说过，实例对象上并没有 constructor 属性，用这个方法一查就知道结果。

```js
function demoOwnProperties() {
  function Tool(name) {
    this.name = name;
  }
  Tool.prototype.use = function () {};
  const hammer = new Tool("锤子");
  console.log(hammer.hasOwnProperty("name"));
  console.log(hammer.hasOwnProperty("use"));
  console.log("use" in hammer);
}

demoOwnProperties();
```

`in` 运算符和 `hasOwnProperty` 不同：前者会沿原型链找，后者只看自己。要判断「这个属性能不能访问到」用 in，要判断「是不是自己的」用 hasOwnProperty。

```text
item.name         → 沿链查找，找到就用
"name" in item    → 沿链判断是否存在
item.hasOwnProperty("name") → 只看实例自己
```

`for...in` 遍历也会带到原型上可枚举的属性，这是多层原型场景里常见的意外来源。写拷贝或遍历逻辑时，通常要加一句 hasOwnProperty 判断，把继承来的属性过滤掉。

## 十四、class 写法没有改变底层结构

配套资料里有一份对比文件，把 ES6 的 class 和 ES5 的构造函数放在一起看。class 写法更易读，但编译出来的代码仍然是在做同一件事：检查调用方式、把实例属性挂到 this、把方法定义到原型上、把静态方法挂到构造函数上。

```js
class ModernComputer {
  constructor(name, price) {
    this.name = name;
    this.price = price;
  }

  showPrice() {
    console.log(this.name + " 的价格是 " + this.price);
  }

  static category() {
    return "电脑";
  }
}

function verifyClassPrototype() {
  const laptop = new ModernComputer("笔记本", 8000);
  console.log(laptop.__proto__ === ModernComputer.prototype);
  console.log(laptop.showPrice === ModernComputer.prototype.showPrice);
  console.log(ModernComputer.category());
  console.log(ModernComputer.prototype.constructor === ModernComputer);
}

verifyClassPrototype();
```

实例的 `__proto__` 仍然等于构造函数的 prototype，实例方法仍然只有一份存在原型上。class 只是把这套操作写成更紧凑的语法，原型链的规则一行都没变。

```text
class 的 constructor → 还是构造函数
class 的实例方法     → 还是挂在 prototype 上
class 的 static 方法 → 还是挂在构造函数自己身上
```

面试里如果把 class 说成「全新的继承模型」，就暴露了对底层不了解。正确说法是语法糖，底层依旧是原型与原型链。

## 十五、instanceof 也在走原型链

`instanceof` 判断的是右边函数的 prototype 是否出现在左边对象的原型链上。它不比较构造函数名字，也不看对象内容，只看链条上有没有那个原型对象。

```js
function verifyInstanceof() {
  function Animal() {}
  function Dog() {}
  Dog.prototype = Object.create(Animal.prototype);
  Dog.prototype.constructor = Dog;

  const dog = new Dog();
  console.log(dog instanceof Dog);
  console.log(dog instanceof Animal);
  console.log(dog instanceof Object);
}

verifyInstanceof();
```

三条都是 true。修改 prototype 指向之后，原型链重新接上了 Animal.prototype，所以 instanceof Animal 也成立。第二行 `Dog.prototype.constructor = Dog` 是手工继承里必须补的一步，否则 constructor 会沿链找到 Animal。

```text
dog → Dog.prototype → Animal.prototype → Object.prototype → null
instanceof 就是在这条链上找有没有右边的 prototype
```

这条知识点常和原型题一起出。理解了完整图，instanceof 的结论就是顺手推出来的，不需要另外背规则。

## 十六、空原型对象与工程里的边界

`Object.create(null)` 创建的对象没有原型，因此不会继承 `toString`、`hasOwnProperty` 这些方法。用它做纯字典映射时很安全，不会因为键名叫 `toString` 就撞上原型上的同名方法。

```js
function demoNullPrototype() {
  const plain = {};
  const dictionary = Object.create(null);
  console.log(plain.toString);
  console.log(dictionary.toString);
  console.log(dictionary.__proto__);
  console.log(Object.prototype.hasOwnProperty.call(dictionary, "key"));
}

demoNullPrototype();
```

空原型对象上调用 `hasOwnProperty` 方法会报错，因为这个方法也没继承到。安全做法是用 `Object.prototype.hasOwnProperty.call(对象, 键名)`，把原生方法借来用。

```js
function safeHasOwn(target, key) {
  return Object.prototype.hasOwnProperty.call(target, key);
}

function demoSafeHasOwn() {
  const dictionary = Object.create(null);
  dictionary.key = 1;
  console.log(safeHasOwn(dictionary, "key"));
  console.log(safeHasOwn(dictionary, "missing"));
}

demoSafeHasOwn();
```

这里只是把原型知识落到工程边界上，不必在面试里主动展开。被追问「没有原型会怎样」时，能说出「不继承任何方法，包括 hasOwnProperty」就够了。

## 十七、答题模板，照这个顺序说

第一道题，「谈谈你对 JS 原型和原型链的理解」。按三层回答：先说每个对象都有原型对象，通过 `__proto__` 访问；构造函数的 prototype 指向它实例化出来的对象的原型，原型对象的 constructor 指回构造函数，这就是三角关系。再说原型对象本身也有原型，一层层向上形成原型链，查找属性时自己没有就沿链向上找。最后补一句原型链的终点是 null。

第二道题，「构造函数实例化后，原型链指向什么」。直接画链：实例的 `__proto__` 指向构造函数的 prototype，再往上指向 Object.prototype，最后指向 null。如果想加分词，再补一句构造函数自身沿 `__proto__` 指向 Function.prototype，最终也汇入 Object.prototype。

```text
第一题：三角关系 → 原型链查找 → 终点 null
第二题：实例 → 构造函数.prototype → Object.prototype → null
```

答题时边说边写等式，比只讲概念有说服力。三条三角等式和一条完整链，只要写出来，基本不会跑偏。

## 十八、把整篇压成一张速记卡

下面这几行就是复习时该反复看的内容，其余例子都是为解释它们服务的。

```text
每个对象都有原型对象，__proto__ 指向它
构造函数.prototype === 实例.__proto__
原型对象.constructor === 构造函数
原型对象也有原型，形成原型链
属性查找：自己 → 原型 → 原型的原型 → ... → null
Object.prototype.__proto__ === null
Object.prototype.constructor === Object
Object.constructor === Function
Function.__proto__ === Function.prototype
```

特别注意第七行和第八行的区别，这是最容易被错误资料带偏的地方。把两行分开记，面试时就不会把 Object.prototype 和 Object 构造函数混成同一个对象。

```js
function printQuickCard() {
  const facts = [
    "实例.__proto__ === 构造函数.prototype",
    "原型对象.constructor === 构造函数",
    "查找属性沿原型链向上",
    "原型链终点是 null",
    "Object.prototype.constructor 是 Object"
  ];
  return facts.join("；");
}

function demoQuickCard() {
  console.log(printQuickCard());
}

demoQuickCard();
```

五句话覆盖了绝大多数考点。只要能顺着完整图写出验证表达式，任何变形题都能按同一套方法推。

## 十九、更稳妥地读取原型对象

文章里用 `__proto__` 是为了直观展示链条。工程代码里更推荐 `Object.getPrototypeOf(对象)`，它做同一件事，但不会碰到属性名冲突，也不需要依赖这个历史遗留的访问器。

```js
function comparePrototypeAccess() {
  function Tool() {}
  const hammer = new Tool();
  console.log(Object.getPrototypeOf(hammer) === Tool.prototype);
  console.log(hammer.__proto__ === Tool.prototype);
  console.log(Object.getPrototypeOf(Tool) === Function.prototype);
}

comparePrototypeAccess();
```

三条结果都是 true。`getPrototypeOf` 接收对象，返回它的原型；对函数用，返回函数那条链上的 Function.prototype。写工具函数或库代码时优先用它，读图讲解时用 `__proto__` 更贴近图上的箭头。

```js
function walkPrototypeChain(target, visit) {
  let current = target;
  let depth = 0;
  while (current !== null) {
    visit(current, depth);
    current = Object.getPrototypeOf(current);
    depth = depth + 1;
  }
}

function demoWalkChain() {
  function Base() {}
  const object = new Base();
  walkPrototypeChain(object, function logNode(node, level) {
    console.log(level, typeof node === "function" ? "函数原型" : "对象原型");
  });
}

demoWalkChain();
```

这个遍历函数把整条链走完，遇到 null 停下，正好对应图上的箭头。调试复杂的继承结构时，用它能一眼看出链上多了哪一层。

## 二十、手写继承时为什么要修 constructor

把子构造函数的 prototype 指向父构造函数创建的对象之后，子原型上的 constructor 会沿链找到父构造函数，这是错误的。手工补一行指回子构造函数，链条才和正常的三角关系一致。

```js
function inherit(child, parent) {
  child.prototype = Object.create(parent.prototype);
  child.prototype.constructor = child;
}

function Animal(name) {
  this.name = name;
}

Animal.prototype.speak = function () {
  return this.name + " 在叫";
};

function Dog(name) {
  Animal.call(this, name);
}

inherit(Dog, Animal);

function demoManualInheritance() {
  const dog = new Dog("小黑");
  console.log(dog.speak());
  console.log(dog instanceof Dog);
  console.log(dog instanceof Animal);
  console.log(Dog.prototype.constructor === Dog);
}

demoManualInheritance();
```

`Object.create(parent.prototype)` 把父原型接进链条，不会把父构造函数再执行一次；`Animal.call(this, name)` 在子构造函数里初始化实例属性。两件事分工不同，缺一件都会出问题。

```text
子实例 → 子.prototype → 父.prototype → Object.prototype → null
constructor 必须手工指回子构造函数，否则会沿链找到父构造函数
```

这也是 class 语法帮我们省掉的样板代码。理解这一步，再读编译产物里的 `_inherits` 之类辅助函数，就能明白它在补哪一条关系。

## 常见坑

第一，把 `Object.prototype.constructor` 说成 Function。正确答案是 Object，`Object.constructor` 才是 Function。这是资料里出现过的错误结论，面试时按规范答。

第二，以为实例自己有 constructor 属性。它来自原型对象，`hasOwnProperty` 一查就知道。

第三，混淆 `prototype` 和 `__proto__`。前者属于构造函数，后者属于实例对象，函数同时拥有两者。

第四，把方法写在构造函数里。每个实例都会存一份相同函数，应该挂到原型上共用。

第五，只画实例那条链，忘了构造函数自身也有原型。完整图里有两条链，最后在 Object.prototype 汇合。

第六，说原型链终点是 Object.prototype。再往上还有一层，终点是 null。

第七，用 `for...in` 遍历时不过滤继承属性。原型上的可枚举属性也会出现，必要时加 hasOwnProperty 判断。

## 面试官会问什么

**问：谈谈你对 JS 原型和原型链的理解。**
答：JS 是基于原型的语言，每个对象都有原型对象，通过 `__proto__` 访问；构造函数的 prototype 指向它实例化出来的对象的原型，原型对象的 constructor 指回构造函数，这叫三角关系。原型对象自己也有原型，一层层形成原型链；查找属性时自己没有就沿链向上找，终点是 null。

**问：构造函数实例化后，原型链指向什么？**
答：实例的 `__proto__` 指向构造函数的 prototype，再往上是 Object.prototype，最后是 null。如果继续问构造函数本身，它沿 `__proto__` 指向 Function.prototype，然后也汇入 Object.prototype 和 null。

**问：为什么方法要挂在原型上？**
答：属性值每个实例不同，写在构造函数里合适；方法每个实例都一样，写在构造函数里会重复创建函数对象。挂到 prototype 上所有实例共用一份，实例查找时沿原型链取到。

**问：`Object.prototype.constructor` 是什么？**
答：是 Object 本身。常见错误是说成 Function。`Object` 这个构造函数自身的 constructor 才是 Function，因为构造函数也是函数。另外 `Function.__proto__ === Function.prototype`，这是语言里的特殊设定。

**问：`instanceof` 是怎么判断的？**
答：看右边函数的 prototype 是否出现在左边对象的原型链上。它沿链一路向上找，找到就返回 true，走到 null 还没有就返回 false。

## 总结

这张图可以拆成四个记忆点：三角关系三条等式、属性沿链查找、两条链在 Object.prototype 汇合、终点是 null。方法挂原型是工程上的直接应用，instanceof 和 hasOwnProperty 是这张图派生出来的工具。

最后再强调一次那处纠正：`Object.prototype.constructor === Object`，`Object.constructor === Function`。把这两行分清，再顺着完整图推任意等式，原型题就不再是靠运气答。复习时最好亲手把三条等式和两条链默写一遍，再用几行代码验证，印象会比反复读结论深得多。

---

⬅️ 上一篇：[运算符](/2026/12/05/duiyi/1689-interview-m03-005/) ｜ 下一篇：[执行栈和执行上下文](/2026/12/05/duiyi/1691-interview-m03-007/) ➡️ ｜ 返回模块 ｜ 所属合集


