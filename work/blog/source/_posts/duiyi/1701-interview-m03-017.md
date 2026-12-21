---
disableNunjucks: true
title: "WeakSet 和 WeakMap"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# WeakSet 和 WeakMap
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 28 分钟 ｜ **篇目**：1701 / 2037

**导语**：美团 2019 面试题——是否了解 WeakMap 和 WeakSet？**Map=增强版对象（键任意值/有序/size/可迭代/频繁增删性能好）**；**WeakMap：键必须是对象 + 方法受限 + 弱引用（GC 清理丢链接、不可枚举）**；**Set：成员唯一——数组去重/并集/交集利器**；**WeakSet 同 WeakMap**。

## 本篇路线

- **从对象说起**：obj.site 取值 / for in 遍历 / delete 删除——**Map 与对象非常相似，也是键值对（ES6 新增集合对象）**
- **Map 基本用法**：
  - **new Map() 实例化**（其实等价 new Object）；**set(key, value) 添加**——**重复 set 同 key 是修改不是新增（仍只有一个键）**
  - **二维数组初始化**：`new Map([['name','张三'], ['age', 18]])`——**每个子数组第一项是键、第二项是值**
  - **size 属性取长度**（**对象不行——只能 for in 计数**）；**get(key) 取值**
  - **遍历用 for of（可迭代对象，拿到 [key, value] 数组）——for in 遍历不出来**；还有 keys/values/entries/forEach
- **Map vs Object 差异**：
  1. **Map 默认不含任何键（只含显式插入的）；Object 有原型链键名可能冲突**（ES5 可用 Object.create(null) 建无原型对象）
  2. **Map 的键可以是任意值（函数/对象/基本类型实测都行）——Object 键必须是 string 或 symbol**
  3. **Map 的 key 有序（按插入顺序返回）；Object 无序**
  4. **Map 用 size 取长度；Object 只能手动 for in 计数**
  5. **Map 可直接迭代（for of）；Object 要 for in 先取键**
  6. **性能：Map 在频繁增删键值对时表现更好（Object 没做优化）——这就是 ES6 推出 Map 的原因**
- **WeakMap（weak=弱）**：
  - **差异一：key 必须是对象**——**set(1,2) 报 Invalid value used as weak map key**；**且对象不能是空对象（至少要有键值对）**
  - **差异二：并非所有 Map 方法都支持**——**可用 delete/get/set/has（has 查键是否存在返回布尔）**；**不支持迭代（forEach 报错）**
  - **差异三（最重要）：弱引用**——**引用连接比 Map 弱：GC（垃圾回收）清理引用时，WeakMap 的键对象丢失连接**——**实验：let jo = {name:'学姐'}；map 和 weakMap 都 set(jo, 值) → jo = null → map 保持引用连接还能找到；weakMap 的键已变垃圾找不到了**
- **Set**：**类似 Map，但对单个值更有用**：
  - **new Set() + add 添加（不是 set 方法）**；**不允许添加相同的值（重复 add 无效）**
  - **一维数组初始化 new Set(arr)**
  - **数组去重（现在用得很多）**：**[...new Set(arr)] 一行搞定**（**set 不允许重复 + 展开运算符转回数组**——以前要遍历比较非常麻烦）
  - **可迭代（for of）/forEach**；**delete 删除（返回布尔表示成功失败）/clear 清空**
- **Set 应用场景**：①**去重** ②**并集**：**[...new Set([...arr1, ...arr2])]——A、B 集合所有元素** ③**交集**：**arr1 转 set → 遍历 → set2.has(item) 就 push**（**用集合的 has 方便；不用集合就双重 for 循环**）；还有差集（下去看）
- **WeakSet**：**与 WeakMap 一样理解——只能存储对象引用（不能存值）+ 弱引用（GC 后丢链接）**；**可用方法：add/delete/has/clear；不支持 for of/forEach（不可迭代）**
- **总结答题**：
  - **WeakSet**：**一些对象值的集合（只能对象）、每个对象值只能出现一次；与 Set 区别=只能是对象+弱引用**
  - **WeakMap**：**键值对集合但键必须是对象类型 + 弱连接 + 不可枚举（forEach 不行）**
  - **Map**：**键名唯一不可重复（类似集合）、键可为任意值、可遍历、可转换各种数据格式**
  - **Set**：**成员唯一（最大特点）——经常拿来做数组相关操作（去重/交集/并集）**

## 一、Map：增强版对象

**Map 是 ES6 新增的集合对象，和对象基本一样也是键值对**，但有些差异。**基本用法**：

```js
const m = new Map()  // 等价于 new Object()
m.set('name', '学姐')         // set 添加键值对
m.set('name', '张三')         // 重复 set 同 key = 修改值（不会多出一个键）

const m2 = new Map([['name','张三'], ['age', 18], ['gender', 'male']])
                              // 二维数组初始化：子数组第一项是键、第二项是值
// m2.size                       // 3 —— 对象只能 for in 计数
m2.get('name')                // '张三'
for (const i of m2) { /* … */ }  // for of 直接迭代，i 是 [key, value] 数组
```

**Map 与 Object 的差异表**：①**Map 默认不含任何键**（Object 有原型链键名冲突风险，ES5 用 Object.create(null) 规避）；②**Map 键可以是任意值**（**实测布尔/数字/函数都能当键**；**Object 键必须是 string 或 symbol**）；③**Map 的 key 有序**（按插入顺序返回，Object 无序）；④**size 直接取长度**；⑤**可直接迭代**；⑥**频繁增删键值对时 Map 性能更好**——**这就是 ES6 推出 Map 的原因**。

## 二、WeakMap：键必须是对象 + 弱引用

**weak = 弱**。三个差异：

1. **key 必须是对象**——**wm.set(1, 2) 直接报错 Invalid value used as weak map key**；**对象还不能是空的**（至少要有键值对才合法）
2. **并非所有 Map 方法都支持**——**可用 delete/get/set/has**（**has 查某键是否存在、返回布尔**）；**不支持迭代——forEach 直接报错**
3. **最重要：弱引用**——**WeakMap 的引用连接比 Map 弱：GC（垃圾回收）清理引用时，WeakMap 的键对象会丢失连接**：

```js
let jo = { name: '学姐' }
const map = new Map(), weakMap = new WeakMap()
map.set(jo, '数据'); weakMap.set(jo, '数据')
jo = null                      // 键对象被清空
// map 仍保持引用连接，还能找到值
// weakMap 的键已经变成垃圾——找不到了
```

## 三、Set：成员唯一

**Set 类似 Map，但对单个值更有用**：

```js
const s = new Set()
s.add(123)                     // 注意是 add 不是 set
s.add(123)                     // 重复添加无效——不允许相同的值
const s2 = new Set([1,2,3,4,5,6,7])   // 一维数组初始化
```

**最大应用：数组去重（现在用得很多）**：

```js
const arr = [1,2,2,4,3,3,5,2,1,4,5,2,6]
const arr2 = [...new Set(arr)]   // 一行搞定！以前要遍历比较非常麻烦
```

**set 不允许重复 + 展开运算符转回数组**。**可迭代（for of）/forEach；delete 删除（**返回布尔表示删除成功失败**）；clear 清空**。

**更多应用**：**并集**——**[...new Set([...arr1, ...arr2])]（A、B 集合所有元素去重）**；**交集**——**arr1 转 set → 遍历 → set2.has(item) 就 push 进新数组**（**用集合的 has 判断方便；不用集合就双重 for 循环**）；还有差集，下去看。

## 四、WeakSet 与总结

**WeakSet 和 WeakMap 一样理解**：**只能存储对象引用（不能存值）+ 弱引用（GC 清理后丢链接、无法再访问内部数据）**；**可用方法 add/delete/has/clear；不支持 for of 和 forEach（不可迭代）**——**和 WeakMap 一模一样，就体现在「弱」字上**。

**总结答题**：

- **WeakSet**：**一些对象值的集合（注意只能对象值）、每个对象值只能出现一次**——**与 Set 的区别：只能是对象集合 + 弱引用**
- **WeakMap**：**键值对的集合，但键必须是对象类型 + 弱连接 + 不可枚举（forEach 不行）**
- **Map**：**键名唯一不可重复（类似集合）、键可以是任意值、可遍历、可转换各种数据格式**
- **Set**：**成员唯一（最大特点）——经常拿来做数组相关操作：去重、取交集、并集**

## 本篇要点

- **Map**：**set/get/size/for of；键任意值、有序、频繁增删性能好**——**增强版对象**
- **WeakMap 三差异**：**键必须是对象（非空）/ 方法只剩 delete/get/set/has / 弱引用（GC 后丢链接）+ 不可迭代**
- **Set**：**add 添加、成员唯一、一维数组初始化**；**delete 返回布尔、clear 清空**
- **数组去重一行**：**[...new Set(arr)]**；**并集/交集用 Set 组合（has 判断）**
- **WeakSet = 对象值集合 + 弱引用 + 不可迭代**

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/21. WeakSet和WeakMap/WeakSet 和 WeakMap.js`**

```javascript
// 创建普通对象，添加属性
// var obj = {}; // ===>  new Object();
// obj.name = "zhangsan";

// var m = new Map();
// console.log(m);
// 添加键
// m.set("name", "xiejie");
// console.log(m);
// m.set("name","zhangsan");
// console.log(m);

// 通过一个二维数组，可以快速的初始化一个 map
// var arr = [
//     [true,"zhangsan"],
//     [1,18],
//     [function(){},"male"],
// ];
// var m2 = new Map(arr);
// console.log(m2);
// console.log(m2.size);
// console.log(m2.get('name'));

// 使用 has 方法查询某个键是否存在
// console.log(m.has("name"));

// var obj = {
//     name : "zhangsan",
//     age : 18,
//     gender : "male"
// }

// for(var i in obj){
//     console.log(obj[i]);
// }

// console.log(m2);
// for(var i of m2){
//     console.log(i);
// }


// var wm = new WeakMap();
// wm.set({"name":"xiejie"},2);
// // console.log(wm);
// wm.forEach((item)=>{
//     console.log(item);
// })

// const map = new Map();
// map.set('name', 'john');
// map.set('phone', 'iPhone');
// map.forEach(item=>{
//     console.log(item);
// })
// // john
// // iPhone


// set 基本用法
// var s = new Set();
// console.log(s);
// s.add(123);
// console.log(s);

// set 不允许添加相同的值

// s.add(123);
// console.log(s);

// var arr = [1,2,3,4,5,6,7];
// var s = new Set(arr);
// console.log(s);

// 利用 set 快速来为数组去重
// var arr = [1,2,2,4,3,3,5,2,1,4,5,2,6]
// arr = [...new Set(arr)];

// var arr = [1,2,3,4,5,6,7];
// var s = new Set(arr);
// console.log(s.delete(1));
// console.log(s);
// s.clear();
// console.log(s);

// 并集
// var arr1 = [1, 2, 3]
// var arr2 = [2, 3, 4]
// var newArr = [...new Set([...arr1, ...arr2])]
// console.log(newArr);

// 交集
var arr1 = [1, 2, 3]
var arr2 = [2, 3, 4]
var set1 = new Set(arr1)
var set2 = new Set(arr2)
var newArr = []
set1.forEach(item => {
    set2.has(item) ? newArr.push(item) : ''
})
console.log(newArr)
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

---

⬅️ 上一篇：[垃圾回收与内存泄漏](/2026/12/05/duiyi/1700-interview-m03-016/) ｜ 下一篇：[深浅拷贝](/2026/12/05/duiyi/1702-interview-m03-018/) ➡️ ｜ 返回模块 ｜ 所属合集
