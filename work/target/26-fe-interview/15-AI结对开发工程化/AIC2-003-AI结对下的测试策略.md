---
title: [AIC2-003] 和 AI 结对写代码，测试策略要怎么调整？
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC2-003：和 AI 结对写代码，测试策略要怎么调整？

**答**：
- 传统「AI 写代码 + AI 写测试」是最危险的组合：模型对同一段代码的误解是一致的，测试会**迁就实现的错误**（把 bug 断言成正确行为）。策略的核心是把「人」放回测试设计环节。
- 推荐顺序：**人写测试用例清单（或 review AI 的用例清单）→ AI 生成实现与测试代码 → 变异/覆盖验证**。人的价值在"想到哪些情况该测"（边界、异常、并发），机器的价值在"把用例写出来"。
- 用例清单先行的好处：清单是自然语言，评审 30 秒能看完，错在清单层修复成本最低；而且清单成为 AI 实现的需求描述，双向约束。
- 防假测试三件套：① 变异测试（自动改坏实现，测试必须变红）；② 禁止读实现写断言（测试只依赖接口契约）；③ 覆盖率看**分支覆盖**不看行覆盖（AI 很容易用一行 happy path 骗过行覆盖）。
- 分层策略不变：单元测试让 AI 多写（量大、模式化），集成/E2E 人工把关（价值高、AI 写得脆）；快照测试要慎用——AI 改了 UI 顺手更新快照，就把回归测试变成了"确认器"。
- 回归资产：AI 修 bug 时必须先写复现测试再修，让每个 bug 变成一个永久回归用例——这是结对流程里最容易沉淀质量的环节。

```javascript
// 变异测试最小实现思路：验证测试真的能抓住错误
function mutationCheck(fnSource, tests) {
  const evalFn = src => new Function('return (' + src + ')')();
  const mutants = [
    fnSource.replace(/(?<![!=])===(?!=)/, '!=='),   // 精确替换比较符，别误伤箭头函数 =>
    fnSource.replace(/(?<![=>])>(?!=)/, '>='),
    fnSource.replace(/\breturn true\b/, 'return false'),
  ];
  return mutants.map((mutant, i) => {
    let killed = false;
    try {
      const fn = evalFn(mutant);
      tests(fn);                                   // 跑测试
    } catch { killed = true; }                     // 测试红了 = 杀死变异体
    return { mutant: i, killed };
  });
}
// 所有 mutant 都 killed 才算测试有效；存活 = 测试没覆盖这个行为
```

**追问**：
- 为什么行覆盖率会骗人？——AI 生成的实现往往一行内包含多个分支，行覆盖 100% 分支覆盖可能只有 60%。
- 快照测试什么时候用？——稳定的展示组件且变更需要人工 diff review，禁止 AI 自动 `--update` 快照。
