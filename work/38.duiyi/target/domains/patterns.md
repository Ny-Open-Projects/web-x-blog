# 设计模式：面向对象与架构思维

> 共 6 篇实录 ｜ [返回首页](../README.md)

设计模式不是「背下来 23 个名字」，而是**给重复出现的软件设计问题一个共同语言**。前端开发里高频出现的其实只有一小撮：发布订阅（事件总线、任何 on/emit API）、单例（全局状态、弹窗管理器）、代理（ES6 Proxy、图片懒加载）、装饰器（高阶组件、日志切面）、策略（表单校验规则表）、适配器（多端 API 统一）。合集用 6 篇专文逐个拆解这些模式的「问题 → 雏形 → 模式化改造」全过程。

与设计模式同样重要的是 **SOLID 五原则**：单一职责（一个函数只做一件事，组件只管渲染）、开闭（扩展新行为不改老代码——插件系统的心法）、里氏替换（子类可以无感替换父类）、接口隔离（不要强迫调用方依赖用不到的方法）、依赖倒置（依赖抽象不依赖实现）。原则是判断依据，模式是落地手段。

前端的模式化应用非常具体：Vuex/Pinia 的事件流是观察者；React 的高阶组件是装饰器；Axios 拦截器是责任链；Vite 的插件接口是策略 + 生命周期钩子。读到这些库的源码时，「原来这就是 XX 模式」的瞬间会不断出现——这是学习设计模式最有效的路径：在真实代码里认出它们。

程序思维训练系列（归在算法域）与本域互为表里：一个训练「把效果拆成状态与数据」的能力，一个训练「把变化点隔离出来」的能力。两者合起来，就是架构能力的前端版本。

## 精选必读（入门先看这 6 篇）

- [设计模式项目应用深入解读一_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/1.%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E9%A1%B9%E7%9B%AE%E5%BA%94%E7%94%A8%E6%B7%B1%E5%85%A5%E8%A7%A3%E8%AF%BB%E4%B8%80_batch.md)（04 设计模式）
- [设计模式项目应用深入解读二_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/2.%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E9%A1%B9%E7%9B%AE%E5%BA%94%E7%94%A8%E6%B7%B1%E5%85%A5%E8%A7%A3%E8%AF%BB%E4%BA%8C_batch.md)（04 设计模式）
- [JavaScript设计模式一_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%B8%80_batch.md)（04 设计模式）
- [JavaScript设计模式三_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%B8%89_batch.md)（04 设计模式）
- [JavaScript设计模式二_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%BA%8C_batch.md)（04 设计模式）
- [JavaScript设计模式四_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E5%9B%9B_batch.md)（04 设计模式）

## 学习路径

```mermaid
flowchart LR
    A["SOLID 原则"] --> B["发布订阅"]
    B --> C["单例与工厂"]
    C --> D["代理与装饰"]
    D --> E["策略与责任链"]
    E --> F["适配与外观"]
    F --> G["在框架源码中认出它们"]
```

## 知识全景

```mermaid
mindmap
  root((设计模式))
    原则
      单一职责
      开闭
      里氏替换
      接口隔离
      依赖倒置
    创建型
      单例
      工厂
      建造者
    结构型
      代理
      装饰器
      适配器
      外观
    行为型
      观察者与发布订阅
      策略
      责任链
      状态机
```

## 代表性示例（javascript，可直接运行）

```javascript
// 发布订阅 EventEmitter：前端最高频模式的完整手写
class EventEmitter {
  constructor() {
    this.events = new Map();             // 事件名 -> 回调集合
  }
  on(name, fn) {
    if (!this.events.has(name)) this.events.set(name, new Set());
    this.events.get(name).add(fn);
    return () => this.off(name, fn);     // 返回退订函数，方便 useEffect 清理
  }
  once(name, fn) {
    const wrap = (...args) => { this.off(name, wrap); fn(...args); };
    this.on(name, wrap);
  }
  off(name, fn) {
    this.events.get(name)?.delete(fn);
  }
  emit(name, ...args) {
    this.events.get(name)?.forEach((fn) => fn(...args));
  }
}

// —— 用法：跨组件通信（非父子组件） ——
const bus = new EventEmitter();
const unsubscribe = bus.on("cart:add", (item) => console.log("徽标 +1:", item));
bus.emit("cart:add", { id: 1, name: "键盘" });   // 徽标 +1: { id: 1, name: 键盘 }
unsubscribe();                                    // 组件卸载时退订，防内存泄漏
```

## 学完本合集，你应该能回答

1. 观察者模式与发布订阅模式的中介差异？
2. 单例模式的闭包写法与模块级单例（ESM 天然单例）的区别？
3. 高阶组件如何体现装饰器思想？
4. 表单校验从 if-else 重构成策略模式的具体步骤？
5. Axios 拦截器与责任链的对应关系？

## 合集目录

### 04 设计模式（6 篇）

- [设计模式项目应用深入解读一_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/1.%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E9%A1%B9%E7%9B%AE%E5%BA%94%E7%94%A8%E6%B7%B1%E5%85%A5%E8%A7%A3%E8%AF%BB%E4%B8%80_batch.md)
- [设计模式项目应用深入解读二_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/2.%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E9%A1%B9%E7%9B%AE%E5%BA%94%E7%94%A8%E6%B7%B1%E5%85%A5%E8%A7%A3%E8%AF%BB%E4%BA%8C_batch.md)
- [JavaScript设计模式一_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%B8%80_batch.md)
- [JavaScript设计模式三_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%B8%89_batch.md)
- [JavaScript设计模式二_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E4%BA%8C_batch.md)
- [JavaScript设计模式四_batch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/04%20%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F/JavaScript%E8%AE%BE%E8%AE%A1%E6%A8%A1%E5%BC%8F%E5%9B%9B_batch.md)
