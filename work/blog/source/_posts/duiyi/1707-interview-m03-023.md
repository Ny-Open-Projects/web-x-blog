---
disableNunjucks: true
title: "更多知识"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 更多知识
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 10 分钟 ｜ **篇目**：1707 / 2037

**导语**：笔面试题系列引导课（收尾）——四个「面试少问、编码少用、写框架才需要」的知识板块指路：Symbol / 迭代器生成器 / 代理反射 / 类型化数组。详见 ES6 详细版对应章节。

## 本篇路线

- 引导课定位
- Symbol 三个作用
- 迭代器与生成器
- 代理反射 = 元编程
- 类型化数组

## 一、定位

以下知识：①面试**偶尔**被问、几率低；②日常编码**基本用不到**；③**写/研究框架**时才需要——笔面试题系列不展开，直接看 ES6 详细版对应章节。

## 二、Symbol（ES6 第七章）

三大作用：**消除魔法字符**、避免复杂对象属性被覆盖、**模拟类的私有方法**。

## 三、迭代器与生成器（第十章）

异步演进链：回调 → Promise → **迭代器/生成器** → async/await（语法糖）。**React 源码大量使用生成器**（function* 星号）；koa 第一代也大量使用——学完再看 React/koa 源码不吃力。

## 四、代理与反射 = 元编程

> 元编程：利用语言特性（Proxy/Reflect）**给语言添加新特性**。

你早接触过：**Object.defineProperty 就是元编程**——Vue2 响应式靠它让「数据变视图变」；Vue3 因其缺陷改用 **Proxy**。写框架时会大量用到。

## 五、类型化数组

**访问二进制数据的机制**（TypedArray / ArrayBuffer）——JS 原本只能跑浏览器、碰不了二进制；Node 出现后 JS 成为服务器端语言，读写文件等能力顺势而来（对服务器语言是标配）。JS 引擎还对其做了操作优化。

## 本篇要点

- 四板块共性：**面试低频 + 编码少用 + 框架必备**
- Symbol：魔法字符 / 防覆盖 / 私有方法
- 迭代器生成器：异步链一环；**React 源码在用**
- Proxy/Reflect = 元编程；Vue2 defineProperty → Vue3 Proxy
- 类型化数组 = 二进制访问机制（Node 时代的必然）
- 详情直达 ES6 详细版对应章节

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

---

⬅️ 上一篇：[尺寸和位置](/2026/12/05/duiyi/1706-interview-m03-022/) ｜ 下一篇：[Promise基础](/2026/12/05/duiyi/1708-interview-m04-001/) ➡️ ｜ 返回模块 ｜ 所属合集
