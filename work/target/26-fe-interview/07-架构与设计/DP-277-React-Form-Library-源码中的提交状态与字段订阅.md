---
title: [DP-277] 源码识别：React Hook Form 源码中的非受控订阅模型？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-277：源码识别：React Hook Form 源码中的非受控订阅模型？
**答**：
- 非受控收集：RHF 默认不接管 input value（uncontrolled，ref 收集）——React 状态树与表单数据解耦，性能核心（对比 DP-212 受控模型）。
- 观察者（按需订阅）：useFormState({ name }) 精确订阅指定字段状态，字段错误变化只重渲染订阅者。
- 备忘录：错误/校验结果缓存（字段未变不重校验），dirty/touched 集合位图式维护。
- 识别要点：能说清"非受控 + 订阅"为什么快——输入不打 React 状态，只有提交/校验时读 DOM。

```tsx
// 补桩：React Hook Form（修前 useForm 未定义 + 裸 JSX）
import React from 'react';
const useForm = () => ({
  register: (name, opts) => ({ name, ref: () => {} }),
  handleSubmit: (fn) => (e) => fn({}),
  formState: { errors: {} },
});
const { register, handleSubmit, formState } = useForm();
const onValid = (d) => d;
function Demo() {
  return (
    <form onSubmit={handleSubmit(onValid)}>
      <input {...register('email', { required: true })}/>
      <input {...register('age', { valueAsNumber: true })}/>
    </form>
  );
}
const runRules = (v, rules) => null;
class RHFStore {
  fields = new Map();
  errors = new Map();
  subscribe(name, cb) {}
  isDirty(name) { return true; }
  notify(name) {}
  async validateField(name) {
    if (this.errors.has(name) && !this.isDirty(name)) return this.errors.get(name);
    const ref = this.fields.get(name).ref;
    const err = runRules(ref.value, this.fields.get(name).rules);
    this.errors.set(name, err); this.notify(name);
  }
}
```
