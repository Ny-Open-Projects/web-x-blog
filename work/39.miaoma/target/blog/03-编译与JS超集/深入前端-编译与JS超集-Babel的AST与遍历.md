# 深入前端: 编译与JS超集-Babel的AST与遍历

## 纲要

- **节点结构**：309 个字符的源码解析出 71 个节点，最大嵌套深度 11，`Identifier` 占了 30 个；每个节点都带 `type`、`start`、`end`、`loc`
- **遍历顺序**：深度优先，每个节点进入一次、退出一次，71 个节点对应 71 次进入与 71 次退出；改写子树之后，在退出阶段才能看到改完的结果
- **路径对象**：访问者拿到的是路径，不是节点；路径上挂着父节点、作用域和替换、删除、插入的方法
- **作用域**：绑定记录了声明种类与所有引用位置；`rename` 只改目标绑定及其引用，内层同名的独立绑定保留
- **插件顺序**：按数组顺序依次对整棵树访问，两个改函数名的插件顺序不同，结果一个是 `A_x`，一个是 `A_X`
- **口径**：容器内 @babel/core 7.29.17、Node v20.20.2，示例代码为自建最小复现，不代表仓库源码

---

Babel 的工作分三步：把源码解析成抽象语法树，让插件在树上遍历与改写，再把树生成回代码与 sourcemap。三步里插件开发者只碰中间那一步，但要把中间一步用好，得先知道树长什么样，知道遍历是按什么顺序发生的，知道作用域替你记了什么。这一篇全部围绕这几个问题给实测数据。所有输出来自容器内 @babel/core 7.29.17 的实跑。没有课程仓库可以引用，示例代码为自建最小复现。

## 节点结构

实验用的源码 309 个字符，含一条具名导入、一个箭头函数、一个导出函数，函数内部有一个数组映射、一个字符串拼接和一个内嵌函数。

| 指标 | 数值 |
|---|---|
| 源码长度 | 309 字符 |
| 节点总数 | 71 |
| 最大嵌套深度 | 11 |
| 出现最多的类型 | `Identifier` 30、`BinaryExpression` 7、`NumericLiteral` 5 |
| 其余常见类型 | `VariableDeclaration` 4、`VariableDeclarator` 4、`CallExpression` 3、`ImportSpecifier` 2、`StringLiteral` 2 |

`Identifier` 接近一半。每个变量名、函数名、导入名在树里都是一个 `Identifier` 节点，所以按名字找东西的插件访问 `Identifier` 是最直接的写法，也最容易踩坑，因为声明处的 `Identifier` 与引用处的 `Identifier` 类型相同，要靠上下文区分。

一个 `FunctionDeclaration` 节点的字段是 `type`、`start`、`end`、`loc`、`id`、`generator`、`async`、`params`、`body`。前四个是每个节点都有的元信息，`start` 与 `end` 是在源码里的字符偏移，`loc` 是行列位置；后五个是这个类型特有的。它的第一个参数是一个 `Identifier`，名字是 `name`，位置在第 3 行第 20 列，字符偏移 102。

导入语句的说明符也值得看一眼。`import { readFile, writeFile as write } from 'fs'` 解析出两个 `ImportSpecifier`，一个是 `readFile`，导入名与本地名相同；另一个记录了 `writeFile` 到 `write` 的改名。做按需导入改写的插件就是在这一层做文章。

```mermaid
flowchart TD
    S["源码字符串"] --> P["解析器 parser"]
    P --> A["AST<br/>File -> Program -> body 数组"]
    A --> T["遍历器 traverse<br/>带着插件的访问者走一遍"]
    T --> M["被改写过的 AST"]
    M --> G["生成器 generator"]
    G --> C["代码字符串"]
    G --> SM["sourcemap"]
```

节点上有一个规则决定了遍历器的实现：节点的哪些字段是子节点，是由类型定义决定的。`body` 是语句数组，`params` 是参数数组，`argument` 是单个节点，`name` 只是字符串。遍历器按类型的字段定义逐个进入，而不是把对象的所有属性都当成子节点。

## 遍历顺序与路径对象

遍历是深度优先的。每个节点先进入，然后依次进入它的子节点，子节点全部走完之后退出。容器里的数字是进入 71 次、退出 71 次，与节点总数一致。

访问者可以给某个类型写进入与退出两个回调，写成 `{ enter(p) {}, exit(p) {} }`；也可以只写一个函数，等价于进入回调。实验里在 `ReturnStatement` 上同时挂了两个回调，第一次遇到的是内嵌函数里那条 `return`，进入时它的父节点是 `BlockStatement`，退出时把它生成成代码是 `return label + total(x, 1);`。

退出阶段的价值在这里体现出来：进入时看到的是改写之前的子树，退出时子节点已经被其它插件或者本插件处理过了。需要「等子节点都处理完再决定怎么改」的逻辑写在退出回调里，比如常量折叠，必须先等子表达式都折叠完。

访问者收到的参数是路径，不是节点。节点在 `p.node` 上，路径上还有这些：

| 路径属性或方法 | 用途 |
|---|---|
| `p.node` | 当前节点 |
| `p.parent` | 父节点 |
| `p.parentPath` | 父路径，判断所处位置的语法上下文 |
| `p.scope` | 当前作用域 |
| `p.type` | 节点类型字符串 |
| `p.isReferencedIdentifier()` | 是不是一处引用，而不是声明 |
| `p.getFunctionParent()` | 最近的外层函数或程序 |
| `p.getStatementParent()` | 最近的外层语句 |
| `p.replaceWith()` | 用别的节点替换当前节点 |
| `p.remove()` | 从父节点里删掉当前节点 |
| `p.insertBefore()`、`p.insertAfter()` | 在同级插入兄弟语句 |

`parentPath` 的用处是把「同一种节点在不同位置」区分开。一个 `CallExpression` 可以是一条独立的语句，也可以是一个表达式的一部分。剔除 `console.log` 时，独立语句的位置直接删掉整条，表达式位置删掉会改变语法结构，只能替换成 `undefined`。

```mermaid
flowchart TD
    R["进入 ReturnStatement"] --> B1["进入 BinaryExpression"]
    B1 --> I1["进入 Identifier label<br/>退出"]
    B1 --> B2["进入 BinaryExpression 的右侧<br/>CallExpression"]
    B2 --> E["退出 BinaryExpression<br/>子节点都处理完了"]
    E --> X["退出 ReturnStatement<br/>生成代码看最终结果"]
```

## 作用域

遍历器在走树的同时维护作用域信息。每个函数、块、程序是一个作用域，作用域里记录绑定，一个绑定对应一个声明，带着声明的种类、所有引用它的路径、以及值是否从未被重新赋值。

在导出函数 `run` 的作用域里查 `total`：绑定种类是 `const`，引用 1 处，`constant` 为 `true`。同一个作用域里查 `label`，引用 1 处。源码在内嵌函数里又声明了一个同名的 `label`，那是另一个绑定，属于内层作用域。

| 查询 | 结果 |
|---|---|
| `p.scope.block` 的类型 | `FunctionDeclaration` |
| `getBinding('total').kind` | `const` |
| `getBinding('total').referencePaths.length` | 1 |
| `getBinding('total').constant` | `true` |
| `run` 作用域里 `label` 的引用数 | 1 |

作用域最实用的能力是改名。`p.scope.rename('label', 'renamed')` 改的是当前作用域里那个绑定：声明处的标识符、指向这个绑定的引用，必要时给冲突的名字让路。容器里外层绑定的声明与引用 2 处改成了 `renamed`；内层函数自己声明的同名 `label` 属于另一个绑定，保留原名，输出里旧名字仍在。因为内外两层各自遮蔽，改名前后语义不变。手写正则做这件事不可能做对，因为区分「这个名字指的是哪个声明」需要作用域信息。

插件里的两类常见需求都建立在这上面。一是安全地引入一个新名字，用 `scope.generateUid('fs_ns')`，它会在当前作用域里找不冲突的名字。二是判断一个名字在当前位置指向哪个声明，用 `scope.getBinding(name)`，拿到绑定之后读 `referencePaths` 就能定位全部使用处。

## 生成器与 sourcemap

生成器把树转回字符串，同时可以产出 sourcemap。容器里对同一棵树的几组数字：

| 输出 | 结果 |
|---|---|
| 默认格式化输出 | 318 字符 |
| sourcemap 的映射 | 11 行、92 个片段，`sources` 为 `in.js` |
| 压缩模式 | 250 字符，单行 |
| 仅解析，200 次取平均 | 0.33 毫秒 |
| 解析加一次空遍历，200 次取平均 | 0.72 毫秒 |

输出比输入长 9 个字符，是生成器把省略的括号与分号补齐了。sourcemap 的映射按生成后的行分段，每行再分成若干片段，每个片段记录「生成位置对应源码的哪个位置」。92 个片段对 71 个节点是合理的量级，因为一个节点可能对应多个片段。

耗时那两行给的是量级感：这个尺寸的文件解析 0.33 毫秒，遍历再花 0.39 毫秒。实际项目里单个文件比这大得多，而且插件在访问者里做的工作常常比遍历本身重得多，优化插件时先量访问者里的逻辑，再怀疑遍历器。

生成 sourcemap 要走 `transformSync` 这个总入口并打开 `sourceMaps`，只调用生成器而不带原始位置信息时映射是空的。节点上的 `loc` 就是 sourcemap 的数据来源，插件新建节点时如果不给 `loc`，映射会在那一处断开，调试时断点落不到源码上。

## 插件的写法与顺序

一个插件是一个函数，接收 `api` 与选项，返回一个带名字与访问者的对象。访问者的键是节点类型，值是回调或者带进入与退出的对象。选项通过第二个参数进来，插件里不要去读全局配置。

实验里写了一个把具名导入改成命名空间访问的插件：`import { readFile, writeFile as write } from 'fs'` 变成 `import * as _fs_ns from 'fs'`，原来用到 `readFile` 的地方变成 `_fs_ns.readFile`。源码里故意声明了一个叫 `fs_ns` 的用户变量，插件用 `generateUid` 生成的名字自动避开了它，带了下划线前缀。

插件顺序按数组顺序，每个插件完整地访问一遍整棵树，然后轮到下一个。实验里两个改函数名的插件，一个把名字转大写，一个在名字后面加 `_x`：

| 顺序 | 结果 |
|---|---|
| 先转大写，再加后缀 | `function A_x()` 与 `function B_x()` |
| 先加后缀，再转大写 | `function A_X()` 与 `function B_X()` |

两个函数声明，两个插件，进入 4 次、退出 4 次，每个插件对每个函数都访问了一次。同一个插件在数组里列两次，无论选项是否相同，都会直接报 `Duplicate plugin/preset detected`，并要求给它们各自起一个唯一的名字，写法是元组的第三项。想对同一棵树用两套选项跑同一个插件，就得这样写。

```mermaid
sequenceDiagram
    participant B as Babel
    participant P1 as 插件一
    participant P2 as 插件二
    B->>P1: 整棵树访问一遍
    P1-->>B: 改写后的树
    B->>P2: 在改写后的树上再访问一遍
    P2-->>B: 最终的树
    Note over B,P2: 后面的插件看到的是前面插件改过的结果
```

两条经验。需要看「别人改完之后」的结果的插件放后面，并用退出回调；会大面积改写结构的插件，比如把箭头函数改成普通函数的那种，尽量放在依赖函数形态的插件之前或者由同一个构建步骤统一处理。插件之间不传递消息，要协作只能约定谁先谁后。

## API 速览

| 接口 | 签名 | 说明 |
|---|---|---|
| `parser.parse` | `(src, opts) => File` | `sourceType` 设为 `module` |
| `traverse` | `(ast, visitors)` | 默认导出，访问者键为节点类型 |
| `generate` | `(ast, opts) => { code, map }` | `minified` 压缩输出 |
| `transformSync` | `(src, opts) => { code, map, ast }` | 总入口，可开 `sourceMaps` |
| `t.isXxx` | `(node, props?) => boolean` | 类型判断，可同时匹配属性 |
| `t.identifier` 等 | 构造函数 | 新建节点 |
| `scope.getBinding` | `(name) => Binding` | `kind`、`referencePaths`、`constant` |
| `scope.rename` | `(from, to)` | 改声明与全部引用 |
| `scope.generateUid` | `(name) => string` | 生成不冲突的名字 |
| `p.replaceWith` | `(node)` | 替换当前节点 |
| `p.remove` | `()` | 删除当前节点 |

## Demo 简单示例

一个带选项的插件：剔除 `console` 调用，保留选项里列出的方法。语句位置的调用整条删掉，表达式位置的调用替换成 `undefined`，否则会破坏语法结构。

```js
function stripConsole(api, opts = {}) {
  api.assertVersion(7);
  const { types: t } = api;
  const keep = new Set(opts.keep || []);
  let removed = 0;
  return {
    name: 'strip-console',
    visitor: {
      CallExpression(p) {
        const c = p.node.callee;
        if (!t.isMemberExpression(c) || !t.isIdentifier(c.object, { name: 'console' })) return;
        const key = c.computed ? c.property.value : c.property.name;
        if (keep.has(key)) return;
        removed++;
        if (p.parentPath.isExpressionStatement()) p.remove();
        else p.replaceWith(t.identifier('undefined'));
      },
    },
    post() { console.log('removed ' + removed + ' calls'); },
  };
}
```

输入是 168 个字符：

```js
const sum = (a, b) => { console.trace('in'); console.log('sum'); return a + b; };
const r = console.log('side') || sum(1, 2);
export const v = console.debug('x') ?? 1;
```

选项 `keep` 为空时剔除 4 处调用，输出 109 个字符：

```js
const sum = (a, b) => {
  return a + b;
};
const r = undefined || sum(1, 2);
export const v = undefined ?? 1;
```

选项 `keep` 为 `['log']` 时剔除 2 处，输出 141 个字符，两处 `console.log` 原样保留：

```js
const sum = (a, b) => {
  console.log('sum');
  return a + b;
};
const r = console.log('side') || sum(1, 2);
export const v = undefined ?? 1;
```

对照两份输出可以看到三种位置的处理。函数体里单独成句的调用被删掉，函数体只剩 `return`。作为逻辑或运算左侧的调用不能删，被替换成 `undefined`，运行时短路行为与原来一致。空值合并左侧的 `console.debug` 同理。整个插件只访问一种节点类型，位置判断靠 `parentPath`，名字不靠硬编码；成员访问用 `computed` 区分点号写法与 `console['log']` 这样的下标写法，两种写法取键的方式不同。这就是一个最小可用的 Babel 插件的全貌。

## 项目难点与解决方案

### 难点一：按名字替换把声明也改了

一个插件要把某处的变量名统一换掉，用了访问 `Identifier` 的方式，结果把同名的另一个变量也换了。

原因是只按名字匹配，没有查这个 `Identifier` 指向哪个绑定。同名在不同作用域里是不同的变量。

解决方案是先判断是引用还是声明，再用 `p.scope.getBinding(p.node.name)` 拿到绑定，与要替换的绑定比对是否同一个。要改名直接用 `scope.rename`，不要手写替换。

### 难点二：插件生成的名字与用户代码撞了

插件往代码里注入一个临时变量，叫 `tmp`，某个文件里用户正好也声明了 `tmp`，运行时报错。

原因是注入的名字是硬编码的。容器里的实验插件用 `generateUid` 生成了 `_fs_ns`，自动避开了用户的 `fs_ns`。

解决方案是所有注入的名字都走 `scope.generateUid`，它会检查当前作用域及其上层是否已有同名。

### 难点三：常量折叠只折了一层

写了一个把 `!true` 折叠成 `false` 的插件，对 `!(a === 'x')` 这种嵌套的情况不生效。

原因是写在进入回调里，进入时子表达式还没被处理。容器里的常量折叠插件把三个回调都写在退出阶段。

解决方案是需要子节点先处理好的逻辑放退出回调，并在替换之后重新访问替换出来的节点，让它能被再折叠一次。

### 难点四：两个插件互相干扰

一个插件改函数名，另一个插件在函数名上做标记，上线后发现有的函数标记对了有的不对。

原因是两个插件各自访问整棵树，顺序决定了谁看到的是谁改过的结果。容器里两个插件的顺序对调，结果是 `A_x` 与 `A_X` 的区别。

解决方案是明确插件顺序并写进配置注释里；有依赖关系的逻辑合并到同一个插件，用退出回调保证看到的是最终形态。

## 面试考点精讲

### 题目1：Babel 的处理流程分几步，AST 是什么

【标准答案】

① 结论先行：三步。解析把源码字符串变成抽象语法树，转换让插件在树上遍历与改写，生成把树变回代码并可以同时产出 sourcemap。三步之间传递的都是同一个树对象。

② AST 是什么：一个按语法结构嵌套的对象树，最外层是 `File`，下面是 `Program`，再往下是语句数组。每个节点有一个 `type` 字段表示种类，带 `start`、`end`、`loc` 三个位置信息，其余字段由类型决定。容器里一个 `FunctionDeclaration` 的字段是 `type`、`start`、`end`、`loc`、`id`、`generator`、`async`、`params`、`body`。

③ 规模感：309 个字符的源码解析出 71 个节点，最大嵌套深度 11。`Identifier` 最多，有 30 个，因为每个名字都是一个节点。解析的平均耗时是 0.33 毫秒，是 200 次运行的均值。

④ 哪些字段是子节点由类型定义决定。`body` 是语句数组，`params` 是参数数组，`name` 只是字符串。遍历器据此决定往哪里走，不会把普通属性当成节点。

【场景延伸】

- 要统计一个文件里用了哪些全局函数调用。答：解析之后遍历 `CallExpression`，看被调用者是不是一个没有绑定记录的 `Identifier`。有绑定的是局部函数，没有的是全局。
- 要给每个函数前面自动插一行日志。答：遍历 `FunctionDeclaration`，在路径上调用 `insertBefore`。注意只对语句位置的函数声明这么做，表达式位置的函数没有兄弟语句可插。

【追问】

- 问：节点上的 `loc` 与 `start` 有什么区别？答：`start` 是字符偏移，`loc` 是行列与偏移的对象。sourcemap 用的是行列，报错定位用偏移更方便。两者在解析时同时生成。
- 问：抽象语法树与具体语法树有什么区别？答：具体语法树保留括号、分号、注释这些书写细节，抽象语法树只保留语义结构。Babel 的树是抽象语法树，但保留了 `extra` 字段来记录括号之类的信息，生成时能尽量还原。
- 问：解析 309 个字符要 0.33 毫秒，大文件会是线性增长吗？答：解析本身接近线性，遍历也是，每个节点访问一次。实际项目里的非线性来自插件在访问者里做的查询，比如反复查作用域。

【易错】

把节点对象的所有属性都当成子节点去递归。`loc`、`extra`、`start` 这些不是节点，遍历它们会出错或者做无用功。用遍历器，或者只对带 `type` 属性的值递归。

### 题目2：访问者里的进入与退出有什么区别，路径是什么

【标准答案】

① 结论先行：遍历是深度优先，每个节点先进入，再进入子节点，子节点全部结束之后退出。容器里 71 个节点对应 71 次进入与 71 次退出。进入时看到的是改写前的子树，退出时子节点已经处理完。

② 访问者的写法：给某个类型写一个函数，等价于进入回调；写成带 `enter` 与 `exit` 两个方法的对象，两个阶段都能处理。常量折叠、类型收窄这类依赖子节点结果的逻辑写在退出回调里。

③ 路径是访问者收到的参数。节点在 `p.node`，路径上还有 `parent`、`parentPath`、`scope` 以及替换、删除、插入的方法。`parentPath` 用来判断当前节点处在什么语法位置，比如 `CallExpression` 是不是一条独立语句。

④ 改写节点之后遍历器会重新访问替换出来的节点。这意味着一个把 `A` 替换成「包含 `A` 的结构」的插件可能无限循环，必须在替换时跳过对替换结果的访问或者保证替换结果不再匹配。

【场景延伸】

- 把所有的 `console.log` 语句删掉，但作为表达式一部分的调用不能直接删。答：用 `p.parentPath.isExpressionStatement()` 判断位置，是语句就 `remove`，不是就 `replaceWith(t.identifier('undefined'))`。
- 把 `if (true) { a } else { b }` 化简成 `a`。答：写在 `exit` 里，等条件表达式先被折叠成布尔字面量，再判断 `test` 是不是 `BooleanLiteral`，然后 `replaceWith` 对应的分支。

【追问】

- 问：`p.parent` 与 `p.parentPath` 有什么区别？答：前者是父节点，后者是父路径。节点上没有任何方法，要调用 `isExpressionStatement` 这类判断得用路径。
- 问：在遍历中替换节点，访问者会被重新触发吗？答：会，替换出来的新节点会被重新访问。顺序测试里的两个插件是原地改 `node.id.name`，没有调用 `replaceWith`，所以各访问一次；这不能反过来证明替换不会重访，一旦调用 `replaceWith` 就会重访。
- 问：同一个插件能用两套选项跑两次吗？答：直接列两次会报「检测到重复的插件或预设」，容器里实测抛出了这个错误。要在元组里加第三项作为唯一名字，两个实例才会被当作不同的插件。
- 问：遍历一棵树的时间复杂度是多少？答：每个节点进入与退出各一次，是节点数的线性函数。容器里解析 0.33 毫秒，解析加遍历 0.72 毫秒，遍历本身与解析耗时在同一量级。

【易错】

在进入回调里读取子表达式的值并据此做决定。此时子表达式可能还没有被其它插件处理，读到的是中间状态。要么改到退出回调，要么把有依赖关系的逻辑合并到同一个插件里。

### 题目3：Babel 的作用域记录了什么，插件该怎么用它

【标准答案】

① 结论先行：作用域记录每个声明的绑定。一个绑定包含声明的路径、种类、所有引用的路径、值是否从未被重新赋值。遍历器在走树时维护它，访问者通过 `p.scope` 拿到当前作用域。

② 绑定的字段：容器里在导出函数 `run` 的作用域里查 `total`，`kind` 是 `const`，`referencePaths` 长度是 1，`constant` 是 `true`。`scope.block` 是这个函数声明本身。`let` 与 `var` 的绑定 `constant` 取决于是否被重新赋值。

③ 改名：`scope.rename('label', 'renamed')` 改目标绑定的声明与指向它的引用，并处理名字冲突。容器里外层绑定的声明与引用 2 处改成 `renamed`，内层自己的同名绑定保留，输出中旧名仍在，但遮蔽语义不变。按文本替换做不到这一点，因为区分同名不同义的标识符需要作用域。

④ 生成名字：`scope.generateUid('fs_ns')` 在当前作用域及其上层查找是否冲突，必要时加下划线前缀或者数字后缀。实验插件在源码已有 `fs_ns` 变量的情况下生成了 `_fs_ns`。

【场景延伸】

- 给每个模块注入一个辅助函数。答：用 `generateUid` 取名，通过路径的 `pushContainer` 或者 `insertBefore` 放到程序顶层，不要硬编码名字。
- 判断一个函数是不是只被调用了一次，想内联它。答：`getBinding(name).referencePaths` 给出全部引用，长度为 1 并且绑定的路径是函数声明时才可以内联。

【追问】

- 问：`binding.constant` 是什么意思？答：表示绑定初始化之后有没有被重新赋值。`const` 声明的一定是 `true`；`let` 声明后没有再赋值也是 `true`。可用于判断能不能安全地内联或者缓存。
- 问：`scope.rename` 会改到子作用域里的同名变量吗？答：不会。它按绑定区分，只改当前作用域里那个绑定的声明与指向它的引用。内层函数自己声明的同名变量属于另一个绑定，保留原名，输出里旧名字仍在；内外两层各自遮蔽，改名前后语义不变。
- 问：怎么知道一个 `Identifier` 是声明还是引用？答：看它的父节点，声明的父节点是 `VariableDeclarator`、`FunctionDeclaration` 的 `id` 等；或者用路径的 `isReferencedIdentifier()`。两种都比只看名字可靠。

【易错】

在访问者里用字符串拼接造一个新名字注入代码。硬编码的名字迟早与用户代码撞上，而且撞上时只在某一个文件里报错。一律走 `generateUid`。

## 参考文档

- Babel 手册：https://babeljs.io/docs/handbook
- Babel 插件手册的 AST 节点说明：https://babeljs.io/docs/babel-types
- @babel/parser 的选项说明：https://babeljs.io/docs/babel-parser
- @babel/traverse 的接口说明：https://babeljs.io/docs/babel-traverse
- @babel/generator 的选项说明：https://babeljs.io/docs/babel-generator
- Babel 文档里关于插件顺序的说明：https://babeljs.io/docs/plugins

## 总结

309 个字符的源码解析出 71 个节点，最大深度 11，`Identifier` 占 30 个。节点带 `type`、`start`、`end`、`loc`，其余字段由类型决定，哪些字段是子节点也由类型决定。

遍历是深度优先，进入 71 次、退出 71 次。进入时看到的是改写前的子树，退出时子节点已处理完，依赖子节点结果的逻辑写在退出回调里。访问者收到的是路径，上面挂着父节点、作用域与改写方法，`parentPath` 用来判断语法位置。

作用域记录绑定的种类与全部引用。`rename` 只改目标绑定的声明与引用，同名的独立绑定不受影响；`generateUid` 自动避开冲突的名字。

插件按数组顺序各访问一遍整棵树，后面的看到的是前面改过的结果。同一文件默认输出 318 字符，sourcemap 11 行 92 个片段，压缩后 250 字符单行。
