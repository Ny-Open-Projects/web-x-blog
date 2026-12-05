---
disableNunjucks: true
title: "原型和原型链"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 原型和原型链
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 44 分钟 ｜ **篇目**：1690 / 2037


# 面试必考：JS 原型与原型链全图解

原型和原型链是 JS 面试**必问**的知识点（例如美团 2019 年的题：谈谈你对 JS 原型和原型链的理解；构造函数实例化后，它的原型链指向什么）。

## 历史由来

布兰登·艾奇设计 JS 时借鉴了 **Self 和 Smalltalk** 两门基于原型的语言——**JS 是一门基于原型的语言**。他一开始就**没打算加入类**（Java/C++ 那种"所有对象由类实例化而来"的传统面向对象），因为 JS 最初的定位是给网页设计者用的工具。如今 ECMAScript 的第一句话已经是"一门通用的编程语言"了，但**整个对象系统依然建立在原型之上**，这就是它成为面试重头的原因。

## 一、Object.create：体会原型

ES5 提供的 `Object.create(proto)` 可以**克隆一个对象**——传入的对象就是新对象的**原型对象**：

```js
const person = { arms: 2, legs: 2 };
const 张三 = Object.create(person, {
  name: { value: "张三", enumerable: true },   // 第二参数：属性描述符，要 enumerable 才可见
  age:  { value: 18,   enumerable: true }
});
console.log(张三);            // {} —— 看起来是空的！
console.log(张三.arms);       // 2 —— 去原型对象 person 上找到了
console.log(张三.__proto__ === person);   // true
```

再造一层：`const 张小三 = Object.create(张三, { born: {...} })`——张小三的原型是张三，张三的原型是 person，**形成一条链条**。查找 name：自己没有 → 张三找 → person 找；查找 gender：哪都没有 → undefined。

> **核心规则：查找一个对象的属性时，自己没有就去它的原型对象上找，原型对象也没有就继续往它的原型对象找——一层层向上。**

## 二、构造函数：模拟类

克隆创建太麻烦，开发者希望像 Java/C# 一样用类批量生产对象，于是**早期 JS 用构造函数模拟类**：

```js
function Computer(name, price) {
  this.name = name;      // this 指向 new 出来的新对象
  this.price = price;
}
const apple = new Computer("苹果", 15000);
const huawei = new Computer("华为", 12000);
```

**方法为什么不写在构造函数里？** 属性值每个对象不一样（苹果/华为），该写在构造函数里；但方法每个对象**一模一样**，没必要每个实例存一份——**方法挂在原型对象上**：

```js
Computer.prototype.showPrice = function () {
  console.log(`${this.name}的电脑价格为${this.price}`);
};
apple.showPrice();   // 自己没有 → 原型对象上找
```

## 三、三角关系（必须背下来）

```text
        构造函数 Computer
       /                ▲
 prototype│               │constructor
       ▼                 │
  原型对象 ◄──__proto__── 实例对象 apple
```

1. **每个对象都有原型对象，通过 `__proto__` 访问**；
2. **构造函数的 prototype 属性指向一个对象，该对象是该构造函数实例化出来的对象的原型对象**（验证：`apple.__proto__ === Computer.prototype` → true）；
3. **原型对象的 constructor 属性指向构造函数**（`apple.constructor === Computer` → true——注意实例对象本身没有 constructor，是从原型对象上访问到的）。

**内置构造函数同样如此**：`const arr = new Array()`，`Array.prototype === arr.__proto__` → true；而且 **Array/Date/String/Number/Boolean 这些内置构造函数的原型对象，它们的 `__proto__` 都是同一个对象——Object.prototype**。

## 四、原型链的终点：null

```js
apple.__proto__ === Computer.prototype;
apple.__proto__.__proto__ === Object.prototype;      // true
Object.prototype.__proto__;                          // null —— 终点！
Object.prototype.__proto__.__proto__;                // 报错：null 没有属性
```

**原型对象的终点是 null**——一层层向上找，最终到达 null，然后停止。

## 五、完整原型链图（重点消化）

把三角关系向上扩展，构造函数自己也是对象，也有原型：

```text
apple ──__proto__──► Computer.prototype ──__proto__──► Object.prototype ──__proto__──► null
Computer ──__proto__──► Function.prototype ──__proto__──► Object.prototype ──__proto__──► null
```

**Object 和 Function 这一块比较特殊**：

- `Object.prototype.__proto__ === null`；
- `Object.prototype.constructor === Function`——**Object 的构造函数是 Function**，也就是说 Object.prototype 这个对象是 Function"new"出来的；
- `Function.__proto__ === Function.prototype`——Function 的原型对象就是它自己（特殊设定）。

验证一条链：`computer.__proto__.constructor === Function`，`Function.__proto__ === Computer.prototype.__proto__`（都是 Function.prototype）→ true。**看懂这张图，随便他怎么考、怎么改写，你顺着图一步步找，一定没问题。**

## 答题模板

- 每个对象都有原型对象，通过 `__proto__` 访问；构造函数的 prototype 指向它实例化出来的对象的原型对象；原型对象的 constructor 指向构造函数（三角关系）；
- 每个原型对象也有自己的原型对象，从而形成**原型链**；查找属性时自己没有就顺着原型链向上找；
- 构造函数实例化后，实例的原型链：**实例.__proto__ → 构造函数.prototype → Object.prototype → null**。

这一篇接近一小时，务必把**三角关系**和**"原型链终点是 null"**这两点彻底过关。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

。 本篇的话，下面分析关于这个原型和原型链。 这个是在 JS ，你面试的时候考察到这个 JS 部分知识点的时候，基本上必会被问到的一个问题。 比如这边你看，这个是美团二零一九年的一道面试题。
所以说，你对 JS 中原型和原型链的理解。 第二个问题就是，对一个构造函数实例化后，它的原型。 ，这里原型链指向什么？ 它就是反正就是链条，一直往上指指向什么啊那这边的话，就要来介绍一下关于这个原型和原型链最早的话，这个布兰登艾奇，就这个哥们儿，他在设计这个 JavaScript 这个语言的时候，他借鉴了什么？
借鉴了这个 Self 和这个 Smalltalk 这两门语言。 这两门语言它就是什么？ 它就是基于原型的。 ，这两门语言就是基于原型的，所以的 JS 其实也是什么？
也是一门基于原型的语言。 ，它为什么没有就是借鉴像 Java 那种传统的这个面向对象的这种语言？ ，之所以它选择这个原型而非这个面向对象，就是那种传统的那种面向对象系统，而是选择这种基于原型的这种对象系统，这里应该叫做对象系统。 ，之所以选择基于原型的这种对象系统。
是因为这个布兰登·艾奇，他一开始的时候他就没打算加入类。 知道其他的，比如说像Java、C++、啊C加加呀这种，是不是标准的这种面向对象的语言？ 那面向对象里语言里面，有一个很重要的概念就是类，所有的对象都是从类实例化而来的。 但是这个布兰登·艾奇，他当时在设计这个JS的时候，他就没有打算想要加入这个类的概念。
说他在设计这个对象系统的时候，他就是借鉴了这个self和这个smalltalk，选择什么？ 选择基于这个原型的对象系统。 他之所以这么设计的话，是因为就是，js它设计的这个初衷就是为非专业的开发人员，他就是一般就是网页设计者嘛，就是不像那种纯那个就是那种。 那个什么程序开发人员，比如写C、写Java的这种，这种软件开发人员，而是什么？
而是，提供给这种网页设计者，提供给他们的一个这个工具。 当然，现在的话，这个JS发展成什么样子，也知道了？ 现在这个JS的话，基本上你去看那个呃ECMAScript就ES的标准，它第一句话它就说的是，这个ECMAScript它是一门通用的编程语言。 就现在的话，它已经不是脚本语言了！
以前最早的话，它的定位就是一个脚本语言，就是一个简单的实现一些简单的功能，做个什么弹窗，做个什么这个图片的这个动过来动过去，做些这些效果。 但现在的话，JS就不一样了啊正因为是这个样子，所以说JS中这个原型和原型链，它就是这门语言的一个最大的特点，因为你整个这个对象系统，是不是就是基于原型和原型链的？ ，所以说经常的话，这个面试官也会围绕这个原型和原型链来进行一个提问啊这边再来重申一遍， JS 是一门基于原型的语言，对象的产生通过什么？ 通过原型对象而来，看到没有？
通过原型对象，就每一个对象它有一个什么？ 有一个原型对象，通过原型对象构建了我当前的这个对象。 我这边的话举了个例子，让来体会一下。 就在这个 ES5 里面，它提供了一个这个方法，这个方法叫做 Object 点 create通过这个方法的话，就可以来创建一个这个对象这边，把这个来看一下来到这边，这边的话，首先比如说创建一个对象，一个这个比如 person，啊等于一个这边的话，然后就随便写写点属性，比如人有两条胳膊？
然后接下来有两只腿，legs 二，OK，好，很简单的一个这个对象然后接下来的话，ES五里面提供了一个什么？
提供了一个 object 点这个 create，c r e a t create。 通过这个方法的话，可以克隆一个对象。 比如说这边，把这个 person，把它传进去，传进去之后，它就会返回一个什么？ 返回一个新的对象，比如这边叫做张三。
好了，接下来这边把这个张三，把它打印出来一下。 张三，OK，然后 no index，好，你这边的话，这个张三打印出来，可以看到它是什么？ 它是不是空的？ 但其实它这个属性是有的。
这边下面分析张三点 arms，看到没有？ 是不是已经弹出来了？ 是不是二？
然后接下来的话，这边这个 legs
Next, 好走，也是二，看到没有？ 那这边就成功的对这个 person 这个对象进行了一份克隆，克隆的对象然后存储在这个张三这里面。 这边打印张三的 arms next，你可以看到这边是不是都是出来了的？ 那为什么张三我打印出来是空的？
思考一个问题，为什么张三打印出来是空的？ 原因很简单，这边的话这个 person。 person这个对象其实它是作为就是这个创建出来对象的什么？ 原型对象，就我这边写下，就是person，实际上实际上就是张三这个对象的原型对象，看到没有？
所以说这边在打印这个张三的时候，打印出来是什么？ 打印出来是空的，但是我打印这个张三的arms。 我这个对象确实是没有？ 但刚才也看到了，出来是空的。
那我可以干嘛？ 我可以去我的原型对象上面去找。 我的原型对象就是谁？ 是不是就是这个 person？
就是这个 person。 那我这边打印出来，这个张三点 arms，他顺着他的这个原型对象上面去找，是不是这边就找到这个 arms 二，啊 legs 二？ ，你看这边就是一个这个原型对象的一个这个快速的这个体验。 这边，通过 object 点 create 方法。
创建了一个新的对象，然后接下来这边传入了什么？ 传入了他的原型对象，看到没有然后接下来的话，这边还可以这个样子，打印一下，打印一下张三的原型对象。 我怎么能够访问到它的原型对象呢这边的话可以通过下划线，下划线 portal ，通过这个属性可以访问到它的这个原型对象。 那接下来这边。
出来，你看是不是就是这个 person 这个对象，看到没有？ 那你甚至的话，你这边可以打印一下是否全等于 person，那这边返回的肯定是什么？ 是不肯定是 true？ 肯定是 true。
然后这个 object 点 create 这个方法，你除了就是第一个参数，第一个参数传入它的这个原型对象以外，它还接收第二个参数，第二个参数就是什么？
第二个参数就是这个属性。 描述符，不知道什么是属性描述符的，你我建议你先去把那个属性描述符看了。 我这边我就不解释什么是属性描述符了，我这边只给你记录一下，就是第二个参数，object 点这个 create 方法接收第二个参数是什么？ 属性描述符，那我在这边的话，我就可以设置什么？
我可以设置，比如说它的 value，比如说我设置这个张三，张三的话，它这边还有一个值 name， name 的话，它这边，这里的话，它第二个参数应该是一个对象，应该是对象，应该是对象，然后该对象里面，对象里面，可以设置。 多个键值对可以设置多个键值对，然后每个键，每个键就是新对象的属性，然后接下来所对应的值，所对应的值是一个这个属性描述符，属性描述符。 ，是这个样子的。 比如这边，这边的话，是不是就创建一个新的对象？
但是新的对象刚才打印出来，也看到了，是不是空的呀那现在我给它添加一个 name 属性然后接下来这个 name 属性对应的值是一个什么？ 是一个属性描述符。 那我这边我就可以设置 value？ ，这个叫做张三。
那接下来它这边的话还有就是 age，也是一个属性描述符。 这边就设一个 value 就可以了，比如说十八，看到没有？ 那回头你这边再来打印这个张三的时候，下面分析。 ，这边的话，张三，我看一下这边加上去没有？
这边 name，这边是不是加上去了？ 加上去了，这边打印张三，它为什么是空的？ ，我看一下。 ，这边的话应该是这个样子，应该是把这个 enable 加上，这边，我让它是一个 true这边来试一下，把它清空，node index，这边把这个 name 去掉，走，看到没有？
是不是出来了？ ，这边呢把这个 enable 加上，把这个属性是 true，OK，是不是出来了？ 那这个的话就是这个张三这个对象。 我这边的话，首先的话第一个参数，然后这边写全，就 object。
点 create 点 create 方法 create 方法第一个参数是什么？ 是，圆形对象？ 是圆形对象第二个参数就是什么？ 就是一个对象，对象里面就是你的是不是属性？
然后接下这边的话，你可以设置这个属性对应的这个值啊然后接下来的话，这边可以继续，可以继续？
怎么继续？ 比如这边下面继续把这边就注释掉了哈然后接下来这边再来创建一个哇一个，比如说张小三，张小三就是张三的儿子那接下来这边的话，object 点这个 create那我的原型对象，原型对象我就以谁为原型？ 我以他为原型了。 看到没有？
我以他为原型，我以张三为原型，张三这个对象为原型然后接下来张小三，就给他设置一个这个新的属性。 ，比如说这个，born born，对应的这个value，比如说是这个北京，看到没有那这边的话，一个很有意思的东西，这个事情就出现了。 张小三这个对象，他的这个原型对象就是谁？ 是不是就是张三？
那张三的这个原型，张三这个对象，他的原型，他的原型又是谁？ 是不是 person？ 那是不是从而形成了一个链条？ ，那这边下面分析，这边还是把那个，还是把那个 enum 加上，这个是 true 啊那接下来这边 log log 张小三，首先打印一下，看一下张小三是不是这个样子？
然后叫张小三，我要打印他的什么？
我要打印他的这个 name，打印他的 name，他本身有没有？ 是没有，没有，他就会去哪儿去找？ 他是不是就会去张三，就是他的原型对象上面去找？ 所以就打印出什么？
是不是打印出张三？ 那我如果有，比如说我这边有 name，我这边有这个 value，value 是张小三，然后 a number 对应的是 true，我如果有的话，我就 就拿到谁？ 是不是拿到我自己的？ 我没有，我才去我的原型对象上面去找，看到没有？
这会儿是不是就张小三那接下来这边我要打印什么？ 我要打印这个 arms，arms我本身的话有没有这个 arms 这个属性？ 没有，没有的话去我的原型对象上面去找，看到没有？ 原型对象上面有没有？
也没有，也没有再去什么？ 再去这个原型对象上面去找，是不是找到了？ 所以接下来这边就打印出多少？ 是不是打印出二？
看到没有？ 就打印除二。 那我这边的话，我如果我如果是一个这个没有的属性，比如这个张小三，比如来个gender，性别还是这样子来。
## 首先，我这个对象有没有gender？
没有，没有，是不是去我的原型对象？ 我的原型对象是不是张三？ 去这儿上面找，是不是也没有？ 没有，再上再找这个张三的原型对象。
张三的原型对象是不是person？ 有没有gender？ 是不是也没有？ 所以说最终返回一个什么？
返回一个是Undefined？ Undefined，看到没有？ ，它这里的话其实就是这个样子的，它会顺着你的这个原型对象不停的去找。 这边来总结一下，总结，总结，当这个。
当查找一个对象的这个属性的时候，的时候，如果该对象上面没有这个属性，则会，则会去，则会去这个该对象上面的原型对象。 原型对象上面进行查找，看到没有？ 如果这个原型对象上面还没有，比如它到这个对象的原型对象上面去找，那这个原型对象上面没有，那原型对象是不是也是对象，也是对象？ 那这个原型对象是不是也有自己的原型对象？
就好比这边，张三是不是张小三的原型对象？ 那张张三上面没找到，那接下来再去张三的原型对象，张三的原型对象是不是这个 person？ 他就会去 person 上面去找，就一层往上的。
然后这边，还可以就是啊打印象，比如这边 log log 张小三点这个下划线下划线 portal，那这边就应该是等于什么？
是不等于张三这个对象？ 走，是不是 true？ 看到没有？ 。
然后接下来的话，这边再来 log
log张张小三点这个 portal 点 portal 是不是它原型对象？ 这个是不是找到它的原型对象？ 找到谁？ 是不是找到张三？
张三的这个原型对象，那它就应该是等价于什么？ 是不是等价于 person？ ，这 person 应该是小写。 ，好，这边下面分析，是不是走？
是不是也是去？ 看到没有？ ，这个其实就是这个。 JS最早的这个设计就是的这个对象的产生通过原型对象而来。
你看你这边的话，这边通过这个 object 点 create 方法，你是不是就快速的体会到了？ 对象以及它的原型对象，我在对象上面查找一个属性，如果没找到，去哪里去找？ 是不是去它的原型对象上面去找？ OK，好，这是首先第一个知识点啊然后接下来的话。
这里都是讲了刚才那个知识点啊这边有张图，下面分析。 ，这里的话是这个张三，看到没有？ 那对于张三来讲，啊张小三，这是张小三。 对于张小三来讲的话，他的原型对象就是谁？
是不是就是这个张三？ 那对于张三来讲，他的原型对象就是谁？ 是不是就是这个 person？ 那这个是不是就形成了一条这个原型链？
是不是像链条一样？ 看到没有？ ，好，这就是 JS 中。 最原始的创建对象的方式，一个对象是通过什么？
通过克隆另外一个对象得到的，看到没有？ 我是先，比如说我这个张小三，我创建张小三的时候，我是先对你张三这个对象进行一份克隆，但克隆了肯定不够？ 不够，然后这样我再加一点我自己的一些特有的一些属性或者方法，就像这个克隆杨多利一样，通过克隆可以创建。 一个一模一样的这个对象，好，但是随着这个 JS 语言的这个发展，你这样子创建对象太麻烦了。
这个开发者还是希望什么？ 还是希望就是的这个 JS 能够像比如说像 Java ，或者 C Sharp ，啊这些这种标准的这个面向对象语言一样，通过类来批量的生成这个对象。 所以说后面就出现了什么？ 出现了就是通过构造函数。
来模拟这个类的这个形式这边下面分析这个代码把这边注释掉这边把这边注释掉。 ，好，把这边也注释掉把上面都注释掉然后之后。 之后，随着什么？ 随着这个 JS 语言的发展，然后还是希望什么？
希望 JS 能够像这个标准的面向对象语言一样，通过什么？ 通过类。 来这个批量的，批量的生产对象。 那在这个 JS 里面，早期通过什么？
通过构造函数来模拟这个类。 早期，早期 JS 通过什么？ 通过构造函数来模拟这个其他语言里面的类。 看到没有？
那比如说这边 function。 方形，比如说写一个 computer，你看这玩意儿是不是就是个函数？ 照理说就是个函数。 那你这个函数，那这边是不是可以正常的这样子调用？
以前调用函数是不是就这样调用的？ ，但是现在的话不这么用，怎么来用？ 通过 new 的形式，啊 new 的形式，然后接下来的话，你这边这个构造函数它就类似于其他语言里面的这个类了。
然后接下来它就会给你返回一个什么？
你凡是通过 new。 来调用这个函数，它就会给你生成一个新的对象，并且给你返回。 比如说这边的话，一个这个 c 等于一个这个 new computer，那这个 c 就是一个什么？ c 就是一个对象。
这边可以打印一下，看一下 log c走，你看是不是一个对象？ 看到没有？ 就是一个对象。 当然你这样子没有任何意义？
那你这边，就是可以。 ，给他写一些这个参数，比如说这个电脑的名字，电脑的价格然后既然刚才说了，通过 new 来调用的话，它是不是这里面会生成一个这个对象？ 那这个对象的话，你可以通过什么？ 可以通过 this 来拿到，this 就表示就是生成的这个对象那这个对象上面它就有什么？
上面就给它添加一个 name 属性，然后等价于你传进来的 name，this。 点这个 price 就等于你传进来的 price，看到没有那我这边，我就可以，比如我传一个苹果，然后一万五，这边，比如说是 apple，好，打印这个 apple，好，这边走，你看这边这个对象是不是就生成了？ 它有 name 属性，有这个 price 属性。 最关键的是，我这边通过这个构造函数。
来模拟了其他对象里面的这个类，那都知道，其他对象里面的这个类它是可以批量的生产对象的。 我new一次，它就生成一个对象。 比如这边再y一个什么？ y一个比如华为等于一个new computer，华为，华为，比如说一万二，好，然后接下来这边log一下，log华为，好走，看到没有？
是不是就又生成了一个对象？ ，所以说这个的话，就是通过构造函数，通过构造函数来生成这个对象。 但是，虽然你这边的话是通过这种方式，就new的方式来生成的，但它本质上还是什么？ 还是基于原型的。
这里要说一下，虽然，虽然，虽然上面的方式模拟出了。 ，其他语言中这个面向对象的这个语言的方式，面向对象的语言创建对象的方式，但是在这个 JS 底层，因为它本身它是在设计这门语言的时候，是不是就是基于原型的？ 所以说它这边的话，它其实就还是什么？ 还是要就是基于原型来创建的这两个对象。
Apple 华为，就你这边 new 的时候，new 的时候说了，它是不是会创建一个对象？ 那这个对象其实还是基于原型创建的对象，还是基于原型来创建的对象，？ ，那这里的话举个例子，比如，比如的对象，的对象除了有什么？ 有属性。
一般还有方法，一般还有方法？ 那这个方法的话，就会选择干嘛？ 选择把它挂在这个它的原型对象上面。 为什么？
因为你这边的话，你如如果是这个样子，比如这边 this 点随便，比如说 show price 等于一个 function ，然后接下来这边的话这个 log ，然后接下来这边打印。
然后，比如说，this 点这个 name，然后的电脑的电脑价格为 this 点 price，你比如说你在这里写方法行不行？
可以。 比如这边来调用一下。 Apple 点这个 show price然后接下来的话，这边华为点这个 show price，啊这样子可不可以？ ，可以了。
走，看到没有？ ，苹果的苹果的电脑啊价格为一万五，华为的电脑价格为一万二，是没问题。 但是你这样子写的话，就是我每一个，因为我这边 new 一次，只要我 new 一次这个 computer 构造函数，它是不是就会生成一个对象？ 那我这边，其实是因为 this 是指向这个新生成的对象？
那其实是我把这个 show price 这个方法是挂在这个新生成的对象里面？ 那这里的话就会导致什么？ 其实对于属性来讲，属性的值是不一样的？ 我这边创创建的时候，比如 name 这个的话是苹果，这个华为的话这边是华为，price 也就是属性值一般是不一样的，所以说你这边的话要放在这个构造函数里面。
但是对于方法来讲，你仔细看一下，你看一下方法，就是无论你是哪一个对象，它的这个方法的是不是一定是一样的？ 方法一定是一样的。 那你这边，就相当于是在每一个对象，比如说我这边的话，画个图，就比如说你这边的话有这么一个这个对象，这个对象的话是什么？ 这个对象是 apple ，这个是 apple然后接下来你这边还有一个对象，这个对象是这个华为，我就写个华为对于他们来来讲的话，这两个对象，两个对象的话分别有什么？
是不是有 name 属性？ 有 name 属性然后它也有 name 属性这鼠标不太好好写啊name 属性然后还有 price 属性，price。 有 price ，这边 price，我慢慢掌握到技巧了。 price OK，然后接下来还有一个什么？
是不是还有一个这个 show price ？ ，我就写个 show ，这边 show ，这个是不是也有这个 show price ？ ，那对于这个 name 来讲，这两个对象，这两个对象来讲 name 就这个 name。 ，糟了！
无法那个吗算了，将就了吧对于这个 name name 来讲，是不是两个对象不一样？ 让我在对象里面可以单独保这个保存一这个保存一份儿。 那这个 price price 两个对象是不是也是不一样的？ 我也可以单独保存一份。
但是这个 show price 这个方法，这个方法是不是两个对象一模一样？ 那我有没有必要两个对象各存一份？ 是完全没必要？ 完全没必要。
那这个时候怎么办？ 那这个时候我就会选择把这个 show price 这个方法存储在什么？ 存储在他们两个对象的原型对象上面。 比如我这边这儿还有个对象，这个对象就是他们俩对象的原型对象。
那既然我把这个 show price ，我把它放到这个位置，看到没有？ 放到这个位置，然后回头我这边 apple 我去调这个 show price 的时候，我本身这个对象是没有 show price 方法。 那没关系，刚刚已经说了，如果本身没有的话，我会去哪里去找？ 我是不是会去我的原型对象上面去找？
所以，这边的话会选择啊方法，方法一般会选择方法一般会选择挂到哪里？ 挂到原型对象。 上面，那怎么挂到原型对象上面？
很简单，这边的话就是 computer 点这个 prototype，通过 computer，computer 是不是的构造函数？
然后它的话点 prototype，它就访问到了什么？
就访问到了它们的原型对象在它的原型对象上面，挂一个 show price 等于一个 function，看到没有？
然后接着把这句话拿过来然后像这边我是不是就不需要了？
看到没有？ ，这边写一下，将方法挂在圆形对象上面那这样这边下面分析，运行一下，看能不能调用到这个 show price 这个方法。 走，可不可以？ 是完全没问题？
完全没问题那你现在就知道了。 这边在写构造函数的时候。 方法要干嘛？ 方法要挂在原型对象上面。
那我怎么拿到它的原型对象？ ，通过这个构造函数点 prototype。 ，这里是不是就又出现了一个东西？ ，一个新的东西叫做 prototype。
刚才那个叫什么？ 刚才那个叫做 proto，看到没有那接下来这边的话就有一张图，下面分析，就这边啊有一个非常有意思的现象，书写这个 computer 构造函数的时候，这个实例方法的时候。 是写在这个 computer prototype 上面的。 那这个东西是什么？
这个东西其实就是 computer 实例对象的原型对象。 说起来有点绕，我再念一遍，它就是 computer 实例对象。 Computer 是不是的构造函数？ 它是不是用来构造对象的？
那它的实例对象，那对于这个例子来讲，实例对象就是谁？ 是不是就是 Apple 和这个华为？ 那它是它的这个实例对象的原型对象。 看到没有那要搞清楚这个，我这边画了一个图，下面分析。
比如你这边的话，有一个这个构造函数，比如刚才那个 computer，computer 是不是就是构造函数？ 它的话有一个 prototype 属性，通过 prototype 它就指向了什么？ 指向了一个对象，看到没有？ 指向一个对象，这个对象就是它，就是什么？
就是它实例化出来的对象。 比如我通过 new new 的话，是不是会创建一个实例对象？ 实例化出来对象的原型对象，看到没有？ 那这边可以来证实一下，怎么证实？
你说你这个东西，通过 prototype 是不是指向原型对象？
然后我的实例对象，刚才讲了，通过这个下划线下划线 proto 是不是也可以访问到这个原型对象？
那理论上这个实例对象的下划线下划线 proto 就应该和这个构造函数的这个 prototype 应该是相等的。 那下面分析是不是？ 那这边的话， log 一下。 ，log log什么？
Apple Apple是不是你的实例对象？ 它的话下划线这个 portal，这访问到它的这个原型对象，那就应该全等于 computer 点什么？ prototype下面分析是不是 true，走，是不是 true？ 肯定是 true ，说明这个关系图是什么？
是没有问题的。
然后接下来这边还有一个属性
这个是 constructor。 就这边的话，这个原型对象，原型对象它会有个属性叫做 constructor。 constructor 就会指向什么？ 指向这个构造函数，所以说这边的话，在打印这个实例对象的 constructor 的时候，看到这个实例对象直接打印的就是谁？
直接打印的就是它。 但其实的话，它是怎么来的？ 它其实是它上面没有 constructor，然后它会去干？ 它是不是会从它的这个原型对象上面去找？
原型对象上面是不是有 constructor？ 那最终原型对象的 constructor 指向这个构造函数。 比如说这边，然后这边 log log 这个 apple 点这个 constructor ，它本身这个对象上面是没有 constructor 的。
然后它怎么办？
它就去它的原型对象上面去找。 原型对象上面是不是有 constructor？ 那最终打印出就是这个构造函数下面分析是不是，是OK了？ 你这边你甚至可以这个样子，等等，computer，然后走，是不是true？
看到没有？ 所以这边的话就一定要把这张图消化。 这个是一个非常重要的三角关系，非常重要的三三角关系。 一般的话，我也要求学生，你必须要把这个三角关系把它记住。
你这边总结一下？ 来，来总结一下。 JS中每一个对象都有原型对象？
然后可以通过什么？
可以通过下划线、下划线这个 proto 这个属性来访问到。 第一句话没问题吧第二个构造函数的这个 proto type 属性指向一个什么？ 指向一个对象？ 那这个对象是什么？
这个对象是该构造函数实例化出来的对象，那就是它的什么？ 的原型对象是没问题。
然后接下一个圆形对象的 constructor 属性也指向什么？
也指向这个构造函数，就是这个圆形对象的 constructor 属性，指向什么？ 指向这个构造函数。 那这边其实可以再加一句，就是实例对象，实例对象，实例对象，实例对象的这个 constructor 属性。 constructor属性是从什么？
是从它的原型，它的原型对象上面访问到的。 ，再加这么一句话，就的这个实例对象，你在访问这个实例对象的constructor的时候，它本身是不是没有？ 没有，它就会从它的原型对象上面去找。 ，好，然后接下来这边的话来进行一个这个验证，这个是不是就刚才写的代码？
你把这个的话。 把这个再好好看一下！ 一定要把这个三角关系理清楚！ 一会儿的话，会在这个三角关系的基础上再来进行扩展接下来的话，可以干嘛？
可以再来验证一下，验证这个就是内置的构造函数，是不是也是这样的关系？ 比如这边举个例子，比如说来到这边，刚才是不是自定义的构造函数？ 那这边的话，来一个，比如哇一个。 arr，一个arr，你看是不是就是一个简单的空数组？
那这个的话，知道数组的话，它还有一种方式是什么？ 是不是 new array？ 那这个 array array 的话，这个就是的这个数组，其实是通过这个 array ，这个构造函数是不是 new 出来的那接下来这边下面分析 log log 这个 array ，这个是它的构造函数？ 那它构造函数是不是应该有一个叫做 prototype 的属性它就应该全等于什么？
arr 点这个 portal下面分析是不是 true。 走，看到没有？ 是不是仍然是 true？ 仍然是 true。
这个的话就是，也就是说内置的构造函数，内置的，内置的构造函数，构造函数。 也有这样的三角关系，OK并且前面说到，就是所有的这个对象，是不是它都应该有自己的这个原型对象？ 对，那包括你这个，包括这个 array，那它是不是也应该有自己的原型对象那接下来这边下面分析 log log 这个 array 点这个下划线 portal ，那这边来打一下。 你看，它这边是不是也有自己的原型对象？
并且它的这个原型对象和什么？ 和的就是这边自定义的，刚才是不是制定了一个这个 computer 这个构造函数？ 它的这个原型对象其实是相等的，看到没有？ 这边走，看到没有？
是不是 true？ 比如说这边再来点其他的，比如说这个的话是 date，是不是有 date 这个构造函数？ ，然后接下来的话这边。 比如说 string ，然后接下来的话，这边 number 这边的话，比如说啊 boolean ，这些构造函数它们的这个原型对象，其实和你的这个自定义的这个构造函数的原型对象是一模一样，也就是说没什么两样，明白吧？
没什么两样。 这边下面分析是不是，走，是全部打印为 true？ 全部打印为 true回到的这个资料这边下面分析。 通过上面的代码，发现什么？
所有的构造函数，无论你是自定义的还是内置的，它们这个原型对象其实都是同一个这个对象？ ，有这么一个关系啊那你这边的话，如果你把刚才的那个三角关系就这儿，就刚刚我说了这张图，这个三角关系很重要的。 你能把这个三角关系搞明白之后，那接下来可以在刚才那张图上面。 继续进行扩展，扩展成什么样子？
扩展成这个样子，扩展成这个样子！ 下面分析看这张图，这张图很有意思刚才的话，这边说到这个构造函数，构造函数它是不是有自己的原型对象？ 那自己的原型对象这边这个 portal，这边是不是访问到这个原型对象？ 就是哪里？
就是刚才这边打印的，就是这个这边 log ，比如说这个啊 computer。 点这个，就这个，那这个的话是不是就是我这个构造函数的原型对象？ 构造函数的这个原型对象，它指向这个位置并且我这边这个原型对象，刚才看，刚才看的是不是这个三角关系？ 这个三角关系，然后接下来的话，这个构造函数的 prototype 指向一个对象，这个对象是它实例化出来对象的原型对象。
那它本身是不是也是对象？ 那它是对象，它也应该有什么？ 它是不是也应该有自己的原型对象？ 那它的原型对象是什么？
它的原型对象就是 object 的 prototype，看到没有那这个对象，这个对象你再往上面去找，就找到什么？ 找到这个空！ 这边可以来验证一下，怎么来验证？ 比如说这边，好，把这儿都注释掉啊那这边来验证。
验证圆形对象的终点是什么？ 是空那这边 log 一下刚才是不是有一个 apple？ OK， apple 点这个 prototype， apple 点 prototype 是它。
然后，这样再来点 prototype，再来点 prototype，点 prototype打印出来，看一下是什么？
你看是不是这个？ Object ，然后接下来它是一个对象，它是个对象，它就是什么？ 它就是 Object，然后 Prototype，然后接下来这边再来点这个 Prototype，是什么？ 是不是就是空了？
那有说，那我这个空，我再 Prototype ？ 你空就没有了。 之前在讲那个基本数据类型的时候，讲过这个空是不是没有属性和方法？ 那你这边再来点 protocol type，它就会报错了？
你这边再来 protocol type，那这边它就会报错了？ ， can't read this ah property this of this null. Okay. ，好，那接下来这边就得出了这么一个这个结论，什么结论？ 就是圆形对象的这个终点是空。 通过这个图，这个图也很形象？
也很形象。 就这句话，就这句话。 在这个 JS 中，每一个对象都有一个原型对象，原型对象上面也有一个自己的原型对象，那一层向上找，最终到达哪里？ 最终是不是到达这个 null，是到达这个空这个位置？
这边的话就是验证一下，这边刚才是不是已经验证过了？ 这个 apple 点 prototype 点 prototype ，m apple 是这个？ 这个实例对象？ 点 prototype，点 prototype，是不是找到它？
然后接下来再来 prototype，是不是就是空？
然后接下来这边这个 prototype，prototype 等价于 object 点 prototype，这个也是 true
比如说这边再来一个这个 prototype，你现在是不是空？ 这里是空，这里是空然后接下来这边稍微少一层，少一层，它就等价于什么？ 它就等价于 object 点。 Prototype.，这边走，看到没有？
是不是true？
然后你这边的话，log object点prototype，然后接下来呃点这个它的原型对象，那这个应该是什么？
这个是不是也应该是空？ ，也应该是空啊这边是这个，好。
然后你这个图，这个图看完之后，那你现在的话可能就有一个疑问，就是这一条线，就这边这条线是不是走通了？
就你这个对象，它的原型对象，它的原型对象，然后加最后找找了空，也就是说整个这一条线走通了。 但是关键这儿，这儿很有意思，这个是不是构造函数它的原型对象，是不是就是这里一个对象？ 那这个对象理论上来讲。 它是不是也应该最终走走，一定是走向哪里了？
是不是走向这个空了？ 也就是这个对象这边，它还对应的有一些东西。 就它的，比如说它的原型对象，是不是就直接指向它了？ 还是说，比如说还要经历两个对象或者三个对象才指向它？
这个对象现在是什么样子的？ ，那下面分析。 那最终的话就要放出这张完整的图了，看到没有？ 放出这张完整的图这张完整的图其实就应该是什么？
其实就应该是这个样子的这个构造函数，构造函数它的就这个构造函数的这个原型对象，原型对象它有没有原型对象？ 有，它的原型对象就指向哪里？ 指向这个，看到没有？ 它的原型对象就指向这个这边可以来验证一下，怎么验证？
很简单，这边的话 log log，比如说这边 computer 是不构造函数？ ，构造函数，然后接下来它有，然后接下来点这个 portal，是不是指向它的这个构造函数的元这个原型对象？ 就目前到达哪里？ 是不是到达这里然后接下来的话再来，再来点这个 portal，点下划线 portal，它就应该指向哪里？
是不是指向这个位置？
然后接下来的话，这边，然后看它是否全等于 object 点 prototype然后加这边走，看到没有？
是不是去？ 是去，去。 OK，这个是没问题的那接下来这边，在这条线是不是也就走通了？ 它有圆形对象，然后加这边继续到达，到达这边。
那接下来这里还有两个东西，一个是 object，一个是 function，这两个是什么东西呢来思考一个问题，你这边。 ，这边的话有一个 object 点这个 prototype，它是一个什么？ 它是不是它是个对象？ 它是一个对象。
那这个对象，比如说打印它的 constructor ，比如来到下面，把这边都注释了吧？ ，这边打印的太多了，把这边都注释掉，把上面也注释掉。 凡是打印的，都把它注释掉，注释，OK那接下来思考一个问题，就是 object object 点这个 prototype 啊是谁？ 是不是就这个对象？
这个对象再往上一层，它的原型对象是不是就是空了？ 再往上一层，再往上一层，再往上一层，也就是说这个下划线下划线 portal。 就是什么？ 就是这个空了。
那现在不打印这个 portal，因为已经知道再往上走就是空了。 那这边打印这个 object 点这个 portal type，这边少一个头，portal type。 那打印什么？ 打印这个 constructor，看到没有？
打印它的这个构造器。
## 回顾一下刚才的那个三角关系，刚才这边
这边的这个三角关系，比如我这个圆形对象，圆形对象它的这个 constructor 就会指向什么？ 是不是指向这个构造函数？ 那构造函数的 prototype 是不是就会指向这个圆形对象？ 那并且这个构造函数实例化出来的这个实例对象的这个 proto 就指向这个圆形对象那接下来打印它的 constructor，下面分析。
这边走，你。 惊讶的发现，这边出现的是什么？ 是 function object？ function object 就是谁？
function object 其实就是它，也就说是 object 的构造函数。 看到没有？ object 的构造函数，那 object 的构造函数，也就是说这个构造函数其实干嘛？ 其实创建了刚才的这个构造函数的原型对象，就实例化，应该说实例化出来了构造函数的。
原型对象，然后它的这个 prototype ，指向一个这个对象？ 这个对象就是这个实例对象的原型对象。 你看这边是不是又形成了一个三角关系？ 你仔细看，和这边的三角关系是不是一样的？
这边这个三角关系，以及这边这个三角关系是不是一模一样？ ？ 也就是说，这个构造函数的这个原型对象，这个原型对象是由什么？ 是由它 new 出来的。
它拗出来的，然后接下来的话，这个构造函数 object 的这个好，然后现在它有一个这个 prototype 属性，是不是指向一个原型对象？ 指向一个对象，这个对象就是谁？ 就是它拗出来的这个对象的原型对象，从而这边的话又形成了一个三角关系，又形成了一个三角关系，这个的话你是可以去验证的，可以去验证的。 怎么来验证一下？
比如这边的话。 ，object 点 constructor 刚才是不是打印出它了？ 打印出它了之后，然后接下来的话，我想想这边怎么来进行一个验证。
然后这边通过这个构造函数的这个 portal 是不可以访问到它？
访问到它，然后想想这里，这里的话我也不能 new 它？ 因为 new 它的话，它就是一个新的对象。 但是这边的话有条线，看到没有？ 有条线，这条线的话，就是它的这个，就是这个它的原型对象也是它，也是它。
有可能会觉得有点奇怪，你这边的话就是这个对象明明是通过它是不是拗出来的，为什么它原型对象也是它？ ，其实到这一块儿，到这一块儿的话，它有些就是一些比较特别的这个特性了。 比如你看这边这个方形，方形，你看它的这个 portal 和这个 prototype 是不是都是指向这个构造函数原型对象的？ ，所以也就是说这一块其实是比较特殊的。
那这边还是简单来验证一下。 比如说这边，这个把它注释掉。 这边 log 一下，log 一下。 比如说 computer，computer 点这个 portal type，这个 portal，portal，然后到哪里？
portal 是不是到这里？ 到这里的话，然后它就应该是等价于。 它就应该等等价于 object 点这个 prototype 点这个 constructor 到哪里了？ 是不是到这儿了？
然后接下来再通过 portal 指回来，再通过 portal ，这边再点下划线 portal，那这边就应该返回是什么？ 返回的是 true 。 这边可以看一下，看到没有？ 是不是 true？
也就是说你这边的话，你只要把这张图。 把这张图这个看懂了，随便他怎么考，随便他怎么考，你这边随便怎么改，我这边的话，反正最终的话就是这个整个圆形链的这个图其实就是这个样子的，看到没有？ 除了这个部分，这个部分稍微要特殊一些，但是这边的话其实都是可能可以找到规律的。 这种的话就是你，这个坡头不停的找，最终找到什么？
是不是找到这个空？ 最终找到这个空我下面的话有这么一些验证，下面分析。 比如这边 computer 点 portal，computer 是它？
然后它的这个 portal，它的 portal 是不是来到这儿？
然后接下来再来一个 portal，是不是来到这儿？
然后再来一个 portal，是不是 con然后加这个 computer，computer，然后接下来 portal，portal 的 constructor，注意 constructor 指向这个方形了，方形这个构造函数
然后接下来再点这个 portal，是不是又指回来了？
又指回来了，指回来了，接下来它就等价于 computer 点 photo ，它最终返回的也是 true，看到没有？ 就随便它这儿随便这儿怎么考？ 你根据这张图去找，一定没有问题的。
然后 computer 点 photo 点 photo，下面分析 computer photo photo 是不是 object 点 constructor constructor 是不是它？
它然后接下来点 photo 是不是又指回来了？ 全等于 computer 点 photo 是不是又指回来了？ 所以最终也是 true。 ，这边可以看一下，把这三个看一下，把这个注释掉，然后加这边走，是不是也是去？
第一个第一个是这个空，看到没有？ 所以最终的话，圆形链的这个图，其实就是长这个样子的。 这个部分的话稍微特殊一些，但是它一般考的话也不会考你，比如我这边这个方形，然后接下来这个坡头它指向哪里？ 要不然也不会考，即使他考也不怕？
你根据我这张图，然后这样你一步去找就可以了啊这是关于这个原型和原型链那这样回头再来看这个面试题就很简单了。 所以说你对 JavaScript 中原型和原型链的理解，那你首先解释什么是原型？ 那每一个对象是不是都有自己的原型对象？ 那怎么找到原型对象？
通过这个下划线，下划线 portal，是不是找到这个原型对象然后像每个构造函数有这个 prototype 属性，该属性指向实例对象的，是不是原型对象原型对象里的这个 constructor 指向这个构造函数本身，其实就是什么？ 是不是就是这张图？ 把这个三角关系，这个三角关系是一定要掌握的，明白吧然后像每一个对象都有自己的原型对象，而原型对象本身也有自己的原型对象，从而形成什么？ 是不是形成这个原型链？
那比如说我在我的这个对象，在我的这个实例对象上面，我找一个属性没找到，它就会去哪里去找？ 是去这个原型对象上面去找。 原型对象上面没找到，就会再去找原型对象的原型对象？ ，好，对一个构造函数实例化之后，实例化之后，然后接着这边是不是会生成一个实例对象？
它的原型链指向什么？ ，原型链。 那你这边？ 就是它的首先这边它会有一个这个原型对象？
有个原型对象，原型对象，然后接下来的话，这个原型对象，这个 constructor 指向这个构造函数，构造函数的 prototype 指向这个原型对象，那原型对象再找这个原型对象，它就是 object 点 prototype，再找原型对象是不是就是空？ 啊这就是整个这个原型和原型链，非常重要的一个知识点。 这边也差不多花了接近一个小时来讲。 就这个部分一定要过关，特别是这个三角关系！
我一般要求学生就是这个三角关系，你一定要看懂。
然后还需要知道什么？
还需要知道圆形对象一直往上面找，一直往上面找，最终找到什么？ 找到空。 就这两个知识点你一定要搞清楚，？ ，当然完整的你这边就是也可以去看一下这个完整的，完整的话就是这个样子的啊这是关于这个圆形和圆形链本篇就先到这里！
下来把这儿看一下！ 拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/06. 原型和原型链/原型和原型链.js`**

```javascript
// var person = {
//     arms : 2,
//     legs : 2
// }
// Object.create 方法第一个参数是原型对象
// Object.create 方法接收第二个参数：对象
// 该对象里面可以设置多个键值对
// 每个键就是新对象的属性，所对应的值是一个属性描述符
// var zhangsan = Object.create(person,{
//     name : {
//         value : "zhangsan",
//         enumerable : true
//     },
//     age : {
//         value : 18,
//         enumerable : true  
//     }
// });
// person 实际上就是 zhangsan 这个对象的原型对象
// console.log(zhangsan);
// console.log(zhangsan.arms);
// console.log(zhangsan.legs);

// console.log(zhangsan.__proto__ === person);

// var zhangxiaosan = Object.create(zhangsan, {
//     name : {
//         value : "zhangxiaosan",
//         enumerable : true
//     },
//     born : {
//         value : "beijing",
//         enumerable: true
//     }
// })
// console.log(zhangxiaosan.name); // zhangxiaosan
// console.log(zhangxiaosan.arms); // 2
// console.log(zhangxiaosan.gender); // undefined

// 总结，当查找一个对象的属性的时候，如果该对象上面没有这个属性，
// 则会去该对象上面的原型对象上面进行查找

// console.log(zhangxiaosan.__proto__ === zhangsan);
// console.log(zhangxiaosan.__proto__.__proto__ === person);

// 之后，随着 js 语言的发展，我们还是希望 js 能够像标准的面向对象语言一样
// 通过类来批量的生产对象
// 早期 js 通过构造函数来模拟其他语言里面的类

function Computer(name, price){
    this.name = name;
    this.price = price;
}
// 将方法挂在原型对象上面
Computer.prototype.showPrice = function(){
    console.log(`${this.name}的电脑价格为${this.price}`);
}
var apple = new Computer("苹果", 15000);
// console.log(apple);
apple.showPrice();

var huawei = new Computer("华为", 12000);
// console.log(huawei);
huawei.showPrice();

// 虽然上面的方式模拟出了其他语言中面向对象的语言创建对象的方式
// 但是在 js 底层还是基于原型来创建的对象

// 比如我们的对象除了有属性，一般还有方法
// 方法一般会选择挂到原型对象上面

// console.log(apple.__proto__ === Computer.prototype);
// console.log(apple.constructor === Computer);

// 内置的构造函数也有这样的三角关系
// var arr = [];
// console.log(Array.prototype === arr.__proto__);
// console.log(Array.__proto__ === Computer.__proto__);
// console.log(Date.__proto__ === Computer.__proto__);
// console.log(String.__proto__ === Computer.__proto__);
// console.log(Number.__proto__ === Computer.__proto__);
// console.log(Boolean.__proto__ === Computer.__proto__);
// console.log(Computer.__proto__);

// 验证原型对象的终点是 null
// console.log(apple.__proto__.__proto__.__proto__); // null
// console.log(apple.__proto__.__proto__ === Object.prototype);
// console.log(Object.prototype.__proto__); // null

// console.log(Computer.__proto__.__proto__ === Object.prototype); // true

// Object.prototype 再往上一层（__proto__）就是 null
// console.log(Object.prototype.constructor);

// console.log(Computer.__proto__ === Object.prototype.constructor.__proto__);

console.log(Computer.__proto__.__proto__.__proto__); // null
console.log(Computer.__proto__.constructor.__proto__ === Computer.__proto__); // true
console.log(Computer.__proto__.__proto__.constructor.__proto__ === Computer.__proto__);
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/17. Class和普通构造器的区别/class 和构造函数区别.js`**

```javascript
// // 电脑类
// // 通过 ES6 的 class 语法来创建一个类
// class Computer1{
//     // 构造器
//     constructor(name, price){
//         // 实例属性
//         this.name = name;
//         this.price = price;
//     }
//     // 实例方法
//     showPrice(){
//         console.log(`这台${this.name}电脑的价格为${this.price}元。`);
//     }
//     // 静态方法
//     static staticFunc(){
//         console.log("这是 Computer1 类的静态方法");
//     }
// }
// // var apple = new Computer("苹果", 15000);
// // console.log(apple.name); // 苹果
// // console.log(apple.price); // 15000
// // apple.showPrice();
// // Computer.staticFunc();


// // 使用 ES5 的构造函数的方法来创建
// function Computer2(name, price){
//     this.name = name;
//     this.price = price;
// }
// Computer2.prototype.showPrice = function(){
//     console.log(`这台${this.name}电脑的价格为${this.price}元。`);
// }
// Computer2.staticFunc = function(){
//     console.log("这是 Computer2 类的静态方法");
// }



// var apple = new Computer1("苹果", 15000);
// // new apple.showPrice()

// var huawei = new Computer2("华为", 12000);
// console.log(new huawei.showPrice());


"use strict";
// 核对 class 类的调用方法，如果是以普通函数的形式调用的，就会抛出错误
function _classCallCheck(instance, Constructor) {
    if (!(instance instanceof Constructor)) {
        throw new TypeError("Cannot call a class as a function");
    }
}

// 对原型和静态方法做特殊处理，设置其特性
function _defineProperties(target, props) {

    // console.log("target:::",target);
    // console.log("props:::",props);
    // target::: {}
    // props::: [ { key: 'showSth', value: [Function: showSth] } ]
    // target::: [Function: Computer]
    // props::: [ { key: 'comStruct', value: [Function: comStruct] } ]

    // 遍历原型方法和静态方法
    for (var i = 0; i < props.length; i++) {
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor)
            descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}

// 调用前面的函数，对原型方法和静态方法进行特性设置
function _createClass(Constructor, protoProps, staticProps) {

    console.log("Constructor:::",Constructor);
    console.log("protoProps:::",protoProps);
    console.log("staticProps:::",staticProps);
    // Constructor::: [Function: Computer]
    // protoProps::: [ { key: 'showSth', value: [Function: showSth] } ]
    // staticProps::: [ { key: 'comStruct', value: [Function: comStruct] } ]

    if (protoProps)
        _defineProperties(Constructor.prototype, protoProps);
    if (staticProps)
        _defineProperties(Constructor, staticProps);
    return Constructor;
}

var Computer = /*#__PURE__*/function () {
    // 构造器
    function Computer(name, price) {
        // 1. 核对你是如何进行调用的
        _classCallCheck(this, Computer);

        this.name = name;
        this.price = price;
    } 


    _createClass(Computer, [{
        key: "showSth",
        value: function showSth() {
            console.log("\u8FD9\u662F\u4E00\u53F0".concat(this.name, "\u7535\u8111"));
        } // 原型方法

    }], [{
        key: "comStruct",
        value: function comStruct() {
            console.log("电脑由显示器，主机，键鼠组成");
        } // 静态方法
    }]);

    return Computer;
}();


var apple = new Computer("苹果",15000);
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/22. 深浅拷贝/深浅拷贝.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
</head>

<body>
    <script src="https://cdn.bootcdn.net/ajax/libs/jquery/3.6.0/jquery.min.js"></script>
    <script>
        //  浅拷贝
        // 1. 直接赋值
        //    var stu = {
        //        name : "xiejie"
        //    }
        //    var stu2 = stu;
        //    stu2.name = "zhangsan";
        //    console.log(stu.name);

        // 2. Object.assign 方法
        // Object.assign 方法的基本使用
        // var obj = Object.assign({name:"xiejie", age : 20},{age : 18, gender : "female"},{gender: "male"})
        // console.log(obj);

        // 使用 Object.assign 方法实现对象的拷贝
        // var stu = {
        //     name : "xiejie",
        //     age : 18
        // }
        // var stu2 = Object.assign({}, stu);
        // console.log(stu2);

        // 使用 Object.assign 方法是一个浅拷贝
        // const stu = {
        //     name: 'xiejie',
        //     age: 18,
        //     stuInfo: {
        //         No: 1,
        //         score: 100
        //     }
        // }
        // var stu2 = Object.assign({}, stu);
        // stu2.name = "zhangsan";
        // stu2.stuInfo.No = 2;
        // console.log(stu);
        // console.log(stu2);

        // 3. ES6 的扩展运算符
        // var arr = [1, 2, 3];
        // var arr2 = [3, 4, 5 ,6, ...arr];
        // console.log(arr2);

        // 使用扩展运算符也可以实现对象的拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18
        // }
        // var stu2 = { ...stu };
        // stu2.name = "zhangsan";
        // console.log(stu);
        // console.log(stu2);

        // 但是使用扩展运算符实际上也是浅拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo : {
        //         No : 1
        //     }
        // }
        // var stu2 = { ...stu };
        // stu2.name = "zhangsan";
        // stu2.stuInfo.No = 2;
        // console.log(stu);
        // console.log(stu2);

        // 4. 使用数组的 slice 和 concat 方法来快速的复制一份数组
        // var arr = [1,2,3];
        // var arr2 = arr.slice();
        // var arr3 = arr.concat();
        // arr2[0] = 100;
        // arr3[0] = 1000;
        // console.log(arr);
        // console.log(arr2);
        // console.log(arr3);

        // 但是这两个方法也是浅拷贝
        // var arr = [1,2,3,{name : "xiejie",age : 18}];
        // var arr2 = arr.slice();
        // var arr3 = arr.concat();
        // arr2[3].name = "zhangsan";
        // arr3[3].age = 28;
        // console.log(arr);
        // console.log(arr2);
        // console.log(arr3);

        // 5. jQuery 中有一个叫做 $.extend 的方法，可以实现深浅拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     }
        // }
        // var cloneObj = {};
        // 该方法接收 3 个参数：1. 布尔值（true 代表深拷贝，false 代表浅拷贝，不传默认就是浅拷贝）
        // 2. 目标对象
        // 3. 被拷贝的对象
        // $.extend(cloneObj, stu);
        // cloneObj.stuInfo.No = 100;
        // console.log(stu);
        // console.log(cloneObj);


        // 深拷贝


        // 1. JSON.parse(JSON.stringify)
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     }
        // }
        // var stu2 = JSON.parse(JSON.stringify(stu));
        // stu.stuInfo.No = 1000;
        // console.log(stu);
        // console.log(stu2);

        // 但是这种方式有缺陷，JSON.parse 本意上是用来处理 JSON 数据的
        // JSON 数据是不允许有函数的

        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     },
        //     sayHello(){
        //         console.log("Hello");
        //     }
        // }
        // var stu2 = JSON.parse(JSON.stringify(stu));
        // stu.stuInfo.No = 1000;
        // console.log(stu);
        // console.log(stu2);

        // 2. 使用 jQuery 中的 $extend 来拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     },
        //     sayHello() {
        //         console.log("Hello");
        //     }
        // }
        // var cloneObj = {};
        // 该方法接收 3 个参数：1. 布尔值（true 代表深拷贝，false 代表浅拷贝，不传默认就是浅拷贝）
        // 2. 目标对象
        // 3. 被拷贝的对象
        // $.extend(true, cloneObj, stu);
        // cloneObj.stuInfo.No = 100;
        // console.log(stu);
        // console.log(cloneObj);

        // 3. 如果是使用原生 js，那么要实现对象的深拷贝就只有老老实实的写递归了

        var stu = {
            name: "xiejie",
            age: 18,
            stuInfo: {
                No: 1
            },
            sayHello() {
                console.log("Hello");
            }
        }

        /*
         * target : 要克隆的对象
         * [{},{}....]
         */
        function deepClone(target) {
            var result; // 最终克隆的新的对象
            if (typeof target === "object") {
                // 如果进入到 if，那么就需要各种判断
                if (Array.isArray(target)) {
                    result = [];
                    for (var i in target) {
                        result.push(deepClone(target[i]));
                    }
                } else if (target === null) {
                    result = null;
                } else if (target.constructor === RegExp || target.constructor === Date) {
                    result = target;
                } else {
                    // 进入此分支，说明是一个对象
                    result = {};
                    for (var i in target) {
                        result[i] = deepClone(target[i]);
                    }
                }
            } else {
                // 进入此分支，说明当前的 target 是诸如 number、boolean、string 之类的类型
                result = target;
            }
            return result;
        }


        var stu2 = deepClone(stu);
        stu2.stuInfo.No = 1000;
        console.log(stu);
        console.log(stu2);


        var arr = [1, 2, 3, { name: "xiejie", age: 18 }];
        var arr2 = deepClone(arr);
        arr2[3].name = "zhangsan";
        console.log(arr);
        console.log(arr2);
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/16. 属性描述符/属性描述符.js`**

```javascript
// var obj = {};
// obj.name = "xiejie";
// obj.age = 18;
// obj.age = "aaaaa";


// console.log(obj.name);


// var obj = {};
// obj.x = 100;

// 接下来我们通过属性描述符的形式来添加属性
// 属性描述符是一个对象，作为第三个参数传入
// Object.defineProperty(obj, 'x', {
//     value : 100,
//     writable : false
// })
// console.log(obj.x);
// obj.x = 200;
// console.log(obj.x);

// 获取某一个对象的属性的属性描述符
// console.log(Object.getOwnPropertyDescriptor(obj, 'x'));

// var obj = Object.defineProperty({}, 'x', {
//     value : 100,
//     configurable: true  // 禁止配置
// });
// obj.x = 5;  //试图修改其值
// console.log(obj.x);  //修改失败，返回undefined
// delete obj.x;
// console.log(obj.x);

// // 包括如果想要重新定义属性描述符也是不可以的
// Object.defineProperty(obj,'x',{
//     value : 10
// })

// getter 和 setter 示例

// var obj = Object.create(Object.prototype, {
//     // 私有属性，不对外
//     _x: {  //数据属性
//         value: 1,  //初始值
//         writable: true
//     },
//     // 对外的，外部可以访问和修改
//     x: {  //访问器属性
//         // 通过 getter 和 setter 访问器来访问和设置属性值，可以做一些限制。
//         get: function () {  //getter
//             return this._x;  //返回_x属性值
//         },
//         set: function (value) {  //setter
//             if (typeof value != "number") {
//                 throw new Error('请输入数字');
//             }
//             this._x = value;  //赋值
//         }
//     }
// });
console.log(obj.x);  // 1
// obj.x = 100;
// console.log(obj.x); // 100

// obj.x = "2";  //抛出异常

// var obj = {
//     _x: 1,  // 定义 _x 属性
//     get x() { 
//         return this._x 
//     },  //定义 x 属性的 getter
//     set x(value) {  //定义 x 属性的 setter
//         if (typeof value != "number") {
//             throw new Error('请输入数字');
//         }
this._x = value;  // 赋值
//     }
// };
// console.log(obj.x);  //1
// obj.x = 2;
// console.log(obj.x);  //2


// var obj = {};
// obj.name = "xiejie";
// obj.age = 18;

// // console.log(Object.getOwnPropertyNames(obj));

// console.log(obj.propertyIsEnumerable('name'));

// var obj = Object.create(Object.prototype, {
//     _x: {  //数据属性
//         value: 1,  //初始值
//         writable: true
//     },
//     x: {  //访问器属性
//         configurable: true,  //允许修改配置
//         get: function () {  //getter
//             return this._x;  //返回_x属性值
//         },
//         set: function (value) {
//             if (typeof value != "number") {
//                 throw new Error('请输入数字');
//             }
//             this._x = value;  //赋值
//         }
//     }
// });
// var des = Object.getOwnPropertyDescriptor(obj, "x");  //获取属性x的属性描述符
// console.log(des);
// des.set = function (value) {
//     //修改属性x的属性描述符set函数
//     //允许非数值型的数字，也可以进行赋值
//     if (typeof value != "number" && isNaN(value * 1)) {
//         throw new Error('请输入数字');
//     }
//     this._x = value;
// }
// obj = Object.defineProperty(obj, "x", des);
// console.log(obj.x);  //1
// obj.x = "2";  //把一个给数值型数字赋值给属性x
// console.log(obj.x);  //2


function extend(toObj, fromObj) {  //扩展对象
    for (var property in fromObj) {  //遍历对象属性
        if (!fromObj.hasOwnProperty(property)) continue;  //过滤掉继承属性
        Object.defineProperty(  //复制完整的属性信息
            toObj,  //目标对象
            property,  //私有属性
            Object.getOwnPropertyDescriptor(fromObj, property)  //获取属性描述符
        );
    }
    return toObj;  //返回目标对象
}

var obj = {
    name : "xiejie",
    age : 18
}

var obj2 = {};
Object.defineProperty(obj2,'x',{
    value : 100,
    writable : false,
    enumerable : true
})

extend(obj,obj2);
console.log(obj);
obj.x = 200;
console.log(obj.x);
```

**`资料-保存自资料资料.pdf/js收官所需资料/2-javascript必会常用知识点/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            border: 1px solid black;
            width: 200px;
            height: 100px;;
        } */

        body {
            height: 3000px;
        }

        #wrapper {
            position: absolute;
            top: 1500px;
        }
    </style>
</head>
<body>
    <!-- <p>
        <label for="demo">username:</label>
        <input type="text" id='demo'>
    </p>

    <input type="text" value='ccc' id='demo2'>
    <input type="checkbox" checked='checked' id='demo3'>

    <div id='wrapper'></div> -->



    <div class="wrapper" id='ow'>
        <p class='    demo   active   box    '>
            <span class='   active   '></span>
            <span class='demo  box'></span>
        </p>
        <p class='demo'>
            <span class='   demo    active'></span>
        </p>
    </div>
    <script>

  



        //一. 要说 DOCTYPE 渲染模式，其和最后页面被展示的效果有关系，那我们深入浅出一下吧

        // 浏览器请求页面大致经历了哪些过程
        // 1. 发送url，DNS查询，请求IP地址
        // 2. TCP三次握手
        // 3. 服务器响应内容
        // 4. 按照成哥讲的js时间线理解js解析执行的过程就好
        // 5. 渲染页面： DOM树 CSSDOM树，生成RENDER树，布局，渲染
        // 6. TCP四次挥手


        // 这一过程有很多部分参与，说一下浏览器的组成，和组成部分的功能。
        // 这里着重说一下渲染页面这部分，有渲染引擎主要参与
        // 细化一下来说其渲染的过程：.... 


        // 在布局这块 是由不同渲染模式来定义不同的规则的
        // 拿一个举例子  IE6怪异模式盒子模型 和 标准模式盒子模型    IE6怪异模式和标准模式的margin: 100 auto 0;
        // 总结一下: 渲染的最后效果，由于采取模式的不同而产生了不同的效果
        // 我们能大概了解了渲染模式是什么意思有什么样的作用。



        // IE6怪异模式其实现在主流浏览器都已经不然兼容了（不去迎合了，被废弃掉了）但我们可以见到了解一下历史以及上述的过程吗。

        // 为什么要有怪异模式和标准模式的区别-》向前兼容

        // 如何控制显示页面的浏览器采取什么样的模式来渲染  DOCTYPE




        // 二.

        // Label 标签

        // var oLabel = document.getElementsByTagName('label')[0];
        // oLabel.onclick = function () {
        //     console.log(this);
        // }
        // var oInput = document.getElementById('demo');
        // oInput.onclick = function () {
        //     console.log(this);
        // }
    

        // 属性特性
        // 特性天生就可以具有的如 id type class value checked  有映射关系 js对象->html标签
        // 属性包含特性  非特性的属性 data cst log times等等    无映射关系 js对象->html标签
        // setAttribute getAttribute 是属性就能赋值
        // jq源码  attr prop底层原理就是这个





        // 图片预加载 有充裕的能力时可以这么做
        // 加载图片一点点出现，用户体验比较差

        // var oImage = new Image();
        // oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        // oImage.onload = function () {
        //     document.body.appendChild(this);
        // }

        // 图片懒加载
        // BOM中说了

        // 淘宝 图片预加载+懒加载

        // HTMLDivElement.prototype.checkSelf = function () {
        //     if (!this.lock) {
        //         if(this.offsetTop < window.innerHeight + window.pageYOffset) {
        //             console.log('start')
        //             this.lock = true;
        //             var iSpeed = 0.01;
        //             // var self = this;
        //             setTimeout(function () {
        //                 var oImage = new Image();
        //                 oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        //                 oImage.onload = function () {
        //                     wrapper.appendChild(this);
        //                 }
        //             }, 1500);

        //         }
        //     }

        // }

        // window.onscroll = function () {
        //     wrapper.checkSelf();
        // }


        // Math.random() [0, 1)

        //  12-36     36-12=24   24 * Math.random() -> [0, 24)  再加 12    12 + 24 * Math.random() -> [12, 36)

        // var n = Math.random() * 100;
        // if (n <= 1) {
        //     console.log('one')
        // }else if (n <= 10) {
        //     console.log('two');
        // }else if (n < 50) {
        //     console.log('three');
        // }else {
        //     console.log('thank you')
        // }



        // 文档碎片
        // docuemnt.createDocumentFragment();
        
        // 集中操作减少布局计算（重排）和绘制次数（重绘）
        // 理想很丰满显示很骨干
        // 其实可以采用字符串拼接的方式
        // 操作DOM成本高，所以可以采用虚拟DOM来搞定
        // 虚拟DOM简单原理


        // 断点调试


        // 封装className 
        // document.getElementsByClassName()
        document.getElementsByClassName = undefined;
        Element.prototype.getElementsByClassName = Document.prototype.getElementsByClassName = document.getElementsByClassName || function (_className) {
            // this DOM
            // 如果 children不兼容的话这里也要通过childNodes来做一下兼容
            var allDomArray = [].slice.call(document.getElementsByTagName('*'), 0);
            var newDomArray = [];
            function trimClassName (dom) {
                var reg = /\s+/g;
                // 把所有的空格变成一个先
                var newClassStr = dom.className.replace(reg, ' ');
                return newClassStr;
            }

            allDomArray.forEach(function (ele, index) {
                var newClassStr = trimClassName(ele).trim();
                var classNameArray = newClassStr.split(' ');
                classNameArray.forEach(function (className, index) {
                    if (className == _className) {
                        newDomArray.push(ele);
                    }
                })
            });
            return newDomArray;
        }




    





    </script>

</body>
</html>
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 原型和原型链.md
- 更多知识.md
- 原型和原型链.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[运算符](/2026/12/05/duiyi/1689-interview-m03-005/) ｜ 下一篇：[执行栈和执行上下文](/2026/12/05/duiyi/1691-interview-m03-007/) ➡️ ｜ 返回模块 ｜ 所属合集
