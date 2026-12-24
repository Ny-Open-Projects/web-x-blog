---
disableNunjucks: true
title: "面试手写 Promise.allSettled：答题框架与边界用例"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 面试手写 Promise.allSettled：答题框架与边界用例

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 20 分钟

手写 Promise.allSettled 是 Promise 静态方法手写题里出场率最高的一道，原因是它既能考出对组合器语义的理解，又能考出包装、计数、边界处理多个层次的代码能力。这篇以笔面试视角组织：先拆面试官的考察点，再按答题框架一步步给出两种实现，最后把边界用例与常见追问一次备齐，让你在白板前有完整的话术与代码储备。

## 你将学到

1. 面试官在这道题上的四层考察点与答题顺序；
2. 答题第一步：把 allSettled 的语义用三句话说准；
3. 答题第二步：结果格式 status 加 value 或 reason 的准确表述；
4. 主流实现：永不失败的壳加复用 all，为什么内层必成功；
5. 对照实现：独立计数器版本，应对「不许复用 all」的追问；
6. 边界用例：空数组、普通值、同步落定、全失败四类；
7. 组合器家族对比：all、race、any、allSettled 一张矩阵讲清；
8. 常见追问的应答口径：微任务时序、中途异常、取消语义。

## 一、面试官的考察点拆解

先把题目拆开看，面试官让你手写 allSettled，真正想看的至少有四层。第一层是语义准确性：你能不能一句话说清它与 all 的区别，说混了 fulfilled 与 resolved 这类细节直接扣分。第二层是结果格式：status 加 value 或 reason 的对象数组是规范定死的，格式写错说明没用过这个 API。第三层是实现能力：包装复用也好，独立计数器也好，代码要能一眼看出正确性。第四层是边界意识：主动说出空数组、普通值这些用例的人，和被面试官追问才想起的人，评价差一个档次。

答题顺序就是这四层的顺序：先语义、再格式、再实现、最后主动补边界。这个框架同样适用于 all、race、any 的手写题，是一套可复用的答题模板。顺序本身也是一种展示：面试官能从你的推进节奏里看出你对这道题的全局把握，先立契约再落代码的写法，恰好就是真实工程里从接口设计到实现的映射。下面按这个顺序逐层展开。

## 二、答题第一步：三句话说准语义

白板题的开场不是写代码，是把语义说准。allSettled 的语义用三句话讲完：第一句，它等待传入的全部成员落定，settle 的意思是尘埃落定，成功或失败都算有结果；第二句，全部落定后它把结果汇总成数组返回，数组按传入顺序排列；第三句，它返回的 Promise 永远成功，不可能失败，唯一的中间状态是挂起，等的是最慢的那个成员。

与 all 的对比一句话带过：all 是一票否决，任一成员失败整体立刻失败；allSettled 取消了否决权，失败也是结果。如果面试官允许，可以顺手给一个场景化的例子：批量拉取十个列表页的数据，页面之间互不依赖，部分失败可以接受，用 all 会在第一页失败时丢掉其余九页的成果，用 allSettled 则每个页面的状态都拿得到，失败的页可以单独重试。

这段话术的价值在于把「为什么需要这个 API」也讲清楚了，面试官考察的从来不是 API 背诵，而是你在什么场景下会想到用它。

补一个容易被忽略的表达细节：说「永远成功」时要紧跟一句「但不一定立即成功」。不少候选人把永远成功听成立即成功，进而把实现写成同步返回结果数组，这就把异步语义整个丢了。挂起是 allSettled 语义里不可剥离的部分：整体兑现的时刻由最慢的成员决定，成功只是形态上的确定，时间上依然要等全员落定。把这句补充说出来，等于提前化解了面试官心里准备好的一个追问点。

## 三、答题第二步：给准结果格式

语义之后，把结果格式写出来，这是后续实现的数据契约：

```text
成功成员：{ status: "fulfilled", value: 成功数据 }
失败成员：{ status: "rejected", reason: 失败原因 }
汇总：按传入顺序排列的结果对象数组
```

三个必须说准的细节。第一，status 的取值是 fulfilled 与 rejected，不是 resolved，这个拼写源于 Promise 内部状态机与 Promise A+ 规范的命名，手写与判断时写错都会让过滤逻辑失效。第二，value 与 reason 互斥，成功对象里没有 reason，失败对象里没有 value，消费端先判断 status 再取对应字段。第三，顺序由传入顺序决定，与完成先后无关，这是实现里按序写入机制的对外承诺。

顺便演示消费端写法，一句话模式：先过滤 fulfilled 再取 value，或者按 status 分成两组分别处理。这一步展示的是「你真的在项目里用过它」，比实现代码本身更能建立可信度。

## 四、答题第三步：主流实现，包装复用 all

进入代码。主流实现遵循一个巧妙的思路：allSettled 与 all 的差异只在「失败怎么处理」，那就先把失败翻译成数据，让失败从系统里消失，然后直接复用 all。

包装的做法：对每个成员先 resolve 统一包装，再调 then 挂两个回调，成功回调返回带 value 的对象，失败回调返回带 reason 的对象。两个回调都是纯对象构造，不抛错、不返回 Promise，所以壳产生的 Promise 必然成功：

```js
class MyPromise {
  static resolve(data) {
    if (data instanceof MyPromise) {
      return data;
    }
    return new MyPromise((done) => {
      done(data);
    });
  }

  static all(proms) {
    return new MyPromise((done, fail) => {
      const results = [];
      let total = 0;
      let okCount = 0;
      for (const p of proms) {
        const idx = total;
        total++;
        MyPromise.resolve(p).then((data) => {
          okCount++;
          results[idx] = data;
          if (okCount === total) {
            done(results);
          }
        }, fail);
      }
      if (total === 0) {
        done(results);
      }
    });
  }

  static allSettled(proms) {
    const shells = [];
    for (const p of proms) {
      shells.push(
        MyPromise.resolve(p).then(
          (value) => ({ status: "fulfilled", value: value }),
          (reason) => ({ status: "rejected", reason: reason })
        )
      );
    }
    return MyPromise.all(shells);
  }
}
```

写完代码要主动给出正确性论证，这是与普通候选人的分水岭。论证链条三步：其一，壳的两个回调只做对象构造，按 then 的规则，回调正常返回普通值时新 Promise 立即成功，因此壳数组里的成员个个必成功；其二，all 的失败条件是任一成员失败，壳数组不存在失败成员，all 必然成功；其三，all 内部按传入下标写入 results，最后一个落定时整体兑现，顺序承诺因此成立。

这段论证里藏着一个答题加分点：主动指出箭头函数返回对象要加括号。(value) => ({ status: ... }) 的括号让对象字面量与函数体边界无歧义，不加括号花括号会被解析成函数体，返回 undefined，整个汇总数组变成一串 undefined。

## 五、对照实现：独立计数器版本

大概率会遇到追问：不许复用 all，独立实现一遍。这考的是 all 同款机制是否真正内化。骨架不变：计数、按序写入、最后一个落定时兑现，区别是不再区分成败，任何一个成员落定都计入：

```js
MyPromise.allSettled = function settleAll(proms) {
  return new MyPromise(function (done) {
    const settled = [];
    let total = 0;
    let doneCount = 0;
    for (const p of proms) {
      const idx = total;
      total++;
      MyPromise.resolve(p).then(
        function markOk(data) {
          settled[idx] = { status: "fulfilled", value: data };
          doneCount++;
          if (doneCount === total) {
            done(settled);
          }
        },
        function markBad(err) {
          settled[idx] = { status: "rejected", reason: err };
          doneCount++;
          if (doneCount === total) {
            done(settled);
          }
        }
      );
    }
    if (total === 0) {
      done(settled);
    }
  });
};
```

写完主动对比两个版本的取舍：包装复用版代码最短、逻辑全部押在已验证的 all 上，代价是中间多一层 Promise 对象；独立版没有中间层，但成功失败两个分支各写一遍计数兑现，代码重复。生产代码选复用版，面试先给复用版再补独立版，展示「先找抽象再实现」的工程直觉。

还可以再进一步抽公共函数：把「永成功的壳」抽成独立的 settle 工具，allSettled 就变成对成员 map 一个 settle 再交给 all。抽到这一层，你对这道题的理解已经超过了绝大多数候选人。

## 六、边界用例：四类必须主动讲

实现讲完，不等面试官开口，主动过一遍边界用例。这四类是规范行为与实现正确性的试金石。

第一类，空数组。循环体不执行，计数为零，独立的空列表分支直接兑现空数组，不挂起。注意与 race 的空数组行为对照：race 空数组永远挂起，因为没有任何成员能决定它的状态；allSettled 空数组立即成功，因为「全部成员已落定」在零个成员时天然成立。

第二类，混合成员。数组里混着数字、字符串这些普通值，必须先经过 resolve 包装，否则直接调 then 抛 TypeError。普通值包装后立即以原值落定，结果对象里的 value 就是原值本身。

第三类，同步落定。成员里混着已完成的 Promise，它们虽然立即落定，但 then 的回调依然走微任务，整体兑现仍然在当前宏任务之后的微任务阶段，不会同步返回结果数组。这也是为什么 allSettled 的消费端总是 then 或 await，而不是同步取值。

第四类，全员失败。没有任何机制会让整体失败，每个成员都映射成 rejected 形态的结果对象，整体照常成功。这一点与 all 的行为截然相反，all 遇到全员失败会以第一个失败原因拒绝。

把这四类讲完，实现的可信度就闭环了。真到白板环节，可以写一个混合成员的最小验证：一个普通值、一个已拒绝的 Promise、一个延迟成功的 Promise，跑出来三个结果对象，顺序、格式、状态全对，这道题就答满了。

## 七、组合器家族对比：一张矩阵讲清四个方法

allSettled 面试题的延伸方向几乎必考家族对比。把四个组合器放进一张矩阵，成员集合里有成功有失败时，各自的答案一目了然：

```text
all         ：全员成功才成功，任一失败即失败，数据为成功值数组
race        ：第一个落定的成员定状态，成败都算，数据或原因跟随它
allSettled  ：等全员落定，永远成功，数据为状态对象数组
any         ：第一个成功的成员定状态，全员失败才失败，原因是 AggregateError
```

对比时主动讲三个维度。语义维度：求全员一致用 all，求全员结果用 allSettled，求最快用 race，求第一个成功用 any。实现维度：race 最短，成员回调直接对接 resolve 与 reject，状态不可逆机制兜底；all 与 allSettled 共享计数按序机制；any 额外要收集全部失败原因构造 AggregateError，失败分支逻辑量最大。失败语义维度：all 与 any 是镜像关系（一个嫌失败多、一个嫌成功少），allSettled 则完全没有失败语义，这是它永远成功的根源。答题时把矩阵先画出来再逐格填，视觉化的呈现能让面试官跟上你的归纳节奏，也给自己留出思考缓冲。

这里有一个源稿时代的口径修正要说明：any 在早期材料里被描述为「还在试验阶段、可能变化」，现在它已是 ES2021 的正式标准，失败时抛 AggregateError 且携带 errors 数组，答题时按现行规范表述即可。

## 九、面试现场的时间管理：白板写作节奏

手写题的隐性考核项是时间控制。一道 allSettled 通常被分配五到十分钟，超时不仅显得编码慢，还会压缩后续追问的余地。按答题框架把时间切成四段比较稳妥。

第一段约一分钟，只说不写：语义三句话加结果格式，把数据契约先钉死。第二段约三分钟，写主流实现：类骨架加 resolve 加 allSettled 的壳循环加一行 all 调用。写的时候先写循环骨架再填回调，结构先行能避免中途涂改。第三段约两分钟，论证加边界：三步正确性论证口语化讲完，四类边界用例逐个点名，不必逐个写测试代码，挑空数组一个写出来即可。第四段留白，等面试官追问。

两个节奏技巧。一是别追求一次写完，先落结构后填细节，中途发现笔误直接口述修正，比擦掉重写节省时间。二是全程保持解说，白板题最怕沉默书写，边写边说让面试官全程跟得上你的思路，即使中途有小错也能展示纠错过程，这在评分里是加分项。

## 十、实现变体：基于 async/await 的现代写法

如果面试官问「不用类，最简实现长什么样」，现代写法借助 async 函数可以把包装逻辑写得更直白。async 函数体内对每个成员 await 后包装成结果对象返回，async 函数返回的 Promise 天然成功，正好充当「永不失败的壳」：

```js
async function settleOne(promiseLike) {
  try {
    const value = await promiseLike;
    return { status: "fulfilled", value: value };
  } catch (err) {
    return { status: "rejected", reason: err };
  }
}

function settleAllModern(proms) {
  const list = Array.from(proms, settleOne);
  return Promise.all(list);
}
```

这个版本有三处值得点评。其一，try catch 把 await 的失败接住并转成结果对象，async 函数体正常返回，settleOne 的返回值必然成功，与 then 版的壳论证完全同构。其二，Array.from 第二参数直接把迭代器摊平加映射合成一步，比手写 for 循环少一个临时数组。其三，它复用的是原生 Promise.all，如果题目要求连 all 也手写，把最后一行换成第五节的独立计数器调用即可。

两个版本放在一起还能引出一个话题：语言层新增的语法糖（async、await、Array.from 映射）不断压缩传统写法的代码量，但底层的 Promise 状态机规则没有变，包装与论证的思路完全通用。面试里先给 then 版展示功底，再给 async 版展示视野，双版本应答是最优策略。

## 十一、手写题之外的工程题：allSettled 的真实落地

不少面试官在手写之后会补一道场景题：给你一个聚合页需求，几十路数据源互不依赖、部分失败可接受，怎么设计加载流程。这题就是 allSettled 的工程落地版，答题要点分三层。

第一层是数据层设计：并发发起全部请求，allSettled 收拢结果，按 status 把数据与错误分成两组。数据组正常渲染，错误组按业务规则决定重试、降级还是静默。第二层是体验层设计：整体展示骨架屏，先渲染成功组，错误模块渲染成带重试按钮的错误卡片，重试时只对失败项重新发起请求再 allSettled 一次，与既有结果合并。第三层是稳定性设计：给每路请求包超时（race 一个定时器），避免单路慢请求拖住整体；对可重试请求加次数上限与退避间隔，防止雪崩。

```js
async function loadPanel(sources) {
  const timeoutWrap = function (promiseFn, label) {
    return Promise.race([
      promiseFn(),
      new Promise(function (_, fail) {
        setTimeout(function () {
          fail(new Error(label + " 超时"));
        }, 8000);
      })
    ]);
  };
  const results = await Promise.allSettled(
    sources.map(function (s) {
      return timeoutWrap(s.fetch, s.name);
    })
  );
  return results.map(function (item, idx) {
    if (item.status === "fulfilled") {
      return { name: sources[idx].name, data: item.value };
    }
    return { name: sources[idx].name, data: null, error: item.reason };
  });
}
```

这段代码把超时包装与 allSettled 组合成完整的聚合层，是场景题的标准答案骨架。它同时回答了「为什么 allSettled 值得手写」：白板上的二十行代码，直接对应生产里的数据聚合层。

## 十二、评分视角：面试官手里的评分表长什么样

换到面试官视角看这道题怎么被评分，能反过来校准自己的准备方向。评分表大致分四档。

第一档，语义与格式准确、实现正确、边界完整、论证清晰，直接通过并记为亮点。第二档，实现正确但存在小瑕疵（比如忘了 resolve 包装、空数组没提），追问下能补上，通过。第三档，能写出大概结构但依赖反复提示，或者把 allSettled 写成 all 的行为，视岗位要求给谨慎通过或不通过。第四档，语义都讲混（说成「部分成功就算成功」），或代码有原理性错误（状态可逆、重复兑现），不通过。

评分表里最有意思的细节是「论证清晰」单独占一档权重。面试官不缺能背出实现的人，缺的是能说清「为什么这样写是对的」的人。三步论证（壳必然成功、all 必然成功、顺序由下标保证）背熟到能脱口而出，是把这道题从「写出来」升级到「讲清楚」的关键一步。

最后给一个自查清单，模拟面试前过一遍：语义三句话、格式三细节、主流实现二十行、独立实现一份、四类边界、家族矩阵四个方法、追问口径五条。全部能脱稿讲出，这道题就不再是障碍，而是你的展示项。

## 十三、Promise A+ 视角：allSettled 的规范位置

答题时能引用规范描述会显著提升可信度。先理清三个易混概念的位置关系：Promise A+ 规范定义的是 then 方法的交互行为，属于实例方法层面的约定；allSettled 是 ES2020 进入语言标准的静态方法，规范文本在 ECMAScript 语言规范里，A+ 里没有它。面试里如果被问「A+ 里怎么规定 allSettled」，正确回答是它不在 A+ 范围内，A+ 只约束 then，静态方法是语言规范层的能力。

规范里 allSettled 的行为可以概括成一句伪代码：对每个元素执行 PromiseResolve（等价 Promise.resolve），然后按序拼接结果对象，全部落定时以结果列表兑现。两个规范细节值得引用。其一，PromiseResolve 与直接 new Promise 的区别在于：成员已是 Promise 时原样返回，不产生额外包装，这正是「resolve 包装不拖慢已包装成员」的依据。其二，结果对象的字段顺序与枚举行为不影响语义，判断时永远用 status 字段而非键序。

还有一个规范层的高频误区：把 allSettled 的 fulfilled 状态与成员的 fulfilled 状态混为一谈。整体状态的 fulfilled 描述的是「汇总 Promise 自己」，成员状态记录在每个结果对象的 status 字段里，两层状态互不干扰。能把「整体状态与成员状态是两个层面」讲清楚，说明状态机模型是清晰的。

## 十四、与 AbortController 的现代取消组合

追问「怎么取消」的现代答案是 AbortController。allSettled 本身没有取消语义，但成员请求可以携带 signal 被主动中断，中断表现为成员失败，在 allSettled 语义里只是普通结果：

```js
async function fetchWithAbort(urls, timeoutMs) {
  const tasks = urls.map(function (url) {
    const controller = new AbortController();
    const timer = setTimeout(function () {
      controller.abort();
    }, timeoutMs);
    return fetch(url, { signal: controller.signal })
      .finally(function () {
        clearTimeout(timer);
      });
  });
  return Promise.allSettled(tasks);
}
```

这段组合的设计要点有三。其一，超时触发 abort，fetch 的 Promise 以 AbortError 失败，壳把它翻译成 rejected 结果对象，整体不受影响。其二，finally 里清理定时器，避免任务完成后定时器仍然挂着触发无意义的 abort。其三，取消是「成员级」的，allSettled 层面感知到的只是失败，这种解耦让聚合层不需要理解取消机制。

答题时可以补一句边界：AbortError 与普通网络错误的区分需要检查 err.name，消费端如果对「超时」与「真失败」要区别处理，从 reason.name 上判断即可。这套组合是当前异步工程的标准形态，能讲出它说明手写题之外还有实战积累。

## 十五、常见错误实现赏析：三个反例

看错误实现是校准理解的捷径。三个真实出现频率最高的反例，逐一分析错在哪、怎么修。

反例一，把 allSettled 写成了「部分成功即成功」。实现里只要有一个成员成功就 resolve，整体语义变成了 any。错因是把「永远成功」误解为「早点成功」，根源在语义层没分清：永远成功说的是最终形态，不是提前退出。修正方法是所有分支都必须等全员落定，成功分支也不例外。

反例二，用计数器但只对成功计数。代码里失败回调里只写结果不计数，或者成功失败计数分开维护，导致全员失败时永远差一，整体挂起。错因是把 all 的「成功计数」照搬过来，没意识到 allSettled 的计数对象是「落定」而非「成功」。修正就是第八节独立版的双分支同计数结构。

反例三，壳的回调里复用了外层循环变量做下标。var 声明或箭头函数直接引用循环变量，成员落定时循环早已跑完，所有结果都写进最后一个下标，数组塌缩成一个元素。错因是闭包捕获的是变量而非值。修正方式要么 for of 配 const 下标快照（本篇实现采用的方式），要么用 Array.from 的映射参数天然隔离作用域：

```text
错误模式（示意）
for (var i = 0; i < list.length; i++) {
  list[i].then((data) => { results[i] = data; });
}
循环结束后回调里的 i 恒为 list.length，写入越界

正确模式
for (const p of list) {
  const idx = counter++;
  p.then((data) => { results[idx] = data; });
}
每次迭代创建独立的 idx 绑定，回调捕获各自快照
```

三个反例分别对应语义、计数、闭包三类根因。面试复盘时把「我可能的错因」归入这三类，比笼统地说「有 bug」专业得多；自己写实现后做自查，也按这三类逐条过一遍。

## 十六、从 allSettled 往前看：组合器的持续演进

Promise 组合器不是停在 any 就结束了，标准仍在演进，了解后续动向能体现你对这块知识的持续跟踪。近年值得关注的有三个方向。

其一是 Promise.withResolvers（ES2024）：把 resolve 与 reject 从执行器参数里提出来，返回一个对象同时携带 Promise 与两个控制函数，解决了「在外部触发兑现」长期需要绕写的痛点：

```js
function createDeferred() {
  let done;
  let fail;
  const promise = new Promise(function (resolve, reject) {
    done = resolve;
    fail = reject;
  });
  return { promise: promise, done: done, fail: fail };
}
```

传统写法就是这样手工外提两个函数（俗称 deferred 模式），withResolvers 把它变成了语言级一行调用。其二，Promise.try 类需求（把可能同步抛错的函数统一包成 Promise）在社区库与提案里反复出现，思路依旧是本篇的包装术。其三，异步迭代器与 for await of 让「按顺序消费多个异步结果」有了原生形态，与 allSettled 的「并行收集」互补，一个是序列消费一个是并发聚合。

这些演进共同验证了本篇的方法论：组合器的扩展点永远在「语义决定格式、格式决定实现」这条链上，新 API 只是换了一种语义契约，实现套路（包装、计数、状态不可逆）不变。面试里被问「Promise 还在演进吗」，用这三个方向加一句方法论作答，收束得非常漂亮。

## 八、常见追问与应答口径

白板之后的追问环节，高频问题有五类，提前备好口径。

追问一，包装层会不会拖慢时序。会多微任务往返：成员落定后壳的回调走一次微任务，壳成功后 all 的计数回调再走一次。严格说 allSettled 的整体兑现不早于同成员的 all，但延迟在纳秒级，不值得为此放弃复用改手写计数器。

追问二，壳的回调里抛错怎么办。壳就失败了，包装复用的前提崩塌，allSettled 的返回 Promise 会被 reject。所以约定壳内只做纯数据映射，重活放到消费端。这也解释了为什么「永不失败的壳」是一个需要自觉维护的约定，而不是语言强制。

追问三，能不能取消挂起的等待。allSettled 本身没有取消语义，挂起会持续到最慢成员落定。工程上用超时包装：给每个成员套一层 race 上一个定时器，超时即失败，失败在 allSettled 语义里只是普通结果，不影响整体成功。

追问四，结果数组顺序为什么与完成顺序无关。all 机制按传入下标写入 results，写入动作发生在各自成员落定时，最后一个落定触发整体兑现，数组下标全程与传入顺序绑定。

追问五，和 async/await 怎么配合。await Promise.allSettled 永远不抛业务失败，消费端不需要 try catch，失败信息全部在结果对象的 reason 里，适合面板式页面按模块独立渲染错误态的架构。

## 常见坑

1. status 写成 resolved。规范取值只有 fulfilled 与 rejected，判断逻辑里写 resolved 恒不成立，过滤会静默漏数据。
2. 箭头函数返回对象不加括号。花括号被解析成函数体，返回 undefined，汇总数组全废。白板上要主动写出括号并说明原因。
3. 成员不做 resolve 包装直接调 then。混入普通值时循环第一轮就抛 TypeError，这是手写版与官方实现的共同要求。
4. 以为 allSettled 会提前结束。它没有一票否决，耗时等于最慢成员，需要提前结束要自己配合 race 或超时包装。
5. 复用 all 时在类外调用了原生 Promise.all。测试的就不是手写实现了，类内互调必须用 MyPromise.all 或 this.all。
6. 空数组行为记串。allSettled 空数组立即成功空数组，race 空数组永远挂起，两者原因要能各自说清。
7. 消费端不判 status 直接取 value。rejected 成员上 value 是 undefined，错误被静默吞进数据流，排查成本极高。
8. 循环下标闭包捕获变量而非快照。var 声明或直接引用循环变量，结果全部写进最后一个下标。const 下标快照或 Array.from 映射参数解决。
9. 手写时把整体 fulfilled 与成员 fulfilled 混为一谈。整体状态描述汇总 Promise 自身，成员状态在结果对象的 status 字段里，两层互不干扰，判断时各看各的。
10. 场景题里忘了超时包装。聚合层的挂起风险来自最慢的一路，没有超时机制的面板会被单路慢接口拖到白屏，race 定时器是标配。

**问：allSettled 的结果比 all 晚几拍，为什么？**
答：晚两次微任务往返。成员落定后壳的回调走一次微任务，壳成功后 all 的计数回调再走一次，因此同成员下 allSettled 的整体兑现不早于 all。延迟在纳秒级，工程上不值得为消除它放弃复用改手写计数器。

**问：如果面试官要求整体也用独立类实现（不借任何原生 Promise），怎么做？**
答：骨架不变：resolve 统一包装、双分支同计数、按序写入、最后落定兑现。区别是壳的构造也要用 MyPromise 实例方法 then，整体兑现调用类自己的 done。关键是状态机规则（状态不可逆、then 走微任务）与原生完全同构，所以实现思路可以原样迁移。

**问：allSettled 之后，Promise 组合器还有什么新动向？**
答：Promise.withResolvers 在 ES2024 进入标准，把 resolve 与 reject 从执行器参数里外提出来，deferred 模式从手工绕写变成语言级一行调用；Promise.try 类需求持续出现在提案与社区库里，本质还是包装术；异步迭代器的 for await of 覆盖序列消费场景，与 allSettled 的并发聚合互补。实现套路不变，扩展的只是语义契约。

## 面试官会问什么

**问：手写 allSettled 为什么可以复用 all？**
答：两者都要等全员落定、都按传入顺序汇总，唯一差异是对失败的处置。给每个成员包一层永不失败的壳，把失败翻译成 status 加 reason 的结果对象后，失败从系统里消失，allSettled 就退化成 all，直接复用既有实现即可。

**问：壳的回调为什么能保证不失败？**
答：回调只有抛错、返回被拒绝的 Promise、返回失败 PromiseLike 三种方式影响返回 Promise 的状态。壳的两个回调只构造对象字面量，箭头函数隐式返回普通对象，then 的规则规定正常返回普通值时立即成功，因此壳必然成功。

**问：allSettled 与 all、any 的失败语义有什么关系？**
答：all 对失败零容忍，any 对成功很宽容（只要一个成功就行），两者是镜像；allSettled 完全取消失败语义，失败只是结果的一种形态，所以它永远成功。三者的实现差异都源自这条语义分界。

**问：独立实现时成功失败两个分支为什么结构完全相同？**
答：allSettled 的语义里成功与失败地位对称，都只是「落定的一种」，落定就计数。所以两个分支只差写入的结果对象形态，计数与整体兑现逻辑一模一样。这个对称性正是它比 any、all 实现更简单的根源。

**问：这道题的加分点有哪些？**
答：主动给正确性论证（内层永不失败则整体必成功）；主动补四类边界用例（空数组、混合成员、同步落定、全员失败）；主动给两种实现并对比取舍；箭头函数括号、resolved 拼写这类细节一次写对。加分点都不靠背题，靠的是把语义、格式、实现、边界四层答成闭环。

## 总结

手写 Promise.allSettled 的答题框架是四步：先语义，三句话讲清「等全员落定、结果带状态、永远成功」，与 all 的一票否决划清界限；再格式，status 加 value 或 reason 的对象数组、按传入顺序排列，fulfilled 与 rejected 的拼写一次写准；然后实现，主流方案是 resolve 包装加永不失败的壳加复用 all，并备好独立计数器版本应对追问，正确性论证要主动给出；最后边界，空数组立即成功空数组、混合成员靠 resolve 统一包装、同步落定仍走微任务、全员失败整体照常成功，四类用例不等追问主动讲完。延伸的家族矩阵把 all、race、any、allSettled 放进同一张表对比语义与实现难度，追问环节的五类口径覆盖时序、异常、取消、顺序与 async 配合。这道题的高分本质不是代码量，而是把「语义决定格式、格式决定实现、实现决定边界」这条因果链完整讲出来，让面试官看到你对 Promise 组合器的理解是成体系的。

再往前多走一步，这道题的价值其实溢出到更广的工程能力域。包装复用演示的是「在既有抽象上叠加薄转换」的设计直觉；独立计数器演示的是核心机制的完整内化；边界用例演示的是交付前的自测意识；错误实现赏析演示的是调试归因的方法论；AbortController 组合演示的是新旧 API 的协同能力。一道手写题能带出五类能力，这也是它长期霸榜的原因。

最后给一个备赛路径建议：先按本篇框架完整讲给自己听一遍，再对镜子或录音复盘表述卡顿处，然后找同伴互相出追问，最后回到白板限时十分钟全流程走一遍。四轮下来，这道题会从「待复习项」变成「稳拿分项」，而整个 Promise 章节的手写题（all、race、any、allSettled）共享同一套框架，一遍练透四题受益。

---

⬅️ 上一篇：[手写Promise-all](/2026/12/05/duiyi/1721-interview-m04-014/) ｜ 下一篇：[手写Promise-race](/2026/12/05/duiyi/1723-interview-m04-016/) ➡️ ｜ 返回模块 ｜ 所属合集
