---
disableNunjucks: true
title: "手写 Promise.race：五行实现背后的状态机依赖"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise.race：五行实现背后的状态机依赖

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 20 分钟

Promise.race 是组合器家族里实现最短的一道手写题，五行代码就完事，但「简单得令人发指」的背后，靠的是 Promise 状态不可逆机制在兜底。这篇把 race 的语义、三实例推演、实现推导、边界行为、超时控制与请求竞速两个典型应用完整讲透，并给出面试答题框架与错误实现赏析，让最短的题答出最完整的深度。

## 你将学到

1. race 的准确语义：只认第一个有结果的成员，成败都算；
2. 三实例推演：普通值、快成功、慢失败三种成员下谁赢；
3. 五行实现：返回新 Promise 加循环挂回调的完整推导；
4. 为什么不需要比赛锁：状态不可逆是正确性的唯一保障；
5. 空数组永远挂起、普通值立即完赛两条边界的行为与原因；
6. 超时控制：race 加定时器是异步工程的标准件；
7. 请求竞速：多源并发取最快响应与降级兜底的组合用法；
8. 与 allSettled、any 的语义与实现对照；
9. 面试答题框架、常见追问与三个典型错误实现。

## 一、语义：只认第一个有结果的成员

race 的语义像赛跑：传入一组 Promise，返回一个新的 Promise，这个新 Promise 的状态与数据完全跟随第一个产生结果的成员。第一个成员成功了，整体就成功，数据跟它一样；第一个成员失败了，整体就失败，原因跟它一样。成功失败都算「有结果」，race 不挑名次的质量，只认到达终点的时间。这套语义决定了它的实现形态、边界行为与两大典型应用，下面逐层展开。

两个关键措辞要抠准。其一，「第一个有结果」的判定与成败无关，很多候选人第一反应是「第一个成功的」，这是错的，最快落定的哪怕是一个失败，race 也跟着失败。其二，race 的判定维度是「落定时间」，而它自己没有倒计时能力，什么时候结束完全取决于成员什么时候落定；没有成员落定，它就一直挂起。这两点决定了 race 的实现形态与典型用法。

语义对齐官方文档的说法：race 接受一个可迭代对象，返回的 Promise 随第一个落定的成员的状态与值（或原因）而落定。翻译成口语就是「你成功我跟成功，你失败我跟失败」，这句话也是实现的方向标。

## 二、三实例推演：谁先到终点谁说了算

代码之前先做推演，课堂的例子设计得很好，三个成员覆盖了三种典型情况。成员一：一秒之后失败；成员二：五百毫秒之后成功，值是 1；成员三：数字 5。问 race 返回的 Promise 是成功还是失败：

```text
成员一：1000ms 后失败
成员二：500ms 后成功，值 1
成员三：数字 5（会被包装成已完成的 Promise）

推演：数字 5 包装后立即落定，比一切异步成员都快
结果：race 立即成功，值 5
```

推演的层次感在于逐项变化。第一变：去掉数字 5，剩下两个异步成员里五百毫秒的成功先到，race 成功，值 1。第二变：把成功成员的延迟从五百毫秒改成一千五百毫秒，一秒后的失败成员先落定，race 整体失败。三步推演分别展示了「普通值秒赢一切异步」「最快成功者定胜负」「最快落定者定生死（含失败）」三种情况，语义的每个侧面都碰到了。

推演还有一层细节值得点出：数字 5 为什么能参赛。race 的成员是可迭代对象，元素类型不限于 Promise，普通值会被 resolve 包装成已完成的 Promise，落定时间为零。这个机制在实现里对应 resolve 包装，在使用层对应「塞一个普通值就能立即完赛」，后面超时控制的变体里还会见到它的反向用法。

## 三、实现：返回新 Promise 加循环挂回调

语义与推演到位，实现几乎是水到渠成的。race 要返回一个新 Promise，它的状态由第一个落定的成员决定，那就在新 Promise 的执行器里遍历成员，给每个成员挂上同一对回调：成功就调用整体的 resolve，失败就调用整体的 reject：

```text
static race(iterator) {
  return new MyPromise((done, fail) => {
    for (const p of iterator) {
      MyPromise.resolve(p).then(done, fail);
    }
  });
}

（race 作为类的静态方法实现，完整类形态见第九节验证部分）
```

五行代码，逐行解读。第一行，静态方法接受一个迭代器参数，官方命名常用 proms 或 iterator，迭代器形态与 all、allSettled 保持一致。第二行，返回新 Promise，执行器立即同步执行，遍历在第一次微任务之前就完成了「挂回调」这个动作。第三行，for of 展开成员，同时天然支持数组、Set、生成器等一切可迭代形态。第四行是核心：每个成员经 resolve 统一包装后调 then，成功回调与失败回调都指向新 Promise 的兑现与拒绝函数，谁先落定谁就把自己的状态与值灌进新 Promise。第五行，没有额外的收尾逻辑，空迭代器时循环体不执行，新 Promise 保持挂起。

注意实现里用的是 MyPromise.resolve 而不是裸调 p.then，理由与 allSettled 一致：成员可能是普通值，没有 then 方法。这是手写 race 最常见的第一个失分点，代码少恰恰意味着每个字符都会被面试官看到。

## 四、为什么不需要比赛锁：状态不可逆

五行实现最反直觉的地方在于：多个成员都可能调用同一个 done 或 fail，为什么不会出问题？答案藏在 Promise 的状态机规则里：状态一旦从 pending 变为 fulfilled 或 rejected，就不可逆，后续对同一个 resolve 或 reject 的调用全部无效。

推演一遍并发场景。三个成员先后落定，各自的 then 回调分别调用 done 与 fail。第一个落定的成员触发那次调用生效，新 Promise 状态定格；之后到达的两次调用虽然确实执行了，但状态机直接忽略，数据也不会被覆盖。也就是说，「比赛锁」这个概念在 Promise 状态机里天然存在，不需要手写任何标志位。

这个机制解释了为什么 race 能把「多成员竞速」简化成「全员挂同一对回调」。对照传统并发编程：竞态条件下共享状态的写入需要锁或原子操作保护，而 Promise 的状态迁移是一次性的、不可逆的、由实现内部保证的，竞态在语言层面被消解了。这也是整门手写 Promise 课程反复强调状态机的用意：then 的微任务队列、状态不可逆、回调穿透这些底层规则，正是上层所有组合器得以简洁的前提。理解了这一层，后续学习 all 的计数器、allSettled 的包装术时，就能看出它们同样是在向状态机「借」正确性保证。

答题时把这一段讲出来，五行代码就不再是「简单」，而是「站在正确的抽象上所以简单」。面试官区分的正是这两种理解层次。

## 五、普通值与空数组的边界行为

race 的边界行为有两条必讲。第一条，空数组：循环体一次都不执行，没有任何成员能调用 done 或 fail，返回的 Promise 永远挂起。这不是 bug，是官方规范如此，MDN 明确写着传空迭代器时 race 返回的 Promise 永远 pending。实现层不用加任何特判，行为自然正确；但使用层要警惕，空数组 race 挂起是内存泄漏式 bug 的常见来源，业务里做「多源竞速」时源列表为空的分支要自己兜。

第二条，普通值：包装成已完成的 Promise，落定时间为零，立即完赛。正向用法是测试时塞一个确定值快速验证 race 链路；反向风险是成员列表里混入了非预期普通值，race 直接被它截胡，其余异步成员的结果全部作废。上一节推演里的数字 5 就是这个机制的演示。

还可以补一条次级边界：成员里混着已完成的 Promise 与未完成 Promise，行为等同普通值，已完成的立即完赛。以及非可迭代参数传入时执行器内 for of 抛错，新 Promise 直接失败，这是执行器异常被 reject 捕获的默认行为，与 all 的处理思路一致。边界讲全了，实现的可信度才算闭环。

## 六、典型应用：超时控制

race 最经典的工程应用是超时控制。把业务请求和一个定时器 Promise 一起 race，请求先到就拿数据，定时器先到就判定超时：

```js
function withTimeout(promiseLike, ms) {
  return Promise.race([
    Promise.resolve(promiseLike),
    new Promise(function (_, fail) {
      setTimeout(function () {
        fail(new Error("请求超时：" + ms + "ms"));
      }, ms);
    })
  ]);
}

withTimeout(fetch("/api/orders"), 5000)
  .then(function showData(data) {
    console.log("拿到数据", data);
  })
  .catch(function showTimeout(err) {
    console.error(err.message);
  });
```

逐段读。定时器 Promise 的执行器参数里下划线占位表示不接受成功回调，它永远不会主动成功，只会到时失败；race 之后，请求五秒内落定则用请求的结果，五秒还没落定则超时错误先落定，race 整体失败进 catch。包装成 withTimeout 工具后，任何 Promise 都能获得超时能力。

两个进阶要点。第一，超时失败并不取消底层请求，fetch 仍在后台跑，资源会继续消耗，生产环境要配合 AbortController 在超时时真正中断请求：定时器触发时调用 controller.abort，请求侧以 AbortError 失败，race 的结果一致但资源被释放了。第二，定时器到时也要清理：任务提前完成时 clearTimeout 掉未触发的定时器，避免长生命周期页面里积累大量无用定时器。超时控制这个「标准件」在这两个细节上最容易漏。

## 七、典型应用：请求竞速与降级

race 的第二个应用方向是竞速：同一个资源有多个来源时，谁先响应就用谁。经典场景是多 CDN 拉取静态资源、多镜像查询数据：

```js
function raceFirstOk(tasks) {
  return new Promise(function (done, fail) {
    let pendingCount = tasks.length;
    tasks.forEach(function (task) {
      task.then(function (data) {
        done(data);
      }, function () {
        pendingCount--;
        if (pendingCount === 0) {
          fail(new Error("全部来源都失败了"));
        }
      });
    });
  });
}
```

这个 raceFirstOk 与裸 race 的差异体现了竞速场景的真实需求：裸 race「第一个落定者说了算」，但落定可能是失败，失败先到整体就失败了；竞速想要的是「第一个成功的成员说了算，全员失败才失败」，这其实就是 any 的语义。实现上把失败回调改成计数递减，全部失败才 fail，成功回调保持直接 done（状态不可逆保证只有第一个成功生效）。

降级是竞速的孪生应用：主接口与降级接口同时发起，raceFirstOk 谁先成功用谁；两者都挂时进入兜底逻辑，读缓存或展示占位。这类「多路冗余」设计在高可用系统里常见，race 家族是它们的语言层基石。答题时把「裸 race 与竞速需求的语义差」讲出来，正好自然过渡到 any，展示组合器选型的完整思维。

## 八、与 allSettled、any 的对照

把 race 放回家族矩阵，对照着讲能同时巩固四个方法。语义矩阵：all 求全员成功，race 求第一个落定（成败都算），any 求第一个成功，allSettled 求全员落定。失败语义：all 任一失败即败，any 全员失败才败（AggregateError），race 跟随第一个落定者的成败，allSettled 没有失败语义。

实现矩阵同样有规律。race 最短，因为它的语义只依赖「状态不可逆」，连计数都不需要；all 与 allSettled 需要计数与按序写入，allSettled 额外做失败到数据的翻译；any 在竞速需求（第七节的 raceFirstOk）基础上还要收集全部失败原因，失败分支逻辑最重。四个方法共享同一套底层约定：resolve 统一包装、迭代器入参、新 Promise 承载结果。

选型口诀沿用系列口径：要全员结果用 allSettled，要全员成功用 all，要最快结果（成败都认）用 race，要第一个成功用 any。补充一个源稿时代的口径修正：早期材料把 any 描述为「还在试验阶段」，如今它已是 ES2021 正式标准，答题按现行规范表述。

对照还能延伸到实现复杂度与使用成本的权衡。race 的实现成本最低，但使用成本最高：调用方必须自己处理「失败先到」与「空数组挂起」两个语义陷阱，超时、竞速场景都要包一层业务逻辑；allSettled 实现中等，使用成本最低，结果对象把一切复杂度都折进了数据结构；all 处于中间。选择组合器时同时估算两种成本，是这道对照题最想引出的工程判断：API 的「简单」分实现简单与使用简单，两者经常错位，为调用方设计接口时优先压缩使用成本，为自己的工具库设计时才考虑实现成本。

## 九、完整类实现与验证

把 race 放进手写 MyPromise 的类里做完整验证。实现之外再配一组覆盖三类成员的最小用例：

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

  static race(iterator) {
    return new MyPromise((done, fail) => {
      for (const p of iterator) {
        MyPromise.resolve(p).then(done, fail);
      }
    });
  }
}

function delayTask(value, delay, willFail) {
  return new MyPromise((done, fail) => {
    setTimeout(() => {
      if (willFail) {
        fail(new Error(value));
      } else {
        done(value);
      }
    }, delay);
  });
}

async function runRaceTests() {
  const caseFastOk = await MyPromise.race([
    delayTask("慢", 300, false),
    delayTask("快", 50, false)
  ]);
  const okFastOk = caseFastOk === "快";

  const caseFastFail = await MyPromise.race([
    delayTask("慢成功", 300, false),
    delayTask("快失败", 50, true)
  ]).catch(function (err) {
    return err.message;
  });
  const okFastFail = caseFastFail === "快失败";

  const casePlain = await MyPromise.race([7, delayTask("异步", 50, false)]);
  const okPlain = casePlain === 7;

  console.log(okFastOk, okFastFail, okPlain);
}

runRaceTests();
```

三组用例分别验证「最快成功者定胜负」「最快失败者定生死」「普通值秒赢异步」。再补一个挂起验证：MyPromise.race([]) 的结果在五秒后仍未兑现，即永远 pending。四条全过，race 实现的正确性在语义、失败、包装、边界四个维度都闭环了。

验证代码里还有一个值得注意的写法：失败用例用 catch 把错误消息转成字符串再比较，避免了 try catch 包裹 await 的样板代码。这种「把失败也变成可比对的数据」的小技巧在异步测试里很实用。

## 十、面试答题框架与常见追问

race 手写题的答题框架与 allSettled 同构，节奏更快。第一步语义，一句话加一句修正：「第一个有结果的成员说了算，成败都算」，紧跟「不是第一个成功的，失败先到也认」。第二步推演，三实例讲一遍，普通值秒赢、快成功赢、快失败定生死。第三步实现，五行代码，边写边点出 resolve 包装与状态不可逆两个依赖。第四步边界与应用，空数组永远挂起、超时控制、竞速降级主动带出。

常见追问集中在四个方向。追问一，为什么不用计数器或标志位？答：状态不可逆机制天然充当比赛锁，语言层已消解竞态，手写标志位反而画蛇添足。追问二，空数组为什么挂起？答：没有成员能触发兑现，规范如此，业务层要对空列表自行兜底。追问三，超时后请求怎么办？答：race 不取消底层任务，需要 AbortController 真中断，超时判定与资源释放是两件事。追问四，怎么实现「第一个成功」？答：裸 race 不够，改造成失败计数版本或直接用 any（ES2021 标准），语义差正是组合器家族存在多个成员的原因。

追问之外还有一道衍生题：用 race 实现一个延迟函数（sleep），就是超时控制的反向用法，定时器 Promise 作为唯一成员，race 后整体按指定延迟兑现。五行以内能写完，适合在答题收尾时主动演示，把「简单题答出深度」的印象坐实。

## 十一、常见错误实现赏析

race 实现短，错误反而更扎眼，三个高频反例值得对照自检。

反例一，忘了 resolve 包装直接调 p.then。混入普通值时第一轮循环抛 TypeError，新 Promise 因执行器异常失败而不是按语义竞速。这是出现率最高的错误，修正只需包一层 MyPromise.resolve。

反例二，给 done 加了防重入标志位。有人担心多个成员同时兑现，手写一个 settled 标志判断后才调用 done。逻辑上不出错，但完全多余：状态不可逆已保证只有第一次生效，多写的标志位反而暴露了对状态机的不信任，面试官会顺势追问「Promise 怎么保证状态只变一次」，答不好就弄巧成拙。

反例三，在循环里 await。把实现写成 async 函数内 for 循环逐个 await，整体变成串行等待第一个成员落定才轮到第二个，race 退化成顺序等待，语义完全错误。错因是把「挂回调」误解成「等结果」，忽略了 race 的挂回调是同步完成的、成员之间是并发关系：

```text
错误模式（示意）
async function wrongRace(list) {
  for (const p of list) {
    return await p;
  }
}
串行逐个等待，失去并发竞速语义

正确模式
同步循环挂回调，成员并发落定，第一个落定者生效
```

三个反例分别对应包装、状态机、并发三个知识面。自查时按这三条过一遍，比笼统测试更精准；答题时若被指出错误，用这三类根因框架定位，也比盲改高效得多。

## 十二、状态机速览：race 的正确性从哪里来

要彻底讲清 race 为什么正确，得回到 Promise 状态机的三条底层规则。规则一，状态只有三态：pending、fulfilled、rejected，前者的迁移只能发生一次，之后永远定格。规则二，then 的回调进入微任务队列，即使成员已落定，回调也不同步执行，这保证了「挂回调」与「回调执行」在时序上分离。规则三，回调返回值决定新 Promise 的状态，穿透 PromiseLike、捕获异常的规则一视同仁。

race 的五行实现正好站在这三条规则上。挂回调是同步完成的，规则二保证它发生在任何成员落定的回调执行之前（成员即便同步落定，其 then 回调也在微任务里排队）；done 与 fail 被多个成员并发调用时，规则一保证只有第一次生效；成员包装后回调收到的值即新 Promise 的值，规则三保证了数据跟随。三条规则各管一段，race 的语义被完整覆盖。

这个视角还能反向解释家族里其他方法的复杂度来源。all 与 allSettled 需要「等全员」，但状态机只提供「第一次生效」，于是必须外挂计数器把 n 次落定折叠成一次整体兑现；any 需要收集失败，也是外挂逻辑。race 恰好只需要「第一次生效」，与状态机能力天然对齐，所以零外挂。理解了这个对齐关系，组合器的复杂度差异就不再是零散记忆，而是一条可推导的规律。

## 十三、微任务时序：race 的兑现节拍

时序追问在手写 race 后出现率很高。基础情形：成员全是异步定时任务，race 的兑现发生在最快成员落定后的那一拍微任务里，比该成员自己的 then 回调晚一拍，因为 race 的 done 要等成员的 then 回调执行才被调用。

叠加普通值时有一个容易答错的细节：普通值包装成的 Promise 虽然语义上立即完成，但 race 里它的 then 回调依然走微任务。所以「race 里塞了普通值」并不代表整体同步返回结果，而是「当前宏任务结束后的第一拍微任务」兑现：

```js
const firstTick = MyPromise.race([7, delayTask("异步", 50, false)]);
console.log("同步代码先执行");

firstTick.then(function showResult(data) {
  console.log("微任务拍点兑现：", data);
});
```

运行顺序是同步日志在前，race 结果在后，普通值并没有让 race 变成同步操作。答题时说「普通值立即完赛」要限定在「语义上时间戳为零」，时序上仍要过一拍微任务，这两层分开表述才严谨。

再叠加一层：成员里混着已完成的 Promise、PromiseLike 对象、普通值三类，兑现拍点都相同（第一拍微任务），先后取决于它们在微任务队列里的排队顺序。这类「拍点分析」题在高级面试里出现，能把 pending 到微任务到兑现的链路讲清楚，状态机的理解就到位了。

## 十四、工程扩展：可取消竞速的完整模板

把第六节超时控制与第七节竞速降级合并成一个生产级模板：多源竞速加超时兜底加真正的中断，这是聚合层与资源加载层的通用骨架：

```js
function fetchRaceWithFallback(urls, fallbackValue, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, timeoutMs);

  const tasks = urls.map(function (url) {
    return fetch(url, { signal: controller.signal }).then(
      function checkOk(res) {
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      }
    );
  });

  return Promise.race(tasks).catch(function useFallback(err) {
    console.warn("竞速失败，启用降级：", err.message);
    return fallbackValue;
  }).finally(function cleanup() {
    clearTimeout(timer);
  });
}
```

模板逐段点评。所有请求共享同一个 AbortController，超时统一中断，不会出现「一半任务被中断一半还在跑」的分裂状态；HTTP 非 2xx 视为失败，与网络错误一起参与竞速淘汰；全部失败时 catch 进入降级值，保证调用方永远拿到可处理的结果；finally 清理定时器，任务完成或降级后不再占用资源。

这个模板里有一个语义细节值得注意：Promise.race 在「第一个失败先到」时会直接失败并走降级，哪怕其他源马上就能成功。如果需求是「等所有源失败才降级」，race 要换成第七节的失败计数版本或 any。模板选哪种取决于业务对失败先到的容忍度，把这个取舍点讲出来，就是工程题的加分回答。

## 十五、衍生变体题：从 race 出发的三道延伸手写

race 答完之后，面试官常顺手出一道延伸题，考察你能否把同一套状态机知识迁移到变体上。三道最高频的延伸题提前备好。

延伸题一，sleep 延迟函数。定时器 Promise 作为唯一成员，race 后整体按指定延迟兑现，一行核心代码：

```js
function sleep(ms) {
  return new MyPromise(function (done) {
    setTimeout(done, ms);
  });
}
```

延伸题二，带结果的超时判定。想知道「是超时了还是正常完成」，超时分支返回一个哨兵值，消费端比对哨兵决定后续逻辑。相比直接 fail，哨兵方案让上层不必拆 catch 分支，流程可以用 if 线性写完：

```js
function withTimeoutValue(promiseLike, ms) {
  const TIMEOUT = Symbol("timeout");
  return MyPromise.race([
    MyPromise.resolve(promiseLike),
    new MyPromise(function (done) {
      setTimeout(function () {
        done(TIMEOUT);
      }, ms);
    })
  ]).then(function (result) {
    return result === TIMEOUT ? "超时" : result;
  });
}
```

延伸题三，串行 race 的反题：写一个 all 的极简版，不许用计数器。在「状态不可逆 + then 链」的约束下用 reduce 把成员逐个串接，前一个完成后把结果推入数组再兑现下一个，最后一个完成时整体兑现。这题考的是 then 链式组织的功底，与 race 的并发思维正好互补：

```js
function allByChain(proms) {
  const results = [];
  return proms.reduce(function (chain, p) {
    return chain.then(function () {
      return MyPromise.resolve(p).then(function (data) {
        results.push(data);
      });
    });
  }, MyPromise.resolve()).then(function () {
    return results;
  });
}
```

三道变体共享一个命题：状态机规则是固定的，变体只是换了语义契约。能把「哪条规则管哪个行为」对应上，变体题就不是新题，而是老题换了件衣服。

## 十六、备赛收尾：race 题的自查清单

把全篇内容收成一份临场自查清单，模拟面试前过一遍，每条都要能脱稿应答。

语义清单：一句话定义（第一个落定者说了算）；一句修正（不是第一个成功）；一句与 any 的分界。推演清单：三实例各一句结论；普通值秒赢的机制（resolve 包装落定为零）。实现清单：五行代码；两个依赖点（resolve 包装、状态不可逆）；一个反问（为什么不需要防重入）。边界清单：空数组永久挂起及业务兜底；同步落定仍走微任务拍点。应用清单：超时控制两处细节（AbortController 真中断、clearTimeout 清理）；竞速降级一个取舍（失败先到即降级还是全员失败才降级）。变体清单：sleep 一行、哨兵超时、all 链式版各自的核心思路。

清单的每一项在正文里都有对应的完整论述，临场紧张时按清单顺序推进即可保证不漏。race 的答题上限不在代码量，而在「最短实现引出最深机制」的表达能力，清单练习的就是这种表达的组织度。

## 常见坑

1. 把语义记成「第一个成功的成员说了算」。race 认第一个落定的，失败先到整体就失败；求第一个成功是 any 的语义，两者要分清。
2. 忘记 resolve 包装直接调 p.then。成员含普通值时抛 TypeError，手写版第一轮循环就崩，官方实现同样先做 PromiseResolve。
3. 空数组当成会失败的边界。race 空数组永远挂起，不会失败也不会成功，业务层需对空列表自行兜底或提前返回。
4. 以为超时能取消请求。race 的超时只是判定输赢，底层任务还在跑，真要中断必须配合 AbortController 调 abort。
5. 定时器不清理。任务提前落定后 setTimeout 仍在队列里，长生命周期页面会积累大量无用定时器，到时还会触发无意义操作。
6. 循环里用 await。实现退化为串行等待，成员不再并发竞速，语义整个错掉。挂回调必须同步完成。
7. 手写防重入标志位。状态不可逆已内建比赛锁，多余标志位不仅冗余，还会引来「状态怎么保证只变一次」的追问风险。
8. 超时判定后误以为流程已安全。race 超时只是「结果侧」的输赢判定，请求侧的资源与副作用（写库、扣款类操作）仍在进行，幂等与重试策略要按「请求实际可能已成功」来设计，不能只看 race 的结果。
9. 竞速场景里把非 2xx 响应当成功。fetch 对 4xx、5xx 不 reject，只有网络层错误才失败，竞速模板里必须显式检查 res.ok 再参与竞速，否则一个带着错误页面的响应会抢先「赢」下比赛。
10. 变体题里把 sleep 写成同步 setTimeout 包装。返回值必须是 Promise，调用方才能 await；直接返回定时器 id 的写法在 async 上下文里失去等待能力。

**问：race 与 Promise.any 的实现难度差异在哪里？**
答：race 把成败都交给状态机，回调直连 done 与 fail，零外挂逻辑；any 要在竞速语义上叠加「全员失败才失败」，必须外挂失败计数与错误收集，全员失败时构造 AggregateError 携带 errors 数组。差异根源是语义：race 认第一个落定者，any 认第一个成功者，失败的处理成本完全不同。

**问：如果让你给 race 加一个「取消还落后的成员」的能力，怎么做？**
答：race 本身管不了成员的取消，能力要加在成员侧：让每个任务支持 AbortSignal，race 拿到第一个落定结果后统一调用其余任务的 abort，落后的成员被中断后以 AbortError 失败，资源随之释放。设计要点是「取消职责在成员，编排职责在 race」，两者通过 signal 解耦，这也是现代取消方案（AbortController 组合）的设计思想。

## 面试官会问什么

**问：race 的准确语义是什么，和 any 的区别在哪？**
答：race 跟随第一个落定成员的状态与值，成败都算；any 跟随第一个成功成员，全员失败才以 AggregateError 失败。区别在失败的处理：race 让失败也参赛，any 把失败只记为候选 exhaustion 的证据。实现上 any 需要失败计数与错误收集，race 连计数都不需要。

**问：手写 race 为什么五行就够，不需要防重入保护？**
答：所有成员挂同一对 done 与 fail 回调，多个成员先后调用时，Promise 状态机的一次性状态迁移保证只有第一次调用生效，后续全部无效。比赛锁内建于状态不可逆机制，语言层已消解竞态，再手写标志位属于冗余。

**问：race 传入空数组会怎样，为什么？**
答：永远挂起。循环体不执行，没有任何成员能调用兑现或拒绝函数，新 Promise 保持 pending。这是规范行为（MDN 同口径），业务上多源竞速的源列表为空时要自行兜底，避免请求永久悬挂。

**问：用 race 做超时控制有什么坑？**
答：两个。其一，race 超时只是判定结果，底层请求并未取消，要真中断需 AbortController 在定时器触发时 abort，请求侧以 AbortError 失败；其二，任务提前完成时要 clearTimeout 清理定时器，否则长生命周期页面积累无用定时器。判定与资源管理是两件事，都要做。

**问：怎么用 race 实现 sleep 延迟函数？**
答：定时器 Promise 作为唯一成员交给 race，到时兑现即整体兑现：const sleep = (ms) => new Promise((done) => setTimeout(done, ms))。这是超时控制的反向用法，也常用于让出主线程、打散密集操作的微任务调度场景。

## 总结

Promise.race 是组合器家族里最短的手写题，五行的体量全部押在状态机这一个支点上。语义上它认第一个落定的成员，成败都算，「你成功我跟成功，你失败我跟失败」；三实例推演把普通值秒赢、快成功定胜、快失败定生三个侧面走全。实现上返回新 Promise 加循环挂回调，每个成员经 resolve 包装后把 done 与 fail 同时挂上，第一个落定者生效，其余调用被状态不可逆机制静默忽略，这就是「不需要比赛锁」的原因，也是五行得以成立的全部依赖。边界上空数组永远挂起、普通值立即完赛，工程上超时控制与竞速降级是两大标准应用，前者要注意 race 不取消底层任务、需配合 AbortController，后者要区分「第一个落定」与「第一个成功」的语义差并过渡到 any。面试答题按语义、推演、实现、边界四步走，追问集中在防重入、空数组、取消语义与 any 衍生四个方向，错误实现的高发区是漏包装、冗余标志位与循环 await。最短的题最容易答浅，把状态机这条根挖透，race 就是你在手写环节展示深度的最佳选题。

一条贯穿系列的主线值得最后点明：all、allSettled、race 三个方法的实现差异，本质上都是「语义对状态机能力的需求缺口」不同。race 的需求与状态机零缺口，所以五行；all 与 allSettled 需要折叠多次落定，所以外挂计数；any 需要颠倒成败权重，所以外挂收集。把这条「语义决定复杂度」的规律带走，Promise 组合器的所有手写题都可以现推现答，不必背任何一行代码。

---

⬅️ 上一篇：[手写Promise-allSettled](/2026/12/05/duiyi/1722-interview-m04-015/) ｜ 下一篇：[浏览器渲染流程-水印](/2026/12/05/duiyi/1724-interview-m05-001/) ➡️ ｜ 返回模块 ｜ 所属合集
