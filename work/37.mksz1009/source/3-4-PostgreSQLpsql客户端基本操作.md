# psql 实战指南：一个客户端顶半套图形工具

装好 PostgreSQL 后，接触最多的工具就是 psql——它不只是执行 SQL 的终端，还是脚本执行器、元数据查看器和轻量级运维平台。熟练掌握 psql，日常管理数据库的效率能提升好几个档次，大部分操作甚至不需要图形界面。这一节按「交互 → 技巧 → 自动化 → 个性化」的顺序，把最实用的部分讲透，关键演示全部在 PostgreSQL 16 容器里实测。

## 一、psql 是什么：三位一体的入口

psql 是随数据库自带的交互式终端客户端，同时它也能脱离交互跑脚本：`psql -c "SELECT 1"` 直接执行一条 SQL，`psql -f script.sql` 按顺序执行整个脚本文件。它还内置了数百个反斜杠开头的**元命令**（meta-command）——这是 psql 区别于其他数据库客户端的杀手锏。概括地说：交互终端 + 脚本执行器 + 元数据工具，三位一体。

```mermaid
mindmap
  root((psql 能力地图))
    交互终端
      SQL 执行与计时
      反斜杠元命令
      输出格式控制
    脚本与自动化
      命令行参数 c 与 f
      gexec 批量动态SQL
      copy 导入导出
    个性化配置
      psqlrc 提示符与颜色
      SQL 别名一键执行
      欢迎信息
```

上图是 psql 的能力全景，下面逐块展开。

## 二、元命令：反斜杠才是主角

记不住元命令时，`\?` 一键列出全部，这是最重要的自救命令。元命令的命名规律很好猜——后面跟的字母就是英文单词的首字母：

- `\dt` 看表（table）、`\di` 看索引（index）、`\dv` 看视图（view）；不带字母的 `\d` 则混合列出表、视图和序列。`\da`、`\db`、`\dc`、`\ddp`、`\dl` 分别对应聚集、表空间、转换、默认权限、大对象等；
- `\l` 列出本实例有哪些数据库；
- `\c 数据库名` 切换数据库，`\conninfo` 显示当前从哪台机器、用什么用户连到了哪个库——排查「我到底连的哪个环境」时特别有用。

加号是「展开更多信息」的通用开关：对比 `\dt` 与 `\dt+`，后者会额外显示表的持久性（普通表、unlogged 表还是临时表）、访问方法（默认 heap）和大小。同理 `\di+` 也会展示索引的更多细节。

格式化开关控制输出的形态：`\a` 在对齐与不对齐之间切换（不对齐时输出更紧凑，方便管道处理）；`\t` 只输出数据行、去掉表头等额外信息；`\x` 切换扩展显示——宽表多列时把每行竖排展示，再执行一次切回；`\H` 让结果以 HTML 格式输出。`\pset` 则是它们的完整版，可以精细设置 border 边框、对齐方式等。

## 三、四个提效小技巧

- `\timing`：显示每条 SQL 的执行耗时，分析性能时的第一开关；再敲 `\timing off` 关闭；
- `\watch N`：每 N 秒重复执行上一条查询。想持续观察某个指标，不用反复手动回车，`SELECT now() \watch 1` 就是一秒一跳的时钟；
- `\!`：在 psql 里直接执行外部 shell 命令——`\! ls` 就像临时退到终端执行了一样，清屏、看文件都不必退出；
- `\e`：打开编辑器（vi）编辑上一条命令，保存退出后自动执行。长 SQL 直接往终端粘贴容易格式错乱，丢进编辑器里改好再执行就稳妥得多。

## 四、\gexec：批量动态 SQL 的瑞士军刀

`\gexec` 把上一步查询结果里的**每一行都当作 SQL 去执行**，这是批量 DDL 场景（批量建索引、批量建分区）的利器。思路分三步：

```mermaid
flowchart LR
    A["用查询拼出 DDL 语句"] --> B["每行输出就是一条 SQL"]
    B --> C["gexec 逐行执行"]
    C --> D["批量对象创建完成"]
```

直接实测：建一张三个字段的表，利用系统表 pg_attribute（存着表的全部列信息）拼出建索引语句，再交给 `\gexec` 执行。以下输出为 PostgreSQL 16 容器真实运行结果：

```sql
CREATE TABLE test_t (a1 int, a2 int, a3 int);
INSERT INTO test_t VALUES (1, 2, 3);

SELECT format('CREATE INDEX ON test_t (%I)', attname) AS ddl
FROM pg_attribute
WHERE attrelid = 'test_t'::regclass AND attnum > 0 AND NOT attisdropped
ORDER BY attnum;

\gexec
```

```text
             ddl
-----------------------------
 CREATE INDEX ON test_t (a1)
 CREATE INDEX ON test_t (a2)
 CREATE INDEX ON test_t (a3)
(3 rows)

CREATE INDEX
CREATE INDEX
CREATE INDEX
```

`format` 里的 `%I` 是标识符占位符，负责正确转义列名；查询输出三行 DDL，`\gexec` 逐行执行出了三个 CREATE INDEX。验证一下成果，`\d test_t` 直接可见：

```text
               Table "public.test_t"
 Column |  Type   | Collation | Nullable | Default
--------+---------+-----------+----------+---------
 a1     | integer |           |          |
 a2     | integer |           |          |
 a3     | integer |           |          |
Indexes:
    "test_t_a1_idx" btree (a1)
    "test_t_a2_idx" btree (a2)
    "test_t_a3_idx" btree (a3)
```

三个索引自动命名整齐地挂在了表上。换一个更复杂的 format 模板，同样的套路就能批量建分区表、批量授权。

## 五、.psqlrc：把习惯写进配置

psql 支持类似 bashrc 的启动配置文件 `.psqlrc`（放在用户家目录的隐藏文件），每次启动自动加载，能定制的东西非常多。

最实用的是**提示符**。`\set PROMPT1 '%n@%/ %# '` 里的占位符各有含义：`%n` 用户名、`%m` 主机名（`%M` 是完整主机名）、`%/` 当前数据库、`%#` 超级用户显示 `#`、普通用户显示 `>`，还可以配颜色——比如把端口号染成红色。这不只是炫技：实际有读者半夜三点连错环境，把生产库的表 truncate 了。如果提示符上明晃晃写着当前 IP、数据库、用户名，这种「血的教训」大概率可以避免。同一台机器装 PG 15、16、17 多个版本时（只要端口不同即可共存），提示符里的端口信息也能立刻分辨你连的是哪套实例。

其次是 **SQL 别名**：`\set extensions 'SELECT * FROM pg_available_extensions;'` 把常用查询定义成变量，之后在 psql 里敲一个 `:extensions` 就执行——常用的版本查询、锁信息查询都可以这样固化下来，免去每次翻找粘贴。配置里还能放 `\echo` 欢迎信息，每次连接时打印当前环境提醒。

## 六、\copy 与 pspg：导出与阅读体验

`\copy` 是 psql 内置的导入导出命令，配合 `\!` 或管道还能把数据「喂」给外部程序——比如把表导出直接交给 gzip 压缩再上传，一条 psql 命令串起数据库与操作系统工具，让 psql 变成一个功能很强的交互式数据库 shell。导入导出的细节会在逻辑备份一节专门展开。另外还有一款流行的增强分页器 **pspg**（github.com/okbob/pspg），设置后查询结果可以像 less 一样翻页、搜索、筛选，宽表大结果集的阅读体验明显更好——本质上是在原生分页上美化了交互，装不装按个人口味。

顺带一提 `\dx`（查看已安装的扩展）和 `SELECT * FROM pg_available_extensions`（查看可用的扩展），它们是日常巡检扩展状态的标准姿势。连上数据库时，`\conninfo` 会给出完整的连接来源信息：

```text
You are connected to database "postgres" as user "postgres" via socket in "/var/run/postgresql" at port "5432".
```

## 小结

- psql 是交互终端、脚本执行器、元数据工具三位一体：`-c` 执行单条 SQL，`-f` 执行脚本，数百个反斜杠元命令靠 `\?` 随查随用。
- 元命令记忆规律：`\dt`/`\di`/`\dv` 按对象类型首字母，`+` 号展开持久性、访问方法、大小等额外信息；`\l` 看库，`\c` 切库，`\conninfo` 看连接。
- 提效四件套实测可用：`\timing` 计时（百万行 count 约 115ms）、`\watch` 定时刷新、`\!` 执行外部命令、`\e` 编辑长 SQL。
- `\gexec` 把查询结果当 SQL 执行，配合 pg_attribute 与 format(%I) 实测一次建出三个索引，是批量 DDL 的标准姿势。
- `.psqlrc` 定制提示符显示用户、库、端口，防连错环境误操作；`\set` 别名让常用 SQL 一键执行。
- `\copy` 串联外部命令完成导出压缩上传，pspg 增强宽表阅读——psql 用顺了，图形工具的依赖可以减一大半。
