---
disableNunjucks: true
title: "文件下载"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 文件下载
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 10 分钟 ｜ **篇目**：1754 / 2037

**导语**：文件下载——服务器加一个响应头 **Content-Disposition** 即触发浏览器下载；顺带讲透迅雷链接的 Base64 原理。

## 本篇路线

- 触发下载的响应头
- 页面下载 = a 标签
- 下载工具与插件
- 迅雷地址：thunder:// + Base64
- btoa 实现转换

## 一、响应头决定一切

服务器响应加：

```
Content-Disposition: attachment; filename="壁纸.jpg"
```

- **attachment** = 附件——告诉浏览器别显示，让用户下载；
- **filename** = 下载弹框的默认文件名（可改）。

浏览器就能「知道」要下载而不显示——与文件类型无关，**只看这个头**。

## 二、页面下载

页面触发下载 = 一个 a 标签指向地址——点击即请求，响应带头即下载。与前端关系仅此；除非做工具下载才写点代码。

## 三、下载工具原理

装迅雷等工具时会**自动给浏览器装插件**——插件看到特殊地址就唤起工具；删了插件网页就弹不出工具。工具识别方式：**特殊地址协议**（有的软件连普通链接都拦截）。

## 四、迅雷地址

```
thunder://<Base64 编码串>
```

编码内容 = **"AA" + 原始地址 + "ZZ"**（AA/ZZ 是迅雷定的定界符）再 Base64。

## 五、btoa 实现转换

**Base64**：把任意字符串映射为 64 个可打印字符（26 字母 × 大小写 = 52 + 数字 10 + `+` `/` = 64；`=` 补位）——常用于二进制转可显示格式。JS 内置：

```javascript
document.querySelectorAll('[data-race="thunder"]').forEach(link => {
  link.href = "thunder://" + btoa("AA" + link.href + "ZZ");
});
```

（编码用 **btoa**，解码 atob——记不住就两个都试。）点击改造后的链接即弹迅雷下载。

## 本篇要点

- 下载触发器 = 响应头 **Content-Disposition: attachment; filename**
- 页面下载 = **a 标签**直点；与文件类型无关
- 工具下载 = **浏览器插件**识别特殊地址协议
- 迅雷：**thunder:// + btoa("AA"+url+"ZZ")**
- Base64 = 64 可打印字符映射；**btoa 编 / atob 解**

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/13. 文件下载/index.html`**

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
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper1.jpg">
      下载桌面壁纸1
    </a>
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper2.jpg">
      下载桌面壁纸2
    </a>

    <script>
      const links = document.querySelectorAll('[data-res=thunder]');
      for (const link of links) {
        const base64 = btoa(`AA${link.href}ZZ`);
        const href = `thunder://${base64}`;
        link.href = href;
      }
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[输入url地址后](/2026/12/05/duiyi/1753-interview-m06-012/) ｜ 下一篇：[session](/2026/12/05/duiyi/1755-interview-m06-014/) ➡️ ｜ 返回模块 ｜ 所属合集
