---
disableNunjucks: true
title: "跨域-JSONP"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 跨域-JSONP
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 8 分钟 ｜ **篇目**：1751 / 2037

**导语**：跨域老方案 **JSONP**——没有 CORS 年代想出来的怪招。新网站不用了，但**维护老系统可能遇到、面试常问原理**。

## 本篇路线

- 定位与使用场景
- 与 CORS 的配合差异
- 四步原理
- 代码实现与清理
- 固有缺陷

## 一、定位

以前没有 CORS，只能想办法绕——JSONP 诞生。现在只在这种场景遇到：公司还有**老系统**用它跨域，需要维护。

## 二、与 CORS 的配合差异

| | CORS | JSONP |
|---|---|---|
| 服务器 | 要动 | 要动 |
| 客户端 | **不用管** | **也要动**（天衣无缝的配合） |

## 三、四步原理

1. **客户端准备全局函数** callback——相当于 Ajax 回调，参数就是服务器的响应结果；
2. **生成 script 元素**，src 设为请求地址——**用元素请求代替 Ajax**（元素请求允许跨域，限制比 Ajax 松）；
3. **服务器响应一段 JS 代码**：`callback(数据)`——函数名双方商量好（也有随机函数名附在请求地址上的变体）；
4. **script 执行** → 全局函数被调用，数据进入函数体。

## 四、代码实现

```javascript
function callback(resp) {
  console.log(resp);                       // 拿到结果随便处理
}

function request(url) {
  const script = document.createElement("script");
  script.src = url;                        // src = 请求地址
  document.body.appendChild(script);       // 加进 DOM 才会发请求
  script.onload = () => script.remove();   // 用完删除，防元素堆积
}

document.querySelector("button").onclick = () => {
  request("http://跨域地址/api/users");
};
```

网络面板验证：请求分类**不是 Ajax，是 script**；响应体是 `callback({...})` 这样的 JS 代码；页面上也会生成 script 元素——所以用完就删。

## 五、固有缺陷

script 元素只能发 **GET 请求**——JSONP 只支持 GET，这是它最明显的缺陷。了解即可。

## 本篇要点

- JSONP = 前 CORS 时代的跨域方案；现仅维护老系统用
- 需**客户端 + 服务器双方配合**（CORS 只动服务器）
- 原理四步：全局函数 → script.src → 服务器返回 `callback(数据)` → 执行
- onload 后**删除 script** 防堆积
- **只能 GET**（元素请求的先天限制）

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/10. 跨域-JSONP/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <button>点击获取用户</button>
    <script>
      function callback(resp) {
        console.log(resp);
      }

      function request(url) {
        const script = document.createElement('script');
        script.src = url;
        script.onload = function () {
          script.remove();
        };
        document.body.appendChild(script);
      }

      document.querySelector('button').onclick = function () {
        request('http://localhost:8000/api/user');
      };
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[跨域-CORS](/2026/12/05/duiyi/1750-interview-m06-009/) ｜ 下一篇：[文件上传](/2026/12/05/duiyi/1752-interview-m06-011/) ➡️ ｜ 返回模块 ｜ 所属合集
