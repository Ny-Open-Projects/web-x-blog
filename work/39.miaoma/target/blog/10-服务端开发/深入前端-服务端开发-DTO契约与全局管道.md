# 深入前端: 服务端开发-DTO契约与全局管道

## 纲要

请求进入控制器之前，参数只是散布在路径、查询串、请求体里的原始值；控制器真正需要的是带类型、带业务名字的数据对象。DTO 负责把这份形状约定写清楚，管道负责在控制器方法执行之前把原始值转换成约定形状。这两件事可以分两步走：先用 `type` 定义 `QueryDto`、`CreateUserDto`、`CreateUserDao`，让层与层之间不再靠猜测传参；再用 `ParseIntPipe`、`PipeTransform`、`transform`、`UsePipes`、`useGlobalPipes` 完成参数转换与局部或全局注册。本篇只用这一组接口与装饰器，不引入额外的校验装饰器。

读完后要明确三条边界：第一，DTO 描述数据形状，不负责执行转换；第二，管道运行在控制器方法之前，转换后的值才是控制器拿到的值；第三，全局管道与局部管道不是互斥关系，而是作用范围不同，注册位置决定影响面。守卫、拦截器与过滤器属于另一话题，本文只在管线顺序上把它们当背景，重点落在参数层。

| 概念 | 所在层 | 解决的问题 | 本篇锚点 |
|---|---|---|---|
| DTO | 传输层约定 | 参数从哪来、字段叫什么、类型是什么 | `QueryDto`、`CreateUserDto` |
| DAO | 数据访问约定 | 服务层与持久层之间传什么 | `CreateUserDao` |
| 内置管道 | 框架能力 | 把字符串标识转成数字 | `ParseIntPipe` |
| 自定义管道 | 业务扩展 | 在 `transform` 里加通用处理 | `PipeTransform` |
| 局部注册 | 作用范围 | 只影响某个参数、某个方法或某个控制器 | `@UsePipes`、参数位置挂载 |
| 全局注册 | 作用范围 | 影响应用收到的参数 | `useGlobalPipes` |

## 参数来源先分清，再谈转换

讲管道之前先做一次参数来源辨析：请求参数可能来自 `query`，可能来自 `body`，也可能来自路径里的动态段。用 `@Query()` 取地址栏参数，用 `@Body()` 取请求体参数，用 `@Param('id')` 取路径动态参数。现场演示里，如果工具把参数放在查询串，而代码用 `@Body()` 去取，拿到的就是 `undefined`；把请求体写成 JSON 且字段匹配之后，值才进入控制器。这个现象与管道无关，却是管道生效的前提：管道处理的是已经按来源装饰器取出的那个值。

| 来源装饰器 | 参数实际位置 | 调试现象 | 对管道的影响 |
|---|---|---|---|
| `@Param('id')` | 路径动态段，需要路由里写 `:id` | 没有写动态段时返回 404 | 管道拿到的是路径字符串 |
| `@Query()` | 地址栏查询串 | 放错位置取不到值 | 管道拿到的是查询字符串，整体取则是对象 |
| `@Body()` | 请求体 | 未解析或字段不匹配时为空 | 管道拿到的是请求体字段 |

这段辨析给出了一个很实用的排错顺序：先看参数来源装饰器是否与工具里的携带位置一致，再看路由是否声明了动态段，最后才看管道是否做了转换。跳过前两步直接怀疑管道，会把简单的位置错误复杂化。

## DTO 是把参数形状写成可复用约定

实现里没有直接给出类式 DTO 加校验装饰器的写法，而是用类型别名逐步演进：最初把查询参数写成一个普通类型，字段是 `username: string` 与 `password: string`；随后把接收查询参数的地方命名为 `QueryDto`，把创建用户的入参命名为 `CreateUserDto`；服务层再定义 `CreateUserDao`，字段名保持一致但属于数据访问层的约定。这个演进说明 DTO 的价值不是语法糖，而是给每个边界起一个业务名字，让控制器、服务、数据访问层知道自己在传什么。

```ts
type QueryDto = {
  username: string;
  password: string;
};

type CreateUserDto = {
  username: string;
  password: string;
};

type CreateUserDao = {
  username: string;
  password: string;
};
```

三个类型字段看起来一样，作用是不同的。`QueryDto` 描述从查询串取出的形状，`CreateUserDto` 描述进入创建用户流程的形状，`CreateUserDao` 描述交给数据访问层的形状。把它们逐个替换进去之后，控制器的入参从随意对象变成有名字的约定，服务层拿到的数据也由调用方显式构造，不再靠隐式拼装。

这里必须写一个边界：这套实现里没有出现字段校验装饰器，也没有给出抛错式的校验实现，因此本篇把 DTO 定位为形状契约，把校验式处理放在自定义管道的 `transform` 里做，而不虚构任何具体校验装饰器名。面试时如果被追问到框架校验方案，可以说这套实现里的约定是类型加管道，而不是硬背一堆没落地的装饰器。

## 管道在控制器之前改写参数

框架提供了内置管道，现场把 `@Param('id')` 取到的字符串交给 `ParseIntPipe`，打印 `typeof id`，结果从 `string` 变成 `number`。这一步发生在控制器方法体执行之前，所以方法里拿到的已经是转换后的值。对业务代码来说，这意味着无需在每个方法开头重复写一次数字转换，也不用担心某个分支忘记转换。

```mermaid
flowchart LR
    A[请求到达] --> B[按来源装饰器取值]
    B --> C{是否注册管道}
    C -->|未注册| D[原始值进入控制器]
    C -->|ParseIntPipe| E[字符串转成数字]
    C -->|自定义管道| F[执行 transform 处理]
    E --> G[控制器方法执行]
    F --> G
    D --> G
```

自定义管道的实现被拆得很清楚：建一个文件，导出一个类，实现 `PipeTransform` 接口，核心方法是 `transform`。演示里让 `transform` 在返回值上再加工一次，注册之后所有经过该管道的值都会带上这次加工；把注册方式换成参数位置、`@UsePipes` 或 `useGlobalPipes`，效果一致而作用范围不同。这个演示看起来像玩具，却把机制暴露得很干净：管道拿到值，返回一个新值给后续环节。

```ts
import { Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class NormalizePipe implements PipeTransform {
  transform(value: string) {
    // 类型守卫：方法级注册时，管道也可能收到对象或数字
    return typeof value === 'string' ? value.trim() : value;
  }
}
```

这里用 `trim` 去掉首尾空白，与「在返回值上再加工一次」是同一个意思：`transform` 的返回值会替代控制器接收到的那个值。真正要记住的是这一点，所以在 `transform` 里做什么必须可预期，而且要先判类型再处理。

## 三种注册方式的作用范围

局部管道有两种写法：一种直接写在参数装饰器里，另一种用 `@UsePipes` 写在方法或控制器上；再加一种 `app.useGlobalPipes` 的全局注册。三者的转换能力相同，差别在于影响面与 review 成本。

| 注册方式 | 作用范围 | 适合场景 | 风险 |
|---|---|---|---|
| 参数位置直接写管道 | 单个参数 | 只想转换某个路径参数或某个查询键 | 参数列表变长，重复声明容易漏 |
| `@UsePipes` | 方法或控制器 | 一组接口的参数形态一致，共享同一套处理 | 作用范围要在多个文件里确认 |
| `useGlobalPipes` | 整个应用 | 通用、无业务分支的处理 | 影响所有请求，误加逻辑代价大 |

作用范围的差别不只是「写在哪里」，还决定了管道拿到什么。执行顺序是全局 → 控制器 → 方法 → 参数，方法级与控制器级的管道会对该 handler 的**每一个**参数各执行一次，参数位置挂载的管道只拿到那一个键的值。

```ts
import { Controller, Get, Param, ParseIntPipe, UsePipes } from '@nestjs/common';

@Controller('detail')
export class DetailController {
  @Get(':id')
  @UsePipes(new NormalizePipe())
  getDetail(@Param('id', ParseIntPipe) id: number) {
    return { id, type: typeof id };
  }
}
```

这段能跑，是因为方法级管道吃到的 `id` 还是字符串（方法级先于参数级执行），`trim` 之后原样交给 `ParseIntPipe`；就算顺序反过来，`transform` 里的类型守卫也会让数字原样返回。

真要命的是参数是对象的情况：`@Query()` 取出的是一个查询串对象，方法级管道把整个对象交给 `transform`，对象上没有 `trim` 这个方法，请求会直接抛 `TypeError`，控制器根本进不去。所以方法级注册只适合「每个参数都是同一形态」的场景；要处理某个键，就把它挂到那个参数上。

```ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NormalizePipe } from './normalize.pipe';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new NormalizePipe());
  await app.listen(3000);
}

bootstrap();
```

对全局管道的态度应当克制：全局管道一般做通用数据处理，例如请求参数或请求路径的包装；但全局管道用得不多，因为参数通常不通用，更多情况是针对特定请求设计局部管道。这句话是架构判断，不是能力限制。把它翻译成团队规范就是：默认局部，确有跨模块统一语义时才上全局，且全局管道里不放业务分支。全局注册示例只演示语法，不意味着同一个项目里三种方式都要用。

## API 速览

| API | 类型 | 作用 | 备注 |
|---|---|---|---|
| `type QueryDto` | 类型别名 | 描述查询参数形状 | 字段为 `username` 与 `password` |
| `type CreateUserDto` | 类型别名 | 描述创建用户入参 | 与 DAO 分层命名 |
| `type CreateUserDao` | 类型别名 | 描述数据访问层入参 | 字段名可与 DTO 一致 |
| `@Query()` | 参数装饰器 | 从查询串取值 | 放错位置会取不到 |
| `@Query('username')` | 参数装饰器 | 只取查询串里的一个键 | 可以在这一层挂管道 |
| `@Body()` | 参数装饰器 | 从请求体取值 | 请求体格式要匹配 |
| `@Param('id')` | 参数装饰器 | 从路径动态段取值 | 路由需声明 `:id` |
| `ParseIntPipe` | 内置管道 | 把值转成数字 | `typeof` 从 string 变 number |
| `PipeTransform` | 接口 | 自定义管道必须实现 | 核心方法是 `transform` |
| `transform` | 方法 | 接收原值返回处理后值 | 返回值替代控制器入参 |
| `@UsePipes` | 装饰器 | 局部注册管道 | 可作用在方法或控制器，覆盖每个参数 |
| `useGlobalPipes` | 应用方法 | 全局注册管道 | 影响所有请求 |

## Demo 简单示例

下面把片段串成一条可以启动的最小链路：查询参数整体用 DTO 约定，单个查询键用自定义管道规整，路径参数用内置管道转数字。示例里的业务名保持通用，不涉及任何品牌词。

```ts
import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  ParseIntPipe,
  PipeTransform,
  Post,
  Query,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

export type QueryDto = {
  username: string;
  password: string;
};

export type CreateUserDto = {
  username: string;
  password: string;
};

@Injectable()
export class NormalizePipe implements PipeTransform {
  transform(value: string) {
    return typeof value === 'string' ? value.trim() : value;
  }
}

@Controller('user')
export class UserController {
  @Get('detail/:id')
  detail(
    // 参数级挂载：管道只拿到这一个查询键的字符串
    @Query('username', new NormalizePipe()) username: string,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryDto,
  ) {
    return { id, type: typeof id, username, query };
  }

  @Post('create')
  create(@Body() body: CreateUserDto) {
    return { username: body.username };
  }
}

@Module({ controllers: [UserController] })
export class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(3000);
}

bootstrap();
```

这条链路有四个观察点。第一，路由里的 `:id` 与 `@Param('id')` 必须成对出现，否则现场会得到 404；第二，查询串与请求体的字段必须和 DTO 一致，否则拿到的是空字段；第三，`ParseIntPipe` 的转换结果会直接反映在 `typeof id` 上，这是判断管道是否生效的最直接证据；第四，`username` 走的是参数级管道，请求 `?username=%20a%20` 时返回的已经去掉首尾空白，而同一个 handler 里的 `query` 对象不受这个管道影响。

这里正是两种粒度的分水岭：参数级挂载只管一个键，管道收到的是一段字符串；方法级或控制器级的 `@UsePipes` 管这个 handler 的每个参数，管道会收到数字、对象等各种形态。想把整个 `@Body()` 的 DTO 一起规整，管道就得声明成能接收对象、返回对象的形态（Nest 把它叫做对整体对象的管道），而不能是一个只认字符串的函数——这也是为什么示例把规整放在参数位置，而不是写在方法上。

## 项目难点与解决方案

### 难点一：参数取不到就怀疑管道

现状是控制器里拿到 `undefined`，开发者的第一反应是管道配置有误。原因通常是参数来源与装饰器不匹配：参数放在查询串却用 `@Body()` 取，或者路由没有声明动态段却用 `@Param('id')` 取。解法是按前文的排查顺序走一遍：确认参数在地址栏还是请求体，确认路由动态段，确认字段名与 DTO 一致，最后才看管道注册。

### 难点二：字符串标识进入业务代码

现状是路径参数一路以字符串形式传到服务层，业务代码里散落着临时转换，某些分支还会漏掉。原因是把传输层的原始形态直接当成了业务形态。解法是在参数位置使用 `ParseIntPipe`，让控制器方法一开始就拿到数字；需要额外规整时使用实现 `PipeTransform` 的自定义管道，把处理集中在 `transform` 里。

### 难点三：全局管道误伤无关请求

现状是为了解决某个接口的参数问题，把处理写进 `useGlobalPipes`，结果其他接口的参数也被改写，排查时很难定位影响面。原因是把作用范围选得过大。实现里明确提到全局管道用得不多，参数通常不通用。解法是优先参数位置或 `@UsePipes` 的局部注册，只有当处理对所有请求都成立时才上全局，并在代码评审里把全局管道当作高风险改动看待。

## 面试考点精讲

### 题目一：DTO 和管道分别负责什么，为什么不能互相替代

**【标准答案】**
> DTO 约定参数形状与字段名，管道在控制器之前转换实际取到的值，一个描述契约，一个执行处理。

① **DTO 是形状约定**：用 `type QueryDto` 与 `type CreateUserDto` 把 `username: string`、`password: string` 写成具名类型，再让控制器与服务层按这个名字传参；它让边界上的数据有稳定字段，不负责把字符串变成数字。

② **管道是执行环节**：`ParseIntPipe` 写在 `@Param('id')` 里，现场把 `typeof id` 从 `string` 变成 `number`，说明值在进入方法体前已经被改写；这是发生在运行链路上的动作，与类型声明不是一回事。

③ **分层命名更重要**：同时出现 `CreateUserDto` 与 `CreateUserDao`，字段名相同但归属边界不同；把名字写清楚，服务层才不会直接依赖控制器的入参形状，后续任一层调整字段时影响面可控。

④ **边界是能力不同**：只写 DTO 不会改变运行时值，只写管道不会给参数一个业务名字；正确做法是先约定形状，再用管道把原始值转成约定形状，两者一起才能既有名字又有正确类型。

**【机制串联】**
请求按来源装饰器取值，DTO 规定这些值应该长什么样，管道在控制器方法执行前把原始值转换成约定形态，控制器再按 DTO 类型使用参数。

**【场景延伸】**
- 如果参数来自路径动态段。答：路由写 `:id`，参数位置写 `@Param('id', ParseIntPipe)`，控制器拿到数字。
- 如果服务层需要的字段与控制器入参不完全一致。答：按分层方式定义 `CreateUserDao`，在服务层显式构造，避免直接透传控制器对象。

**【追问】**
- 只定义类型不写管道会怎样。答：运行时仍然是原始值，路径参数依旧是字符串，类型声明不会自动转换数据。
- 只写管道不定义 DTO 会怎样。答：值被转换了，但字段与边界没有名字，层与层之间仍然靠猜。

**【易错】** 把 DTO 当成运行时转换器，这里的 DTO 是 `type` 约定，真正改写值的是管道里的 `transform` 与内置管道。

### 题目二：局部管道和全局管道怎么选，注册位置改变了什么

**【标准答案】**
> 默认选局部，参数位置或 `@UsePipes` 能把影响面钉在单个接口；只有对所有请求都成立的通用处理才用 `useGlobalPipes`。

① **参数位置最窄**：把 `ParseIntPipe` 直接写在 `@Param('id')` 里，只影响这一个参数；同一方法里的其他参数不受影响，适合路径标识这类局部转换。

② **`@UsePipes` 覆盖一组处理**：把自定义管道通过 `@UsePipes` 注册，作用范围扩到方法或控制器，代价是这个 handler 的每个参数都会被它处理一遍，所以管道本身必须能处理非字符串输入，或者把注册下沉到参数位置。

③ **全局注册影响面最大**：`app.useGlobalPipes` 一旦注册，所有请求的参数都会经过它；拿它演示效果没问题，但也明确说全局管道用得不多，因为参数通常不通用。

④ **取舍是可维护性**：局部方式声明分散但影响可预测，全局方式写一次却可能误伤无关接口；团队默认应从局部开始，只有确认处理对所有请求都成立时才上全局，并为全局管道单独写评审说明。

**【机制串联】**
请求进入应用后先确定作用范围，局部注册只在匹配的参数、方法或控制器上执行 `transform`，全局注册对所有请求执行；转换结果进入控制器，作用范围越大，排错时需要排查的调用方越多。

**【场景延伸】**
- 如果只有详情接口需要把标识转成数字。答：在 `@Param('id')` 上写 `ParseIntPipe`，不要上全局。
- 如果所有接口的入参都要做同一种空间规整。答：用 `useGlobalPipes` 注册一个只做该规整的管道，业务分支不放进去。

**【追问】**
- 三种注册方式的转换效果一样吗。答：演示效果一致，差别是作用范围，不是转换能力。
- 全局管道里能放业务判断吗。答：不能，定位是通用数据处理，业务分支应留在局部管道或服务层。

**【易错】** 为了省几行代码把业务相关处理放进全局管道，导致无关接口参数被静默改写。

### 题目三：参数是 undefined 时如何按前面的顺序排错

**【标准答案】**
> 先确认参数携带位置与来源装饰器一致，再确认路由动态段存在，最后检查字段与 DTO 是否匹配以及管道是否注册。

① **看携带位置**：把参数放在查询串却用 `@Body()` 取，结果取不到；改用 `@Query()` 或在请求体里写 JSON 后才有值。类型装饰器不负责搬运参数，它只从指定位置取值。

② **看路由动态段**：用 `@Param('id')` 之前，控制器方法要声明动态路径，把 `@Get(':id')` 补上后才拿到路径参数；没有动态段时请求先返回 404，根本到不了管道。

③ **看字段名**：请求体字段与代码字段一致时才拿到值，字段不匹配表现为拿不到期望字段；DTO 在这里的作用是给出字段名清单，让前后端按同一份约定联调。

④ **最后才看管道**：只有前三步都成立，才检查 `ParseIntPipe` 或自定义管道是否注册、注册位置是否覆盖当前参数；把顺序倒过来会在错误的地方反复修改代码。

**【机制串联】**
请求位置决定来源装饰器能否取到值，路由声明决定动态段能否匹配，字段名决定 DTO 能否承接，管道只在值已经取出之后执行转换，任何前置环节失败都会表现为控制器拿不到参数。

**【场景延伸】**
- 如果工具把参数放在地址栏而代码用 `@Query()`。答：这是匹配场景，值应能进入控制器，再检查字段名即可。
- 如果 `typeof id` 仍然是 string。答：说明 `ParseIntPipe` 没有作用到该参数，检查它是否写在对应装饰器里。

**【追问】**
- 为什么 404 不是管道问题。答：没有声明动态段时请求直接 404，尚未进入参数处理链路。
- DTO 字段写错会不会自动报错。答：这里的 DTO 是类型约定，字段不匹配时表现为取不到值，不会自动帮你改名。

**【易错】** 一遇到参数为空就改管道，忽略参数来源与路由声明这两个更靠前的环节。

## 参考文档

- https://docs.nestjs.com/controllers
- https://docs.nestjs.com/pipes
- https://docs.nestjs.com/custom-decorators
- https://docs.nestjs.com/first-steps
- https://typescriptlang.org/docs/handbook/type-aliases.html
- https://developer.mozilla.org/docs/Web/HTTP/Methods/POST
- https://developer.mozilla.org/docs/Web/HTTP/Status/404
- https://nodejs.org/api/http.html

## 总结

DTO 与管道处理的是同一条参数链路上的两个不同问题。DTO 用 `QueryDto`、`CreateUserDto`、`CreateUserDao` 给每层的入参起名字、写字段与类型；管道用 `ParseIntPipe` 与实现 `PipeTransform` 的自定义类，在控制器方法执行前把原始值转成约定形态。注册位置决定影响面：参数位置最窄，`@UsePipes` 覆盖一组处理但会碰到每个参数，`useGlobalPipes` 影响整个应用，默认局部、谨慎全局。排错时按参数来源、路由动态段、字段名、管道注册的顺序走，绝大多数取值问题都能在改代码之前定位清楚。
