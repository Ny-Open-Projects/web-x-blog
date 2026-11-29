---
disableNunjucks: true
title: "PostgreSQL 权限与角色管理"
date: 2026-11-29 22:34:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 权限与角色管理

上一节的行列级权限是链条末端，这一节回到骨架：PG 的权限是一套层次体系，像西天取经要过八十一难，一份数据要一层层过关才能被读到。这一节把这扇扇门逐个实测，讲清角色与用户的关系、继承与默认角色，最后啃下最容易被搞砸的操作：删用户。全部 SQL 在 PostgreSQL 16.4 实例实测。

## 一、权限是一层层的门

逻辑结构自上而下是 Cluster（实例）→ Role、Database、Tablespace → Schema → Objects（表、索引、函数），权限也就顺着这条链层层设卡。一条查询想读到某张表里的某一行，要连闯六关：

```mermaid
flowchart LR
    A[pg_hba 白名单] --> B[登录权限 LOGIN]
    B --> C[数据库 CONNECT]
    C --> D[schema USAGE]
    D --> E[表 SELECT]
    E --> F[行级策略与列级授权]
```

任何一层没有权限，后面全部免谈。第一关实测最有冲击力。建库建用户，把连接权限收走：

```sql
CREATE DATABASE mydb;
CREATE ROLE u1 LOGIN;

REVOKE ALL ON DATABASE mydb FROM u1;
REVOKE CONNECT ON DATABASE mydb FROM PUBLIC;
```

此刻 u1 连门都进不来：

```text
$ psql -U u1 -d mydb
FATAL:  permission denied for database "mydb"
DETAIL:  User does not have CONNECT privilege.
```

注意这里回收了两处：指定用户的权限，以及 PUBLIC 的。PUBLIC 是一个特殊角色，代表所有人，任何新建用户自动归入这个圈子；权限本质是并集，只回收 u1 自己的那份，PUBLIC 的门还开着，照样进得来。新手常卡在 schema 一层也是同理：库连上了，表也在，可 schema 没有 USAGE 权限，查询就卡在这一层，往后所有操作无从谈起。

## 二、角色与用户：CREATE USER 就是 CREATE ROLE 加 LOGIN

PG 里角色与用户没有本质区别，唯一差别是角色默认 NOLOGIN。实测最直接：

```sql
CREATE ROLE u2;   -- 默认不能登录
CREATE USER u3;   -- 等价于 CREATE ROLE u3 LOGIN
```

```text
$ psql -U u2 -d mydb
FATAL:  role "u2" is not permitted to log in
```

为什么要区分？因为权限的最佳挂载点是角色而不是用户。像班主任给班级设置课代表、体育委员、劳动委员这些头衔，再把头衔授予具体同学：权限授给角色，角色授给用户，用户就有了对应的权力；换个同学当课代表，只是重新授一次角色的事。

AWS 官方文档给的正是这套范式。先建两个组角色：

```sql
CREATE ROLE readonly  NOLOGIN;
CREATE ROLE readwrite NOLOGIN;

GRANT CONNECT ON DATABASE mydb TO readonly;
GRANT USAGE ON SCHEMA public TO readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;

GRANT USAGE, CREATE ON SCHEMA public TO readwrite;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO readwrite;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO readwrite;
```

`ON ALL TABLES IN SCHEMA` 只覆盖已存在的表，将来的表靠 ALTER DEFAULT PRIVILEGES 预埋。实测一个关键细节：默认权限是跟着「建对象的角色」走的，不写 FOR ROLE 就只对当前执行者生效：

```sql
CREATE USER app_read LOGIN PASSWORD 'secret_password';
CREATE USER app_rw   LOGIN PASSWORD 'secret_password';
GRANT readonly TO app_read;
GRANT readwrite TO app_rw;

-- 只对 postgres 今后建的表生效
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly;
-- 对 app_rw 今后建的表生效
ALTER DEFAULT PRIVILEGES FOR ROLE app_rw IN SCHEMA public GRANT SELECT ON TABLES TO readonly;
```

实测结果：app_read 能读 postgres 事先建的 base_tbl（`ON ALL TABLES` 覆盖存量）；app_rw 建的 future_tbl2，app_read 直接可读（FOR ROLE 的默认权限生效）；而没写 FOR ROLE 之前，app_rw 建的表 app_read 是读不了的。业务用户的表由业务用户自己建，这条 FOR ROLE 就是让「将来对象自动授权」真正落地的开关。新库通常还配一刀 `REVOKE ALL ON SCHEMA public FROM PUBLIC`，把默认的公共权限收干净，再按角色分发。

## 三、继承与官方默认角色

角色之间可以相互授予，继承自动向下传递：

```sql
GRANT SELECT ON base_tbl TO u1;
GRANT u1 TO u2;
GRANT u2 TO u3;
```

u3 从未直接碰过 base_tbl，但 u3 登录后直接 `SELECT id FROM base_tbl` 返回了那行数据：u3 继承 u2，u2 继承 u1，权限沿链传导。所以一个用户的实际权限是一个集合：自己被授予的、从 public 来的、从所属角色继承的，三者求并。审计权限时必须把三条来路都想到。

官方还内置了一批默认角色，按需授予即可。pg_monitor 打开后可以查询所有 pg_stat 开头的系统视图，监控账号的标配；pg_database_owner 等价于「当前库的 owner」；pg_read_all_settings 能看全部配置参数；pg_signal_backend 允许终止其他非超级用户会话。最后一个有实战价值：业务库被一条烂 SQL 卡死，运营想杀掉它却不是超级用户，把 pg_signal_backend 授给它就行。实测：

```sql
GRANT pg_signal_backend TO app_rw;
SELECT pg_cancel_backend(<u3 的 pid>);
```

授予前 app_rw 去取消 u3 的长查询，报 `ERROR: permission denied to cancel query`；授予后返回 t，查询被成功取消。顺带一个细节：超级用户的会话只有超级用户能取消，pg_signal_backend 的杀伤范围不含 superuser。PG 14 起又新增 pg_read_all_data 与 pg_write_all_data 两个角色，授予后自动获得所有表与 schema 的只读或读写权限；在这以前做一个只读用户要把 schema、表的权限逐项回收再逐项授予，相当繁琐，这两个角色把活儿一步做完。

## 四、删用户：一套组合拳

用户下线不等于一句 DROP ROLE。先看直接删会发生什么，u1 名下有表 t1、schema sch_u1 和若干授权：

```text
ERROR:  role "u1" cannot be dropped because some objects depend on it
DETAIL:  privileges for schema public
privileges for database mydb
owner of schema sch_u1
owner of table sch_u1.t1u
owner of table t1
1 object in database postgres
```

报错把依赖列得明明白白：本库的授权与对象，连其他库（postgres）里遗留的 1 个对象都点名了——对象与权限按库存储，删角色前每个库都要清。有人图省事一把 DROP OWNED BY，实测结果：t1、sch_u1 连同里面所有对象瞬间消失，一个确认都没有，比误删还隐蔽。它是清理工具，不是删除流程。

官方推荐的三步组合拳是：资产转移、清残留、再删除：

```sql
REASSIGN OWNED BY u1 TO u2;   -- u1 名下对象转给 u2
DROP OWNED BY u1;             -- 清掉残余权限（每个库各跑一次）
DROP ROLE u1;                 -- 此时才能成功
```

实测的完整过程：REASSIGN 执行后 t1 的 owner 变成 u2，数据无损；两个库里各跑一次 DROP OWNED 清掉 u1 名下残留权限；最后 DROP ROLE 一次通过，u1 从 pg_roles 消失，t1 安然存活在 u2 名下。为什么转移之后还要 DROP OWNED？因为 REASSIGN 处理不了默认权限这类边角资产，残留不清，DROP ROLE 依旧报依赖。三步走完，删用户才算干净。

## 五、权限插件

PG 原生查权限要拼装 information_schema 与各类目录视图，MySQL 的 SHOW GRANTS 舒服得多，于是社区补了几件工具。check_access 提供 permission_diffs() 与 table_permissions 等函数视图，一条 SQL 列出各用户在各对象上的授权明细；pg_permissions 主打权限对比，把设计的权限基线录入 target，定期 diff 实际权限，能抓出「只读账号居然能建表」这类权限蔓延。防破坏侧有 set_user 与 pg_restrict：它们能对指定用户禁掉 ALTER SYSTEM、COPY PROGRAM 这类高危操作，ALTER SYSTEM 直接写 postgresql.auto.conf 且优先级最高，被恶意使用会覆盖所有手工调过的参数。这几个扩展来自第三方仓库，本机 PG 未包含，文中行为口径以课程演示与官方文档为准，未实测；其余 SQL 均为实测输出。

## 小结

- 权限是层次体系：pg_hba 白名单 → LOGIN → 数据库 CONNECT → schema USAGE → 表 SELECT → 行级策略与列级授权，缺任何一层都到不了数据；
- PUBLIC 是所有人共用的特殊角色，权限按并集生效，收权要连 PUBLIC 一起收；
- CREATE USER 等价 CREATE ROLE 加 LOGIN；权限挂角色、角色授用户，readonly/readwrite 组角色配 ALTER DEFAULT PRIVILEGES（注意 FOR ROLE）才是可维护的授权姿势；
- 角色可相互授予形成继承链，用户实际权限 = 自身授权 + PUBLIC + 继承，三路求并；
- 官方默认角色按需取用：pg_monitor、pg_database_owner、pg_read_all_settings、pg_signal_backend（实测授予后可取消他人查询）、PG14 起的 pg_read_all_data 与 pg_write_all_data；
- 删用户组合拳：REASSIGN OWNED 转移资产、每个库 DROP OWNED 清残留、最后 DROP ROLE；一把 DROP OWNED BY 会无声删光对象，禁止单独使用。

权限的地基打完，下一章换赛道讲性能扩展：分区表登场，先看怎么把大表拆开。
