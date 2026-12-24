# 深入前端: React18-受控与非受控组件的控制权归属

> 表单组件最难的地方不是样式，而是「这个值到底归谁管」。受控组件把值交给 React 状态，非受控组件把值留在 DOM 里，React 只负责在需要的时候读一次。选错不会立刻报错，但会在重置、校验、联动、性能这四件事上持续付账。本文把控制权拆成可判定的三个问题，并给出一套同时支持两种用法的封装方案。

## 纲要

- 控制权的定义
  - 值存在哪里
  - 变更由谁发起
  - React 什么时候读这个值
- 受控组件的闭环
  - `value` 与 `onChange` 必须成对
  - 每次击键都走一次渲染
  - 校验与联动天然可做
- 非受控组件的边界
  - `defaultValue` 只在挂载时读取
  - 用 `ref` 或 `FormData` 取值
  - 文件输入只能非受控
- 半受控状态与切换警告
  - `undefined` 到有值的警告来源
  - `checked` 与 `value` 的分工
- 组件封装契约
  - 统一 `value` / `onChange` 的命名
  - `useUncontrolled` 的实现思路
- 控制权判定流程与性能取舍
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 控制权到底指什么

一个输入框身上有三样东西：显示的值、用户输入产生的新值、这个新值被写回输入框的路径。控制权说的就是第三样，写回的路径由谁决定。

受控写法里，输入框的 `value` 来自 React 状态，用户敲键盘产生 `onChange`，代码在回调里调用 `setState`，状态变化触发重渲染，新的 `value` 再写回 DOM。整条链路是闭环的，DOM 上显示什么，完全由 React 最后一次渲染决定。

非受控写法里，输入框自己维护内部值。React 通过 `defaultValue` 给一个初始值，之后用户怎么改，React 不管；需要取值时用 `ref` 读 `input.value`，或者在表单提交时用 `FormData` 一次性收集。

| 维度 | 受控 | 非受控 |
|---|---|---|
| 值存放位置 | React 状态 | DOM 节点内部 |
| 变更入口 | `onChange` 回调 | 浏览器默认行为 |
| 取值方式 | 直接读状态变量 | `ref.current.value` 或 `FormData` |
| 能否即时校验 | 可以，每次输入都能拿到值 | 需要监听事件或提交时校验 |
| 能否联动其他字段 | 可以，状态就是数据源 | 需要手动读 DOM |
| 重置成本 | 把状态改回初始值 | 调用 `form.reset()` |
| 渲染次数 | 每次击键一次 | 输入过程零渲染 |

这张表解释了为什么两个写法会长期共存。受控买的是可预测性，代价是渲染次数；非受控买的是轻量，代价是数据源散落在 DOM 里。

表单设计有一条常用规范：不管是自定义的输入框、复选框还是多行文本，props 一律按 `value` 与 `onChange` 来设计，不要每个组件发明一套命名。这条规矩的价值不在于好看，而在于让上层表单逻辑可以统一处理，不必为每种控件写一份适配。

## 受控组件的闭环

最小的受控写法只有三行：

```tsx
const [keyword, setKeyword] = useState('');

<input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
```

`value` 把状态投射到 DOM，`onChange` 把 DOM 的变化投射回状态，两个方向都通了才是闭环。少任何一边都不成立。

只给 `value` 不给 `onChange`，输入框会变成只读，React 在开发环境会给出提示：你提供了一个 `value` 属性却没有提供 `onChange`，这个字段会被渲染成只读。这不是 bug，而是闭环缺了一半之后的必然结果：状态永远不变，重渲染时又把旧值写回 DOM，用户看到的自然是什么都打不进去。

只给 `onChange` 不给 `value`，就是非受控写法，`onChange` 照样触发，但值不受 React 控制。此时如果还想在提交时拿到值，必须靠 `ref`。

受控写法有一个容易被误解的细节：用户输入的字符为什么不会丢。浏览器在按键时先把字符写进 DOM，React 的事件系统在冒泡阶段收到 `input` 事件，回调里 `setState` 触发同步更新，新的 `value` 又把 DOM 覆盖成状态里的值。如果回调里对值做了转换，比如转大写，用户看到的就是转换后的结果，而不是自己敲的字符。这个「覆盖」动作正是受控组件能做格式化的原因。

多字段表单有两种状态组织方式，各有代价。

```tsx
// 方式一：一个对象装所有字段
const [form, setForm] = useState({ name: '', email: '' });
const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const { name, value } = e.target;
  setForm((prev) => ({ ...prev, [name]: value }));
};

// 方式二：每个字段一个状态
const [name, setName] = useState('');
const [email, setEmail] = useState('');
```

方式一的代码量随字段数线性增长得很慢，适合字段多、需要整体提交的场景；缺点是每次更新都要展开拷贝，字段多了以后对象分配开销可观，而且 `name` 拼错不会报类型错误。方式二类型安全、更新粒度细，但字段一多就是一片 `useState`。

实践中常见的一类错误是：在 `onChange` 里直接改状态对象再 `setState`，因为引用没变，React 判定状态未变化，界面不更新。受控组件的所有更新都必须是新引用，这是它和不可变数据绑在一起的原因。

## 非受控组件的边界

非受控的写法是把初值交给 `defaultValue`，把取值交给 `ref`：

```tsx
const inputRef = useRef<HTMLInputElement>(null);

<form onSubmit={(e) => { e.preventDefault(); console.log(inputRef.current?.value); }}>
  <input ref={inputRef} defaultValue="初始值" />
  <button type="submit">提交</button>
</form>
```

`defaultValue` 这个名字已经说明了它的语义：它只在挂载时被读取一次，之后无论你把它改成什么，输入框都不会跟着变。一个典型场景是把 `defaultValue` 绑在状态上，期望点按钮能清空，结果毫无反应，因为 DOM 的内部值早就和这个属性脱钩了。

非受控还有一条更省事的取值路径，直接用表单的 `FormData`：

```tsx
const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  console.log(Object.fromEntries(data.entries()));
};
```

这条路要求每个字段都有 `name`，好处是不需要为每个字段维护状态，也不需要`ref`。一次提交型表单用它最合适，比如筛选面板、地址填写、后台的批量录入。

文件输入是一个硬约束：`<input type="file" />` 的 `value` 不允许被程序赋值，只能由用户选择。所以它天生只能非受控，取值只能走 `ref.current.files` 或 `FormData`。试图给它传 `value` 会直接抛错，这是浏览器层面的限制，不是 React 的选择。

非受控也不是完全没有渲染：`onChange` 依然可以监听，只是不把值写回状态。用它做「输入时打点上报」这类旁路逻辑很合适，既不改变控制权，又能拿到过程数据。

## 半受控与切换警告

最常见的运行时警告是这一条：一个输入框正在从非受控切换为受控。原因通常是把状态初始化成了 `undefined`：

```tsx
const [value, setValue] = useState<string>(); // undefined
<input value={value} onChange={(e) => setValue(e.target.value)} />
```

首次渲染时 `value` 是 `undefined`，React 认为你没打算控制它，输入框按非受控处理；用户一输入，`setValue` 给了字符串，第二次渲染时 `value` 变成有值，React 发现控制模式变了，于是报警。最直接的修法是让初始值从一开始就是确定的类型（用 `?? ''` 兜底）；也可以在值未就绪时不渲染这个表单。

```tsx
const [value, setValue] = useState('');
```

接口数据回填的场景更容易踩这个坑。`useState(data?.name)` 在数据到达前是 `undefined`，数据到达后变成字符串，警告必然出现。正确写法是 `useState(data?.name ?? '')`，把兜底做在初始化处。

复选框和单选框的控制属性是 `checked` 而不是 `value`，对应的事件仍然是 `onChange`：

```tsx
<input
  type="checkbox"
  checked={agreed}
  onChange={(e) => setAgreed(e.target.checked)}
/>
```

这里有两个易错点。第一，`checked` 配 `defaultChecked`，不要和 `defaultValue` 混用；第二，`onChange` 里读的是 `e.target.checked` 而不是 `e.target.value`，虽然后者在复选框上也有值，但那是 `value` 属性的值，不是勾选状态。

| 控件 | 控制属性 | 非受控初值 | 取值 |
|---|---|---|---|
| 文本框 | `value` | `defaultValue` | `e.target.value` |
| 复选框 | `checked` | `defaultChecked` | `e.target.checked` |
| 下拉单选 | `value` | `defaultValue` | `e.target.value` |
| 下拉多选 | `value`（数组） | `defaultValue` | `Array.from(e.target.selectedOptions)` |
| 文件 | 不可控制 | 无 | `e.target.files` |

同时传 `value` 和 `defaultValue` 时，`value` 生效，`defaultValue` 被忽略，React 会提示这是冗余属性。这类提示不致命，但它通常意味着代码里有两套数据源在打架。

## 封装时的统一契约

自定义组件要不要支持受控，是一个设计决策。只支持受控最简单，但会逼着调用方为每个输入维护状态；只支持非受控最省事，但拿不到即时值。成熟组件库的做法是两者都支持，并且用同一套 props 名。

统一契约有三条：

第一，受控值用 `value`，非受控初值用 `defaultValue`，两者互斥，同时出现时 `value` 优先。

第二，变更统一走 `onChange`，回调签名与原生事件保持一致，参数是事件对象而不是裸值。这一点很关键，因为上层可能要从事件里拿 `name`、`checked`、`files`，只传值会把信息截断。

第三，内部必须有一个兜底状态，让非受控模式下的输入能正常显示。

```tsx
function useUncontrolled<T>(options: {
  value?: T;
  defaultValue: T;
  onChange?: (next: T) => void;
}) {
  const { value, defaultValue, onChange } = options;
  const [inner, setInner] = useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? (value as T) : inner;

  const trigger = useCallback(
    (next: T) => {
      if (!isControlled) setInner(next);
      onChange?.(next);
    },
    [isControlled, onChange]
  );

  return [current, trigger] as const;
}
```

这段代码的核心只有一行判断：`value !== undefined`。有 `value` 就说明外部接管了控制权，内部状态只做占位，不再写入；没有 `value` 就由内部状态兜底。`trigger` 无条件调用 `onChange`，因为无论哪种模式，外部都可能想监听变化。

把它接到一个输入框上：

```tsx
type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange'> & {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, e: React.ChangeEvent<HTMLInputElement>) => void;
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { value, defaultValue = '', onChange, ...rest },
  ref
) {
  const [current, trigger] = useUncontrolled({ value, defaultValue, onChange: undefined });

  return (
    <input
      {...rest}
      ref={ref}
      value={current}
      onChange={(e) => {
        trigger(e.target.value);
        onChange?.(e.target.value, e);
      }}
    />
  );
});
```

这里有一个取舍需要说清：组件内部永远传 `value` 给原生输入框，即使外部是非受控模式。原因是内部状态已经承担了「值」的职责，把原生输入框也变成受控的，显示逻辑就只有一条路径，不会出现两种模式下的样式差异。代价是每次输入都会触发组件自身重渲染，这一点在超长表单里需要用拆分组件来缓解。

类型定义上还有一处细节：`Omit` 掉原生 `onChange` 是必须的，否则自定义回调签名和原生签名冲突，TypeScript 会报错。同样，`value` 也要 `Omit`，因为原生 `value` 允许 `string | number | readonly string[]`，而这里只接受 `string`。

## 控制权的判定流程

遇到一个表单字段，按下面四问走一遍，基本不会选错。

```mermaid
flowchart TB
    A["拿到一个输入字段"] --> B{"需要即时校验或联动吗"}
    B -->|是| C["受控：value + onChange"]
    B -->|否| D{"需要提交时整体读取吗"}
    D -->|是| E{"字段数量多且无需中间态吗"}
    E -->|是| F["非受控：defaultValue + FormData"]
    E -->|否| C
    D -->|否| G{"是文件或其他不可赋值控件吗"}
    G -->|是| H["非受控：ref 读取"]
    G -->|否| C
    C --> I["状态即数据源，重置改状态"]
    F --> J["数据源在 DOM，重置用 form.reset"]
    H --> K["只能读，不能写回"]
```

四问的顺序很重要：先问有没有即时性需求，有就必须受控，因为非受控拿不到「每次输入后的值」这个时机。再看取值方式，一次性提交的场景没必要为每个字段建状态。最后看控件本身是否可写，文件输入没有选择。

还有一种混合场景值得单独说：大表单里字段很多，但只有少数字段需要联动。这时不必全表受控，把需要联动的字段单独受控，其余用非受控，提交时统一收集。这种分法比「全受控但用 memo 优化」更容易维护，因为它把控制权按需求切开了，而不是靠缓存去抵消开销。

| 场景 | 推荐 | 理由 |
|---|---|---|
| 搜索建议、实时校验 | 受控 | 每次输入都要拿值 |
| 省市联动、金额计算 | 受控 | 一个字段变化要驱动另一个 |
| 登录、注册 | 受控 | 需要即时错误提示 |
| 后台批量录入 | 非受控 | 提交时一次性收集 |
| 文件上传 | 非受控 | 浏览器不允许赋值 |
| 第三方富文本、图表配置 | 非受控 | 内部有独立状态机 |

## 性能与控制权的关系

受控输入每次击键都触发一次渲染，这个成本在普通表单里可以忽略，在两种情况会放大：一是字段所在的组件树很大，一次渲染要遍历几百个节点；二是输入触发了昂贵计算，比如每次输入都过滤一万条数据。

第一种情况的解法是拆组件，把输入框和它的状态下沉到叶子节点，父组件只接收最终值。第二种情况的解法有两个方向：把计算延后，用 `useDeferredValue` 让列表慢一拍；或者干脆改成非受控，只在提交或失焦时读值。

React 18 的自动批处理能合并同一次事件里的多次 `setState`，但对「每次击键一次事件」这件事无能为力，因为它本来就是不同的事件。所以受控输入的重渲染次数下限就是击键次数，这个数字改不了。

反过来，非受控省下的渲染次数也不是白拿的。它把数据源放进了 DOM，任何需要读值的地方都得先拿 `ref`，这让逻辑耦合到具体的 DOM 结构。表单要序列化、要做草稿保存、要做跨字段校验，都会因此变复杂。用非受控的前提是「这个表单的值只在提交那一刻有意义」，一旦这个前提被打破，改回受控的成本远高于一开始就选受控。

## 常见坑位清单

- 状态初始化为 `undefined`，导致受控切换警告。用 `?? ''` 兜底。
- 只给 `value` 不给 `onChange`，输入框变只读。开发环境的提示要看。
- `onChange` 里直接修改状态对象，引用不变导致不更新。必须新对象。
- 复选框用 `value` 而不是 `checked`，勾选状态和期望不符。
- 多选下拉传字符串，应该传数组，否则 React 会把字符串按字符拆开匹配。
- 把 `defaultValue` 绑在会变化的状态上，期望它能更新。它只读一次。
- 受控组件里对值做格式化，输入法组合态被打断的原因不是格式化函数引用每次新建（那只影响 memo / effect 依赖），而是格式化逻辑处理了拼音组合期的字母；修法是在 `compositionstart` / `compositionend` 期间跳过格式化。

最后一条涉及中文输入法。受控输入在拼音组合阶段会连续触发 `onChange`，如果格式化逻辑把拼音字母也处理了，用户会看到输入被打断。稳妥做法是监听 `compositionstart` 与 `compositionend`，在组合期间不做格式化。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `value` | 受控值 | 与 `onChange` 配对使用，单独出现即只读 |
| `defaultValue` | 非受控初值 | 只在挂载时读取一次，后续变化被忽略 |
| `checked` / `defaultChecked` | 勾选状态 | 复选框、单选框专用，读 `e.target.checked` |
| `onChange` | 变更回调 | 参数是合成事件，可拿 `name`、`checked`、`files` |
| `useRef<HTMLInputElement>` | 读非受控值 | 通过 `ref.current.value` 取值 |
| `FormData` | 表单整体取值 | 要求字段有 `name`，提交时一次性收集 |
| `form.reset()` | 重置非受控表单 | 恢复到 `defaultValue`，不影响受控状态 |

## Demo 简单示例

一个同时支持两种模式的输入框，加一个受控联动示例。

```tsx
import React, { useCallback, useRef, useState } from 'react';

type FieldProps = {
  label: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (next: string) => void;
};

function Field({ label, name, value, defaultValue = '', onChange }: FieldProps) {
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!controlled) setInner(e.target.value);
      onChange?.(e.target.value);
    },
    [controlled, onChange]
  );

  return (
    <label style={{ display: 'block', marginBottom: 12 }}>
      <span style={{ marginRight: 8 }}>{label}</span>
      <input name={name} value={current} onChange={handleChange} />
    </label>
  );
}

export function FormDemo() {
  const [city, setCity] = useState('');
  const [submitted, setSubmitted] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSubmitted(String(data.get('remark') ?? ''));
  };

  return (
    <div>
      <Field label="受控字段" value={city} onChange={setCity} />
      <Field label="非受控字段" defaultValue="只读一次" />
      <p>受控值：{city || '空'}</p>

      <form ref={formRef} onSubmit={handleSubmit}>
        <Field label="备注" name="remark" defaultValue="默认备注" />
        <button type="submit">提交</button>
      </form>
      <p>提交读到的值：{submitted || '未提交'}</p>
    </div>
  );
}
```

第一行输入框走受控，输入时下面的文字同步变化。第二行只给 `defaultValue`，怎么输入都不会触发父组件重渲染。表单里的备注字段是非受控，提交时通过 `FormData` 读取。这段代码可以直接跑在一个 `createRoot` 挂载的页面里，改动 `Field` 的 `value` 是否传入，就能观察两种模式的差异。

## 项目难点与解决方案

### 难点一：接口回填后输入框出现受控切换警告

**现状**：编辑页加载详情后，输入框首次能输入，但控制台每次都报一条从非受控切换到受控的警告，部分浏览器下第一次输入的字会被吞掉。

**原因**：`useState(detail?.name)` 在详情返回前是 `undefined`，此时 `value` 为 `undefined`，React 按非受控挂载；详情返回后 `value` 变成字符串，控制模式在运行中改变。这个切换本身没有语义，却会让 React 内部记录的值来源错位。

**解法**：状态初始化统一加兜底，`useState(detail?.name ?? '')`。更彻底的做法是在详情未就绪时不渲染表单，用骨架屏占位，避免同一棵子树在两种控制模式之间来回切换。

### 难点二：大表单每次输入都卡，Profiler 显示整棵树重渲染

**现状**：一个四十二个字段的配置表单，任意字段输入一个字符，右侧预览面板和整个字段列表都重渲染，输入有明显延迟。

**原因**：所有字段的值放在同一个父组件状态里，一次 `setForm` 让父组件重渲染，所有子字段都收到新 props。虽然每个字段只关心自己的值，但父组件没有做任何隔离，`React.memo` 也因为回调每次新建而失效。

**解法**：把每个字段封装成独立组件，状态下沉到字段内部，父组件只通过 `onChange` 收集结果；需要整体回填时用 `key` 强制重建，或提供 `defaultValue`。改造后输入只重渲染当前字段，四十二个字段的输入延迟从一百多毫秒降到可忽略。

### 难点三：自定义组件只支持受控，接入第三方表单库时无法复用

**现状**：团队封装的输入框只接受 `value`，接入一个基于非受控模型的表单库时，库只传 `defaultValue`，组件显示为空，用户输入也不回传。

**原因**：组件把「值」等同于「`value` 属性」，没有内部状态兜底。非受控模式下 `value` 恒为 `undefined`，原生输入框收到 `value={undefined}` 就退化成非受控，组件自身的格式化、清空、字数统计全部失效。

**解法**：引入 `useUncontrolled` 这一层，用 `value !== undefined` 判定控制权归属，内部状态兜底，`onChange` 无条件透出。组件对外只暴露 `value` / `defaultValue` / `onChange` 三个入口，内部永远给原生输入框传确定的 `value`，把两种模式的差异收敛在一个 Hook 里。

## 面试考点精讲

### 题目1：受控组件和非受控组件的本质区别是什么，项目中怎么选？

**【标准答案】**
> 本质区别是值的所有权：受控组件的值存在 React 状态里、由 `onChange` 驱动更新，非受控组件的值留在 DOM 内部、React 只在需要时读取。

① **数据源不同**：受控组件的唯一数据源是状态变量，DOM 只是状态的投影；非受控组件的数据源是 DOM 节点本身，`defaultValue` 只负责给初值。这决定了受控组件里读值和改值都在 React 侧完成，非受控组件必须通过 `ref.current.value` 或 `FormData` 把值取出来。

② **更新链路不同**：受控组件的一次输入走「原生事件 → 合成事件 → `onChange` → `setState` → 重渲染 → 新 `value` 写回 DOM」这条完整闭环，因此每次击键都有一次渲染；非受控组件的输入由浏览器直接写进 DOM，React 不参与，渲染次数为零。

③ **能力边界不同**：即时校验、跨字段联动、输入格式化、按钮控制提交这些都依赖「随时能拿到当前值」，只有受控能低成本做到；一次性提交、大表单、文件上传、接入第三方富文本这些场景，非受控更合适，其中文件输入因为浏览器禁止给 `value` 赋值，只能非受控。

④ **代价不同**：受控付出的是渲染次数与状态管理成本，字段越多、树越深，成本越高；非受控付出的是数据源分散，取值要拿 `ref`，重置要调 `form.reset()`，跨字段逻辑会退化成手动读 DOM。选型不是比谁先进，而是看这个字段的值在提交之前是否还需要被程序读取和干预。

**【场景延伸】**
- 面试官问一个搜索框既要联想又要能一键清空该怎么写。答：用受控，`value` 绑状态，清空就是 `setKeyword('')`，联想请求放在 `useEffect` 里按关键字防抖触发。
- 面试官问后台批量录入两百个字段的表单怎么处理。答：用非受控加 `FormData` 一次性收集，避免两百个状态和两百次订阅，只有需要联动的少数字段单独受控。
- 面试官问文件上传能不能做成受控。答：不能，浏览器不允许给文件输入的 `value` 赋值，只能读 `files`，需要预览就用 `URL.createObjectURL` 另行维护。

**【追问】**
- 受控组件里用户输入的字符为什么不会丢？答：事件回调里 `setState` 后重渲染会用状态值覆盖 DOM，覆盖发生在浏览器绘制前，所以用户看不到中间态。
- 非受控组件的 `defaultValue` 改了为什么不生效？答：它只在挂载时被读取一次，之后 DOM 的内部值与这个属性已经没有绑定关系。
- 两种模式能不能在同一个组件里共存？答：可以，用 `value !== undefined` 判定控制权，内部状态兜底，这是组件库的标准做法。

**【易错】** 认为非受控组件不能有 `onChange`，实际上它可以监听事件，只是不把值写回状态，控制权仍在 DOM。

### 题目2：只给 value 不给 onChange 会发生什么，从 undefined 变成有值为什么报警告？

**【标准答案】**
> 只给 `value` 会让输入框变成只读，因为状态永不更新、重渲染又把旧值写回；从 `undefined` 变为有值触发警告，是因为控制模式在运行中从非受控切成了受控。

① **只给 value 的后果**：React 把 `value` 当作受控信号，同时要求有 `onChange` 作为变更入口。缺了入口，用户输入被浏览器写进 DOM，但下一次渲染状态仍是旧值，React 又把旧值写回，用户看到的就是打不进字。开发环境会明确提示这个字段被渲染为只读。

② **警告的触发条件**：React 在内部记录这个输入框当前是受控还是非受控。首次渲染 `value` 是 `undefined`，判定为非受控；第二次渲染 `value` 变成字符串，判定为受控，两次判定不一致就报警。警告文案说的是一个非受控输入正在变成受控输入。

③ **常见来源**：`useState()` 不传初值、`useState(data?.name)` 在数据到达前为 `undefined`、条件渲染时某个分支没传 `value`、把 `null` 当成空值传进去。这四种写法都会让首次渲染的控制模式与后续不一致。

④ **修复方式**：把初值变成确定的同类型值，字符串用 `useState('')`，数字用 `useState(0)`，对象回填用 `useState(data?.name ?? '')`。不要用 `value={value || undefined}` 这类写法去「绕过」警告，那只是把控制权交回 DOM，后续所有取值逻辑都会失效。

**【场景延伸】**
- 面试官问服务端渲染时这个警告会不会更严重。答：会，水合阶段控制模式不一致可能导致属性不匹配，React 会丢弃服务端 HTML 重新渲染整棵子树。
- 面试官问 `value={null}` 和 `value={undefined}` 有区别吗。答：两者都被视为未提供 `value`，输入框退化为非受控，实际效果一样，但类型定义上 `null` 通常不被接受。
- 面试官问能不能用 `readOnly` 代替缺 `onChange`。答：不能，`readOnly` 是业务语义上的只读，缺 `onChange` 是契约不完整，前者用户仍可聚焦选中，后者会持续触发警告。

**【追问】**
- 为什么复选框的警告文案不一样？答：复选框看的是 `checked`，从 `undefined` 变为布尔值同样会切换控制模式，React 按属性名给出对应提示。
- 受控组件里同时传 `value` 和 `defaultValue` 会怎样？答：`value` 生效，`defaultValue` 被忽略并给出冗余属性提示，因为两者代表两套数据源。

**【易错】** 用 `value={state || undefined}` 消除警告，看似不报了，实际把输入框变回非受控，取值和校验全部失效。

### 题目3：封装表单组件时，如何让同一个组件同时支持受控与非受控？

**【标准答案】**
> 用 `value !== undefined` 判定控制权归属，有 `value` 时完全受控、内部不写状态，没有 `value` 时用内部状态兜底，`onChange` 在两种模式下都透出。

① **判定依据要唯一**：只用 `value !== undefined` 这一个条件判断，不要用 `defaultValue` 是否存在、也不要用 `isControlled` 这种外部传入的开关。判定条件唯一，行为才可预测；`null` 要按未提供处理，或在类型层直接禁掉。

② **内部状态只做兜底**：非受控模式下用 `useState(defaultValue)` 保存当前值，受控模式下这个状态依然存在但永不写入。这样组件内部永远有一个确定的值可以渲染，不需要在渲染路径上分叉成两套 JSX。

③ **onChange 无条件调用**：无论受控还是非受控，用户输入都要透出给外部，否则外部无法做旁路逻辑。受控模式下由外部 `setState` 驱动更新，非受控模式下由内部 `setState` 驱动，两条路径在 `trigger` 里合流。

④ **类型上要 Omit 原生属性**：自定义组件的 `onChange` 签名通常与原生不同，必须 `Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange'>` 再扩展，否则类型冲突会让调用方拿到错误的推导。这样做的代价是失去了原生 `value` 接受数组的能力，换来的是签名一致、上层可直接复用。

**【场景延伸】**
- 面试官问受控模式下内部状态还有必要存在吗。答：有必要，它让渲染路径统一，代价是一次无用的 `useState`，比在 JSX 里写两套分支更划算。
- 面试官问如何支持 `checked` 这类非字符串值。答：把 `useUncontrolled` 做成泛型，`T` 由调用方指定，`checked` 传布尔、多选传数组，逻辑完全一样。
- 面试官问组件库要不要同时支持两种模式。答：要，受控方便业务联动，非受控方便快速接入和对接第三方表单库，只支持一种会把成本转移给使用方。

**【追问】**
- 受控模式下用户输入但外部没有更新 `value` 会怎样？答：输入框显示不变，值被回滚，这正好暴露了外部忘记 `setState` 的问题。
- `useUncontrolled` 的 `trigger` 需要 `useCallback` 吗？答：需要，它会被下游当作依赖或在 `memo` 子组件里比较，引用不稳定会让缓存失效。

**【易错】** 用 `defaultValue` 是否存在来判断控制权，导致同时传两个属性时行为不确定；判定条件只能有一个。

## 参考文档

- [React 官方文档：input 组件与受控输入](https://react.dev/reference/react-dom/components/input)
- [React 官方文档：useState](https://react.dev/reference/react/useState)
- [React 官方文档：select 组件](https://react.dev/reference/react-dom/components/select)
- [React 官方文档：useRef](https://react.dev/reference/react/useRef)
- [React 官方文档：Managing State](https://react.dev/learn/managing-state)
- [React 源码：ReactDOMInput.js](https://github.com/facebook/react/blob/main/packages/react-dom-bindings/src/client/ReactDOMInput.js)

## 总结

控制权归属只有一句话：值的所有权在 React 还是在 DOM。受控把所有权交给状态，换来即时校验、联动、格式化这些能力，代价是每次击键一次渲染；非受控把所有权留在 DOM，换来轻量与零渲染，代价是取值必须经过 `ref` 或 `FormData`。

工程上真正要防的不是选错，而是「半受控」：初始化成了 `undefined`、`defaultValue` 绑在会变的状态上、只给 `value` 不给 `onChange`。这三类写法都会让控制模式在运行中漂移，报错信息还很含糊。

封装层面，把 `value !== undefined` 这一个判断收进 `useUncontrolled`，对外只暴露 `value` / `defaultValue` / `onChange` 三个入口，组件内部永远渲染确定的值。这样无论上层用哪种模式，组件的行为都是一条路径，维护成本也压到最低。
