# 深入前端: 设计思想-链表与Fiber遍历

> 素材讲链表时用了「手拉手」的比喻：每个节点存着自己的数据，再用一个 `next` 指向下一个节点。这个结构在前端框架里不只是用来增删节点，更重要的是它决定遍历的次序与恢复点。本篇只写遍历路径本身，不重复综合篇已经写过的「为什么不用数组」和双缓存指针。

## 纲要

- 链表节点由 `data` 与 `next` 两部分组成，`LinkedList` 用 `head` 指向第一个节点，追加用 `append`，查找用 `search`，删除用 `delete`。
- 素材里的 `append` 先判 `head` 是否为空，再让 `current` 从头节点沿 `next` 走到尾部；`search` 同样靠 `current = current.next` 一步一步推进。
- 删除节点的关键是拿到前驱：把前驱的 `next` 从当前节点改指向下下个节点，链表就跳过了一个节点，素材用「一指向三」描述这一步。
- 树的遍历与链表遍历同源：多叉树节点用 `children` 存多个孩子，二叉树节点用 `left` 与 `right`；换成链式组织后，深度优先就是沿一条指针链走到底再回退。
- 素材还讲了快慢指针：快指针一次走两步，慢指针一次走一步，在循环链表里两者终会相遇；这四个字背后是「链表只能顺着指针走」这一前提。
- React Fiber 的遍历按素材给到的抽象，是树结构加上大量 `next` 一类指针的产物；本篇停在遍历次序层，不展开素材没有逐行演示的内部字段名。

## 问题背景：从「手拉手」到遍历次序

素材在讲链表时特意说，它没法直接靠 JavaScript 的某个内置特性实现，得自己写节点。节点有两件事：一份数据，一个指向下一个节点的指针。素材先叫它 `element`，随后统一用 `data`；指针叫 `next`，作用是「拉手」。多个节点串起来后，第一个节点叫头节点，`LinkedList` 用 `head` 指向它。

这个结构最容易被误解成「数组的替代品」。素材的原话更准确：只有把这些数据结构整体掌握之后，回头再看框架源码才更容易，因为里面会涉及大量 `next` 指针。也就是说，链表的价值不只是 O(1) 插入删除，而是它把「下一步去哪里」显式写进了节点本身。只要手里有一个节点，就能沿指针继续走；不需要知道整体长度，也不需要随机访问的下标。

前端框架里的遍历恰好需要这个性质。一次渲染工作可以被拆成小单元，走一步、停一下、再走一步；恢复时只要记住当前节点，就能沿着指针继续。素材把 React Fiber 明确列为树结构的代表，并说它和链表、树的知识连在一起；本篇就把这条连接讲透。

边界先写清楚：综合篇已经解释过「Fiber 为什么不用数组」和双缓存的意义，本篇不重复那两条论证，只回答「沿指针怎么走、走完怎么判断、中断后怎么恢复」。素材没有逐行给出的内部字段，本篇也不编造字段名。

## 链表的基本动作：append、search 与 delete

素材用 `LinkedList` 封装了三个动作，逻辑全都建立在 `current` 这个游走指针上。

| 动作 | 素材写法 | 指针动作 | 复杂度 |
|---|---|---|---|
| 追加 | `append` | `head` 为空就建头节点，否则走到 `current.next === null` | O(n) |
| 查找 | `search` | 从 `head` 出发，逐节点比对 `data` | O(n) |
| 删除 | `delete` | 找到 `current` 与它的前驱，改写前驱的 `next` | O(n) |

`append` 的第一步是判空：`head` 为空时直接把新节点设为头节点。第二步是初始化 `current = this.head`，然后 `while` 循环沿 `next` 一直走，直到 `current.next` 为空，说明到了尾部，把新节点接上去。素材强调这一步就是在找「最后一只手」。

`search` 的循环更直接：比对当前节点的 `data`，相同就返回 `current`，不同就执行 `current = current.next`。素材现场演示了找到 `456` 与找不到 `888` 两种情况，后者返回空值，正好可以作为循环终止信号。

删除最绕。素材的演示是：一、二、三三个节点手拉手，要删掉二，就让一的 `next` 直接指向三。实际代码里必须同时拿着前驱和当前节点，否则走到 `current` 时已经不知道前面是谁。这就是链表删除必须找前驱的原因。

```javascript
class Node {
  constructor(data) {
    this.data = data;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null;
  }

  append(data) {
    const node = new Node(data);
    if (this.head === null) {
      this.head = node;
      return node;
    }
    let current = this.head;
    while (current.next !== null) {
      current = current.next;
    }
    current.next = node;
    return node;
  }

  search(data) {
    let current = this.head;
    while (current !== null) {
      if (current.data === data) return current;
      current = current.next;
    }
    return null;
  }

  delete(data) {
    let previous = null;
    let current = this.head;
    while (current !== null) {
      if (current.data === data) {
        if (previous === null) {
          this.head = current.next;
        } else {
          previous.next = current.next;
        }
        return current;
      }
      previous = current;
      current = current.next;
    }
    return null;
  }
}
```

素材还提到哨兵节点：可以在 `head` 前面人为放一个不存业务数据的节点，这样删除第一个真实节点时也有前驱，代码就不用写分支。这是空间换代码复杂度的典型做法。

```mermaid
flowchart LR
    H[head] --> N1[节点 data=1]
    N1 -- next --> N2[节点 data=2]
    N2 -- next --> N3[节点 data=3]
    N3 -- next --> E[null]
    N2 -. 删除时前驱 next 改指向 N3 .-> N3
```

## 从链表到树：children、left 与 right

素材讲树时先说它和链表的相似处：链表是一对一的手拉手，树是一对多。多叉树节点用 `children` 数组存孩子，`new TreeNode` 后用 `root.children.push` 把节点挂上去；二叉树把 `children` 换成 `left` 与 `right` 两个属性，节点形状就从「多个孩子」变成「左右两个方向」。

这三种组织方式的遍历都可以还原成同一件事：沿着一个明确的指针往下走，走到没有下一步时回退。

| 结构 | 下一步从哪里来 | 遍历形状 |
|---|---|---|
| 链表 | `current.next` | 一路向后，只有一条路径 |
| 多叉树 | `children` 中的每一项 | 深度优先时逐孩子递归 |
| 二叉树 | `left` 与 `right` | 先左后右，回退后再取右 |

素材现场演示的 `BinaryTree.insert` 用的是队列做层级插入，但那讲的是「建树」，不是「遍历」。遍历如果也用队列，得到层序；如果改用栈或递归沿 `left`、`right` 走，得到深度序。结构决定次序，次序决定适用场景。

## Fiber 遍历：沿指针走，停在任何一步

素材把 React Fiber 树列为树结构的典型，并在讲链表收尾时说，看框架源码会看到大量 `next` 一类指针。把这两处合起来，就能得到遍历层的核心结论：**工作单元之间存在显式链接，遍历进度可以用「当前在哪个节点」表达**。

数组遍历的进度是下标，恢复时要保证数组没被改过；链表式遍历的进度是一个节点引用，恢复时只要这个节点还在、它的链接还在，就能继续往下走。素材讲链表删除时强调要改前驱的 `next`，这在遍历场景里变成一条纪律：遍历过程中改动链接，必须同步更新游走指针，否则下一步会跳到错误节点或提前结束。

由于素材没有逐行演示 Fiber 内部字段，本篇不写那些字段名，只描述可验证的三条性质：

1. 遍历沿着节点之间的链接前进，不需要随机访问。
2. 一次只处理一个节点，处理完再决定下一步去哪里。
3. 中断后从当前节点恢复，恢复点是一个引用而不是一个全局下标。

这三条已经足以解释为什么链表式结构和可中断渲染天然契合。综合篇讲过双缓存与「为什么不用数组」，这里不重复。

## 快慢指针：链表只能顺着走带来的技巧

素材在高频算法课里讲了快慢指针：两个指针从同一位置出发，快指针一次走两步，慢指针一次走一步；素材用循环链表举例，快指针绕回来后会与慢指针相遇。这套技巧成立的前提就是链表只能沿 `next` 前进，不能像数组那样按下标跳。

同一节课还提到 Vue 三的 diff 里用了四个指针，从两个数组两端向中间收敛，覆盖所有节点。把这两处放在一起看，能得到一个很有用的对照：数组能做多指针随机跳跃，链表通常只能做单向或双向顺序推进。选型时先问「能不能随机访问」，再问「遍历到一半要不要改链接」。

## API 速览

| API 或标识符 | 出处与形态 | 本篇用途 |
|---|---|---|
| `Node` | 素材中的链表节点类 | 承载 `data` 与 `next` |
| `data` | 素材中节点的数据字段 | 比对与返回目标 |
| `next` | 素材中指向下一节点的指针 | 驱动游走与链接改写 |
| `head` | 素材中链表的头指针 | 遍历起点与删除边界 |
| `append` | 素材中的追加方法 | 走到尾部后接新节点 |
| `search` | 素材中的查找方法 | 逐节点比对 `data` |
| `delete` | 素材中的删除方法 | 改写前驱的 `next` |
| `children` | 素材中的多叉树孩子数组 | 展示一对多的遍历来源 |
| `left` / `right` | 素材中的二叉树属性 | 展示二叉树的两个方向 |
| `BinaryTree.insert` | 素材中的层级插入方法 | 对照建树与遍历的差别 |

## Demo 简单示例

下面这段 Demo 使用素材里的 `Node`、`LinkedList`、`append`、`search`、`delete`，再用 `current = current.next` 做一次完整遍历。它没有引入素材之外的字段名，演示的正是「进度就是一个节点引用」。

```javascript
class Node {
  constructor(data) {
    this.data = data;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null;
  }

  append(data) {
    const node = new Node(data);
    if (this.head === null) {
      this.head = node;
      return node;
    }
    let current = this.head;
    while (current.next !== null) {
      current = current.next;
    }
    current.next = node;
    return node;
  }

  search(data) {
    let current = this.head;
    while (current !== null) {
      if (current.data === data) return current;
      current = current.next;
    }
    return null;
  }

  delete(data) {
    let previous = null;
    let current = this.head;
    while (current !== null) {
      if (current.data === data) {
        if (previous === null) {
          this.head = current.next;
        } else {
          previous.next = current.next;
        }
        return current;
      }
      previous = current;
      current = current.next;
    }
    return null;
  }

  walk(visit) {
    let current = this.head;
    while (current !== null) {
      visit(current.data);
      current = current.next;
    }
  }
}

const list = new LinkedList();
list.append('A');
list.append('B');
list.append('C');
list.walk(value => console.log(value));
list.delete('B');
list.walk(value => console.log(value));
console.log(list.search('C') !== null);
```

`walk` 的循环体只有两行：访问当前节点，再把 `current` 指向 `current.next`。把这两行拆开，就得到一个可暂停的遍历器；这正是链表式遍历与框架工作循环的连接点。

## 项目难点与解决方案

### 难点一：遍历过程中改链接导致漏节点

- 现状：一边遍历一边删除满足条件的节点，删除后下一次仍从被删节点的 `next` 取值，某些节点被跳过。
- 原因：删除会改写前驱的 `next`，而游走指针如果还停在旧节点上，下一步的取法就会与新链接不一致。素材的 `delete` 之所以同时保留 `previous` 与 `current`，就是为了让链接改写有明确落点。
- 解法：先保存 `next = current.next` 再执行删除，随后让 `current` 用保存下来的引用继续走；或者把删除延后到遍历结束后统一做。判据是「改链接前先确定下一步」。

### 难点二：把建树次序当成遍历次序

- 现状：用队列按层插入节点后，直接按插入顺序做业务处理，结果子项先于父项被处理。
- 原因：素材的 `BinaryTree.insert` 用队列保证的是层级插入位置，不是遍历输出次序。插入顺序与访问顺序是两件事，前者由 `left` 与 `right` 的空位决定，后者由遍历结构决定。
- 解法：明确写出遍历器。要层序就用队列，从队头取；要深度序就用栈或沿 `left`、`right` 递归。不要拿插入数组当遍历结果。

### 难点三：中断恢复点保存成下标

- 现状：一个长列表的增量处理用数组下标记进度，中途插入一条数据后，后续处理整体错位。
- 原因：下标依赖数组位置稳定，链表或树结构里更稳定的进度表达是节点引用。素材反复强调 `next` 指针决定下一步，引用本身携带了位置信息。
- 解法：把进度保存成当前节点引用；恢复时从该节点继续取 `next` 或 `children`。若必须保存成序号，就在改动链接时同步修正序号，代价明显更高。

## 面试考点精讲

### 题目1：链表的 `append`、`search`、`delete` 都靠什么推进？为什么要保留 `previous`？

**【标准答案】**
> 三个方法都靠 `current = current.next` 沿链推进；删除必须保留 `previous`，因为改写链接需要前驱节点。

① **共同骨架**：素材里的三个方法都从 `head` 出发，`append` 走到 `current.next === null` 的尾部，`search` 比对 `current.data`，`delete` 找到目标节点。差别只在找到之后做什么。

② **删除的落点**：链表节点只存向后的 `next`，不存向前的指针。要跳过 `current`，必须把 `previous.next` 改成 `current.next`；没有 `previous` 就无法完成这一步。素材把它描述成让一直接指向三。

③ **头节点特例**：删除的节点如果是 `head`，没有前驱可改，只能把 `head` 移到 `current.next`。素材提到哨兵节点可以消除这个分支，用一个不存业务的虚拟头节点提供前驱。

④ **复杂度取舍**：三个操作都要从 `head` 走一趟，时间复杂度都是 O(n)；删除本身只改一次指针，是 O(1)。把「查找成本」和「改链成本」分开说，答案才完整。

**【机制串联】**
从 `head` 初始化 `current` → 沿 `next` 逐节点推进 → 找到目标后用 `previous.next = current.next` 跳过它 → 链接重建完成，后续遍历按新链走。

**【场景延伸】**
- 如果要频繁删除已知节点。答：单向链表仍要找前驱，改用双向结构或保存前驱引用，才能把删除稳定在 O(1)。
- 如果头节点为空还要 `search`。答：`current` 初始化为 `null`，循环不进入，直接返回空值，不需要额外越界处理。

**【追问】**
- `append` 为什么要先判 `head` 为空。答：空链表没有尾部可找，必须先把新节点设为头节点，否则 `current.next` 会在空引用上取值。
- 哨兵节点省掉了什么。答：省掉删除头节点的分支，因为真实头节点前面永远有一个虚拟前驱。

**【易错】** 只说删除是 O(1)，忽略找到目标必须沿 `next` 走一趟，实际整体是 O(n)。

### 题目2：快慢指针为什么能判断循环链表？

**【标准答案】**
> 因为链表只能沿 `next` 前进，快指针每次两步、慢指针每次一步，存在环时快指针必然绕回并追上慢指针。

① **前提**：素材强调链表靠 `next` 手拉手，不能像数组那样按下标随机跳。快慢指针的全部推理都建立在这个单向前进步上。

② **速度差**：素材现场演示快指针一次走两步、慢指针一次走一步，并把它类比为追及问题。速度差固定为一步，只要路径闭合，两者之间的距离就会不断缩小直到相遇。

③ **终止条件**：相遇说明存在环；快指针先走到 `null` 说明没有环。两种结局互斥，循环必须同时检查这两个出口，不能只写其中一个。

④ **边界**：空链表和单节点链表要先判空或保证步长检查，否则快指针第二步可能取到空引用。素材里「快指针又走回来了」的演示默认了链表已成形。

**【机制串联】**
快慢指针同从 `head` 出发 → 快走两步慢走一步 → 无环时快先到 `null` → 有环时快绕回并缩小差距 → 相遇判定有环。

**【场景延伸】**
- 如果要找环的入口。答：相遇后让一个指针回 `head`，另一个留在相遇点，同速前进，再次相遇处就是入口。
- 如果链表非常长且只想检测是否成环。答：只用快慢指针即可，不需要额外记录访问过的节点，空间保持常数级。

**【追问】**
- 快指针一次走三步还能判断吗。答：同样能追上，但步长检查更复杂，边界处理更容易出错，两步是素材给出的稳妥写法。
- 为什么数组不需要这套技巧。答：数组可以按下标直接跳转，也可以用额外标记记录访问状态，链表只能顺着 `next` 走。

**【易错】** 循环里只检查相遇不检查 `null`，无环链表会让快指针在空引用上继续取值。

### 题目3：Fiber 这类树形遍历为什么适合用节点链接而不是按下标推进？

**【标准答案】**
> 因为遍历进度可以用当前节点引用表达，沿链接走一步就能暂停，恢复时不需要依赖整体下标或数组不变。

① **进度表达**：素材讲链表时把 `next` 称作「下一步去哪里」的指针，树结构则把这种指向扩展成一对多（`children`）或二叉（`left`、`right`）。进度就是手里这个节点，而不是一个全局序号。

② **走一步停一步**：素材在盘点数据结构时把 React Fiber 树列为树的代表，并说源码里会看到大量 `next` 一类指针。只要每个工作单元都有明确的下一跳，遍历就可以拆成小步执行。

③ **恢复方式**：中断后从保存的节点引用继续沿链接走；如果在遍历中改过链接，必须先确定下一步再改，否则素材里 `delete` 那个「前驱改写」的坑会在工作循环里重演。

④ **边界说明**：素材没有逐行给出 Fiber 内部字段名，所以只答到链接与遍历次序这一层；双缓存和「为什么不用数组」属于另一个选题，不在这里混答。

**【机制串联】**
从当前节点出发 → 沿节点之间的链接选下一步 → 处理一个单元后交出进度 → 从同一引用恢复 → 继续沿链接前进直到没有下一跳。

**【场景延伸】**
- 如果遍历中途要插入更高优先级的节点。答：先保存当前节点的下一跳引用，再把新节点接入链接，恢复时沿保存的引用继续，避免插队破坏遍历次序。
- 如果树节点改成数组下标存储。答：恢复点变成下标，数组一改动就要修正所有进度，代价明显高于保存节点引用。

**【追问】**
- 链表遍历和树遍历的共同点是什么。答：都靠显式指针决定下一步，走完当前节点再决定去哪里，不依赖连续内存。
- 为什么本题不写具体内部字段名。答：素材只给到 Fiber 树与大量指针这一抽象层，写素材之外的字段名属于编造，面试里应停在可验证的机制层。

**【易错】** 把可中断遍历解释成「数组按下标分段处理」，忽略节点链接改动后下标会失效这一根本差别。

## 参考文档

- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/push
- https://en.wikipedia.org/wiki/Linked_list
- https://en.wikipedia.org/wiki/Depth-first_search
- https://en.wikipedia.org/wiki/Breadth-first_search
- https://react.dev/learn/render-and-commit
- https://github.com/facebook/react/tree/main/packages/react-reconciler
- https://leetcode.com/problems/linked-list-cycle/
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/from

## 总结

链表最容易被低估的地方，是它把「下一步去哪里」写进了节点。`append` 靠它找尾部，`search` 靠它逐个比对，`delete` 靠它改前驱链接，树的 `children`、`left`、`right` 是同一思想的一对多版本，Fiber 式遍历则是它在大结构里的延伸。理解这条线，就能把素材里的手拉手比喻直接翻译成工程判断：遍历进度保存成节点引用，改链接前先保存下一跳，优先级插队要显式处理。至于数组为什么不够用、双缓存怎么切换，那是另一个选题的内容，这里不抢。
