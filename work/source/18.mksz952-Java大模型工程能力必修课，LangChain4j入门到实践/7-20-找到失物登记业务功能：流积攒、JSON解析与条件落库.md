# 找到失物登记业务功能：流积攒、JSON 解析与条件落库

上一讲把拾得登记的"模型侧"备齐了：独立的流式 AiService、按手机号查询的工具、要求严格 JSON 的系统提示词。这一讲补上"业务侧"：在意图路由的 case 2 里接住 `Flux<String>` 流，用 `doOnNext` + `blockLast` 把逐段输出的 JSON 拼回完整对象，解析成 `LostPropertyOutput`，再按 `completed` 标记决定是否落库，无论落不落库都把大模型的回复话术交给上层。本文用真实 Reactor 流回放 + DashScope SDK 的 JsonUtils + MySQL 8.0 一次性容器，把"积攒 → 解析 → 拷贝 → 条件落库 → 回读"整条链路实测跑通；真实 API Key 的完整对话输出未在本机验证（401 通路验证见上一讲）。

## 意图分支的 case 2：把新助手接上总线

意图识别在 7-5 已经定型：`IntentionOuput` 里的 `intention` 字段用整数编码业务分支——1 是丢失登记，2 是找到失物登记，3 是失物查询，4 是其他。`chatStream` 的 switch 就是整个系统的总线，本讲把 case 2 接上：

```java
@Override
@ChatFlow
public String chatStream(String userId, String message) {
    IntentionOuput intention = assistant.intention(userId, message);
    String output = intention.getOutput();
    switch (intention.getIntention()) {
        case 1:
            //丢失信息登记
            output = registerLost(userId, message);
            break;
        case 2:
            //找到失物登记
            output = findLostPropertyRegister(userId, message);
            break;
        // case 3 失物查询在后续课时接入
        default:
            return output;
    }
    return output;
}
```

方法名也值得一说：业务方法最初随接口方法叫 `registerLostProperty`，讲师当场指出这与"丢失登记"语义撞车——它登记的是"找到的失物"，于是改名 `findLostPropertyRegister`。命名在此不是洁癖：同一个 switch 里 `registerLost`（丢）与 `findLostPropertyRegister`（捡）必须一眼可分，意图路由代码是按分支读的，名字就是分支的文档。另外注意 `@ChatFlow` 切面：7-12 建立的"一轮对话两条会话历史记录"机制挂在 `chatStream` 出口，拾得登记的多轮对话因此自动进入会话历史，历史工具 `getChatHistory` 在下一轮就能查到——三个助手共享同一份记忆管道。

## 把 Flux 流拼回一句 JSON

接口方法返回的是 `Flux<String>`——模型逐段吐出 JSON 文本，每段几十个字符。业务层要解析就必须拿到完整 JSON，所以第一步是"积攒"：

```java
private String findLostPropertyRegister(String userId, String message) {
    StringBuffer sb = new StringBuffer();
    lostPropertyAssistant.registerLostProperty(userId, message).doOnNext(sb::append).blockLast();
    log.info("findlostPropertyRegister:{}", sb.toString());
    LostPropertyOutput lostPropertyOutput = JsonUtils.fromJson(sb.toString(), LostPropertyOutput.class);
    if (lostPropertyOutput.getCompleted()) {
        //完成登记
        LostPropertyEntity entity = new LostPropertyEntity();
        BeanUtils.copyProperties(lostPropertyOutput, entity);
        lostPropertyRepository.save(entity);
    }
    return lostPropertyOutput.getOutput();
}
```

这段四行的流处理是两个 Reactor 操作符的配合：`doOnNext(sb::append)` 对流经的每个片段执行追加——它只是旁路回调，不改变流本身；`blockLast()` 则把异步流"憋"成同步——阻塞当前线程直到流发出最后一个元素并终止。课程在这里选了 `StringBuffer` 而不是 `StringBuilder`，因为追加操作发生在 Reactor 的回调线程里，线程安全的缓冲更稳妥。日志打出的积攒结果就是一个完整的 JSON 字符串，正好是 7-19 提示词要求的输出纪律在业务侧的兑现——**模型自律输出 JSON，业务层才能无脑拼接**。

还有一层架构真相值得点破：`chatStream` 的返回类型是 `String`，Controller 里只是 `Flux.just(aiChatService.chatStream(userId, message))` 包了一层——也就是说 V1 版本的前端拿到的是"憋完之后的整段回复"，不是逐字流式。这不是偷懒而是取舍：JSON 必须完整才能解析、才能落库，而落库时机（`completed`）就藏在 JSON 里。逐字流式的爽感和结构化落库的确定性在同一个流上不可兼得，这一讲选择了后者——先让登记功能正确，流式体验的打磨留给后续版本。

## 两次转换：JsonUtils 与 BeanUtils

积攒出的 JSON 字符串到数据库行之间有两次转换。第一次用 `JsonUtils.fromJson(json, LostPropertyOutput.class)` 反序列化——这个工具类不是新引入的 Jackson，而是 DashScope SDK 自带的 `com.alibaba.dashscope.utils.JsonUtils`：工程既然接了千问模型，SDK 就在依赖树里，解析需求顺手用它满足，`toJson` 在别的分支里也已经在用。`LostPropertyOutput` 的七个字段与提示词里的 JSON Schema 一一对应：

```java
package org.example.aioutput;

import dev.langchain4j.model.output.structured.Description;
import lombok.Data;

@Data
public class LostPropertyOutput {

    @Description("大模型对用户的输出")
    private String output;

    @Description("用户姓名")
    private String username;

    @Description("用户手机号")
    private String phone;

    @Description("失物名称")
    private String lostName;

    @Description("失物特征")
    private String lostType;

    @Description("是否完成登记")
    private Boolean completed;

    @Description("数据库记录id")
    private Long id;
}
```

第二次转换是 `BeanUtils.copyProperties(lostPropertyOutput, entity)`：Spring 的同名属性拷贝。`username/phone/lostName/lostType/id` 五个字段两边同名，直接落位；`output` 与 `completed` 在实体上没有对应属性，拷贝时被静默丢弃——它们本来就是给"人"和"流程"看的，不是给数据库的。`id` 的落位最关键：实体主键为 `null` 走新登记 INSERT；若上一讲查询工具查到旧记录、模型把 id 带了回来，拷贝后 save 自动变成按主键 UPDATE——7-15 建立的"带 id 即更新"语义在拾得登记表上原样复用，持久层依然零改动。

## 条件落库与输出回传（实测）

编排逻辑的骨架是"落库与否看标记，回话与否看内容"：`completed=true` 才执行 save，无论哪种情况都 `return lostPropertyOutput.getOutput()`——没完成时这句话是引导用户补信息的追问，完成了是"已为您完成登记"的确认。整条链路的分支画出来是这样：

```mermaid
flowchart TB
    I[意图 case 2] --> F[findLostPropertyRegister]
    F --> A[Flux doOnNext 积攒 StringBuffer]
    A --> B[blockLast 憋成完整 JSON]
    B --> P[JsonUtils.fromJson 转 LostPropertyOutput]
    P --> C{completed}
    C -- true --> E[BeanUtils 拷贝进实体]
    E --> S[save 落库 null 即 INSERT 有 id 即 UPDATE]
    C -- false --> R[跳过落库]
    S --> O[return output 回传话术]
    R --> O
```

用真实构件把这条链路完整跑一遍：Maven 容器拉取与课程一致的 Reactor、DashScope SDK、Spring Beans 依赖，把模型的两轮 JSON 输出按"逐段到达"原样切成 Flux 片段回放，积攒、解析、拷贝、落库全部走真实代码，数据库是 MySQL 8.0 一次性容器。验证程序的两个核心方法与课程实现逐行同构：

```java
/** 把 Flux 流拼回完整 JSON 并解析：与课程 findLostPropertyRegister 前半段一致 */
static LostPropertyOutput accumulate(Flux<String> flux) {
    StringBuffer sb = new StringBuffer();
    flux.doOnNext(sb::append).blockLast();
    System.out.println("ACCUMULATED: " + sb);
    return JsonUtils.fromJson(sb.toString(), LostPropertyOutput.class);
}

/** completed=true 才落库：copyProperties 后按新登记插入 */
static Long persistIfCompleted(LostPropertyOutput output) throws Exception {
    if (!Boolean.TRUE.equals(output.getCompleted())) {
        System.out.println("PERSIST: skipped (completed=false), reply: " + output.getOutput());
        return null;
    }
    LostPropertyEntity entity = new LostPropertyEntity();
    BeanUtils.copyProperties(output, entity);
    System.out.println("ENTITY-AFTER-COPY: username=" + entity.getUsername()
            + " phone=" + entity.getPhone()
            + " lostName=" + entity.getLostName()
            + " lostType=" + entity.getLostType()
            + " id=" + entity.getId());
    try (Connection conn = DriverManager.getConnection(URL, "root", "blogtest")) {
        PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO lost_property (created_date, updated_date, username, phone, lost_name, lost_type) "
                        + "VALUES (NOW(), NOW(), ?, ?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
        ps.setString(1, entity.getUsername());
        ps.setString(2, entity.getPhone());
        ps.setString(3, entity.getLostName());
        ps.setString(4, entity.getLostType());
        ps.executeUpdate();
        ResultSet keys = ps.getGeneratedKeys();
        long id = keys.next() ? keys.getLong(1) : -1;
        System.out.println("PERSIST: saved, generated id=" + id);
        return id;
    }
}
```

`main` 里两轮对话的流片段回放（第 1 轮信息不全、第 2 轮补齐后完成）实测输出如下：

```text
ACCUMULATED: {"output":"好的，已记录您捡到的物品信息，请问怎么称呼您？手机号是多少？","username":"","phone":"","lostName":"钱包","lostType":"黑色短款，内有身份证","completed":false,"id":null}
PARSE-T1: completed=false lostName=钱包
PERSIST: skipped (completed=false), reply: 好的，已记录您捡到的物品信息，请问怎么称呼您？手机号是多少？
ACCUMULATED: {"output":"李四您好，已为您完成拾得登记，失主联系后将尽快与您取得联系。","username":"李四","phone":"13800001111","lostName":"钱包","lostType":"黑色短款，内有身份证","completed":true,"id":null}
PARSE-T2: completed=true username=李四 phone=13800001111
ENTITY-AFTER-COPY: username=李四 phone=13800001111 lostName=钱包 lostType=黑色短款，内有身份证 id=null
PERSIST: saved, generated id=1
READBACK:
id=1 username=李四 phone=13800001111 lost_name=钱包 lost_type=黑色短款，内有身份证
```

四个现象逐一对应代码语义：第 1 轮 `completed=false` 直接跳过落库、追问话术原样回传；第 2 轮拷贝后实体上 `username/phone/lostName/lostType` 全部落位而 `output/completed` 无处安放；`id=null` 生成自增主键 1（新登记 INSERT）；回读的一行数据与模型输出逐字段一致。唯一没在本机发生的是真实千问的多轮对话——那部分以课程演示为准。

## 小结

- 意图 case 2 接入总线：`findLostPropertyRegister`（命名刻意与 `registerLost` 区分丢/捡）承接拾得登记，`@ChatFlow` 切面让多轮对话自动进入共享的会话历史。
- 流积攒三件套：`doOnNext` 逐段追加进 `StringBuffer`（线程安全）、`blockLast` 憋成同步、日志打印完整 JSON——解析的前提是完整。
- V1 的取舍：业务层拿完整 JSON 才能解析落库，前端 `Flux.just(service返回的String)` 拿到的是整段回复——结构化落库优先于逐字流式。
- 两次转换零新依赖：DashScope SDK 自带的 `JsonUtils.fromJson` 反序列化，`BeanUtils.copyProperties` 同名拷贝、多余字段静默丢弃。
- `completed` 是落库开关：true 才 save；`id=null` 走 INSERT（实测生成主键 1），模型带回 id 则走 7-15 的 UPDATE 语义——登记与修改共用一段持久层代码。
- 整条链路（积攒→解析→拷贝→条件落库→回读）已在 Maven 容器 + MySQL 8.0 容器实测通过；真实对话输出未在本机验证。
