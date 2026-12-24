# 深入前端: 监控平台-校验管道的两条路线与DTO边界

> 读 `pipes/zod-validation.pipe.ts`、`common/pipes/validation.pipe.ts`、`common/pipes/parse-int.pipe.ts` 与 `modules/application/application.dto.ts`：同一个项目里为什么并存两套校验、`plainToClass` 的返回值被丢弃后丢失了什么、Zod 的 `parse` 与 `safeParse` 在错误处理上的分野、`@UsePipes` 传实例的通病，以及四个路由里有两个完全没有校验这件事。

## 纲要

- 问题背景：校验写在管道里，边界却由路由决定
- 两条路线的架构位置
- class-validator 路线：`ValidationPipe` 逐段审计
  - `toValidate` 的白名单与漏网类型
  - `plainToClass` 之后返回 `value` 的后果
  - `Object.values(constraints)` 丢掉了约束名
  - `constraints` 可能为 `undefined`
- Zod 路线：`ZodValidationPipe` 的三个决策
  - `parse` 与 `safeParse` 的选择
  - 错误信息被压成一句话
  - 忽略 `metadata` 的代价
- DTO 的三处可收紧处
- `ParseIntPipe` 的宽松判定
- 四个路由的校验覆盖表
- 控制器里 `new ApplicationEntity(body)` 的越界
- 两条路线的选型对照
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：校验写在管道里，边界却由路由决定

Nest 的管道是一个「参数进入控制器之前」的钩子：拿到原始入参，做转换与校验，通过就返回处理后的值，不通过就抛 `BadRequestException`。

这个定义很容易让人以为「加了管道，所有入参都会被校验」。实际情况取决于管道的注册范围：全局管道管所有路由，控制器级管道管整个控制器，方法级管道只管那一个方法。

本项目的做法是方法级，每个需要校验的路由自己 `@UsePipes(new ZodValidationPipe(schema))`。于是校验覆盖率等于「写了装饰器的方法数除以方法总数」，而不是「有没有校验能力」。

这个结构性问题比任何单个实现的 bug 都更值得先看清。

## 两条路线的架构位置

```mermaid
flowchart TB
    A[HTTP 请求体 / 查询串] --> B{"路由上有没有 @UsePipes"}
    B -- 没有 --> C[直接进控制器<br/>body 为 any]
    B -- 有 --> D{"哪一条路线"}
    D -- class-validator --> E["plainToClass 生成类实例"]
    E --> F["validate 异步校验"]
    F --> G["拼 errObj"]
    G --> H["抛 HttpException 400"]
    F --> I["返回原始 value"]
    D -- zod --> J["schema.parse 同步校验"]
    J --> K["返回 parsedValue 带类型"]
    J --> L["捕获 ZodError 抛 400"]
```

两条路线并存，走的是完全不同的机制：一边依赖 `class-transformer` 与 `class-validator` 的装饰器元数据，一边依赖 Zod 的 schema 对象。它们的错误结构、返回值语义、能否转换字段，全都不一样。

并存本身不是错，很多项目在迁移期会这么做。问题是迁移的边界没标出来：哪些路由走哪条，为什么，什么时候统一。

## class-validator 路线：`ValidationPipe` 逐段审计

```typescript
async transform(value: any, metadata: ArgumentMetadata) {
    const { metatype } = metadata
    if (!metatype || !this.toValidate(metatype)) {
        return value
    }
    const object = plainToClass(metatype, value)
    const errors = await validate(object)
    if (errors.length > 0) {
        const errObj = {}
        errors.forEach(err => {
            const { property, constraints } = err
            errObj[property] = Object.values(constraints)
        })
        throw new HttpException({ message: 'Request params validation failed', error: errObj }, HttpStatus.BAD_REQUEST)
    }
    return value
}
```

### `toValidate` 的白名单与漏网类型

```typescript
private toValidate(metatype: Type<any>): boolean {
    const types = [String, Boolean, Number, Array, Object]
    return !types.find(type => metatype === type)
}
```

这五个类型是「原始类型与容器」，它们没有装饰器元数据，校验没有意义。白名单之外的类型都会被送去 `validate`。

漏掉的是 `Date`、`Buffer`、以及所有枚举。`Date` 作为参数类型时会被送去 `plainToClass(Date, value)`，行为是把字符串转成日期或者产生无效日期，然后 `validate` 一个没有校验规则的对象，返回空数组，等于没校验。

这个白名单是从官方文档示例里抄来的，官方示例也没有包含 `Date`。实际项目里如果接口接收日期参数，要么用字符串加 `@IsDateString()`，要么把 `Date` 补进白名单自己处理。

### `plainToClass` 之后返回 `value` 的后果

这是这个实现里最实质的问题。函数转换出了 `object`（类实例），校验的是 `object`，最后返回的却是**原始的 `value`**。

`plainToClass` 的价值有两个：一是让 `@Type()` 生效，把嵌套对象转成目标类；二是让 `class-transformer` 的 `@Transform` 生效，做字段级转换（字符串转数字、去空格、大小写归一）。

返回 `value` 意味着这两个价值全部作废。控制器拿到的还是原始对象，类型标注是 DTO 类，运行时是普通对象。所有依赖「实例化后行为」的逻辑（getter、方法、`@Transform` 结果）都不会出现。

正确写法是 `return object`。这一行的差异看起来很小，但它是 class-validator 路线与 Zod 路线最核心的能力分野：前者靠转换后的实例，后者靠 `parse` 返回的新值。

### `Object.values(constraints)` 丢掉了约束名

```typescript
errObj[property] = Object.values(constraints)
```

`ValidationError.constraints` 的形状是 `{ [约束名]: 错误消息 }`，比如：

```typescript
{ isString: 'name must be a string', isLength: 'name must be longer than 2 characters' }
```

`Object.values` 只保留消息，丢掉键。结果是 `errObj` 变成 `{ name: ['name must be a string', '...'] }`。

丢掉约束名的代价是前端无法做程序化处理。想根据「是类型错还是长度错」显示不同提示，只能去匹配消息字符串，而消息字符串是可以被 i18n 改掉的。

如果保留键，`errObj` 的形状会是 `{ name: { isString: '...', isLength: '...' } }`，前端可以写 `Object.keys(error.name).includes('isLength')` 这类判断；现在值是消息数组，`includes` 只能匹配消息文本，脆性很高。

### `constraints` 可能为 `undefined`

`ValidationError` 上 `constraints` 是可选字段。嵌套校验时，父属性的错误对象只有 `children`，没有 `constraints`。

例如一个 DTO 里有 `@ValidateNested() @Type(() => Address) address`，当地址里的 `city` 为空时，顶层错误是：

```typescript
{ property: 'address', children: [{ property: 'city', constraints: { isNotEmpty: '...' } }] }
```

父级的 `constraints` 是 `undefined`，`Object.values(undefined)` 直接抛 `TypeError`。

这个 `TypeError` 发生在管道里，不在 `HttpException` 的范围内，会被 Nest 转成 500。也就是说：**嵌套 DTO 校验失败时，客户端收到 500 而不是 400。**

这段代码目前没有触发，因为项目里的 DTO 都是扁平结构。但只要有人加了嵌套 DTO，这个 bug 就会立刻出现，而且现象是「校验报 500」，很难第一时间定位到管道。

## Zod 路线：`ZodValidationPipe` 的三个决策

```typescript
export class ZodValidationPipe implements PipeTransform {
    constructor(private schema: ZodSchema) {}

    transform(value: unknown) {
        try {
            const parsedValue = this.schema.parse(value)
            return parsedValue
        } catch {
            throw new BadRequestException('Validation failed')
        }
    }
}
```

### `parse` 与 `safeParse` 的选择

`parse` 校验失败时抛 `ZodError`，`safeParse` 返回 `{ success: false, error }`。

这里选了 `parse` 加 `try/catch`，效果上等价于 `safeParse` 加判断，但少了错误详情：`catch` 块没有绑定错误变量，`ZodError` 被直接丢弃，抛出去的是固定字符串 `Validation failed`。

对比 class-validator 路线，那边至少把字段级错误拼进了响应体。Zod 路线把 Zod 最有价值的东西（`error.issues` 里每个字段的 `path`、`code`、`message`）全部丢掉。

`ZodError.issues` 的结构非常适合直接返回给前端：

```typescript
[{ path: ['type'], code: 'invalid_enum_value', message: 'Invalid enum value...' }]
```

`path` 是字段路径数组，`code` 是机器可读的错误码，`message` 是人读的说明。三者都在，前端可以不依赖文案做判断。

改成 `safeParse` 只需要三行，收益是错误结构从一句话变成结构化列表。

### 错误信息被压成一句话

固定字符串 `Validation failed` 带来一个连带问题：前端无法区分「哪个字段错了」。

一个创建应用的请求，`type` 传了 `angular`（不在枚举里），`name` 漏传。前端收到的响应是 400 加 `Validation failed`。用户看到「提交失败」，不知道改哪里。

这不是「体验问题」那么简单。表单类接口的错误提示必须能定位到字段，否则前端只能全量重填或者猜。

### 忽略 `metadata` 的代价

`transform(value: unknown)` 只接一个参数，`ArgumentMetadata` 被注释掉了。这意味着管道不知道自己在处理什么位置的参数：`@Body`、`@Query`、`@Param` 传进来都是同一个 `value`。

后果是同一个 schema 无法区分「body 校验」与「query 校验」。`@Query` 传来的值全是字符串，`z.number()` 会失败；`@Body` 传来的数字是真正的数字，能通过。如果想把一个 schema 复用到两处，必须在管道里加 `z.coerce`，或者针对 query 单独写一份。

拿到 `metadata.type` 之后就能做差异化处理：`type === 'query'` 时先做一次字符串到基础类型的粗转换。这是 class-validator 路线天然具备的能力（`metatype` 从 `metadata` 拿），Zod 路线放弃了它。

## DTO 的三处可收紧处

```typescript
export const createApplicationSchema = z
    .object({
        type: z.enum(['vanilla', 'react', 'vue']),
        name: z.string(),
    })
    .required()
```

**第一处：`.required()` 是冗余的。** Zod 的对象默认所有字段必填，不写 `.optional()` 就是必填。`.required()` 在 Zod 里是 `.optional()` 的反向操作，对一个本来就必填的 schema 调用它没有效果。

**第二处：`name` 没有长度与字符约束。** `z.string()` 接受空字符串、接受十万字符的字符串、接受任意 Unicode。空名字会让列表页出现空白行；超长字符串会进数据库（如果列是 `varchar(255)`，数据库层报错变成 500 而不是 400）。

**第三处：没有 `.strict()`。** Zod 对象默认是 strip 模式：未声明的键被静默丢弃。这通常是想要的（防止用户注入 `appId`、`createdAt`），但它是隐式的。如果哪天有人希望「多余字段就报错」，需要显式加 `.strict()`。当前行为对安全是有利的，只是要知道它在工作。

`deleteApplicationSchema` 里的 `appId: z.string()` 也更宽：它接受空字符串，而空字符串会让 `delete` 的 where 条件变成 `appId = ''`，匹配不到任何记录。这条依赖服务层的实现：`application.service.ts` 没有随本文交付，where 条件与未命中时到底返回 404 还是 200/204/500 无法在交付物内核实，按当前服务层假设是「匹配不到 → 抛未找到 → 404」。功能上没错，但把「参数非法」和「资源不存在」混成了一个响应。

## `ParseIntPipe` 的宽松判定

```typescript
async transform(value: string) {
    const val = parseInt(value, 10)
    if (isNaN(val)) {
        throw new BadRequestException('Validation failed')
    }
    return val
}
```

`parseInt` 的行为是「从左往右解析，遇到非数字就停」。所以：

| 入参 | `parseInt(value, 10)` | 是否通过 |
|---|---|---|
| `'42'` | 42 | 通过 |
| `'42abc'` | 42 | 通过 |
| `'42.9'` | 42 | 通过 |
| `' 42 '` | 42 | 通过 |
| `'abc'` | NaN | 抛错 |
| `''` | NaN | 抛错 |

`'42abc'` 与 `'42.9'` 都被静默截断成 42。如果这个值用来做分页大小或者 ID 查询，截断意味着「客户端传错了但服务端接受了」，数据层面看不出来。

更严格的做法是用 `Number(value)` 加 `Number.isInteger` 判断，或者用正则先匹配 `^\d+$`。Nest 内置的 `ParseIntPipe` 用的是正则加 `isNumeric` 判断，本项目这个自研版本比内置的更宽松。

顺带：`transform` 声明为 `async` 但函数体里没有任何 `await`。这会让返回值变成一个 `Promise`，Nest 会等待它，功能正确，只是多了一层微任务。这不是错误，但说明这个方法是照着异步接口抄的。

## 四个路由的校验覆盖表

| 路由 | 方法 | 装饰器 | 校验 | 后果 |
|---|---|---|---|---|
| `POST /api/application` | `create` | `@UsePipes(new ZodValidationPipe(createApplicationSchema))` | 有 | 正常 |
| `PUT /api/application` | `update` | 无 | 无 | body 任意，直接透传 |
| `GET /api/application` | `list` | 无 | 无 | 只用 `req.user.id`，风险低 |
| `DELETE /api/application` | `delete` | `@UsePipes(new ZodValidationPipe(deleteApplicationSchema))` | 有 | 正常 |

`update` 是缺口。它的实现是：

```typescript
@Put()
async update(@Body() body) {
    const newUser = await this.applicationService.update(body)
    return { data: newUser, success: true }
}
```

`body` 没有类型，服务层 `update(payload)` 直接 `return payload`，连数据库都没碰。这是一个未完成的接口：既没校验，也没实现。

这类「空实现 + 无校验」的组合最危险，因为它返回 200 与 `success: true`，调用方会以为更新成功了。要么补实现与校验，要么直接返回 501。

## 控制器里 `new ApplicationEntity(body)` 的越界

```typescript
const application = new ApplicationEntity(body)
Reflect.set<ApplicationEntity, 'appId'>(application, 'appId', application.type + nanoid(6))
const newUser = await this.applicationService.create({ ...application, user: admin })
```

`body` 已经过 Zod 校验，只有 `type` 与 `name` 两个字段（strip 模式），所以 `new ApplicationEntity(body)` 不会带入非法字段。这一点是 Zod 的默认行为在兜底。

但 `Reflect.set` 这行值得说明。`appId` 是通过反射在实例上后置赋值的，而不是在构造函数里生成。原因是 `ApplicationEntity` 的构造函数接收 `Partial<ApplicationEntity>`，`appId` 在类型上是必填的，构造时还没有值。

用 `Reflect.set` 绕过了类型检查。它能工作，但把「对象创建」与「字段补全」拆成了两步，中间存在一个 `appId` 为空的时间窗。如果 `create` 里有人读 `application.appId`，会拿到 `undefined`。

更干净的写法是在 DTO 里生成 `appId`，或者给实体加一个工厂方法。当前写法能用，属于可维护性问题，不是 bug。

另外 `application.type + nanoid(6)` 生成的 `appId` 长度是 `type.length + 6`，不是固定的 11：`vue` 是 9、`react` 是 11、`vanilla` 是 13。这个格式没有任何地方校验或约束，`delete` 的 schema 只要求是字符串。下游如果按固定 11 位存储或分发，遇到 `vue` 与 `vanilla` 就会截断或越界；如果将来要按 `appId` 前缀做路由分发，这个隐含格式就成了契约，必须有文档。

## 两条路线的选型对照

| 维度 | class-validator | Zod |
|---|---|---|
| 类型来源 | 类加装饰器，类型与校验分离 | schema 单一来源，`z.infer` 出类型 |
| 转换能力 | 依赖 `plainToClass`，本实现把结果丢了 | `parse` 返回新值，转换天然生效 |
| 错误结构 | `constraints` 键值对，本实现丢了键 | `issues` 数组，本实现丢了整个对象 |
| 同步性 | `validate` 是异步 | `parse` 是同步 |
| 体积 | 两个包加 reflect-metadata | 单包 |
| 与前端共享 | 困难，装饰器不可序列化 | 容易，schema 可放共享包 |
| 本项目状态 | 实现了，未注册 | 实现了，按路由注册 |

选型的核心判断点是「类型与校验是否同源」。前端与后端共享校验规则时，Zod 的 schema 可以直接放进共享包，前端用它做表单校验，后端用它做入参校验，规则只有一份。class-validator 的装饰器绑定在类上，前端要复用得把类也搬过去，还要带上 `reflect-metadata`。

本项目同时保留两条路线，但实际生效的只有 Zod。class-validator 那套属于遗留代码，应该在确认无引用后删除，否则每个新人都要花时间判断「到底该用哪个」。

## API 速览

| 名称 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `ZodValidationPipe` | `pipes/zod-validation.pipe.ts` | `(schema: ZodSchema) => PipeTransform` | Zod 校验 | `parse` 加吞错 |
| `ValidationPipe` | `common/pipes/validation.pipe.ts` | `class implements PipeTransform` | class-validator 校验 | 返回 `value` 不是 `object` |
| `toValidate` | `common/pipes/validation.pipe.ts` | `(metatype: Type<any>) => boolean` | 类型白名单 | 不含 `Date` |
| `ParseIntPipe` | `common/pipes/parse-int.pipe.ts` | `(value: string) => Promise<number>` | 字符串转整数 | `parseInt` 宽松截断 |
| `createApplicationSchema` | `modules/application/application.dto.ts` | `ZodObject` | 创建校验 | 枚举加字符串，无长度限制 |
| `deleteApplicationSchema` | `modules/application/application.dto.ts` | `ZodObject` | 删除校验 | `appId` 允许空串 |
| `CreateApplicationDto` | `modules/application/application.dto.ts` | `z.infer<...>` | 类型 | 与 schema 同源 |
| `DeleteApplicationDto` | `modules/application/application.dto.ts` | `z.infer<...>` | 类型 | 与 schema 同源 |

## Demo 简单示例

下面这段代码对比两条路线的行为差异，包括 `plainToClass` 返回值被丢弃、`Object.values(undefined)` 抛错，可以直接用 node 运行（需要装 zod）。

```javascript
const { z } = require('zod');

// 路线一：Zod parse 与 safeParse
const createSchema = z.object({
  type: z.enum(['vanilla', 'react', 'vue']),
  name: z.string(),
});

function zodPipe(schema, value) {
  try {
    return { ok: true, value: schema.parse(value) };
  } catch (err) {
    return { ok: false, message: 'Validation failed', issues: err.issues };
  }
}

console.log('合法入参:', zodPipe(createSchema, { type: 'react', name: 'demo' }));
console.log('多余字段被 strip:', zodPipe(createSchema, { type: 'react', name: 'demo', appId: 'hack' }));
console.log('字段缺失:', zodPipe(createSchema, { type: 'react' }));
console.log('枚举非法:', zodPipe(createSchema, { type: 'angular', name: 'demo' }));

// 路线二：constraints 为 undefined 的情形
function buildErrObj(errors) {
  const errObj = {};
  errors.forEach(err => {
    const { property, constraints } = err;
    errObj[property] = Object.values(constraints);
  });
  return errObj;
}

try {
  buildErrObj([{ property: 'address', children: [{ property: 'city' }] }]);
} catch (err) {
  console.log('嵌套错误导致:', err.constructor.name, err.message);
}

console.log('扁平错误正常:', buildErrObj([{ property: 'name', constraints: { isString: 'must be string' } }]));

// 路线三：parseInt 的宽松程度
['42', '42abc', '42.9', ' 42 ', 'abc', ''].forEach(v => {
  const n = parseInt(v, 10);
  console.log(JSON.stringify(v), '=>', Number.isNaN(n) ? 'rejected' : n);
});
```

输出能确认四件事：Zod 的 `strip` 默认丢弃 `appId`；`parse` 抛出的 `ZodError` 带完整 `issues`；`Object.values(undefined)` 抛 `TypeError`；`'42abc'` 被静默截断成 42。

## 项目难点与解决方案

**难点一：校验能力有了，覆盖率靠人工保证。**

管道按路由注册，新增路由时忘了加装饰器就没有校验，而且不会有任何提示。解决方案是两条：把 Zod 管道改成全局管道（全局管道无法拿到 schema，所以需要配合 `@UseSchema` 之类的自定义装饰器），或者写一个测试用例遍历所有写操作路由，断言非法入参返回 400。

**难点二：错误结构在两条路线之间不一致。**

class-validator 路线返回 `{ message, error: { 字段: [消息] } }`，Zod 路线返回 `{ statusCode, message: 'Validation failed', error }`。前端要写两套解析。统一错误结构应该在过滤器层做，而不该依赖管道自己拼。

**难点三：`plainToClass` 的结果没人用。**

转换做了，校验做了，结果丢了。等于花了两次遍历的代价只换来「校验」，没有换来「转换」。如果后续要支持 `@Transform` 做字段归一（比如把邮箱转小写），必须先修 `return object`。

**难点四：嵌套 DTO 会让校验变成 500。**

`Object.values(constraints)` 在 `constraints` 为 `undefined` 时抛 `TypeError`，而 `TypeError` 不是 `HttpException`，客户端收到 500。加嵌套 DTO 前必须先修这一行，否则会把「参数错误」报成「服务端错误」，排查方向完全错。

## 面试考点精讲

### 题目1：Nest 的管道能做什么，不能做什么

**【标准答案】**
> 管道只做两件事：入参转换与入参校验。它在守卫之后、控制器之前运行，拿到原始入参，通过就返回处理后的值，不通过就抛 `BadRequestException`，边界清晰到不该往里塞别的职责。

① **能做的转换**：字符串转数字这类基础类型转换，结构校验，字段级转换。字段级转换依赖转换后的实例，class-validator 路线靠 `plainToClass` 加 `@Transform`，Zod 路线靠 `schema.parse` 返回新值。两者的共同点是转换结果必须被返回出去，否则等于没转。

② **不能做鉴权**：鉴权属于守卫。守卫在管道之前执行，职责是决定这个请求该不该进业务逻辑，管道拿到请求时鉴权已经通过了。把权限判断写进管道，后果是被拒的请求会走到参数校验失败的分支，客户端收到 400 而不是 403。

③ **不能做响应改写**：包装返回值、统一错误格式属于拦截器与异常过滤器。管道只处理入参方向，它在控制器之前结束。

④ **查库类校验要放服务层**：`@UsePipes(new ZodValidationPipe(createApplicationSchema))` 这类 schema 校验是纯函数的，能在管道里做。而用户名是否已存在这种要查库的判断，必须在服务层做，因为管道是无状态的同步或异步函数，把它做成查库会让每次入参校验都带一次 IO，且事务边界不清。

**【机制串联】**
请求进入 → 守卫 `canActivate` 放行 → 拦截器前置 → 管道 `transform` 拿原始入参 → schema 或装饰器校验 → 通过则返回处理后的值给控制器 → 失败抛 `BadRequestException` → 冒泡到拦截器再进过滤器。

**【场景延伸】**
- 校验用户名是否已存在。答：放服务层，管道只做格式与形状校验，唯一性交给业务逻辑，否则并发下先查后写必然出错。
- 想让所有路由都自动校验。答：管道注册范围决定覆盖率，全局管道拿不到 schema，需要配合自定义装饰器把 schema 挂在元数据上。

**【追问】**
- 管道抛的异常谁接。答：先经过拦截器的 `catchError`，再进异常过滤器，所以「统一转 502」的拦截器会把 400 也改掉。
- 管道能拿到请求上下文吗。答：能，`transform(value, metadata)` 的 `metadata` 里有 `type`，能区分 body、query、param，这是做差异化处理的前提。

**【易错】** 把管道当成万能前置钩子。它在守卫之后，鉴权类判断放这里会改变状态码语义。

### 题目2：`plainToClass` 之后 `return value` 会丢什么

**【标准答案】**
> 丢掉的是转换结果本身。校验的是 `object`，返回的是原始 `value`，于是 `@Type` 的嵌套实例化和 `@Transform` 的字段归一全部作废，控制器拿到的仍是普通对象。

① **代码事实**：`const object = plainToClass(metatype, value)` 之后 `const errors = await validate(object)`，校验的是实例；而最后一行是 `return value`，返回的是入参原对象。一次转换、一次校验，两次遍历，只换来校验结果。

② **丢掉 `@Type`**：`plainToClass` 的重要作用是按 `@Type(() => Address)` 把嵌套的普通对象变成 `Address` 实例。返回 `value` 后，控制器拿到的嵌套字段仍是普通对象，`instanceof Address` 为假，挂在类上的方法全部不可用。

③ **丢掉 `@Transform`**：字段级转换同样失效。给 DTO 加 `@Transform(({ value }) => value.trim())`，校验能过，但控制器收到的值没被 trim。所有依赖归一化结果的逻辑都在读脏数据，而且这种脏数据不会有任何报错。

④ **修法与它暴露的能力分野**：改成 `return object` 即可。这一行差异正是 class-validator 路线与 Zod 路线的核心区别，Zod 的 `parse` 天生返回新值，转换必然生效；class-validator 的转换是副作用，必须显式把结果传下去，漏一次就白做。

**【机制串联】**
`transform(value, metadata)` → 取 `metadata.metatype` → `toValidate` 判断是否白名单外 → `plainToClass(metatype, value)` 造实例 → `validate(object)` 校验实例 → 有错拼 `errObj` 抛 400 → 无错时 `return value` 丢掉实例 → 控制器收到原始对象。

**【场景延伸】**
- DTO 里用 `@Transform` 把字符串转数字。答：控制器拿到的还是字符串，后续数值计算会得到字符串拼接，结果离奇但不报错。
- 想把 `ValidationPipe` 保留下来继续用。答：至少先修 `return object`，再考虑把 `constraints` 的结构改掉，否则转换能力始终是死的。

**【追问】**
- 为什么校验没有覆盖这个问题。答：`validate` 只看装饰器规则，不看返回什么，规则全过就是合法，返回值对不对它管不着。
- Zod 路线为什么不会有这个坑。答：`parse` 返回值是唯一出口，不返回就没有值可用，转换是强制的。

**【易错】** 以为 `plainToClass` 是「顺手转换一下」。它是这条路线全部转换能力的来源，丢掉返回值等于把这条路线的价值砍掉一半。

### 题目3：`Object.values(constraints)` 有什么问题

**【标准答案】**
> 两个问题叠加。一是丢掉约束名，前端只能靠匹配消息文本判断错误类型；二是 `constraints` 在嵌套校验时是 `undefined`，`Object.values(undefined)` 直接抛 `TypeError`，客户端收到 500。

① **结构被压平**：`ValidationError.constraints` 的形状是 `{ 约束名: 消息 }`，比如 `{ isString: 'name must be a string', isLength: 'name must be longer than 2 characters' }`。`Object.values` 只留消息，`errObj` 变成 `{ name: ['消息', '消息'] }`，前端再也看不到 `isString` 这类机器可读的键。

② **前端处理变得脆**：想按「类型错还是长度错」给不同提示，只能做消息字符串包含匹配。而消息文本一旦被 i18n 改写，所有匹配全部失效。保留键就能写 `Object.keys(error.name).includes('isLength')` 这种判断，前提是 `errObj` 的值保留成 `{ 约束名: 消息 }` 对象而不是被 `Object.values` 拍平成数组。

③ **嵌套场景直接抛错**：父属性的错误对象只有 `children` 没有 `constraints`。`@ValidateNested() @Type(() => Address) address` 里 `city` 为空时，顶层错误是 `{ property: 'address', children: [...] }`，`constraints` 是 `undefined`，`Object.values(undefined)` 抛 `TypeError`。

④ **后果比丢字段严重**：`TypeError` 不是 `HttpException`，`@Catch(HttpException)` 的过滤器接不住，异常落到框架默认处理器，客户端收到 500。也就是说参数错误被报成了服务端错误，排查方向从「客户端传错」变成「服务挂了」。之所以现在没暴露，是因为项目里 DTO 全是扁平结构，加一个嵌套就会立刻触发。

**【机制串联】**
`validate` 返回 `ValidationError[]` → `forEach` 取 `property` 与 `constraints` → 扁平错误有 `constraints` 能正常取值 → 嵌套错误只有 `children` → `Object.values(undefined)` 抛 `TypeError` → 过滤器 `@Catch(HttpException)` 不匹配 → 默认处理器返回 500。

**【场景延伸】**
- 要保留约束名并支持嵌套。答：`errObj` 用递归结构，每个节点带 `constraints` 与 `children` 两个字段，不要用 `Object.values` 压平。
- 只是想让嵌套场景别报 500。答：取值前判 `constraints` 是否存在，缺失时用 `children` 递归，这是最低成本的兜底。

**【追问】**
- 为什么 `constraints` 是可选的。答：`ValidationError` 用同一套结构表达「本层有错」与「子层有错」，父级只承担路径的作用，不需要自己的约束消息。
- 这个 `TypeError` 会被业务代码的 `catch` 接住吗。答：不会，它发生在管道里，早于控制器，业务代码根本没机会执行。

**【易错】** 以为这只是错误信息不够详细。`constraints` 为 `undefined` 时会抛错，把 400 变成 500，这是状态码级别的错误。

### 题目4：为什么说这套校验的覆盖率问题比实现 bug 更严重

**【标准答案】**
> 因为实现 bug 只影响已经接上校验的路由，覆盖率问题影响的是根本没接校验的路由。四个方法里只有两个带 `@UsePipes`，`PUT /api/application` 的 body 任意透传，而且返回成功。

① **覆盖率由装饰器数量决定**：项目走的是方法级注册，`@UsePipes(new ZodValidationPipe(createApplicationSchema))` 写在具体方法上。四个路由里 `create` 与 `delete` 有，`list` 与 `update` 没有。`list` 只读 `req.user.id` 风险低，`update` 是缺口。

② **`update` 的问题比没校验更重**：`@Body() body` 没有类型标注，服务层 `update(payload)` 直接 `return payload`，连数据库都没碰。也就是说这个接口既不校验也不实现，却返回 `{ data: newUser, success: true }`，调用方会认为更新成功了。

③ **多数人答错的点**：认为项目里有两个 Pipe 类，所以入参都被校验了。类的存在与注册是两件事，`@UsePipes` 必须写在方法上，缺一处就有一处裸奔，而且不会有任何告警。

④ **为什么比 bug 更难发现**：`ValidationPipe` 那条路线的 bug 会在使用时暴露，`return value` 会让某个 `@Transform` 不生效、`constraints` 会在加嵌套 DTO 时报 500，都是有触发条件的。而覆盖率缺口是静默的，测试如果只测正常入参，永远发现不了「非法入参也返回 200」。

**【机制串联】**
请求打到 `PUT /api/application` → 路由上没有 `@UsePipes` → 管道链为空 → `@Body() body` 原样进入控制器 → 服务层 `update` 直接 `return payload` → 返回 `success: true` → 客户端以为写入成功。

**【场景延伸】**
- 想从根上解决覆盖率。答：改成全局管道配自定义装饰器，把 schema 挂到方法元数据上，让漏写 schema 的路由默认拒绝而不是默认放行。
- 想先兜住现有缺口。答：写一个遍历所有写操作路由的测试，逐个断言非法入参返回 400，比读代码可靠。

**【追问】**
- 为什么全局管道拿不到 schema。答：`PipeTransform.transform(value, metadata)` 的第二个参数是 `ArgumentMetadata`，里面只有 `type`、`metatype`、`data`，没有 `ExecutionContext`，所以管道不知道「当前处理的是哪个控制器方法」。挂在方法上的 schema 是自定义装饰器写进元数据的，要读取它得用 `Reflector`，而 `Reflector` 必须从 DI 容器注入——所以全局管道要用 `APP_PIPE` 令牌注册，`app.useGlobalPipes(new X())` 这种手工实例在容器之外，拿不到依赖。
- `update` 现在应该怎么处理。答：要么补校验与实现，要么直接返回 501，不能保留「成功但没做事」的形态。

**【易错】** 把校验当成框架能力而不是路由配置。管道写好了不等于生效，覆盖率等于写了装饰器的方法数除以方法总数。

## 验证与边界

- Zod 的 `strip` 行为可以直接验证：传一个带 `appId` 的 body，看控制器拿到的对象里有没有这个字段。
- `plainToClass` 返回值被丢弃的影响，最快的验证是给 DTO 加一个 `@Transform(({ value }) => value.trim())`，然后打印控制器收到的值，看是否被 trim。
- `Object.values(undefined)` 抛错可以用一段独立脚本验证，不需要改项目代码。
- `parseInt` 的宽松程度用一张入参表跑一遍，比读文档更可靠。
- 与版本的差异要标注：Zod 3 与 Zod 4 在错误对象的结构上有变化（`issues` 的 `code` 取值与 `message` 生成方式），跨版本迁移时错误解析代码要同步改；Nest 内置 `ParseIntPipe` 的判定比本篇讨论的自研版本严格，可以直接替换。
- 本篇审计的代码位于 `apps/backend/monitor/src/pipes` 与 `modules/application`，未改动任何文件。

## 参考文档

**标准 API**

- NestJS 管道：https://docs.nestjs.com/pipes
- NestJS 请求负载的校验方案：https://docs.nestjs.com/techniques/validation
- class-validator 的 `ValidationError`：https://github.com/typestack/class-validator#validation-errors
- class-transformer 的 `plainToClass`：https://github.com/typestack/class-transformer

**第三方库**

- Zod 官方文档：https://zod.dev/
- Zod 的错误处理：https://zod.dev/ERROR_HANDLING
- `nanoid`：https://github.com/ai/nanoid

**验证工具链**

- NestJS 官方示例：https://github.com/nestjs/nest
- Zod 在线演示：https://zod.dev/playground

## 总结

两条校验路线并存，实际生效的只有 Zod。Zod 那套的三个问题是：用 `parse` 加空 `catch` 把 `ZodError` 的 `issues` 全丢了、忽略 `metadata` 导致 body 与 query 无法区分、DTO 缺长度与字符约束。

class-validator 那套的问题更结构性：`plainToClass` 的结果被丢弃，`Object.values(constraints)` 丢了约束名且在嵌套场景抛 `TypeError`，`toValidate` 的白名单漏了 `Date`。这套代码处于「写了但没注册」状态，应该清理而不是修补。

比实现细节更重要的是覆盖率：四个路由里两个没有校验，`update` 既无校验也无实现却返回成功。校验的价值不在写得多漂亮，在于每个写操作入口都有。

判断一个接口的参数边界是否可靠，看三件事：非法入参返回 400 还是 500、错误信息能不能定位到字段、多余字段是被拒绝还是被静默丢弃。这套代码在第一件事上有隐患（嵌套场景）、第二件事上不合格（固定文案）、第三件事上是正确的（strip 模式）。
