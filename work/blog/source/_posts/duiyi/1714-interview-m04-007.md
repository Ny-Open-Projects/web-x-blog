---
disableNunjucks: true
title: "手写 Promise（二）：构造器、executor 与状态不可逆的实现"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise（二）：构造器、executor 与状态不可逆的实现

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 34 分钟

手写 Promise 的第一段可运行代码，只做一件事：把 new 出来的对象变成一个状态机。它接收任务执行器并同步执行，给执行器注入 resolve 与 reject 两个函数，用统一的入口修改状态和数据，保证第一次决议生效，并把执行器抛出的异常转成 rejected。本篇逐行拆解这段实现，重点讲清楚为什么方法要带下划线、为什么要 bind、状态不可逆的判断放在哪里，以及怎么写出让面试官眼前一亮的组织方式。

## 你将学到

- 这一节的实现边界：只写构造器和状态变化，暂时不碰 then 与链式调用
- 状态为什么定义成模块顶部的三个常量，字符串散落会带来什么维护问题
- 构造器里 state 与 value 两个内部字段各自保存什么，初始值为何这样定
- executor 为什么必须同步立即执行，resolve 与 reject 怎么作为函数参数注入
- 下划线命名的私有约定，以及 bind(this) 在 class 严格模式下的必要性
- _changeState 统一入口如何同时完成状态判断、状态赋值和数据赋值
- try catch 包住 executor 的时机，以及执行器抛错后状态如何变成 rejected

## 一、这一节写什么，不写什么

先把范围框死，避免写着写着跑偏。这一节只实现一个空壳但正确的状态机：new MyPromise 时同步执行传入的函数，函数拿到两个回调，调用其中一个后实例状态从等待中变成成功或失败，同时保存对应的数据；之后再调用另一个回调，状态不再改变。执行过程中如果函数抛错，状态自动变成失败，错误对象作为失败原因。

这一节不实现 then，不做回调队列，不处理链式调用，也不吸收 thenable。这些是后面几节的内容。为什么可以分开写，因为状态机是独立的一层：then 的所有行为都建立在「状态是什么、数据是什么」之上，先把这层做对，后面才不会在错误的地基上盖楼。

面试现场同样可以这么分割。先写这一节的代码，能演示同步执行、状态不可逆和异常兜底，就已经是一段完整的交付物；再继续补 then，逻辑是增量叠加，不用推倒前面写的东西。

## 二、状态常量：把字符串收拢到一处

状态用字符串表示是最直接的选择，但字符串不能直接散落在代码各处。源稿特意提醒，Promise 的状态名在历史上改过一次，早先有人用 resolved，后来规范统一成 fulfilled。如果每个判断和赋值都写字符串字面量，改名时漏掉一处，就会出现永远走不到的分支，而且很难发现。

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";
```

三行常量放在文件顶部，全局可读。后面所有判断和赋值只引用常量，不写裸字符串。想验证某个状态，写 state 等于 FULFILLED，编辑器能帮你找到全部引用；想改名字，只改常量定义这一行。这个习惯和写业务代码里把魔法数字提成常量是一样的道理，区别只是这里的值是字符串。

常量用全大写是约定，表示运行时不该修改。JavaScript 的 const 只保证绑定不可重新赋值，字符串本身没有可变性，所以这一层足够。变量名选 FULFILLED 而不是 RESOLVED，是为了和规范术语保持一致，面试沟通时不会引起歧义。

## 三、构造器骨架：state 与 value 两个内部字段

一个 promise 实例需要保存两样东西：当前状态和关联数据。状态取三个常量之一，初始为 PENDING；关联数据初始为 undefined，等决议时再写入。字段名前面加下划线，表示内部使用，外部代码不要直接读写。

```js
class MyPromise {
  constructor() {
    this._state = PENDING;
    this._value = undefined;
  }
}
```

这里的 PENDING 来自上一节定义的常量，完整文件里常量在 class 之前。如果单独把这段代码复制到控制台运行，要先定义常量，否则会报未定义。

为什么 value 不拆成 _value 和 _reason 两个字段。因为任意时刻一个 promise 只会有一种数据：成功时是 value，失败时是 reason。共用一个字段能少一个状态，也不会出现两个字段都被赋值却不知道用哪个的尴尬。读取时结合 _state 判断即可，状态是成功就把 _value 当结果，状态是失败就当原因。

初始值要不要给 null。给 undefined 更贴近原生行为，表示还没有数据；给 null 会让「用户真的决议了 null」和「还没决议」两种情况无法区分。后续实现 then 时，回调拿到的值就是 _value，undefined 和 null 是有差别的结果，不该混在一起。

## 四、executor 同步执行与两个参数

构造器的参数是任务执行器，按规范它必须同步执行。写法是在 constructor 里直接调用 executor，并把两个函数作为参数传进去：

```js
const PENDING = "pending";

class PromiseSkeleton {
  constructor(executor) {
    this._state = PENDING;
    this._value = undefined;
    executor(
      (data) => this._succeed(data),
      (reason) => this._fail(reason)
    );
  }

  _succeed(data) {
    this._state = "fulfilled";
    this._value = data;
  }

  _fail(reason) {
    this._state = "rejected";
    this._value = reason;
  }
}

const sample = new PromiseSkeleton((resolve, reject) => {
  resolve("同步完成");
});

console.log(sample._state, sample._value);
```

这段代码能跑，打印 fulfilled 和同步完成。执行器在 new 的那一刻就跑完，resolve 调用也是同步发生，所以构造函数返回时状态已经确定。把它和原生 Promise 对照，行为一致。

这里传给执行器的两个函数是箭头函数，箭头函数捕获外层 this，所以内部调用 _succeed 和 _fail 时 this 指向新实例。源稿采用的是另一个方案：把定义在原型上的方法用 bind(this) 之后传进去。两种方案都能解决 this 指向问题，后面章节会按源稿写法继续，这里先理解为什么必须处理 this。

执行器参数名习惯叫 resolve 和 reject，它们只是形参，叫什么都可以，但语义上分别对应「完成任务」和「标记失败」。执行器可以选择只调用其中一个，也可以都不调用，这时实例永远停在 PENDING 状态，对应原生 Promise 里永远不决议的情况。

## 五、私有方法：下划线命名与用户不可见

执行器需要的两个函数不希望用户直接调用。原因有两层：第一，它们是内部状态入口，用户绕过规则直接改状态会破坏状态机的约束；第二，原生 Promise 也没有把改状态的方法暴露成实例方法，用户拿到的只有执行器参数里的那两个函数。

项目里模仿 Vue 等库的做法，把内部方法定义在原型上，名字以下划线开头：

```js
class MyPromise {
  _resolve(data) {}

  _reject(reason) {}
}
```

下划线只是命名约定，JavaScript 没有真正的 private 关键字能阻止外部调用（新版语法有井号私有字段，但手写练习不必用）。它表达的是「这是内部实现，别依赖它」，团队开发中大家都遵守。方法写在原型上而不是构造函数里，每个实例共享同一份函数定义，不浪费内存。

两个方法各带一个参数。resolve 的参数叫 data，表示任务完成时产生的数据；reject 的参数叫 reason，表示任务失败的原因。参数都可以不传，此时值为 undefined。命名上的差别在后面 then 的回调里会体现出来：成功回调收到 data，失败回调收到 reason。

## 六、bind(this)：class 严格模式下的方法调用

直接把原型方法传给执行器会出问题。看这段演示：

```js
class HandlerDemo {
  constructor() {
    this.tag = "实例标签";
    this.run = this.showTag;
  }

  showTag() {
    console.log(this.tag);
  }
}

const demoInstance = new HandlerDemo();
const detached = demoInstance.run;
detached();
```

这段能运行，但 detached 作为普通函数调用时 this 不再是实例。class 内部默认走严格模式，普通函数调用的 this 是 undefined，访问 this.tag 直接报错。手写 Promise 里也是同样的情况：把 this._resolve 取出来当作参数传给 executor，executor 内部调用 resolve 时已经脱离了实例上下文。

解决办法是在传参时绑定 this：

```js
executor(this._resolve.bind(this), this._reject.bind(this));
```

bind 会返回一个新函数，新函数无论怎么调用，内部 this 都指向绑定的实例。这样即使用户把 resolve 保存起来晚点再调用，状态修改仍然落在同一个 promise 上，符合原生行为。源稿里专门强调了这个细节，因为它是面试里很容易被追问的点：为什么不能直接传 this._resolve。

另一种写法是前面示例里用箭头函数在 constructor 内包一层，箭头函数天然捕获定义时的 this，效果等价。两种写法选一种即可，但要在面试中讲清楚原理。bind 方案更贴近源稿，也更好解释「无论怎么调用，this 都是新实例」。

## 七、_changeState：一个入口同时改状态和数据

resolve 和 reject 的本质工作只有一件：把状态改成对应的终态，并把参数保存为数据。两个方法做的事情几乎一样，只有目标状态和参数含义不同，所以抽出一个公共函数：

```js
const FULFILLED = "fulfilled";
const REJECTED = "rejected";
const PENDING = "pending";

class StateChanger {
  constructor() {
    this._state = PENDING;
    this._value = undefined;
  }

  _changeState(newState, value) {
    if (this._state !== PENDING) return;
    this._state = newState;
    this._value = value;
  }

  _resolve(data) {
    this._changeState(FULFILLED, data);
  }

  _reject(reason) {
    this._changeState(REJECTED, reason);
  }
}

const settled = new StateChanger();
settled._resolve(123);
```

把 _changeState 当作唯一写入口，好处是规则只写一遍。现在它里面只有两行赋值，接下来加状态不可逆判断也只改这一处，resolve 和 reject 完全不用动。如果当初把两行赋值分别复制到两个方法里，现在就得改两处，漏一处就出现「resolve 后 reject 还能改状态」的 bug。

参数命名 newState 和 value 是有意为之。newState 表示要改成什么状态，value 表示伴随这个状态的数据，不区分成功还是失败。失败原因也是数据，只是语义不同，用同一个形参名能让函数保持通用。

这个函数目前没有任何异步逻辑，纯同步操作。它没有创建微任务，也没有通知回调，因为这一节还没有 then。后续实现 then 时，_changeState 里会多一步「遍历执行已注册的回调」，但状态判断和赋值的部分保持不变，这正是分层设计的好处。

## 八、状态不可逆：一个判断解决只认第一次

Promise 状态一旦确定就不能再改。代码上只需要在 _changeState 开头加一行判断：当前状态不是 PENDING 就直接返回。

```text
_changeState(newState, value) {
  if (this._state !== PENDING) return;
  this._state = newState;
  this._value = value;
}
```

有了这行判断，下面几种调用的结果都可预期。先 resolve 再 reject，状态保持 fulfilled，数据保留第一次的 value；先 reject 再 resolve，状态保持 rejected，原因保留第一次的 reason；连续调用两次 resolve，第二次被忽略；第一次决议之后执行器再抛错，catch 里调用 _reject 也会被忽略。

为什么不需要额外的布尔标记。因为 _state 本身就能表达是否已经决议，PENDING 就是未决议，其余两个值都是已决议。用一个字段同时承担「当前状态」和「是否已锁定」两种语义，省掉一个容易失同步的变量。

这个判断也是实现 thenable 吸收的基础。前面介绍课讲过，thenable 可能既调用 resolve 又调用 reject，规范靠「第一次生效」解决冲突。这里的实现正是那条规则的最小版本，后面处理 thenable 时可以直接复用 _resolve。

## 九、resolve 与 reject 的参数语义

调用 resolve 时传入的数据，就是后续 then 成功回调收到的值；调用 reject 时传入的原因，就是失败回调收到的值。这一节没有 then，但数据保存的规则现在就要定对。

```js
const PENDING = "pending";

class ValueRecorder {
  constructor() {
    this._state = PENDING;
    this._value = undefined;
  }

  recordSuccess(data) {
    this._state = "fulfilled";
    this._value = data;
  }

  recordFailure(reason) {
    this._state = "rejected";
    this._value = reason;
  }
}

const successCase = new ValueRecorder();
successCase.recordSuccess({ count: 3 });

const failureCase = new ValueRecorder();
failureCase.recordFailure(new Error("网络失败"));
```

数据可以是任意类型：基本类型、对象、数组、Error 实例，甚至 undefined。实现里不做任何加工，原样保存。原生 Promise 也是这个约定，只有 thenable 需要特殊吸收处理，那是后面的内容。

不传参数时 _value 保持 undefined。这和用户主动传 undefined 的结果相同，但语义不同，前者表示没给数据，后者表示给了 undefined 这个结果。在这一节无法区分，也没必要区分，因为 then 的回调同样收到 undefined，行为一致。

失败原因不强制要求是 Error 对象。原生 Promise 允许 reject 任意值，字符串、数字、对象都可以。教学里为了便于排查习惯传 Error，因为带堆栈信息，但实现层不能限制类型，否则会偏离规范。

## 十、try catch 兜底：执行器抛错转 rejected

执行器是用户传进来的函数，里面可能出错。规范规定：构造过程中执行器同步抛出的异常，必须把这个 promise 变成 rejected，异常作为原因，而不是让错误冒出去中断脚本。

```js
try {
  executor(this._resolve.bind(this), this._reject.bind(this));
} catch (error) {
  this._reject(error);
}
```

catch 里调用 _reject，走的是同一条状态写入路径。如果执行器已经先 resolve 再抛错，状态不可逆判断会让这次 reject 失效，最终结果仍然是 resolve 的值。这个行为也符合规范：第一次决议已经完成，后续异常不再改变结果。

源稿里演示过执行器里抛出字符串的情况，写成 throw 加一个字符串字面量，最终状态是 rejected，保存的值是那个字符串。这里写的是 Error 对象，效果一致但更便于调试。字符串抛错在浏览器控制台里没有堆栈，排查困难，实际代码里建议抛 Error。

try catch 只能捕获同步抛出的错误。如果执行器里启动了一个定时器，定时器回调里再抛错，构造器的 catch 早已执行结束，捕获不到。这种异步错误要在回调里手动调用 reject，这也是为什么原生 Promise 的设计里，异步任务必须把 reject 传进回调使用。

还有一种情况是 _resolve 里自己抛错，比如后续实现 then 之后，遍历回调数组时用户回调抛了异常。这类错误属于决议过程的副作用，不该被构造器的 catch 吞掉变成同一个 promise 的失败结果，届时要单独处理。当前实现里 _resolve 只有赋值，没有这种风险。

## 十一、完整实现与逐段解读

把前面所有片段合并，得到这一节的完整代码：

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

class MyPromise {
  constructor(executor) {
    this._state = PENDING;
    this._value = undefined;

    try {
      executor(this._resolve.bind(this), this._reject.bind(this));
    } catch (error) {
      this._reject(error);
    }
  }

  _changeState(newState, value) {
    if (this._state !== PENDING) return;
    this._state = newState;
    this._value = value;
  }

  _resolve(data) {
    this._changeState(FULFILLED, data);
  }

  _reject(reason) {
    this._changeState(REJECTED, reason);
  }
}

export default MyPromise;
```

逐段看。顶部三行是状态常量，给后面的判断和赋值提供统一名字。constructor 里先初始化两个字段，再在 try 中同步调用执行器，并把绑定好 this 的两个方法传进去；如果执行器抛错，catch 调用 _reject。

_changeState 是唯一的状态写入口，先判断是否还是 PENDING，不是就直接返回，是就同时更新状态和数据。_resolve 和 _reject 只是薄薄两层包装，指明目标状态。整个类没有其它写入路径，状态机的约束因此成立。

这份代码没有 then，所以实例暂时不能链式调用，也不具备原生 Promise 的异步语义。但它已经能作为独立模块跑测试，验证构造器同步执行、状态不可逆和异常兜底三件事，这就是这一节的交付物。

## 十二、两个优化点：常量化与重复逻辑抽取

源稿把常量化和重复逻辑抽取称为两个优化点，还特别说大厂考手写 Promise 一半考逻辑思维，一半考代码组织能力。这两点做足，写出来的代码会显得很清楚。

常量化解决的是维护问题。状态名集中定义后，任何地方都不用猜字符串怎么写，改名也不会漏。进一步可以把状态常量冻结，或者用对象集中管理，但三个字符串用 const 足够，别为了形式引入多余结构。

重复逻辑抽取解决的是一致性问题。resolve 和 reject 都做「判断加赋值」，抽成 _changeState 后，将来加回调通知只改一处。面试时如果先写出两个方法里各有一份判断和赋值，再当场把它抽出来，反而是加分过程，因为它展示了你发现重复、主动收敛的意识。

还可以再往前一步：把 _resolve 和 _reject 的参数处理也收敛。比如它们都调用同一个函数，只是常量不同，这已经做到了；再抽就过度设计了。手写面试讲究恰到好处，过度抽象会让面试官看不清你的思路。

## 十三、验证用例：六类场景逐一跑

写完后用六组用例验证，每组都能对应一条实现规则：

```text
一、new 时传入的函数同步执行，构造结束时已经跑完
二、执行器调用 resolve 后，状态为 fulfilled，数据为传入值
三、执行器调用 reject 后，状态为 rejected，数据为传入原因
四、先 resolve 再 reject，状态和都以第一次为准
五、连续调用两次 resolve，第二次无效
六、执行器抛错，状态为 rejected，数据为错误对象
```

验证需要一个读取状态的入口。练习时可以直接读下划线字段，或者临时加一个只读方法返回状态与数据的快照：

```js
const PENDING = "pending";

class SnapshotPromise {
  constructor() {
    this._state = PENDING;
    this._value = undefined;
  }

  inspect() {
    return { state: this._state, value: this._value };
  }
}

const checkInstance = new SnapshotPromise();
console.log(checkInstance.inspect());
```

这个类只演示如何观察内部状态，不是手写实现的正式接口。真实项目里不要依赖下划线字段做业务判断，它们随时可能重构；练习和调试时读一下完全没问题。

跑用例的时候注意区分「执行器同步执行」和「回调异步执行」。这一节的执行器是同步的，但 then 的回调必须异步，两者不矛盾：执行器是构造 promise 时传入的任务启动函数，then 回调是状态确定后注册的消费者，规范对它们的时序要求不同。

## 十四、面试现场怎么讲这段代码

写之前先用几句话交代设计：状态和数据各用一个字段保存，状态常量放在文件顶部；构造器同步执行执行器，并把绑定过 this 的 resolve 和 reject 传进去；两个方法都走同一个 _changeState，里面先判状态是不是 PENDING，再写入；执行器同步抛错由 try catch 接住并转成 rejected。

写的过程中可以按代码块分段讲解。写完常量讲为什么不做裸字符串，写完 constructor 讲同步语义和 bind 的原因，写完 _changeState 讲状态不可逆，最后讲 try catch。每块对应一条规范规则，面试官很容易跟上你的思路。

如果时间紧，优先保证 constructor 和 _changeState 正确。前者体现同步执行和错误兜底，后者体现状态不可逆，这两点是这一节的得分核心。下划线命名和常量化属于组织能力，写对了加分，写不出来也不会让实现失效。

## 十五、这一节的高频追问

追问通常围绕 this、状态和数据三点展开。

第一，为什么执行器里的 resolve 被单独保存后还能正常工作。因为传进去的是 bind 过的函数，this 被永久绑定到实例，脱离实例调用也不会丢失。用箭头函数包装同样能做到，关键是解释清楚函数脱离调用上下文后 this 的变化。

第二，为什么状态不可逆用 PENDING 判断，而不是加一个 settled 布尔值。因为状态字段本身已经包含信息，非 PENDING 就是已决议，多一个布尔值只会带来同步负担，状态改了标记没改就会出错。

第三，resolve 传入一个 promise 会怎样。当前实现会把那个 promise 对象原样存成 value，不做展开。这是符合分阶段计划的答案，thenable 吸收属于后面的内容，主动说明后续怎么处理即可。

第四，执行器抛错时如果已经 resolve 过，会不会覆盖结果。不会，catch 里调用 _reject 也要经过 _changeState 的状态判断，非 PENDING 时直接返回，第一次决议保住。

## 十六、从原生行为反推实现细节

写实现前先用原生 Promise 建立参照，确认几个细节的真实表现。第一组验证执行器的同步性：

```js
console.log("构造前");

const nativeOne = new Promise((resolve) => {
  console.log("执行器内");
  resolve("完成");
});

console.log("构造后");
nativeOne.then((value) => console.log("回调", value));
```

输出顺序是构造前、执行器内、构造后、回调。执行器确实在 new 的过程中同步跑完，then 回调却排在同步代码之后。这印证了前面讲的两条规则：执行器同步，回调异步，二者并不矛盾。

第二组验证状态不可逆，先决议再抛错不会改写结果：

```js
const nativeTwo = new Promise((resolve, reject) => {
  resolve("先成功");
  throw new Error("后抛错");
});

nativeTwo.then(
  (value) => console.log("成功", value),
  (reason) => console.log("失败", reason.message)
);
```

打印成功和先成功。执行器抛错确实被 Promise 构造器捕获，但状态已经确定，错误被忽略。手写实现里 catch 调用 _reject 后被 _changeState 拦下，行为一致。

第三组验证不决议的情况，实例一直停在等待状态， 成功回调和失败回调都不会执行。这一节的手写实现同样如此，_state 保持 PENDING，没有任何地方会主动推送回调。这提醒我们，pending 是一个合法的终态吗，不是，它是尚未决议的中间态，但没有超时机制强制结束，原生 Promise 也一样。

## 十七、错误实现与正确实现对照

把最常见的两处错误写法和正确写法分开摆出来，方便对照检查。第一处是漏掉 bind：

```text
executor(this._resolve, this._reject);
```

执行器拿到的是脱离实例的原型方法，调用时 this 丢失，方法内部访问 this._changeState 会报错。正确写法在传参时固定 this：

```js
executor(this._resolve.bind(this), this._reject.bind(this));
```

第二处是重复赋值，resolve 和 reject 各自改状态和写数据，没有统一入口：

```text
_resolve(data) {
  if (this._state !== PENDING) return;
  this._state = FULFILLED;
  this._value = data;
}
_reject(reason) {
  this._state = REJECTED;
  this._value = reason;
}
```

这段代码漏掉了 _reject 里的状态判断，先 resolve 再 reject 时状态会被改写。正确写法把判断与赋值收进同一个函数：

```text
_changeState(newState, value) {
  if (this._state !== PENDING) return;
  this._state = newState;
  this._value = value;
}
```

对照的关键不在代码长短，而在规则是否只有一份实现。错误写法里规则散落，改动一处容易漏另一处；正确写法把约束收在单一入口，后续加功能也不用重复写判断。

第三处常见错误是把 executor 的执行放进异步回调。偶尔有人为了让代码看起来更异步，写成 setTimeout 里调用 executor，结果 new 返回时 _state 还是 PENDING，构造阶段抛错也逃出了 try catch 的捕获范围。这类改动看似无害，实际同时破坏了同步语义和异常兜底两条规则，验证用例第一条就会失败。

第四处错误是把 _reject 的参数默认值写成空 Error 对象。规范允许失败原因是任意值，不给参数时应该保存 undefined，人为塞一个错误对象会让后续 then 的失败回调收到意料之外的数据。默认值要按规范来，不要凭个人习惯补。

## 十八、用状态机视角检查实现是否完整

把这段代码抽象成状态机，检查会更有条理。状态机由三部分组成：状态集合、触发事件和状态转移规则。这里的状态集合是三个常量，触发事件是执行器调用 resolve、调用 reject 和抛出异常，转移规则写在 _changeState 里。

```text
当前状态   事件              动作                    新状态
pending    调用 resolve      保存 data               fulfilled
pending    调用 reject       保存 reason             rejected
pending    executor 抛错      保存错误对象             rejected
fulfilled  任何事件           忽略                    fulfilled
rejected   任何事件           忽略                    rejected
```

这张表把实现要覆盖的行为列全了。前三条是有效转移，后两条是所有终态的自我转移，也就是忽略后续事件。一行一行对照代码，如果表里某一行找不到对应实现，就是漏了。比如忘记 try catch，第三行就落空；_changeState 里漏了状态判断，后两行就落空。

状态机视角还能帮你回答面试官的扩展问题。比如加一个取消功能会怎样，那相当于新增一个事件和一个 cancelled 状态，转移表里要规定哪些状态能转到它、转到之后数据怎么保存。只要框架搭得清楚，扩展就是往表里加行、往函数里加分支，不会牵一发动全身。

再看数据维度。每次有效转移都会写入 _value，终态下的忽略分支不写数据，所以第一次决议的数据天然被保留。这条规则同样可以从表里直接读出来，不需要额外记忆。写代码时把状态机画在纸上，比盯着代码反复检查更快发现遗漏。

## 常见坑

- **状态名写裸字符串**：判断里写 pending、赋值里写 fulfilled，改术语时漏改一处就出现死分支，统一提成常量最省事。
- **直接传 this._resolve**：方法脱离实例调用后 this 丢失，class 严格模式下访问 this._changeState 会报错，必须 bind 或者用箭头函数包装。
- **判断写反**：_changeState 里应该是状态不是 PENDING 就返回，写成等于 PENDING 就返回会让第一次决议永远不生效。
- **resolve 和 reject 各写一份赋值**：状态不可逆判断会漏改一处，重复逻辑必须抽到同一个入口。
- **没有 try catch**：执行器同步抛错冒出构造函数，实例还停在 PENDING，后续任何回调都没有机会执行失败分支。
- **把异步错误也交给构造器 catch**：定时器回调里抛错不在构造阶段，catch 捕获不到，需要在异步回调里显式调用 reject。
- **执行器参数当成可选**：执行器必须调用时传入两个函数，漏传会让用户代码里 resolve 为 undefined，调用即报错。
- **把下划线字段当公开接口**：练习时读取没问题，业务代码不要依赖，后续加 then 时内部结构可能调整。

## 面试官会问什么

**问：为什么 executor 要同步执行？**

答：规范规定构造 promise 时任务执行器立即执行，原生 Promise 也是如此。同步执行意味着构造函数返回时状态可能已经确定，这会影响 then 的实现，因为 then 遇到已决议状态要直接安排回调排队。如果把执行器放进定时器，所有依赖同步副作用的场景都会错位。

**问：传给 executor 的两个函数为什么要 bind(this)？**

答：原型方法被取出来当普通函数调用时，class 内部严格模式会让 this 变成 undefined，方法里访问实例字段就会报错。bind 返回一个 this 被固定的新函数，无论用户怎么调用，状态修改都落在同一个实例上。用箭头函数在构造器里包一层也能达到同样效果。

**问：状态不可逆是怎么实现的？**

答：_changeState 是所有状态写入的唯一入口，开头判断当前状态是不是 PENDING，不是就直接返回。这样 resolve 和 reject 谁先调用谁生效，后续所有调用都被忽略，包括执行器抛错后 catch 里的那次 reject。

**问：执行器里抛错会发生什么？**

答：构造器的 try catch 捕获同步抛出的异常，调用 _reject 把实例变成 rejected，异常作为失败原因。如果抛错之前已经完成决议，状态不可逆判断会让这次 reject 失效，第一次结果保持不变。异步回调里的抛错不属于构造阶段，需要在回调内部调用 reject 处理。

**问：为什么把 resolve 和 reject 抽到 _changeState？**

答：两个方法本质都是改状态和存数据，只有目标状态不同。抽成一个入口后，状态不可逆判断只写一遍，后续加回调通知也只改一处。这体现的是代码组织能力，面试官很看重能不能主动发现并收敛重复逻辑。

## 总结

这一节实现的是 Promise 的状态机内核。构造器同步执行任务执行器，把绑定过 this 的 resolve 与 reject 注入进去；两个方法都转调 _changeState，由后者统一判断状态是否为 PENDING，再写入状态和数据；执行器同步抛错由 try catch 接住并转成 rejected。整个类只有一条写入路径，状态不可逆因此成立。

组织层面的两个习惯同样重要：状态名提成常量，避免字符串散落；重复逻辑抽成函数，让规则只有一份实现。写完按六类用例逐条验证，尤其是先 resolve 后 reject 这类冲突场景，确认第一次决议真的锁定。

到这里实现还不具备 then 与链式调用，但它已经是正确的一层地基。后面所有异步行为都建立在这份状态与数据之上，地基打牢，继续往上写才不会返工。

最后提醒一句练习方法：不要只看懂代码就翻篇，把完整实现手敲一遍，再不看答案跑六组用例。第一次写十有八九会在 bind 或者状态判断上出错，正是这些错误让规则记得牢。手写题拼的不是背代码速度，而是能不能从规范推回实现，这一节就是最好的训练起点。

练习时还可以给自己加一个小要求：每写一行都说出它对应规范里的哪句话。初始化两个字段对应「每个实例都有内部状态与结果」，bind 对应「决议函数可以在任何调用位置工作」，状态判断对应「只能决议一次」，try catch 对应「执行器抛错即失败」。当你能把代码逐行翻译成规则，再遇到面试官改需求，比如增加一个取消状态，就知道该动哪里、不该动哪里。这种从规则到代码的双向映射，是这一节真正想训练的能力，比记住一份参考答案有用得多。写完代码之后再回头画一遍状态转移表，看看每一行是否都能在代码里找到落点，这个习惯会让后面的 then 与链式调用写得更顺。

---

⬅️ 上一篇：[手写Promise-介绍](/2026/12/05/duiyi/1713-interview-m04-006/) ｜ 下一篇：[手写Promise-创建then函数](/2026/12/05/duiyi/1715-interview-m04-008/) ➡️ ｜ 返回模块 ｜ 所属合集

