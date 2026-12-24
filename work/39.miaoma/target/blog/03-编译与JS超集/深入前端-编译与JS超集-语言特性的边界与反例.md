# 深入前端: 编译与JS超集-语言特性的边界与反例

## 纲要

- **数值精度**：`0.1 + 0.2` 与 `0.3` 相差 5.55 乘十的负十七次方；超过 `MAX_SAFE_INTEGER` 之后相邻整数开始重合，`JSON.parse` 解析一个大 ID 会悄悄丢一位
- **BigInt 的边界**：不能与 `Number` 混合运算，不能进 `Math` 函数，不能被 `JSON.stringify`，除法向零取整
- **迭代协议**：展开运算符只认迭代器，不认类数组；数组的迭代器是活的，遍历中修改数组会读到新元素；提前退出会调用 `return` 方法
- **Proxy 与 Reflect**：陷阱对不可写、不可配置的属性说谎会抛 `TypeError`，用 `Reflect` 转发才能保持不变量
- **structuredClone**：函数、`Symbol`、`WeakMap` 抛 `DataCloneError`，类实例的方法会丢，`Date`、`Map`、`Set`、`Error` 能保住原型
- **标签模板**：`raw` 数组拿到的是未转义的原始文本，连不合法的转义序列也原样保留
- **口径**：容器内 Node v20.20.2，示例代码为自建最小复现，不代表仓库源码

---

每个特性都有一个「看起来能用」的边界，越过去行为就变了。这一篇是一份反例集合，每一节先给反例，再给判据与替代写法。所有输出来自容器内 Node v20.20.2 的实跑。本文示例为自建最小复现；模块加载差异不在本文范围。

## 数值精度与 BigInt 的切换点

`Number` 是六十四位浮点数，很多十进制小数在二进制里是无限循环的，存下来的只是近似值。

| 表达式 | 实际结果 |
|---|---|
| `0.1 + 0.2` | 0.30000000000000004 |
| `0.1 + 0.2 === 0.3` | `false` |
| `(0.1).toFixed(20)` | 0.10000000000000000555 |

误差是 5.55 乘十的负十七次方，约为 `Number.EPSILON` 的四分之一，因此「差值的绝对值小于 `EPSILON`」这个判据成立。三种处理方式：比较时用误差容限；展示时用 `toFixed(10)` 这类定位数的格式化；金额用最小单位的整数表示，分或者厘，不要用小数。

整数也有边界。`Number.MAX_SAFE_INTEGER` 是 9007199254740991，再加一之后 `isSafeInteger` 返回 `false`，而 9007199254740993 与 9007199254740992 比较的结果是相等，两个不同的整数在 `Number` 里是同一个值。

| 场景 | 结果 | 说明 |
|---|---|---|
| `MAX_SAFE_INTEGER + 1` | 9007199254740992 | 已不安全 |
| `MAX_SAFE_INTEGER + 2` | 9007199254740992 | 与加一相同，重合了 |
| `JSON.parse('{"id":9007199254740993}')` | 9007199254740992 | 解析时丢了一位 |

最后一条是最常见的事故。后端用雪花算法生成的大 ID 序列化成 JSON 数字，前端解析之后末位变了。解法是后端把 ID 序列化成字符串，或者前端用支持大数的解析库。

```mermaid
flowchart TD
    n["一个数"] -->|"是整数且绝对值 ≤ 2 的 53 次方减 1"| safe["用 Number 安全"]
    n -->|"超出安全整数范围"| big["用 BigInt<br/>或改成字符串传输"]
    n -->|"是小数"| dec["金额用最小单位整数<br/>比较用误差容限"]
```

### BigInt 的边界

`BigInt` 能表示任意大的整数，但它与 `Number` 是两套类型，不能随意混用。容器里的对照：

| 操作 | 结果 |
|---|---|
| `1n + 1` | 抛 `TypeError`，不能混合 |
| `10n / 3n` | 3，向零取整 |
| `Math.sqrt(2n)` | 抛 `TypeError`，不能进 `Math` |
| `JSON.stringify(1n)` | 抛 `TypeError` |
| `Number(9007199254740993n)` | 9007199254740992，转回去时丢精度 |
| `BigInt.asIntN(8, 300n)` | 44，按固定位宽回绕 |

切换点是「这个值会不会超过安全整数范围」。会，就用 `BigInt`，但要注意它拿不进 `Math`、进不了 `JSON`、除法没有小数部分，也不会与 `Number` 自动转换。不会，就老老实实用 `Number`，别为了显得严谨到处加 `n` 后缀。

## 迭代协议与自定义可迭代对象

展开运算符、`for...of`、解构、`Array.from` 这些语法认的是迭代器，也就是对象上有没有 `Symbol.iterator` 方法。一个带 `length` 的类数组对象没有这个方法，容器里对它用展开运算符抛 `TypeError: noIter is not iterable`，而 `Array.from` 能正常处理，因为它额外支持类数组。

自定义可迭代对象要实现 `Symbol.iterator`，返回一个带 `next` 方法的迭代器。迭代器还可以带一个 `return` 方法，在遍历被提前打断时被调用，用来释放资源。容器里的实现：

```js
const range = {
  from: 1, to: 3,
  [Symbol.iterator]() {
    let i = this.from;
    return {
      next: () => ({ value: i, done: i++ >= this.to }),
      return() { console.log('iterator.return() called on early exit'); return { done: true }; },
    };
  },
};
```

| 操作 | 结果 |
|---|---|
| `[...range]` | 1、2、3 |
| `for (const x of range)` 求和 | 6 |
| 循环中途 `break` | `return` 方法被调用一次 |

两个容易忽略的点。第一，数组的迭代器是活的，遍历过程中修改数组，迭代器会读到新的内容。容器里先取下一个元素，再往数组头部插入一个值，接下来的两次读取拿到的是 1 与 2，新插入的值被跳过，第一个值被重复读了一次（1 出现了两次）；这正是遍历中修改数组的危险所在。第二，迭代器是一次性的，用完之后再展开得到空数组。把同一个迭代器传给两个消费者，第二个什么都拿不到，要各遍历一遍就从可迭代对象上各取一个新迭代器。

| 写法 | 是否触发迭代协议 | 对类数组 |
|---|---|---|
| `[...obj]` | 是 | 抛 `TypeError` |
| `for...of` | 是 | 抛 `TypeError` |
| `Array.from(obj)` | 是，另有类数组兜底 | 可用 |
| `Object.assign({}, obj)` | 否，按属性复制 | 可用 |

## Proxy 与 Reflect 的配合

`Proxy` 让对象的所有基本操作都经过一层拦截，`Reflect` 提供与陷阱一一对应的方法，用来把操作原样转发给目标对象。

转发时必须用 `Reflect` 而不是直接操作目标，原因是接收者。`Reflect.get(t, k, r)` 把第三个参数传下去，取值器里的 `this` 会指向代理而不是目标；直接写 `t[k]` 丢掉了这个信息。

更硬的约束是不变量。有些属性的目标状态是确定的，比如不可写且不可配置，陷阱必须如实报告。容器里的对照：

| 做法 | 结果 |
|---|---|
| 目标被冻结，`get` 陷阱谎报另一个值 | 抛 `TypeError`，提示属性只读且不可配置 |
| 目标被冻结，`get` 陷阱用 `Reflect.get` 转发 | 返回真实的值 |
| 目标被冻结，`deleteProperty` 陷阱谎报删除成功 | 抛 `TypeError` |

所以 `Proxy` 不能用来违反对象已经对外承诺过的性质。想拦截可以，想伪造不行。

```js
const logged = new Proxy(target, {
  get(t, k, r) { console.log('get', String(k)); return Reflect.get(t, k, r); },
  set(t, k, v, r) { console.log('set', String(k)); return Reflect.set(t, k, v, r); },
});
```

| 陷阱 | 对应的 `Reflect` 方法 | 必须用 `Reflect` 的理由 |
|---|---|---|
| `get` | `get` | 传递接收者 |
| `set` | `set` | 传递接收者，返回写入是否成功 |
| `has` | `has` | 返回布尔值 |
| `deleteProperty` | `deleteProperty` | 返回是否删除成功 |
| `ownKeys` | `ownKeys` | 返回类数组，受不变量约束 |

## structuredClone 的能力边界

`structuredClone` 是深拷贝的内置方案，比 `JSON` 往返强得多，但边界要清楚。容器里的清单：

| 输入 | 结果 |
|---|---|
| 普通对象、`Date`、`Map`、`Set`、`RegExp` | 成功，原型保留 |
| 类型化数组、`ArrayBuffer` | 成功 |
| `Error` | 成功，原型保留 |
| 函数 | 抛 `DataCloneError` |
| `Symbol` | 抛 `DataCloneError` |
| `WeakMap` | 抛 `DataCloneError` |
| 类的实例 | 成功，但方法丢失，构造函数变成 `Object` |

三个额外的性质。同一个克隆内部，被多个属性引用的同一个对象仍然是同一个引用，共享关系保留；克隆结果与原对象完全脱离。循环引用能处理，克隆出来的对象的自引用指向克隆自己。`Date` 克隆之后仍是 `Date`，而 `JSON` 往返会把它变成字符串。

| 需求 | 用什么 |
|---|---|
| 普通数据结构，含 `Date`、`Map`、循环引用 | `structuredClone` |
| 纯 JSON 形态的数据 | `JSON` 往返，或者展开语法 |
| 需要保留类实例的方法 | 自己写克隆函数，或者用工厂重建 |
| 只改一两层的不可变更新 | 展开语法做路径复制，不要整体深拷贝 |
| DOM 节点 | 不能克隆成普通对象，用节点自己的 `cloneNode` |

类实例丢方法是最常踩的一条。`structuredClone` 不调用构造函数，它按数据的形态重建一个普通对象。要保留行为，就得保留原型：克隆之后用 `Object.setPrototypeOf` 接回去，或者干脆走工厂。

```mermaid
flowchart TD
    src["要拷贝的对象"] -->|"含函数、Symbol、WeakMap"| fail["structuredClone 抛 DataCloneError"]
    src -->|"是类实例"| lose["能克隆，方法丢失"]
    src -->|"普通数据结构"| ok["structuredClone"]
    src -->|"只需要改一两层"| shallow["展开语法做路径复制"]
```

## 标签模板与转义

标签模板的第一个参数是一个字符串数组，带一个 `raw` 属性，里面是未转义的原始文本。容器里的对照，模板字面量里写的是反斜杠加 `n`：

| 取法 | 得到 |
|---|---|
| `strings[0]` | 换行符，转义已生效 |
| `strings.raw[0]` | 反斜杠加 `n`，两个字符 |

`raw` 的特殊之处是连不合法的转义也原样保留。普通模板字面量里写一个不合法的转义序列是语法错误，但带标签时不会，`String.raw` 能把 `\u{`、`\u{zz}` 这类非法转义原样返回；合法的转义如 `\x41` 在 cooked 里是 `A`，`raw` 里仍是 `\x41`，同样原样保留。这是它能安全处理正则与路径的原因。第一个参数是被冻结的数组，多次调用同一个标签时拿到的是同一个数组，标签函数里不要修改它，也不要每次都重新分配。

| 特性 | 普通模板字面量 | 标签模板的 `raw` |
|---|---|---|
| 合法的转义序列 | 生效 | 原样保留 |
| 不合法的转义序列 | 语法错误 | 原样保留 |
| 插值 | 替换 | 作为单独的参数传入 |

标签模板最常见的用法是做转义。容器里写了一个把插值里的尖括号替换掉的标签，插入 `<script>` 之后得到的是 `&lt;script>`。这类标签的要点是只处理插值，不处理字面量部分，字面量是开发者写的，插值是用户给的。

## 反例集合

| 反例 | 实际发生了什么 | 正确做法 |
|---|---|---|
| 用 `===` 比较两个小数 | 0.30000000000000004 不等于 0.3 | 误差容限，或者用最小单位的整数 |
| 用 `Number` 存大 ID | 相邻的整数重合，`JSON.parse` 丢一位 | 字符串传输，或者 `BigInt` |
| `[NaN].indexOf(NaN)` | 返回负一，`NaN` 不等于自身 | `includes`，它用专门的判等规则 |
| 对类数组用展开运算符 | 抛 `TypeError` | `Array.from` |
| 一个迭代器交给两个消费者 | 第二个拿到空 | 从可迭代对象上各取新迭代器 |
| `Proxy` 陷阱对冻结属性说谎 | 抛 `TypeError` | 用 `Reflect` 如实转发 |
| `structuredClone` 一个类实例 | 方法丢失 | 工厂重建，或者接回原型 |
| 用 `JSON` 往返拷贝含 `Date` 的对象 | `Date` 变成字符串 | `structuredClone` |
| `-0` 被当成普通零 | 相等判断为真，取倒数时是负无穷 | 需要区分时用 `Object.is` |

最后一条补一句：`-0 === 0` 是 `true`，但一除以负零得到负无穷。容器里的结果与此一致。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `Number.EPSILON` | 常量 | 1 与大于 1 的最小浮点数之差 |
| `Number.isSafeInteger` | `(n) => boolean` | 是否在安全整数范围内 |
| `Number.MAX_SAFE_INTEGER` | 常量 | 2 的 53 次方减 1 |
| `BigInt` | `(v) => bigint` | 字面量加 `n` 后缀 |
| `BigInt.asIntN` | `(bits, v) => bigint` | 按固定位宽回绕 |
| `Symbol.iterator` | 方法 | 返回带 `next` 的迭代器，可带 `return` |
| `Reflect.get` | `(t, k, r?) => any` | 带接收者的转发 |
| `structuredClone` | `(v) => any` | 深拷贝，不保留类实例的原型 |
| `String.raw` | `(strings, ...vals) => string` | 取 `raw` 数组拼接 |

## Demo 简单示例

一个能安全处理大 ID 的响应解析，以及一个带资源释放的可迭代对象：

```js
// 大 ID 用正则先转成字符串，再交给 JSON.parse
function parseWithBigIds(text) {
  const quoted = text.replace(/"(\w*Id)":\s*(\d{16,})/g, '"$1":"$2"');
  return JSON.parse(quoted);
}
```

```js
// 可迭代对象：提前退出时关闭句柄
function openCursor(rows) {
  return {
    [Symbol.iterator]() {
      let i = 0; let closed = false;
      return {
        next: () => (closed || i >= rows.length ? { value: undefined, done: true } : { value: rows[i++], done: false }),
        return() { closed = true; console.log('cursor closed'); return { done: true }; },
      };
    },
  };
}
for (const row of openCursor([1, 2, 3])) { if (row === 2) break; }   // 打印 cursor closed
```

第一段把超过十五位的 ID 字段先加上引号，解析出来是字符串，不经过 `Number` 的精度损失。第二段演示 `return` 方法的用途，遍历被打断时释放资源。

## 项目难点与解决方案

### 难点一：列表里相邻两行的 ID 相同

订单列表用雪花 ID 做主键，前端渲染后有两行的键相同，React 报了重复的键。

原因是 ID 超过了安全整数范围，`JSON.parse` 之后相邻的两个值变成了同一个数。容器里 9007199254740993 解析之后得到的是 9007199254740992。

解决方案是后端把 ID 序列化成字符串，或者前端解析前用正则给长数字加引号。已经丢精度的数据没法恢复，必须在解析之前处理。

### 难点二：金额对不上几分钱

订单金额用小数累加，一万笔之后总额与银行的对账单差了几分。

原因是浮点累加的误差。单次误差很小，累加一万次就可见了。

解决方案是用最小单位的整数表示金额，分或者厘，展示时再除。比较时用误差容限，不用等号。

### 难点三：复制一个类实例之后方法不能用了

用 `structuredClone` 复制一个服务对象，复制出来的对象调用方法时报错。

原因是 `structuredClone` 不调用构造函数，按数据形态重建成普通对象，原型上的方法丢了。容器里克隆之后方法是 `undefined`，构造函数名变成 `Object`。

解决方案是需要保留行为的对象不走克隆，用工厂重建；纯数据的对象才用 `structuredClone`。

### 难点四：Proxy 包装后偶尔抛错

用 `Proxy` 给一个对象加访问日志，某些属性读取时抛 `TypeError`。

原因是对象上有不可写且不可配置的属性，陷阱在转发时改动了返回值或者没有如实报告，违反了不变量。

解决方案是所有陷阱都用 `Reflect` 的对应方法转发，参数原样传下去，不擅自修改结果。

## 面试考点精讲

### 题目1：0.1 加 0.2 怎么解释

【标准答案】

① 结论先行：`Number` 是六十四位浮点数，0.1 与 0.2 在二进制里都是无限循环小数，存的是近似值，相加之后的近似值与 0.3 的近似值不相等。结果是 0.30000000000000004，与 0.3 相差 5.55 乘十的负十七次方。

② 证据：容器里 `0.1 + 0.2 === 0.3` 是 `false`，差值的绝对值比 `Number.EPSILON` 小。`(0.1).toFixed(20)` 是 0.10000000000000000555，说明存下来的本来就不是精确的 0.1。

③ 处理方式：比较用误差容限，差值小于 `EPSILON` 的某个倍数即视为相等；展示用定位数的格式化；金额用最小单位的整数，分或者厘，从根本上不用小数。四舍五入到十位小数再除回去也能得到 0.3，但那是展示层的补救，不是比较的依据。

④ 整数的边界：安全整数的上限是 2 的 53 次方减 1，超过之后相邻的整数开始重合。容器里上限加一与加二得到同一个值，`JSON.parse` 解析一个大 ID 会丢一位。这是浮点数的另一个面，与小数精度是同一个原因。

【场景延伸】

- 订单金额累加差了几分钱。答：用整数表示最小单位，分或者厘。展示时再除，不要在小数上累加。
- 雪花 ID 当作对象的键。答：先转成字符串再用。超过安全范围的大数在 `Number` 里会重合，两个不同的 ID 可能对应同一个键。

【追问】

- 问：`Number.EPSILON` 是什么？答：1 与大于 1 的最小浮点数之间的差，约 2.22 乘十的负十六次方。它是比较两个浮点数时合理的误差容限的基准。
- 问：`BigInt` 能解决小数问题吗？答：不能，它只有整数。它能解决的是大整数重合的问题，代价是不能与 `Number` 混合运算、不能进 `Math`、不能被 `JSON.stringify`，除法向零取整，容器里 `10n / 3n` 是 3。
- 问：`-0` 与 `0` 有区别吗？答：用等号比较是相等的，但一除以负零得到负无穷。需要区分时用 `Object.is`。

【易错】

用 `toFixed` 之后的结果去做比较或者再做运算。`toFixed` 返回的是字符串，只适合展示；它掩盖了误差，没有消除误差。

### 题目2：深拷贝该用什么

【标准答案】

① 结论先行：按数据的形态选。普通数据结构用 `structuredClone`，它支持 `Date`、`Map`、`Set`、`RegExp`、`Error`、类型化数组与循环引用；纯 JSON 形态的数据用 `JSON` 往返也行；需要保留类实例的方法时不能用 `structuredClone`，要用工厂重建或者接回原型；只改一两层的不可变更新用展开语法做路径复制。

② `structuredClone` 能做的：容器里普通对象、`Date`、`Map`、`Set`、`RegExp`、类型化数组、`ArrayBuffer`、`Error` 全部克隆成功，原型保留。同一个克隆内部，被多处引用的同一个对象仍然是同一个引用。循环引用能处理。`Date` 克隆后仍是 `Date`，`JSON` 往返则把它变成了字符串。

③ `structuredClone` 不能做的：函数、`Symbol`、`WeakMap` 抛 `DataCloneError`。类实例能克隆，但方法丢失，构造函数名变成 `Object`，因为它不调用构造函数，只按数据形态重建。

④ 不要用深拷贝的场合：不可变更新只改一个字段时，整体深拷贝的成本与数据总量成正比。路径复制只复制从根到目标的路径，其余部分共用引用。

【场景延伸】

- 拷贝一个 `Map` 里面嵌套了 `Date`。答：`structuredClone`，`JSON` 往返会把 `Map` 变成空对象、把 `Date` 变成字符串。
- 拷贝一个带方法的类实例。答：不走克隆，用工厂或者构造函数重建，再把数据字段填进去。需要保留行为就不能丢原型。

【追问】

- 问：`JSON.parse(JSON.stringify(o))` 还有哪些坑？答：函数与 `undefined` 的属性被丢弃，`NaN` 变成 `null`，循环引用直接抛错，`Map` 与 `Set` 变成空对象。它只适合纯 JSON 形态的数据。
- 问：`structuredClone` 会复制原型链吗？答：不会保留自定义类的原型，只保留内置类型的。克隆类实例得到的是普通对象。
- 问：展开语法是深拷贝吗？答：不是，它是浅复制，只复制对象自己的属性，嵌套对象仍然共用引用。这正是路径复制的基础。

【易错】

把 `structuredClone` 当成万能深拷贝。它丢方法、拒绝函数，而且对大对象是整体复制。先问数据是什么形态、要不要保留行为、是不是只需要改一层。

### 题目3：Proxy 的陷阱里为什么要用 Reflect

【标准答案】

① 结论先行：两个理由。`Reflect` 的方法与陷阱一一对应，能把参数原样转发给目标，尤其是接收者；更重要的是它如实报告，能保持语言的不变量，而陷阱一旦对不可写、不可配置的属性说谎，就会抛 `TypeError`。

② 接收者：`Reflect.get(t, k, r)` 把第三个参数传下去，目标上的取值器里的 `this` 指向代理。直接写 `t[k]` 丢掉了这个信息，取值器拿到的是目标对象，继承场景下会读到错误的属性。

③ 不变量的证据：容器里把一个冻结的对象包进 `Proxy`。`get` 陷阱谎报另一个值时抛 `TypeError`，提示属性只读且不可配置；改成用 `Reflect.get` 转发就正常返回。`deleteProperty` 陷阱谎报删除成功同样抛 `TypeError`。

④ 用途定位：`Proxy` 适合做访问日志、响应式包装、参数校验这类不改变语义的增强。它不能用来违反对象已经对外承诺的性质，想伪造行为时要先确认目标对象没有被冻结或者密封。

【场景延伸】

- 给对象加读取日志。答：`get` 陷阱里打印之后用 `Reflect.get` 转发，三个参数都传下去。写入同理，用 `Reflect.set` 并返回它的结果。
- 响应式库里的代理对冻结的对象不生效。答：因为不变量不允许陷阱谎报。要拦截的目标不能被冻结，这也是一些响应式方案要求状态对象保持可写的原因。

【追问】

- 问：`Reflect` 与直接操作目标还有什么区别？答：返回值的形式不同。`Reflect.set` 返回布尔值表示是否成功，直接赋值在严格模式下失败会抛错。陷阱需要按规范返回布尔值，用 `Reflect` 最省事。
- 问：`Proxy` 能拦截 `in` 操作符吗？答：能，对应 `has` 陷阱，用 `Reflect.has` 转发。它同样受不变量约束，比如不能谎报某个不可配置的属性不存在。
- 问：迭代器的 `return` 方法是做什么的？答：遍历被提前打断时被调用，用来释放资源。容器里自定义的可迭代对象在循环中途 `break`，`return` 被调用了一次。

【易错】

在陷阱里直接读写目标对象而不经过 `Reflect`。小对象上看起来没问题，一旦有取值器、继承或者冻结属性，行为就与预期不符，而且出错信息指向的是代理而不是陷阱代码。

## 参考文档

- MDN 对 `Number` 精度的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number
- MDN 对 `BigInt` 的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt
- MDN 对迭代协议的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols
- MDN 对 `Proxy` 的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy
- MDN 对 `structuredClone` 的说明：https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone
- MDN 对模板字面量的说明：https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals

## 总结

`Number` 是六十四位浮点数。`0.1 + 0.2` 与 `0.3` 相差 5.55 乘十的负十七次方，比较要用误差容限，金额用最小单位的整数。超过安全整数范围后相邻整数重合，`JSON.parse` 解析大 ID 会丢一位，大数用 `BigInt` 或者字符串。

展开运算符只认迭代器，类数组要用 `Array.from`。数组的迭代器是活的，迭代器是一次性的，提前退出会调用 `return` 方法。

`Proxy` 的陷阱必须用 `Reflect` 转发，对冻结的属性说谎会抛 `TypeError`。`structuredClone` 支持内置类型与循环引用，但拒绝函数与 `Symbol`，类实例会丢方法。标签模板的 `raw` 保留未转义的原始文本。
