# 工具库与函数式实践：把重复问题交给经过检验的实现

> 共 40 篇实录 ｜ [返回首页](../README.md)

工程里大量问题是重复的：深拷贝、防抖节流、日期格式化、生成测试数据、拦截网络请求。工具库的价值不在代码量，而在**把边界情况处理干净**。这个知识域以 Lodash、Moment、Mock 三类常用库为主线，同时讲清「什么时候该自己手写、什么时候该用库」的判断标准。

Lodash 的经典函数（debounce、throttle、cloneDeep、get/set）是面试与源码学习的高频素材：debounce 的「最后一次生效」与 throttle 的「固定节奏」分别对应哪些计时器写法？_.get 如何用路径字符串安全取值？读完手写系列再回头看库源码，会发现核心思路一致，差别只在防御性细节。

Moment 类库解决日期处理的三个痛点：本地时区与 UTC 的换算、不可变对象避免的副作用、格式化与相对时间的统一 API。Mock 类库则覆盖前端自测的数据生产：随机数据模板、AJAX 拦截原理（劫持 XMLHttpRequest 的 open/send）。这些库的「拦截器」思想——不侵入业务代码、在边界处替换实现——是前端进阶反复出现的模式。

本地存储专题（localStorage/sessionStorage/IndexedDB 的选型与封装）也归入这里：它们本质上是「浏览器侧的持久化工具库」。合集里的每篇都配有可运行示例与「脱离库手写核心函数」的练习。

## 精选必读（入门先看这 6 篇）

- [Lodash](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/02.%20Lodash.md)（10 第三方库）
- [MockJS](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/05.%20MockJS.md)（10 第三方库）
- [Moment](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/06.%20Moment.md)（10 第三方库）
- [jQuery](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/01.%20jQuery.md)（10 第三方库）
- [Animate.css](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/03.%20Animate.css.md)（10 第三方库）
- [Axios](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/04.%20Axios.md)（10 第三方库）

## 学习路径

```mermaid
flowchart LR
    A["防抖与节流"] --> B["深拷贝与路径取值"]
    B --> C["日期与时区处理"]
    C --> D["Mock 数据与请求拦截"]
    D --> E["本地存储封装"]
    E --> F["从手写到读源码"]
```

## 知识全景

```mermaid
mindmap
  root((工具库实践))
    函数工具
      debounce
      throttle
      cloneDeep
      get set 路径取值
    日期
      格式化
      时区换算
      相对时间
    数据生产
      随机模板
      XHR 拦截
      联调契约
    存储
      localStorage
      sessionStorage
      IndexedDB
      封装与降级
```

## 代表性示例（javascript，可直接运行）

```javascript
// 防抖 debounce：事件停止触发 n 毫秒后才执行（支持立即执行版）
function debounce(fn, wait = 300, immediate = false) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    if (immediate && !timer) {
      fn.apply(this, args);              // 第一次立即执行
    }
    timer = setTimeout(() => {
      if (!immediate) fn.apply(this, args);
      timer = null;
    }, wait);
  };
}

// 用法：输入停止 300ms 后才发起搜索
const onSearch = debounce((e) => {
  console.log("search:", e.target.value);
}, 300);
document.querySelector("#kw").addEventListener("input", onSearch);
```

## 学完本合集，你应该能回答

1. debounce 与 throttle 的实现差异？滚动加载该用哪个？
2. _.get(obj, 'a.b[0].c') 的路径解析如何实现？
3. Moment 为什么标记为维护模式？现代替代方案有什么共同点？
4. Mock 拦截 XHR 的原理，能否用 Proxy 重写 fetch 版本？
5. localStorage 的容量限制与同步阻塞问题如何规避？

## 合集目录

### 10 第三方库（7 篇）

- [jQuery](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/01.%20jQuery.md)
- [Lodash](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/02.%20Lodash.md)
- [Animate.css](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/03.%20Animate.css.md)
- [Axios](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/04.%20Axios.md)
- [MockJS](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/05.%20MockJS.md)
- [Moment](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/06.%20Moment.md)
- [Echarts](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/10%20%E7%AC%AC%E4%B8%89%E6%96%B9%E5%BA%93/07.%20Echarts.md)

### 14 JS工具库（33 篇）

- [cookie](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/01-cookie.md)
- [cookie封装及应用](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/02-cookie%E5%B0%81%E8%A3%85%E5%8F%8A%E5%BA%94%E7%94%A8.md)
- [localstorage](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/03-localstorage.md)
- [loclstorage应用](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/04-loclstorage%E5%BA%94%E7%94%A8.md)
- [localstorage应用-02](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/05-localstorage%E5%BA%94%E7%94%A8-02.md)
- [Restful API](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/06-Restful%20API.md)
- [jquery简介](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/01-jquery%E7%AE%80%E4%BB%8B.md)
- [jquery选择器](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/02-jquery%E9%80%89%E6%8B%A9%E5%99%A8.md)
- [DOM操作](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/03-DOM%E6%93%8D%E4%BD%9C.md)
- [遍历](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/04-%E9%81%8D%E5%8E%86.md)
- [事件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/05-%E4%BA%8B%E4%BB%B6.md)
- [内置特效](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/06-%E5%86%85%E7%BD%AE%E7%89%B9%E6%95%88.md)
- [Ajax](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/07-Ajax.md)
- [Jsonp](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/08-Jsonp.md)
- [jquery插件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/09-jquery%E6%8F%92%E4%BB%B6.md)
- [自定义插件](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/10-%E8%87%AA%E5%AE%9A%E4%B9%89%E6%8F%92%E4%BB%B6.md)
- [Array方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/01-Array%E6%96%B9%E6%B3%95.md)
- [Collection方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/02-Collection%E6%96%B9%E6%B3%95.md)
- [Function方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/03-Function%E6%96%B9%E6%B3%95.md)
- [Lang方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/04-Lang%E6%96%B9%E6%B3%95.md)
- [Object方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/05-Object%E6%96%B9%E6%B3%95.md)
- [String方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/06-String%E6%96%B9%E6%B3%95.md)
- [mock语法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/01-mock%E8%AF%AD%E6%B3%95.md)
- [Random对象](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/02-Random%E5%AF%B9%E8%B1%A1.md)
- [mock方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/03-mock%E6%96%B9%E6%B3%95.md)
- [解析方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/01-%E8%A7%A3%E6%9E%90%E6%96%B9%E6%B3%95.md)
- [取值、赋值方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/02-%E5%8F%96%E5%80%BC%E3%80%81%E8%B5%8B%E5%80%BC%E6%96%B9%E6%B3%95.md)
- [操作、显示方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/03-%E6%93%8D%E4%BD%9C%E3%80%81%E6%98%BE%E7%A4%BA%E6%96%B9%E6%B3%95.md)
- [查询方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/04-%E6%9F%A5%E8%AF%A2%E6%96%B9%E6%B3%95.md)
- [国际化、自定义方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/05-%E5%9B%BD%E9%99%85%E5%8C%96%E3%80%81%E8%87%AA%E5%AE%9A%E4%B9%89%E6%96%B9%E6%B3%95.md)
- [时长方法](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/06-%E6%97%B6%E9%95%BF%E6%96%B9%E6%B3%95.md)
- [示例-1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/07-%E7%A4%BA%E4%BE%8B-1.md)
- [示例-2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/14%20JS%E5%B7%A5%E5%85%B7%E5%BA%93/08-%E7%A4%BA%E4%BE%8B-2.md)
