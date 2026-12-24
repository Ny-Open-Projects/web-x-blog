# React 生态：从 JSX 到 Hooks 与服务端渲染

> 共 243 篇实录 ｜ [返回首页](../README.md)

React 的编程模型可以用一句话说尽：**UI 是状态的函数**（UI = f(state)）。开发者声明「界面在某状态下长什么样」，把「如何从旧界面变到新界面」交给框架。JSX 是这份声明的语法外壳——Babel 把它编译成 createElement 调用，最终得到一棵虚拟 DOM 树；Fiber 架构把这棵树的更新过程拆成可中断的工作单元，实现了并发模式下的时间切片。

函数组件 + Hooks 是合集的重心。useState 的闭包陷阱、useEffect 的依赖数组与清理函数、useMemo/useCallback 的引用稳定性、useRef 的跨渲染持久化——每一个都在回答同一个问题：**函数每次执行都是全新的，状态与副作用如何跨越渲染存活？** 理解了「渲染即重新执行函数体」，Hooks 的规则（为什么不能写在条件里）就变成了必然。

状态管理与数据流是第三条线：受控与非受控组件、状态提升、Context 的适用边界、Redux 的单向数据流与不可变更新、React Query 一类的服务端状态方案。再到 React Router 的嵌套路由与动态路由、React SSR（Next.js 风格）的 getServerSideProps/hydration 模型——合集用「新 React、React 进阶、React SSR、React 项目实战」四个系列覆盖完整纵深。

建议的学法：先跟完基础系列建立「渲染心智」，再进入 Hooks 深水区（手写 useState/useEffect），然后读 Fiber 调度源码导引，最后在项目实战里完成一次从需求到部署的完整闭环。React 的面试深度集中在 Hooks 原理、Fiber 与性能优化三处，合集均有专篇。

## 精选必读（入门先看这 6 篇）

- [2. JSX基础语法](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-2.%20JSX%E5%9F%BA%E7%A1%80%E8%AF%AD%E6%B3%95.md)（06 新React）
- [7. Hooks](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-7.%20Hooks.md)（06 新React）
- [4. Context](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-4.%20Context.md)（06 新React）
- [10. Scheduler调度延时任务](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-10.%20Scheduler%E8%B0%83%E5%BA%A6%E5%BB%B6%E6%97%B6%E4%BB%BB%E5%8A%A1.md)（06 新React）
- [19. Hooks原理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-19.%20Hooks%E5%8E%9F%E7%90%86.md)（06 新React）
- [20. useState和useReducer](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-20.%20useState%E5%92%8CuseReducer.md)（06 新React）

## 学习路径

```mermaid
flowchart LR
    A["JSX 与虚拟 DOM"] --> B["组件与 props"]
    B --> C["Hooks 体系"]
    C --> D["渲染心智与闭包陷阱"]
    D --> E["Context / Redux"]
    E --> F["Router 与数据请求"]
    F --> G["SSR 与 Hydration"]
    G --> H["Fiber 与性能优化"]
```

## 知识全景

```mermaid
mindmap
  root((React 生态))
    核心
      JSX 编译
      虚拟 DOM
      Fiber 架构
      并发模式
    Hooks
      useState
      useEffect
      useMemo useCallback
      useRef
      自定义 Hook
    数据流
      受控组件
      Context
      Redux 单向流
      服务端状态
    路由与渲染
      嵌套路由
      懒加载
      SSR
      Hydration
    工程
      性能优化
      memo 与 key
      错误边界
      测试
```

## 代表性示例（javascript，可直接运行）

```javascript
// 手写 useState：理解「为什么 setState 后组件会重新渲染」
let hooks = [];          // 每个组件实例的 hook 链（简化为全局数组）
let cursor = 0;          // 当前渲染周期内 hook 的游标
function render(component) {
  cursor = 0;            // 每次渲染游标归零 —— 这就是 Hooks 不能写进条件分支的根因
  return component();
}

function useState(initialValue) {
  const i = cursor++;
  hooks[i] = hooks[i] === undefined ? initialValue : hooks[i];
  const setState = (newVal) => {
    hooks[i] = typeof newVal === "function" ? newVal(hooks[i]) : newVal;
    // 真实 React 在此处调度一次重新渲染（Fiber 树上的工作单元）
  };
  return [hooks[i], setState];
}

// —— 用法 ——
function Counter() {
  const [count, setCount] = useState(0);
  return { text: `count = ${count}`, onClick: () => setCount((c) => c + 1) };
}

let app = render(Counter);
console.log(app.text);        // count = 0
app.onClick();
app = render(Counter);
console.log(app.text);        // count = 1
```

## 学完本合集，你应该能回答

1. useEffect 的依赖数组里漏写依赖会发生什么？如何正确清理副作用？
2. 为什么 setState 传入函数形式更可靠？
3. useMemo 与 useCallback 各自解决什么问题？滥用有什么代价？
4. Fiber 的时间切片如何避免长任务阻塞交互？
5. 受控组件与非受控组件的选型标准？
6. SSR 过程中服务端渲染与客户端 hydration 如何衔接？

## 合集目录

### 06 新React（79 篇）

- [1. 介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/0-1.%20%E4%BB%8B%E7%BB%8D.md)
- [1. React基本介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-1.%20React%E5%9F%BA%E6%9C%AC%E4%BB%8B%E7%BB%8D.md)
- [2. JSX基础语法](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-2.%20JSX%E5%9F%BA%E7%A1%80%E8%AF%AD%E6%B3%95.md)
- [3. 组件与事件绑定](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-3.%20%E7%BB%84%E4%BB%B6%E4%B8%8E%E4%BA%8B%E4%BB%B6%E7%BB%91%E5%AE%9A.md)
- [4. 组件状态和数据传递](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-4.%20%E7%BB%84%E4%BB%B6%E7%8A%B6%E6%80%81%E5%92%8C%E6%95%B0%E6%8D%AE%E4%BC%A0%E9%80%92.md)
- [5. 表单](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-5.%20%E8%A1%A8%E5%8D%95.md)
- [6. 生命周期](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-6.%20%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F.md)
- [7. Hooks](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-7.%20Hooks.md)
- [1. React-router介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-1.%20React-router%E4%BB%8B%E7%BB%8D.md)
- [2. 学生管理系统part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-2.%20%E5%AD%A6%E7%94%9F%E7%AE%A1%E7%90%86%E7%B3%BB%E7%BB%9Fpart1.md)
- [3. 学生管理系统part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-3.%20%E5%AD%A6%E7%94%9F%E7%AE%A1%E7%90%86%E7%B3%BB%E7%BB%9Fpart2.md)
- [4. React-router收官](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-4.%20React-router%E6%94%B6%E5%AE%98.md)
- [5. Reudx介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-5.%20Reudx%E4%BB%8B%E7%BB%8D.md)
- [7. React-redux收官](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-7.%20React-redux%E6%94%B6%E5%AE%98.md)
- [1. Antd介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-1.%20Antd%E4%BB%8B%E7%BB%8D.md)
- [10. 问答模块part4](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-10.%20%E9%97%AE%E7%AD%94%E6%A8%A1%E5%9D%97part4.md)
- [11. 分类与搜索功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-11.%20%E5%88%86%E7%B1%BB%E4%B8%8E%E6%90%9C%E7%B4%A2%E5%8A%9F%E8%83%BD.md)
- [12. 面试题模块与导航守卫](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-12.%20%E9%9D%A2%E8%AF%95%E9%A2%98%E6%A8%A1%E5%9D%97%E4%B8%8E%E5%AF%BC%E8%88%AA%E5%AE%88%E5%8D%AB.md)
- [13. 个人中心part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-13.%20%E4%B8%AA%E4%BA%BA%E4%B8%AD%E5%BF%83part1.md)
- [14. 个人中心part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-14.%20%E4%B8%AA%E4%BA%BA%E4%B8%AD%E5%BF%83part2.md)
- [15. 项目总结](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-15.%20%E9%A1%B9%E7%9B%AE%E6%80%BB%E7%BB%93.md)
- [2. 项目介绍与准备工作](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-2.%20%E9%A1%B9%E7%9B%AE%E4%BB%8B%E7%BB%8D%E4%B8%8E%E5%87%86%E5%A4%87%E5%B7%A5%E4%BD%9C.md)
- [3. 搭建项目整体框架](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-3.%20%E6%90%AD%E5%BB%BA%E9%A1%B9%E7%9B%AE%E6%95%B4%E4%BD%93%E6%A1%86%E6%9E%B6.md)
- [4. 登录注册part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-4.%20%E7%99%BB%E5%BD%95%E6%B3%A8%E5%86%8Cpart1.md)
- [5. 登录注册part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-5.%20%E7%99%BB%E5%BD%95%E6%B3%A8%E5%86%8Cpart2.md)
- [6. 登录注册part3](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-6.%20%E7%99%BB%E5%BD%95%E6%B3%A8%E5%86%8Cpart3.md)
- [7. 问答模块part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-7.%20%E9%97%AE%E7%AD%94%E6%A8%A1%E5%9D%97part1.md)
- [8. 问答模块part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-8.%20%E9%97%AE%E7%AD%94%E6%A8%A1%E5%9D%97part2.md)
- [9. 问答模块part3](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/3-9.%20%E9%97%AE%E7%AD%94%E6%A8%A1%E5%9D%97part3.md)
- [1. 项目介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-1.%20%E9%A1%B9%E7%9B%AE%E4%BB%8B%E7%BB%8D.md)
- [10. 用户模块part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-10.%20%E7%94%A8%E6%88%B7%E6%A8%A1%E5%9D%97part2.md)
- [11. 书籍模块](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-11.%20%E4%B9%A6%E7%B1%8D%E6%A8%A1%E5%9D%97.md)
- [12. 后台登录](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-12.%20%E5%90%8E%E5%8F%B0%E7%99%BB%E5%BD%95.md)
- [13. 权限控制与图表](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-13.%20%E6%9D%83%E9%99%90%E6%8E%A7%E5%88%B6%E4%B8%8E%E5%9B%BE%E8%A1%A8.md)
- [14. 项目总结](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-14.%20%E9%A1%B9%E7%9B%AE%E6%80%BB%E7%BB%93.md)
- [2. AntdPro介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-2.%20AntdPro%E4%BB%8B%E7%BB%8D.md)
- [3. Dva介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-3.%20Dva%E4%BB%8B%E7%BB%8D.md)
- [4. Umi介绍](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-4.%20Umi%E4%BB%8B%E7%BB%8D.md)
- [5. 搭建项目整体框架](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-5.%20%E6%90%AD%E5%BB%BA%E9%A1%B9%E7%9B%AE%E6%95%B4%E4%BD%93%E6%A1%86%E6%9E%B6.md)
- [6. 管理员模块part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-6.%20%E7%AE%A1%E7%90%86%E5%91%98%E6%A8%A1%E5%9D%97part1.md)
- [7. 管理员模块part2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-7.%20%E7%AE%A1%E7%90%86%E5%91%98%E6%A8%A1%E5%9D%97part2.md)
- [8. 管理员模块part3](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-8.%20%E7%AE%A1%E7%90%86%E5%91%98%E6%A8%A1%E5%9D%97part3.md)
- [9. 用户模块part1](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/4-9.%20%E7%94%A8%E6%88%B7%E6%A8%A1%E5%9D%97part1.md)
- [1. 属性默认值和类型验证](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-1.%20%E5%B1%9E%E6%80%A7%E9%BB%98%E8%AE%A4%E5%80%BC%E5%92%8C%E7%B1%BB%E5%9E%8B%E9%AA%8C%E8%AF%81.md)
- [2. 高阶组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-2.%20%E9%AB%98%E9%98%B6%E7%BB%84%E4%BB%B6.md)
- [3. Ref](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-3.%20Ref.md)
- [4. Context](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-4.%20Context.md)
- [5. Render Props](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-5.%20Render%20Props.md)
- [6. Portals](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-6.%20Portals.md)
- [7. 错误边界](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-7.%20%E9%94%99%E8%AF%AF%E8%BE%B9%E7%95%8C.md)
- [8. 组件渲染性能优化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/1-8.%20%E7%BB%84%E4%BB%B6%E6%B8%B2%E6%9F%93%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96.md)
- [1. 前端框架的理解](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-1.%20%E5%89%8D%E7%AB%AF%E6%A1%86%E6%9E%B6%E7%9A%84%E7%90%86%E8%A7%A3.md)
- [10. Scheduler调度延时任务](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-10.%20Scheduler%E8%B0%83%E5%BA%A6%E5%BB%B6%E6%97%B6%E4%BB%BB%E5%8A%A1.md)
- [11. 最小堆](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-11.%20%E6%9C%80%E5%B0%8F%E5%A0%86.md)
- [12. React中的位运算](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-12.%20React%E4%B8%AD%E7%9A%84%E4%BD%8D%E8%BF%90%E7%AE%97.md)
- [13. beginWork工作流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-13.%20beginWork%E5%B7%A5%E4%BD%9C%E6%B5%81%E7%A8%8B.md)
- [14. completeWork工作流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-14.%20completeWork%E5%B7%A5%E4%BD%9C%E6%B5%81%E7%A8%8B.md)
- [15. 图解diff算法](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-15.%20%E5%9B%BE%E8%A7%A3diff%E7%AE%97%E6%B3%95.md)
- [16. commit工作流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-16.%20commit%E5%B7%A5%E4%BD%9C%E6%B5%81%E7%A8%8B.md)
- [17. lane模型](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-17.%20lane%E6%A8%A1%E5%9E%8B.md)
- [18. React中的事件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-18.%20React%E4%B8%AD%E7%9A%84%E4%BA%8B%E4%BB%B6.md)
- [19. Hooks原理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-19.%20Hooks%E5%8E%9F%E7%90%86.md)
- [2. React和Vue描述页面的区别](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-2.%20React%E5%92%8CVue%E6%8F%8F%E8%BF%B0%E9%A1%B5%E9%9D%A2%E7%9A%84%E5%8C%BA%E5%88%AB.md)
- [20. useState和useReducer](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-20.%20useState%E5%92%8CuseReducer.md)
- [21. effect相关hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-21.%20effect%E7%9B%B8%E5%85%B3hook.md)
- [22. useCallback和useMemo](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-22.%20useCallback%E5%92%8CuseMemo.md)
- [23. useRef](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-23.%20useRef.md)
- [24. Update](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-24.%20Update.md)
- [25. 性能优化策略之eagerState](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-25.%20%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96%E7%AD%96%E7%95%A5%E4%B9%8BeagerState.md)
- [26. 性能优化策略之bailout](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-26.%20%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96%E7%AD%96%E7%95%A5%E4%B9%8Bbailout.md)
- [27. bailout与ContextAPI](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-27.%20bailout%E4%B8%8EContextAPI.md)
- [28. 性能优化对日常开发启示](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-28.%20%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96%E5%AF%B9%E6%97%A5%E5%B8%B8%E5%BC%80%E5%8F%91%E5%90%AF%E7%A4%BA.md)
- [3. 前端框架的分类](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-3.%20%E5%89%8D%E7%AB%AF%E6%A1%86%E6%9E%B6%E7%9A%84%E5%88%86%E7%B1%BB.md)
- [4. 虚拟DOM](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-4.%20%E8%99%9A%E6%8B%9FDOM.md)
- [5. React整体架构](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-5.%20React%E6%95%B4%E4%BD%93%E6%9E%B6%E6%9E%84.md)
- [6. React渲染流程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-6.%20React%E6%B8%B2%E6%9F%93%E6%B5%81%E7%A8%8B.md)
- [7. Fiber双缓冲](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-7.%20Fiber%E5%8F%8C%E7%BC%93%E5%86%B2.md)
- [8. MessageChannel](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-8.%20MessageChannel.md)
- [9. Scheduler调度普通任务](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/06%20%E6%96%B0React/2-9.%20Scheduler%E8%B0%83%E5%BA%A6%E6%99%AE%E9%80%9A%E4%BB%BB%E5%8A%A1.md)

### 07 React（137 篇）

- [1. React简介](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/1-1.%20React%E7%AE%80%E4%BB%8B.md)
- [2. Hello World](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/1-2.%20Hello%20World.md)
- [3. 使用脚手架](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/1-3.%20%E4%BD%BF%E7%94%A8%E8%84%9A%E6%89%8B%E6%9E%B6.md)
- [4. 开发环境](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/1-4.%20%E5%BC%80%E5%8F%91%E7%8E%AF%E5%A2%83.md)
- [1. umi简介](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-1.%20umi%E7%AE%80%E4%BB%8B.md)
- [2. 约定式路由](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-2.%20%E7%BA%A6%E5%AE%9A%E5%BC%8F%E8%B7%AF%E7%94%B1.md)
- [3. 配置式路由](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-3.%20%E9%85%8D%E7%BD%AE%E5%BC%8F%E8%B7%AF%E7%94%B1.md)
- [4. 使用dva](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-4.%20%E4%BD%BF%E7%94%A8dva.md)
- [5. 使用样式](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-5.%20%E4%BD%BF%E7%94%A8%E6%A0%B7%E5%BC%8F.md)
- [6. 代理和数据模拟](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-6.%20%E4%BB%A3%E7%90%86%E5%92%8C%E6%95%B0%E6%8D%AE%E6%A8%A1%E6%8B%9F.md)
- [7. 学生管理(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-7.%20%5Bdemo%5D%E5%AD%A6%E7%94%9F%E7%AE%A1%E7%90%86%281%29.md)
- [7. 学生管理(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-7.%20%5Bdemo%5D%E5%AD%A6%E7%94%9F%E7%AE%A1%E7%90%86%282%29.md)
- [7. 学生管理(3)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-7.%20%5Bdemo%5D%E5%AD%A6%E7%94%9F%E7%AE%A1%E7%90%86%283%29.md)
- [8. umi配置](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-8.%20%5B%E6%89%A9%E5%B1%95%5Dumi%E9%85%8D%E7%BD%AE.md)
- [9. umi脚手架](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/10-9.%20umi%E8%84%9A%E6%89%8B%E6%9E%B6.md)
- [1. 通用组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-1.%20%E9%80%9A%E7%94%A8%E7%BB%84%E4%BB%B6.md)
- [2. 布局和菜单](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-2.%20%E5%B8%83%E5%B1%80%E5%92%8C%E8%8F%9C%E5%8D%95.md)
- [3. 表格和分页](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-3.%20%E8%A1%A8%E6%A0%BC%E5%92%8C%E5%88%86%E9%A1%B5.md)
- [4. 表单](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-4.%20%E8%A1%A8%E5%8D%95.md)
- [5. 完成学生添加和修改](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-5.%20%5Bdemo%5D%E5%AE%8C%E6%88%90%E5%AD%A6%E7%94%9F%E6%B7%BB%E5%8A%A0%E5%92%8C%E4%BF%AE%E6%94%B9.md)
- [6. 图片上传-上传接口说明](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-6.%20%E5%9B%BE%E7%89%87%E4%B8%8A%E4%BC%A0-%E4%B8%8A%E4%BC%A0%E6%8E%A5%E5%8F%A3%E8%AF%B4%E6%98%8E.md)
- [7. 图片上传-上传组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-7.%20%E5%9B%BE%E7%89%87%E4%B8%8A%E4%BC%A0-%E4%B8%8A%E4%BC%A0%E7%BB%84%E4%BB%B6.md)
- [8. 其他常用组件(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-8.%20%E5%85%B6%E4%BB%96%E5%B8%B8%E7%94%A8%E7%BB%84%E4%BB%B6%281%29.md)
- [9. 其他常用组件(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/11-9.%20%E5%85%B6%E4%BB%96%E5%B8%B8%E7%94%A8%E7%BB%84%E4%BB%B6%282%29.md)
- [1. 结尾的说明](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/12-1.%20%E7%BB%93%E5%B0%BE%E7%9A%84%E8%AF%B4%E6%98%8E.md)
- [1. JSX](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-1.%20JSX.md)
- [10. 生命周期(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-10.%20%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%281%29.md)
- [10. 生命周期(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-10.%20%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%282%29.md)
- [11. 传递元素内容](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-11.%20%E4%BC%A0%E9%80%92%E5%85%83%E7%B4%A0%E5%86%85%E5%AE%B9.md)
- [12. 制作朦层组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-12.%20%5Bdemo%5D%E5%88%B6%E4%BD%9C%E6%9C%A6%E5%B1%82%E7%BB%84%E4%BB%B6.md)
- [13. 制作三栏布局组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-13.%20%5Bdemo%5D%E5%88%B6%E4%BD%9C%E4%B8%89%E6%A0%8F%E5%B8%83%E5%B1%80%E7%BB%84%E4%BB%B6.md)
- [14. 表单](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-14.%20%E8%A1%A8%E5%8D%95.md)
- [15. 封装表单组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-15.%20%5Bdemo%5D%E5%B0%81%E8%A3%85%E8%A1%A8%E5%8D%95%E7%BB%84%E4%BB%B6.md)
- [2. 图片切换](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-2.%20%5Bdemo%5D%E5%9B%BE%E7%89%87%E5%88%87%E6%8D%A2.md)
- [3. 组件和组件属性](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-3.%20%E7%BB%84%E4%BB%B6%E5%92%8C%E7%BB%84%E4%BB%B6%E5%B1%9E%E6%80%A7.md)
- [4. 显示学生列表](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-4.%20%5Bdemo%5D%E6%98%BE%E7%A4%BA%E5%AD%A6%E7%94%9F%E5%88%97%E8%A1%A8.md)
- [5. 组件状态](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-5.%20%E7%BB%84%E4%BB%B6%E7%8A%B6%E6%80%81.md)
- [6. 自动移动的小球](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-6.%20%5Bdemo%5D%E8%87%AA%E5%8A%A8%E7%A7%BB%E5%8A%A8%E7%9A%84%E5%B0%8F%E7%90%83.md)
- [7. 事件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-7.%20%E4%BA%8B%E4%BB%B6.md)
- [8. 制作分页组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-8.%20%5Bdemo%5D%E5%88%B6%E4%BD%9C%E5%88%86%E9%A1%B5%E7%BB%84%E4%BB%B6.md)
- [9. 深入认识setState](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/2-9.%20%E6%B7%B1%E5%85%A5%E8%AE%A4%E8%AF%86setState.md)
- [1. 属性默认值和类型验证](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-1.%20%E5%B1%9E%E6%80%A7%E9%BB%98%E8%AE%A4%E5%80%BC%E5%92%8C%E7%B1%BB%E5%9E%8B%E9%AA%8C%E8%AF%81.md)
- [10. PureComponent](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-10.%20PureComponent.md)
- [11. Render Props](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-11.%20Render%20Props.md)
- [12. Portals](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-12.%20Portals.md)
- [13. 错误边界](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-13.%20%E9%94%99%E8%AF%AF%E8%BE%B9%E7%95%8C.md)
- [14. React中的事件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-14.%20%5B%E6%89%A9%E5%B1%95%5DReact%E4%B8%AD%E7%9A%84%E4%BA%8B%E4%BB%B6.md)
- [15. 渲染过程(1)-新节点挂载](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-15.%20%E6%B8%B2%E6%9F%93%E8%BF%87%E7%A8%8B%281%29-%E6%96%B0%E8%8A%82%E7%82%B9%E6%8C%82%E8%BD%BD.md)
- [15. 渲染过程(2)-更新和卸载](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-15.%20%E6%B8%B2%E6%9F%93%E8%BF%87%E7%A8%8B%282%29-%E6%9B%B4%E6%96%B0%E5%92%8C%E5%8D%B8%E8%BD%BD.md)
- [16. 工具](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-16.%20%E5%B7%A5%E5%85%B7.md)
- [2. 为通用组件添加约束](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-2.%20%5Bdemo%5D%E4%B8%BA%E9%80%9A%E7%94%A8%E7%BB%84%E4%BB%B6%E6%B7%BB%E5%8A%A0%E7%BA%A6%E6%9D%9F.md)
- [3. HOC](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-3.%20HOC.md)
- [4. 优化表单组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-4.%20%5Bdemo%5D%E4%BC%98%E5%8C%96%E8%A1%A8%E5%8D%95%E7%BB%84%E4%BB%B6.md)
- [5. ref](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-5.%20ref.md)
- [6. 制作轮播图组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-6.%20%5Bdemo%5D%E5%88%B6%E4%BD%9C%E8%BD%AE%E6%92%AD%E5%9B%BE%E7%BB%84%E4%BB%B6.md)
- [7. ref转发](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-7.%20ref%E8%BD%AC%E5%8F%91.md)
- [8. Context(1)-旧版API](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-8.%20Context%281%29-%E6%97%A7%E7%89%88API.md)
- [8. Context(2)-新版API](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-8.%20Context%282%29-%E6%96%B0%E7%89%88API.md)
- [9. 表单组件组合](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/3-9.%20%5Bdemo%5D%E8%A1%A8%E5%8D%95%E7%BB%84%E4%BB%B6%E7%BB%84%E5%90%88.md)
- [1. HOOK简介](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-1.%20HOOK%E7%AE%80%E4%BB%8B.md)
- [10. Ref Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-10.%20Ref%20Hook.md)
- [11. ImperativeHandle Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-11.%20ImperativeHandle%20Hook.md)
- [12. LayoutEffect Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-12.%20LayoutEffect%20Hook.md)
- [13. DebugValue Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-13.%20DebugValue%20Hook.md)
- [14. React动画(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-14.%20React%E5%8A%A8%E7%94%BB%281%29.md)
- [15. React动画(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-15.%20React%E5%8A%A8%E7%94%BB%282%29.md)
- [16. React动画(3)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-16.%20React%E5%8A%A8%E7%94%BB%283%29.md)
- [17. React动画(4)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-17.%20React%E5%8A%A8%E7%94%BB%284%29.md)
- [18. React动画(5)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-18.%20React%E5%8A%A8%E7%94%BB%285%29.md)
- [2. State Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-2.%20State%20Hook.md)
- [3. Effect Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-3.%20Effect%20Hook.md)
- [4. Hook练习](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-4.%20%5Bdemo%5DHook%E7%BB%83%E4%B9%A0.md)
- [5. 自定义Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-5.%20%E8%87%AA%E5%AE%9A%E4%B9%89Hook.md)
- [6. Reducer Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-6.%20%5B%E6%89%A9%E5%B1%95%5DReducer%20Hook.md)
- [7. Context Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-7.%20Context%20Hook.md)
- [8. Callback Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-8.%20Callback%20Hook.md)
- [9. Memo Hook](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/4-9.%20Memo%20Hook.md)
- [1. 概述](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-1.%20%E6%A6%82%E8%BF%B0.md)
- [10. 常见应用-实现vue路由模式](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-10.%20%5B%E6%89%A9%E5%B1%95%5D%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E5%AE%9E%E7%8E%B0vue%E8%B7%AF%E7%94%B1%E6%A8%A1%E5%BC%8F.md)
- [11. 常见应用-实现导航守卫](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-11.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E5%AE%9E%E7%8E%B0%E5%AF%BC%E8%88%AA%E5%AE%88%E5%8D%AB.md)
- [12. 常见应用-路由切换动画](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-12.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB.md)
- [13. 常见应用-滚动条复位](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-13.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E6%BB%9A%E5%8A%A8%E6%9D%A1%E5%A4%8D%E4%BD%8D.md)
- [14. 常见应用-阻止跳转](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-14.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E9%98%BB%E6%AD%A2%E8%B7%B3%E8%BD%AC.md)
- [2. 两种模式](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-2.%20%E4%B8%A4%E7%A7%8D%E6%A8%A1%E5%BC%8F.md)
- [3. 路由组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-3.%20%E8%B7%AF%E7%94%B1%E7%BB%84%E4%BB%B6.md)
- [4. 搭建后台管理模板](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-4.%20%5Bdemo%5D%E6%90%AD%E5%BB%BA%E5%90%8E%E5%8F%B0%E7%AE%A1%E7%90%86%E6%A8%A1%E6%9D%BF.md)
- [5. 路由信息](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-5.%20%E8%B7%AF%E7%94%B1%E4%BF%A1%E6%81%AF.md)
- [6. 查询学生](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-6.%20%5Bdemo%5D%E6%9F%A5%E8%AF%A2%E5%AD%A6%E7%94%9F.md)
- [7. 其他组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-7.%20%E5%85%B6%E4%BB%96%E7%BB%84%E4%BB%B6.md)
- [8. 常见应用-嵌套路由路径](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-8.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E5%B5%8C%E5%A5%97%E8%B7%AF%E7%94%B1%E8%B7%AF%E5%BE%84.md)
- [9. 常见应用-受保护的页面](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/5-9.%20%E5%B8%B8%E8%A7%81%E5%BA%94%E7%94%A8-%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2.md)
- [1. path-to-regexp](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-1.%20path-to-regexp.md)
- [2. history](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-2.%20history.md)
- [3. 手写history(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-3.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99history%281%29.md)
- [3. 手写history(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-3.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99history%282%29.md)
- [4. 实现Router](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-4.%20%E5%AE%9E%E7%8E%B0Router.md)
- [5. 实现Route](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-5.%20%E5%AE%9E%E7%8E%B0Route.md)
- [6. 实现Switch](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-6.%20%E5%AE%9E%E7%8E%B0Switch.md)
- [7. 实现withRouter](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-7.%20%E5%AE%9E%E7%8E%B0withRouter.md)
- [8. 实现Link](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/6-8.%20%E5%AE%9E%E7%8E%B0Link.md)
- [1. Redux核心概念](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-1.%20Redux%E6%A0%B8%E5%BF%83%E6%A6%82%E5%BF%B5.md)
- [10. 手写applyMiddleware](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-10.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99applyMiddleware.md)
- [2. 使用Redux管理数据](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-2.%20%E4%BD%BF%E7%94%A8Redux%E7%AE%A1%E7%90%86%E6%95%B0%E6%8D%AE.md)
- [3. action](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-3.%20action.md)
- [4. reducer](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-4.%20reducer.md)
- [5. store](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-5.%20store.md)
- [6. 手写createStore](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-6.%20%E6%89%8B%E5%86%99createStore.md)
- [7. 手写bindActionCreators](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-7.%20%E6%89%8B%E5%86%99bindActionCreators.md)
- [8. 手写combineReducers](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-8.%20%E6%89%8B%E5%86%99combineReducers.md)
- [9. Redux中间件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/7-9.%20Redux%E4%B8%AD%E9%97%B4%E4%BB%B6.md)
- [1. redux-logger](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-1.%20redux-logger.md)
- [10. saga指令(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-10.%20saga%E6%8C%87%E4%BB%A4%282%29.md)
- [11. 手写saga(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-11.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99saga%281%29.md)
- [12. 手写saga(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-12.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99saga%282%29.md)
- [13. 手写saga(3)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-13.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99saga%283%29.md)
- [14. redux-actions](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-14.%20redux-actions.md)
- [2. redux-thunk](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-2.%20redux-thunk.md)
- [3. 手写thunk](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-3.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99thunk.md)
- [4. 管理学生数据](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-4.%20%5Bdemo%5D%E7%AE%A1%E7%90%86%E5%AD%A6%E7%94%9F%E6%95%B0%E6%8D%AE.md)
- [5. redux-promise](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-5.%20%5B%E6%89%A9%E5%B1%95%5Dredux-promise.md)
- [6. 迭代器和迭代协议](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-6.%20%5B%E5%A4%8D%E4%B9%A0%5D%E8%BF%AD%E4%BB%A3%E5%99%A8%E5%92%8C%E8%BF%AD%E4%BB%A3%E5%8D%8F%E8%AE%AE.md)
- [7. 生成器](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-7.%20%5B%E5%A4%8D%E4%B9%A0%5D%E7%94%9F%E6%88%90%E5%99%A8.md)
- [8. saga基础](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-8.%20saga%E5%9F%BA%E7%A1%80.md)
- [9. saga指令(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/8-9.%20saga%E6%8C%87%E4%BB%A4%281%29.md)
- [1. react-redux](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-1.%20react-redux.md)
- [10. 手写dva(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-10.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99dva%282%29.md)
- [11. 手写dva(3)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-11.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99dva%283%29.md)
- [12. dva插件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-12.%20dva%E6%8F%92%E4%BB%B6.md)
- [13. 手写dva-loading](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-13.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99dva-loading.md)
- [2. 查询学生](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-2.%20%5Bdemo%5D%E6%9F%A5%E8%AF%A2%E5%AD%A6%E7%94%9F.md)
- [3. 手写react-redux](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-3.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99react-redux.md)
- [4. react-redux额外的api](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-4.%20%5B%E6%89%A9%E5%B1%95%5Dreact-redux%E9%A2%9D%E5%A4%96%E7%9A%84api.md)
- [5. redux和router](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-5.%20redux%E5%92%8Crouter.md)
- [6. 手写connected-react-router](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-6.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99connected-react-router.md)
- [7. dva(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-7.%20dva%281%29.md)
- [8. dva(2)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-8.%20dva%282%29.md)
- [9. 手写dva(1)](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/07%20React/9-9.%20%5B%E6%89%A9%E5%B1%95%5D%E6%89%8B%E5%86%99dva%281%29.md)

### 08 React SSR（27 篇）

- [1. CSR VS SSR](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-1.%20CSR%20VS%20SSR.md)
- [10. 使用redux](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-10.%20%E4%BD%BF%E7%94%A8redux.md)
- [11. 数据通信](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-11.%20%E6%95%B0%E6%8D%AE%E9%80%9A%E4%BF%A1.md)
- [12. 服务端数据加载](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-12.%20%E6%9C%8D%E5%8A%A1%E7%AB%AF%E6%95%B0%E6%8D%AE%E5%8A%A0%E8%BD%BD.md)
- [13. 服务端仓库共享问题](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-13.%20%E6%9C%8D%E5%8A%A1%E7%AB%AF%E4%BB%93%E5%BA%93%E5%85%B1%E4%BA%AB%E9%97%AE%E9%A2%98.md)
- [14. staticContext](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-14.%20staticContext.md)
- [2. 搭建express工程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-2.%20%E6%90%AD%E5%BB%BAexpress%E5%B7%A5%E7%A8%8B.md)
- [3. 在服务端渲染组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-3.%20%E5%9C%A8%E6%9C%8D%E5%8A%A1%E7%AB%AF%E6%B8%B2%E6%9F%93%E7%BB%84%E4%BB%B6.md)
- [4. 在客户端渲染组件](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-4.%20%E5%9C%A8%E5%AE%A2%E6%88%B7%E7%AB%AF%E6%B8%B2%E6%9F%93%E7%BB%84%E4%BB%B6.md)
- [5. 引入样式](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-5.%20%E5%BC%95%E5%85%A5%E6%A0%B7%E5%BC%8F.md)
- [6. 引入图片](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-6.%20%E5%BC%95%E5%85%A5%E5%9B%BE%E7%89%87.md)
- [7. 使用路由](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-7.%20%E4%BD%BF%E7%94%A8%E8%B7%AF%E7%94%B1.md)
- [8. 使用路由配置](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-8.%20%E4%BD%BF%E7%94%A8%E8%B7%AF%E7%94%B1%E9%85%8D%E7%BD%AE.md)
- [9. 多级路由](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/1-9.%20%E5%A4%9A%E7%BA%A7%E8%B7%AF%E7%94%B1.md)
- [1. 搭建nextjs工程](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-1.%20%E6%90%AD%E5%BB%BAnextjs%E5%B7%A5%E7%A8%8B.md)
- [10. 使用redux](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-10.%20%E4%BD%BF%E7%94%A8redux.md)
- [11. cookie和header的转换](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-11.%20cookie%E5%92%8Cheader%E7%9A%84%E8%BD%AC%E6%8D%A2.md)
- [12. 完成登录功能](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-12.%20%E5%AE%8C%E6%88%90%E7%99%BB%E5%BD%95%E5%8A%9F%E8%83%BD.md)
- [2. 路由](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-2.%20%E8%B7%AF%E7%94%B1.md)
- [3. 标题、样式、图片](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-3.%20%E6%A0%87%E9%A2%98%E3%80%81%E6%A0%B7%E5%BC%8F%E3%80%81%E5%9B%BE%E7%89%87.md)
- [4. 纯静态化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-4.%20%E7%BA%AF%E9%9D%99%E6%80%81%E5%8C%96.md)
- [5. api请求代理](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-5.%20api%E8%AF%B7%E6%B1%82%E4%BB%A3%E7%90%86.md)
- [6. 数据静态化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-6.%20%E6%95%B0%E6%8D%AE%E9%9D%99%E6%80%81%E5%8C%96.md)
- [7. 动态路由静态化](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-7.%20%E5%8A%A8%E6%80%81%E8%B7%AF%E7%94%B1%E9%9D%99%E6%80%81%E5%8C%96.md)
- [8. 根据请求获取数据](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-8.%20%E6%A0%B9%E6%8D%AE%E8%AF%B7%E6%B1%82%E8%8E%B7%E5%8F%96%E6%95%B0%E6%8D%AE.md)
- [9. 登录接口](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/2-9.%20%E7%99%BB%E5%BD%95%E6%8E%A5%E5%8F%A3.md)
- [1. prerender](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/08%20React%20SSR/3-1.%20prerender.md)
