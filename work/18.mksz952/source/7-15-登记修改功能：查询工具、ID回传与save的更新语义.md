# 登记修改功能：查询工具、ID 回传与 save 的更新语义

登记写进数据库只是开始——用户第二天想起来"其实钱包是白色的LV牌子"，登记信息就得能改。修改功能的三块拼装：一个按手机号查已有登记的工具、输出结构里新增的"数据库记录 ID"字段（模型查到旧记录后把 ID 带回来）、以及 JPA 的一个优雅语义——**save 一个带主键的实体，底层执行的 UPDATE 而非 INSERT**。三块全部实测：beta3 容器验证多工具装配与 ID 回传链路，MySQL 8.0 容器验证按主键更新的落库语义。真实千问的匹配表现为课程演示，未在本机验证。

## 按手机号查询：修改流程的入口

修改的前提是找到要改的那条记录。课程在新的 `LostRegisterTools` 里加了一个查询工具：

```java
@Component
public class LostRegisterTools {

    @Autowired
    private LostRegisterRepository lostRegisterRepository;

    @Tool(name = "queryLostRegisterByPhone", value = "根据手机号码查询丢失信息")
    List<LostRegisterEntity> queryLostRegisterByPhone(@P(value = "手机号") String phone) {
        System.out.println("根据手机号查询丢失登记信息: " + phone);
        return lostRegisterRepository.findByPhone(phone);
    }
}
```

`findByPhone` 又是派生查询——方法名即 SQL（`WHERE phone = ?`）。出参直接用实体列表，**连 id 一起带给模型**：因为下一步的更新要靠这个 id 定位记录，工具层就是要把"这条登记在数据库里是谁"完整交代给模型。一个手机号可能查到多条登记（用户丢过好几样东西），从多条里挑出与本次描述匹配的那条——这个匹配判断交给模型：提示词里写明"通过手机号查询工具查到数据后，比较失物名称与失物特征是否与用户本次输入匹配，最多返回一条匹配的数据，并把该记录的数据库记录 ID 一并返回"。判断逻辑放在提示词里而不是代码里，是这章一贯的分工。这个工具与第 6 章的商品查询工具完全同构——`@Tool` 起名、`@P` 描述参数、方法体调 Repository、出参直接用实体列表——登记查询只是把商品库换成了登记表。出参用实体而不是精简 Bean 是本工具的有意选择：模型必须看到数据库记录 ID 才能完成"带回 ID"的任务，商品场景里不需要 id 所以可以裁剪字段，这里必须保留。派生查询 `findByPhone` 同样一行实现都没有，条件只有一个等值手机号。

## 多工具装配与 ID 回传

新的 AiService 装配两个工具（历史查询 + 登记查询）：

```java
@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        streamingChatModel = "qwenStreamingChatModel",
        tools = {"chatHistoryTools", "lostRegisterTools"})
public interface AIAssistant {
    // intention / registerLost 两方法与 7-13 相同
}
```

`tools` 接受数组，花括号里逗号分隔多个 Bean 名。输出结构 `LostRegisterOutput` 加一个字段：

```java
@Description("数据库记录ID：查询到已有登记时必须返回，新登记时为空")
private Long id;
```

实测这条链路（beta3 容器，模型侧脚本回放）：用户说"我要补充信息……手机号13851881808"，模型调用查询工具，框架真实执行并返回实体列表，id 就在结果里：

```text
[TOOL_EXECUTION_RESULT] ToolExecutionResultMessage { toolName = "queryLostRegisterByPhone" text = "[ {
  "id" : 2,
  "username" : "张三",
  "phone" : "13851881808",
  "lostName" : "钱包",
  "lostType" : "LV牌子"
} ]" }
>>> 解析: id=2 | finish=true | lostType=白色LV牌子
```

模型拿到了 id=2 的旧登记，结合用户补充的"白色"特征，最终输出里带回 id=2、`lostType` 更新为"白色LV牌子"、`finish=true`。`@Description` 里"查到已有登记时必须返回"的要求随之进入 JSON 格式指令——模型对"什么时候要带 ID"有了明确章程。工具数量翻倍还有一个隐性成本要心里有数：两个工具的规格随每轮请求下发，加上历史工具的调用，单轮请求的 token 开销继续走高——工具清单不是免费的，每个新工具都要在提示词与规格清单里占一份版面，工具粒度的设计要按业务必要性取舍。

## save 带 ID 即更新：不用改持久层

编排层的落库代码一行都不用改：`BeanUtils.copyProperties(output, entity)` 这次连 id 也拷进实体（实测 `entity.id=2`），然后照旧 `save(entity)`。区别在 JPA 的语义：**实体带主键时 save 执行 merge（按主键 UPDATE），不带主键才 INSERT**。用 MySQL 8.0 容器验证这条语义的落库效果——先有一条张三的登记，再按 id=1 执行等价的更新语句：

```text
UPDATE lost_register SET username='张三', phone='13851881808',
       lost_name='钱包', lost_type='白色LV牌子' WHERE id = 1;
SELECT COUNT(*) AS row_count FROM lost_register;
row_count
1
SELECT id, username, lost_name, lost_type, created_date, updated_date FROM lost_register;
id  username  lost_name  lost_type   created_date         updated_date
1   张三       钱包        白色LV牌子   2026-11-21 03:17:25  2026-11-21 03:17:45
```

三个现象确认"这是更新不是插入"：行数保持 1（没有新增行）；`lost_type` 改为"白色LV牌子"；`created_date` 保持原值、`updated_date` 自动前进——审计列与 7-10 的语义严丝合缝。JPA 侧的判断依据同样简洁：Spring Data 的 `save` 实现按"主键是否为 null"区分新实体与已有实体——null 走 persist（INSERT），有值走 merge（UPDATE）。这条规则提醒我们一件事：修改流程的可靠性完全押在"id 必须被带回来"上，模型一旦漏带，save 会静默变成一次重复 INSERT——7-2 规划的"手机号先查库"防重此时是第二道防线，两道并用才稳妥。整个修改功能因此零持久层代码：模型带回 id，拷贝进实体，save 自动选择 INSERT 或 UPDATE。

```mermaid
flowchart TB
    U[用户补充信息 含手机号] --> Q[模型调用 queryLostRegisterByPhone]
    Q --> D[(lost_register 查得旧记录含 id)]
    D --> M[模型匹配物品 返回 id 加新特征]
    M --> C[BeanUtils 拷贝 id 进实体]
    C --> S[save 带主键]
    S --> UP[(UPDATE WHERE id 行数不增 created 不变 updated 前进)]
```

## 提示词的配套增补

修改流程对提示词的依赖比登记更深，`registerLost.txt` 需要补三类内容。其一，查询与匹配规则：用户给出手机号时必须先调查询工具，多条结果按失物名称与特征匹配、最多返回一条并带回 ID。其二，意图区分：判断用户意图是"补充修改"还是"新登记"——补充时询问用户是否要补充数据，新登记走原流程。其三，对话质量的限制：充分结合历史会话记录、语言自然承上启下、禁止机械式重复话术、完成登记时必须明确告知用户。这些增补与前两章的教训一致——**多轮流程的每一步都要在提示词里有名有姓**，模糊的"酌情处理"在真实对话里都会变成随机的跳步。

## 小结

- 登记修改的三块拼装：按手机号查询工具（实体连 id 一起返回）、输出结构新增 id 字段（@Description 约定何时必填）、JPA save 带主键即 UPDATE。
- 多工具装配实测：tools 数组挂两个 Bean，两个工具规格随每轮请求下发。
- 模型的匹配职责：多条登记里按失物名称与特征挑出目标记录并带回 ID——判断逻辑进提示词，定位逻辑靠主键。
- MySQL 实测 update-by-id 语义：行数不增、created_date 不变、updated_date 自动前进——与 7-10 的审计语义闭环。
- 持久层零改动：id 经拷贝进实体后，save 自动选择 INSERT 或 UPDATE，登记与修改共用同一段落库代码。
