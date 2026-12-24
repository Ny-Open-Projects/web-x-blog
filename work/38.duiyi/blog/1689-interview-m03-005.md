---
disableNunjucks: true
title: "运算符"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 运算符
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 69 分钟 ｜ **篇目**：1689 / 2037


# JavaScript 笔面试 05：运算符全梳理

运算符是笔面试的高频基础区，考点集中在**隐式转换、短路求值、结合性与优先级**。本篇按类别过一遍，每个坑都配推理过程。

## 一、加法（+）：Number 与 Date 的不对称

```js
1 + "2"      // "12"   → 有字符串走拼接
{} + 1       // 1      → 对象转数字：valueOf → toString
[1,2] + [3]  // "1,23" → 数组 toString 得 "1,2" 和 "3"
```

对象参与加法：先 `valueOf`，得到原始值就用；否则再 `toString`（两个方法都可被重写）。**Date 恰好相反**：先 toString 再 valueOf——所以 `new Date() + 1` 是字符串拼接。

## 二、余数（%）：符号跟随第一个操作数

```js
5 % 2    // 1
-5 % 2   // -1   → 结果符号与第一个操作数一致
5 % -2   // 1
5.5 % 2  // 1.5  → 小数也能取余
1 % 0.3  // 0.1  → 小数对大数取余，结果还是那个小数
```

## 三、自增自减（++ / --）：有副作用

`x++` 先用后加，`++x` 先加后用；两者都会改变 x 本身。表达式里混用是最常见的坑：

```js
let x = 1;
const y = x++ + ++x;   // y = 2 + 2 = 4？不：x++ 先取 1，++x 后取 2 → y=3, x=3
```

面试只考"谁先谁后"，实际开发禁止这种写法。

## 四、正负（+x / -x）：走 Number 转换

```js
+[]      // 0     → [].toString() 是 ""，Number("") 为 0
+["5"]   // 5
+{}      // NaN   → {}.toString() 是 "[object Object]"
```

空数组是 0 的原因链：`Number("") === 0`。一元正负只做数字转换，不拼字符串。

## 五、幂（**）：右结合

```js
2 ** 3 ** 2   // 2 ** 9 = 512（从右往左结合）
```

## 六、比较运算符

```js
"a" < "b"    // true → 双字符串按 Unicode 码点逐位比较
"abc" < "b"  // true → 先比第一位
NaN < 1      // false；NaN > 1 也 false → NaN 参与任何比较恒为 false
```

严格相等（===）：类型不同直接 false；复合类型比较**地址**，两个内容相同的对象/数组不相等。

宽松相等（==）：类型不同先转换再比。规则太多不背，方向记住——**对象会向原始值转**。

## 七、逻辑非（! / !!）

`!` 转布尔取反；`!!` 是转布尔的标准速记。假值只有六个：`false、0、""、null、undefined、NaN`（空数组/空对象是真值）。

## 八、逻辑与或：返回操作数，不是布尔

```js
"a" && "b"    // "b"  → && 返回第一个假值；全真返回最后一个
0 && "b"      // 0
"a" || "b"    // "a"  → || 返回第一个真值；全假返回最后一个
"" || 0       // 0
```

短路特性是默认参数的经典写法：`fn = fn || function(){}`。

## 九、位运算

```js
~5     // -6  → ~x === -(x + 1)
5 & 3  // 1   → 按位与
5 | 3  // 7   → 按位或
5 ^ 3  // 6   → 按位异或
2 << 3 // 16  → 左移 n 位 = 乘 2 的 n 次方
16 >> 2// 4   → 右移 n 位 = 除以 2 的 n 次方
```

## 十、void 与优先级

`void 0` 得到 undefined，老代码里用它防跳转（`href="javascript:void(0)"`）。优先级不用背——**拿不准就加括号**，可读性永远优先。结合性：一元/赋值/三目/幂是右结合，其余左结合。

## 十一、经典面试题：让 a == 1 && a == 2 && a == 3 成立

```js
const a = {
  i: 1,
  toString() {
    return a.i++;
  },
};
console.log(a == 1 && a == 2 && a == 3); // true
```

原理：`a == 数字` 时，对象向原始值转换，恰好走了被重写的 `toString`——每次比较返回 `i` 再自增，三次比较依次返回 1、2、3。**宽松相等会触发转换，转换可以被重写**，这一句话就是全部考点。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/05. 运算符/运算符.js`**

```javascript
// 加法运算符

// console.log(1 + 2); // 3

// 非数值（非字符串）会被转换为数值
// console.log(true + true); // 2

// 如果有一个操作数是字符串，那么就是进行字符串的拼接
// console.log('3' + 4 + 5); // '345'

// 如果是对象，会先将对象转为数值类型（Number）
// 对象转 Number 会先调用 valueOf，如果得到的还是对象
// 那么就会调用 toString，如果 toString 都还是对象，那就报错
// console.log([] + 1); // '1'

// var obj = {
//     name : "xiejie",
//     valueOf(){
//         return 2;
//     },
//     toString(){
//         return 3;
//     }
// }

// console.log(obj + 1); // '[object Object]1'

// console.log([].valueOf());
// console.log([].toString());

// console.log({}.valueOf());
// console.log({}.toString());

// var d = new Date();
// d.toString = function(){
//     return 2;
// }
// d.valueOf = function(){
//     return 3;
// }
// console.log(d + 1);

// 四则运算中的 -、*、/ 都是转成数值进行运算即可
// 如果无法转为数值，那么最终得到的就是 NaN
// console.log('5' - '2');
// console.log('5' - true);
// console.log({} - '2');

// 余数
// console.log(5 % 2);

// 在做取余运算时，小数对大数取余，直接得到这个小数
// console.log(3 % 100);
// console.log(1 % -2);

// 自增自减
// 需要注意的就是运算符在前和在后的区别
// 在前：先做自增或者自减，然后再参与运算
// 在后：先做运算，然后再自增或者自减

// var i = 1;
// ++i;
// var j = i + 5;
// console.log(i);
// console.log(j);

// 数值运算符
// console.log(+5);
// console.log(-5);

// console.log(-true);
// console.log(-[]);
// console.log(-{});
// 之所以 [] 转出来是 0，是因为空数组在转为字符串的时候得到的是空字符串
// 空字符串转为数字就是 0

// 而 {} 转字符串得到的是 [object Object]

// console.log(Number([1]));

// 指数运算符

// console.log(Math.pow(2, 3));
// console.log(2 ** 3);

// 比较运算符

// console.log(5 > 3);

// NaN 在做比较的时候一定得到的是 false
// NaN 在做计算的时候得到的是 NaN
// console.log(5 > NaN);
// console.log(5 < NaN);
// console.log(5 + NaN);
// console.log(5 - NaN);
// console.log(5 * NaN);
// console.log(5 / NaN);
// console.log(NaN === NaN);

// 会先将 '3' 转为数值
// 当遇到不是数值的操作数，会先将其转为数值
// console.log(5 > '3');
// console.log(5 > true);
// console.log(5 > []);
// console.log(5 > {});

// 如果两边都是字符串，那么这个比较规则就又变化了
// 比较的是字符的编码大小

// 如果是一个字符串，那么就取出字符串的每一个字符来进行比较
// console.log('a' > 'A');
// console.log('cat' > 'coyfriend');
// console.log('cat' > 'cata');
// console.log('大' > '小');

// 严格相等
// console.log(5 === '5');

// 相等运算符
// console.log(5 == '5');


// console.log(3 === 0b11);

// 对象在比较的时候，比较的就不是值了
// 而是比较的地址
// console.log([] > []);

// var arr = [];
// var arr2 = arr;
// console.log(arr === arr2);

// 严格不想等

// console.log(5 !== '5');

// 相等运算符
// console.log('123' > 1);

// console.log(5 != '5');

// console.log(Boolean(undefined));
// console.log(Boolean(null));
// console.log(Boolean(''));
// console.log(Boolean(0));
// console.log(Boolean([]));

// 快速将一个值转为布尔值
// console.log(!!54);
// console.log(!!undefined);

// && 运算符
// 有一个为假就都为假，全部为真最终才会得到真
// 注意短路现象

// console.log(1 && 2 && 0 && 4 && 5);

// || 运算符
// 有一个是真值，就为真，如果全部都为假最终就是假
// console.log(0 || '' || null || null || undefined)

// 位运算符
// console.log(~5);

// console.log(12 & 10);
// console.log(12 | 10);
// console.log(12 ^ 10);

// console.log(10 >> 3);
// 等价于乘以 2 的 3 次方

var a = {
    i: 1,
    toString() {
        return a.i++;
    }
}
// Number ----> valueOf ----> toString
if (a == 1 && a == 2 && a == 3) {
    console.log('1');
}
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/04. 数据类型的转换/数据类型的转换.js`**

```javascript
// 1. js 是动态语言，变量可以是任意类型
// var i = 1;
// i = "xiejie";
// console.log(i);

// 2. 在 js 中存在数据类型的转换
// var result = '4' - '3';
// console.log(result, typeof result);


// 3. 强制转换

// 3-1 Number() 可以将任意类型的值都转为 number 类型
// （1）简单值
// console.log(Number('')); // 0
// console.log(Number('123')); // 123
// console.log(Number('xiejie')); // NaN
// console.log(Number('123?')); // NaN
// // Number() 和 parseInt 就不一样
// // parseInt 是会尽可能的去多转换
// console.log('parseInt:::',parseInt('123xiejie')); // NaN
// console.log('parseInt:::',parseInt('xiejie123')); // NaN
// console.log(Number(true)); // 1
// console.log(Number(false)); // 0

// console.log(Number(undefined)); // NaN
// console.log(Number(null)); // 0
// console.log("parseInt::",parseInt(undefined)); // NaN
// console.log("parseInt::",parseInt(null)); // NaN

// (2) 对象的情况
// 第一步 valueOf 能得到简单值，调用 Number()，如果是对象，进入第二步
// 第二步 toString 能得到简单值，调用 Number()，如果仍然是对象，进入第三步
// 第三步 如果还是对象，就报错

// valueOf 和 toString 方法是任何对象或者值都有的，因为这两个方法是挂在 Object.prototype 上面的
// var obj= {
//     name : 'xiejie'
// };
// console.log(obj.valueOf());
// console.log(obj.toString());

// console.log(Number(obj));

// 1. valueOf ----> { name: 'xiejie' }
// 2. toString ----> [object Object] ----> Number('[object Object]')
// 3. 最终得到 NaN

// var arr = [1,2,3];
// console.log(arr.valueOf());
// console.log(arr.toString());
// console.log(Number(arr));

// var arr2 = [5];
// console.log(arr2.valueOf());
// console.log(arr2.toString());

// 关于 valueOf 和 toString 其实是可以自己定义的
// console.log(Number({
//     valueOf:function(){
//         return 2;
//     }
// }));

// var obj = {
//     toString:function(){
//         return 5;
//     }
// }
// console.log(obj.valueOf());

// console.log(Number({
//     toString:function(){
//         return 5;
//     }
// }));

// console.log(Number({
//     valueOf: function () {
//         return 2;
//     },
//     toString: function () {
//         return 5;
//     }
// }));

// console.log(Number({
//     valueOf: function () {
//         return {};
//     },
//     toString: function () {
//         return {};
//     }
// }));

// 3-2 String() 转换对象

// 1. toString() ---> 原始类型值 ---> String()
// 2. valueOf() ---> 原始类型的值 ----> String()
// 3. 报错

// var obj = {a : 1};
// console.log(obj.toString());
// console.log(obj.valueOf());
// console.log(String(obj)); // [object Object]

// var obj = {
//     a : 1,
//     toString(){
//         return {}
//     },
// }
// console.log(String(obj));

// 3-3 Boolean

// console.log(Boolean(''));
// console.log(Boolean(""));
// console.log(Boolean(``));

// 上面介绍的是强制转换，也就是我们开发人员手动进行转换
// 接下来要介绍的是自动转换，程序内部自动发生

// console.log('4' - '3');
// 这里等价于 Boolean('abc')
// if('abc'){
//     console.log('Hello');
// }

// 快速转换为布尔值
// console.log(!!'abc'); // true


// console.log('5' + {}); // 5[object Object]
// 这里在做字符串的加法，那就变成了字符串的拼接
// 左边是字符串 OK
// 右边不是字符串，那么就需要调用 String() 转为字符串，所以 {} 就转为了 [object Object]
// 最后两个字符串拼接起来

// console.log('5' * []); // 0

// 首先这里是进行乘法操作，所以两边就都要转换为 number 类型

// 左边：Number('5') ----> 5
// 右边：[] 最终转换为了 0
// console.log([].valueOf()) // []
// [] 的 valueOf 拿到的仍然是 []，仍然是一个对象，接下来就要进行第二步
// 调用 toString 方法
// console.log([].toString()); // [] 得到的是一个空字符串
// 空字符串是原始值，因此可以使用 Number 转为数字
// console.log(Number('')); // 0
// 因此最终 [] 转换出来就为 0

// console.log('5' * [2]) // 10
// 右边：[2].valueOf()
// console.log([2].valueOf()); // [2]
// console.log([2].toString()); // 字符串的 2
// 最后 Number("2") 就变成了 2

// console.log("5" * [1,2]) // NaN
// console.log([1,2].valueOf()); // [ 1, 2 ] 仍然是数组
// console.log([1,2].toString()); // "1,2"
// console.log(Number("1,2")) // NaN

console.log(+'abc');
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

**`frontend-interview-javascript-master/frontend-interview-javascript-master/12. DOM事件的注册和移除/DOM 事件的注册和移除.html`**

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
    <button id="btn">test</button>
    <script>
        var btn = document.getElementById("btn");
        // btn.onclick = function () {
        //     console.log("Hello");
        // }
        // btn.onclick = function(){
        //     console.log("World");
        //     btn.onclick = null;
        // }
        // btn.ondblclick = function(){
        //     console.log("dobule~~");
        // }

        var fn1 = function () {
            console.log("Hello!");
            btn.removeEventListener('click', fn1)

        }

        var fn2 = function () {
            console.log("World!");
        }
        btn.addEventListener("click", fn1, false);
        btn.addEventListener("click", fn2, false);
    </script>
</body>

</html>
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

---

⬅️ 上一篇：[数据类型的转换_压缩](/2026/12/05/duiyi/1688-interview-m03-004/) ｜ 下一篇：[原型和原型链](/2026/12/05/duiyi/1690-interview-m03-006/) ➡️ ｜ 返回模块 ｜ 所属合集
