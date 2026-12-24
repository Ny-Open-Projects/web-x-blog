---
disableNunjucks: true
title: "登记数据落库：BaseEntity、Repository 与字段拷贝"
date: 2026-11-24 10:46:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 登记数据落库：BaseEntity、Repository 与字段拷贝

`finish=true` 亮起之后，登记功能还差最后一环：把四个业务字段写进 `lost_register` 表。这一环是整条 AI 链路与传统业务系统的握手点：大模型负责把自然语言变成结构化字段，落库则交给最成熟的 JPA 体系。这一讲补齐持久层的三件套：公共字段的 `BaseEntity` 抽象类、声明即得 CRUD 的 Repository 接口、服务层里的一次属性拷贝加 `save`。看起来是标准 Spring Data JPA 操作，但有三处值得较真：审计时间列到底由谁填、`CrudRepository` 凭什么「继承即得增删改查」、`BeanUtils.copyProperties` 拷贝的边界在哪里。三处全部实测：MySQL 8.0 容器验证了审计列的写入语义，spring-beans 真实依赖验证了拷贝规则。

## 持久层的拆法：公共字段下沉，业务字段留实体

`lost_register` 表的七列天然分两组：`id`、`created_date`、`updated_date` 是所有表都有的公共列，四个业务列是登记表特有的。JPA 里的对应拆法是**映射父类**：

```java
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
@Data
public abstract class BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @CreatedDate
    private Date createdDate;

    @LastModifiedDate
    private Date updatedDate;
}
```

```java
@Entity
@Table(name = "lost_register")
@Data
public class LostRegisterEntity extends BaseEntity {

    @Comment("用户姓名")
    private String username;

    @Comment("用户手机号")
    private String phone;

    @Comment("失物名称")
    private String lostName;

    @Comment("失物特征")
    private String lostType;
}
```

三个注解连成一条线：`@MappedSuperclass` 让 BaseEntity 不映射成独立的表，只把字段「遗传」给子类实体；`@EntityListeners(AuditingEntityListener.class)` 挂上 JPA 审计监听器，与 7-4 启动类的 `@EnableJpaAuditing` 配对，`@CreatedDate` 在首次保存时自动填、`@LastModifiedDate` 在每次更新时自动刷新，业务代码全程不用手工赋值。实体的业务字段上还挂了 `@Comment` 注解（Hibernate 6 的 DDL 注释注解），让实体声明与建表语句的列注释保持一致；配合 `spring.jpa.properties.jakarta.persistence.schema-generation` 这类 DDL 生成配置，实体可以反过来当建表文档用。不过自动建表只适合开发期，生产环境的表结构变更建议交给 Flyway、Liquibase 这类迁移工具管理，避免 schema 随应用漂移。Repository 侧同样下沉公共能力：

```java
public interface BaseRepository<T, ID> extends CrudRepository<T, ID> {
}

public interface LostRegisterRepository extends BaseRepository<LostRegisterEntity, Long> {
}
```

`LostRegisterRepository` 一行方法都没写，却天然拥有 save、findById、findAll、delete 等全套 CRUD。这是 Spring Data 的约定：只要接口继承 `CrudRepository<T, ID>` 并在启动时被扫描到，框架就按方法名在运行时生成实现。BaseRepository 这类只作中间抽象的基接口，惯常还会标一个 `@NoRepositoryBean`，明确告诉 Spring Data 不要为它生成独立的仓库实现。泛型参数 `<LostRegisterEntity, Long>` 声明了「操作哪个实体、主键是什么类型」，后面的 `found_register`、`chat_history` 两张表照这个模式各建一个接口即可。BaseEntity 与 BaseRepository 这对组合的真正回报在后头：捡到登记表、记忆表都免去了公共字段与基础 CRUD 的重复劳动，每张表的新代码只剩差异部分。

## 服务层接入：finish 门闩与字段拷贝

编排层的登记分支在 `finish=true` 时触发落库（课程代码结构）：

```java
private Flux<String> registerLost(String userId, String message) {
    LostRegisterOutput output = aiAssistant.registerLost(userId, message);
    log.info("lostRegisterOutput: {}", output);
    if (output.getFinish()) {
        LostRegisterEntity entity = new LostRegisterEntity();
        BeanUtils.copyProperties(output, entity);
        lostRegisterRepository.save(entity);
        return Flux.just(output.getOutput());
    }
    return Flux.just(output.getOutput());
}
```

`BeanUtils.copyProperties(output, entity)` 是两个对象之间的桥。它的拷贝规则值得实测说清：**同名同型的属性才拷贝**。用真实 spring-beans 依赖跑一遍（容器实测输出）：

```text
>> 拷贝后实体字段：
  username=张三
  phone=13851881808
  lostName=钱包
  lostType=LV牌子
>> output 话术与 finish 标记未进入实体（实体无同名字段），由流程层消费
```

四个业务字段精确落位；`output` 与 `finish` 在实体上没有同名字段，拷贝被自动跳过。这条规则也划出了红线：**输出结构与实体的字段命名必须对齐**，哪天把实体的 `lostName` 改成 `itemName` 而忘了同步输出结构，拷贝会静默漏字段，表里出现 NULL 时不查这一层根本想不到原因。至于「用拷贝还是手写四个 setter」，是个可辩护的取舍：字段少时显式 setter 更直白可读；字段多或两结构本就同源时，拷贝省去逐行誊写的错漏风险。课程的场景里输出结构正是照着表字段设计的，拷贝是对齐成本最低的写法。

再从数据一致性视角看一眼这门闩的价值：`finish=false` 的那些轮次里，已收集的字段只活在会话记忆中，数据库里一行都没有，表里的每一行都对应一次用户确认过的完整登记。配合 7-2 规划的「手机号先查库」防重，`save` 之前先按手机号查已有记录、命中则更新而非插入，`lost_register` 表就能长期保持「一人一条有效登记」的干净形态。另外 `save` 并非只进不出：它返回保存后的实体，主键 id 已由数据库自增回填——后续做「登记详情页」「修改入口」时，拿这个 id 传给前端即可，不必再查一遍库。

## 审计列到底由谁填：一次 UPDATE 的实测

`BaseEntity` 的审计注解是应用层方案，而 7-1 建表脚本里的 `DEFAULT CURRENT_TIMESTAMP` / `ON UPDATE CURRENT_TIMESTAMP` 是数据库层方案，两套机制互补（应用走 JPA 时监听器填值，绕过应用直接改表时数据库兜底）。用 MySQL 8.0 容器验证数据库层的语义，先插入一条张三的登记：

```text
SELECT id, username, lost_name, lost_type, created_date, updated_date FROM lost_register;
id  username  lost_name  lost_type  created_date         updated_date
1   张三       钱包        LV牌子      2026-11-21 02:52:42  2026-11-21 02:52:42
```

插入时两列同为写入时刻。隔几秒更新一次特征：

```text
UPDATE lost_register SET lost_type = '白色LV牌子' WHERE username = '张三';
SELECT id, username, lost_name, lost_type, created_date, updated_date FROM lost_register;
id  username  lost_name  lost_type   created_date         updated_date
1   张三       钱包        白色LV牌子   2026-11-21 02:52:42  2026-11-21 02:53:07
```

`lost_type` 更新成功，`created_date` 纹丝不动（02:52:42），`updated_date` 自动跳到修改时刻（02:53:07）。这正是审计列的语义：**创建时间一次定终身，更新时间随每次修改前进**。JPA 审计在应用层复制的就是这套行为，无论走哪层，登记记录的「何时创建、何时改过」都可靠留痕。两层方案各有分工：应用走 JPA 时监听器填值，时钟与应用一致；绕过应用直接执行 SQL 的运维脚本、批量导入，则由数据库的默认值兜底补上时间戳。两层都在，审计链路没有旁路可漏。

```mermaid
flowchart LR
    A[finish=true] --> B[BeanUtils.copyProperties 输出到实体]
    B --> C[lostRegisterRepository.save]
    C --> D[(lost_register 表)]
    J[JPA 审计监听器] --> D
    D --> E[created_date 首次定终身 updated_date 随更新前进]
```

## 小结

- 公共字段下沉到 `@MappedSuperclass` 的 BaseEntity（id + 两个审计时间列），业务实体只声明四个业务列；BaseRepository 泛型继承 CrudRepository，业务 Repository 零方法获得全套 CRUD。
- JPA 审计（`@EnableJpaAuditing` + `AuditingEntityListener` + `@CreatedDate`/`@LastModifiedDate`）与 DDL 的时间列默认值是双层互补方案；MySQL 实测 UPDATE 后 created_date 不变、updated_date 自动前进。
- `BeanUtils.copyProperties` 只拷同名同型属性，实测四个业务字段精确落位、output/finish 被跳过；输出结构与实体的字段命名必须保持对齐，否则拷贝静默漏字段。
- 落库的门闩是 `finish`：false 只透传话术，true 才构建实体并 save，与 7-9 的翻转纪律首尾呼应。
- finish=false 的中间轮次不落库，未确认信息只存在于会话记忆；表里每行都是用户确认过的完整登记，配合手机号防重保持一人一条有效记录。
- `save` 返回主键已回填的实体，登记 id 可直接回传前端，供后续的修改与详情页使用。
- 登记闭环至此全线贯通：自然语言 → 意图分类 → 多轮收集 → finish 翻转 → 实体落库，`lost_register` 表里出现真实的登记行。
