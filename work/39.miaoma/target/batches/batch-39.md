# Batch 39 第一遍检查报告
> 审核范围：12-监控平台，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-监控平台-CLS布局偏移的会话窗口算法与归因实现.md | 3 | 0 | 1 | 需修 |
| 深入前端-监控平台-Caddy反向代理与自动HTTPS.md | 6 | 0 | 2 | 需修 |
| 深入前端-监控平台-ClickHouse表结构的排序键与写入批次.md | 4 | 0 | 1 | 需修 |
| 深入前端-监控平台-DockerCompose的服务编排与容器网络.md | 5 | 0 | 1 | 需修 |
| 深入前端-监控平台-FID的first-input语义与INP的取代关系.md | 1 | 1 | 2 | 小修 |

复现环境：`/tmp/b39`（caddy 2.8.4 由 `go install github.com/caddyserver/caddy/v2/cmd/caddy@v2.8.4` 本地编译，`/tmp/b39/bin/caddy`；web-vitals 4.2.4 经 `npm i web-vitals@4` 取得源码；本机 Docker daemon 未运行，故 Compose 类结论基于官方文档与配置语义，未起容器）。`github.com`、`hub.docker.com`、`developer.chrome.com` 在本环境不可达（curl 返回 000），相关链接未能验证，不计入缺陷。

## 逐篇明细

### 1. 深入前端-监控平台-CLS布局偏移的会话窗口算法与归因实现.md

#### [硬错] 文末残留模板评分行
- 位置：L689-L689
- 原文：> 相关度：100%。是否需要继续：否。代码是否可运行：是。
- 问题：审核模板的评分行未清理，属于交付残留，不应出现在成稿中。
- 证据/复现：`grep -n "相关度" 深入前端-监控平台-CLS布局偏移的会话窗口算法与归因实现.md` →
  `689:相关度：100%。是否需要继续：否。代码是否可运行：是。`
- 建议：整行删除；如需保留可运行性说明，改写进正文的「验证与边界」。

#### [硬错] Demo 会话编号从 2 开始，第一个会话被标成「会话 2」
- 位置：L456-L489
- 原文：> `let sessionId = 1` … `sessionId++; marks.push({ ...entry, session: '会话 ' + sessionId })`
- 问题：`else` 分支先自增再打标，首条条目本应是「会话 1」却打成「会话 2」，第二个会话打成「会话 3」。Demo 的核心卖点就是「表格展示每个条目的会话归属」，编号错位使演示结论不可信。
- 证据/复现：把 `computeCLS` 原样搬到 node 跑（`/tmp/b39/cls-demo.mjs`）：
  ```
  CLS = 0.1500
  1000 0.05 false → 会话 2
  2300 0.04 false → 会话 2
  4000 0.02 false → 会话 3
  4500 0.09 true  → 跳过
  ```
- 建议：改成 `sessionId++` 之后再打标，或初始化 `sessionId = 0` 并在新会话分支先自增；同时把注释「会话 A / 会话 B」与展示编号对齐。

#### [硬错] MDN `LayoutShift` 中文页 404
- 位置：L655-L655
- 原文：> `LayoutShift` … [MDN · LayoutShift](https://developer.mozilla.org/zh-CN/docs/Web/API/LayoutShift)
- 问题：zh-CN 版该条目不存在（返回 SPA 404 页），链接名实不符。
- 证据/复现：
  ```
  curl -s -o /dev/null -w 'zhCN=%{http_code}\n' -L .../zh-CN/docs/Web/API/LayoutShift → zhCN=404
  curl -s -o /dev/null -w 'enUS=%{http_code}\n' -L .../en-US/docs/Web/API/LayoutShift → enUS=200
  ```
- 建议：改指 `https://developer.mozilla.org/en-US/docs/Web/API/LayoutShift`，或改指 MDN 的 `LayoutShiftAttribution`/web.dev CLS 文章。

#### [严谨性] 正文保留作者内网 IP
- 位置：L562-L562
- 原文：> 在容器可写层把写死的作者内网 IP（`192.168.31.94`）临时改为 localhost 后……
- 问题：内网地址对读者无信息增量，且属于个人信息/环境细节残留；本篇主题是 CLS 算法，出现具体 IP 反而拉低严谨度。
- 证据/复现：`grep -n "192.168.31.94"` → `562:…（192.168.31.94）…`（同篇仅此一处）。
- 建议：改为「作者环境的内网地址」并保留「配置写死 IP 导致不可复现」的结论即可。

### 2. 深入前端-监控平台-Caddy反向代理与自动HTTPS.md

#### [硬错] 「素材里」「讲师」课堂残留共 12 处
- 位置：L35-L284
- 原文：> 素材里的现场更典型：讲师在 `strip` 的 `prefix` 与 `suffix` 之间反复切换……
- 问题：成稿仍以「素材/讲师」为叙述主体，属课堂现场转写残留；共 12 行命中。
- 证据/复现：`grep -nE "素材|讲师"` 命中 L35、39、85、113、115、162、174、199、214、225、245、284（12 条）。
- 建议：改为中性叙述（「一次调试现场」「常见踩坑是」），或在「问题背景」里以第一人称复述，删除「素材/讲师」指代。

#### [硬错] `localhost` 由 ZeroSSL 签发——实际由 Caddy 本地 CA 签发
- 位置：L107-L115
- 原文：> 技术上也能签发证书，因为 `localhost` 是一个合法的主机名，CA 可以通过 HTTP 或 TLS 挑战验证。素材里就演示了给 `localhost` 签发证书，证书链显示由 ZeroSSL 签发。
- 问题：公共 CA 不给 `localhost` 签发（官方明确 public 证书要求「不是 localhost」）；Caddy 对 localhost/内网地址走自建本地 CA（`pki/authorities/local`）。结论错，且「ZeroSSL 签发 localhost」在现实中不可能出现。
- 证据/复现：官方自动 HTTPS 文档原文：「hostnames qualify for publicly-trusted certificates if they: are not localhost (including `.localhost`, `.local`, `.internal`…)」；实测：
  ```
  # Caddyfile: localhost:18443 { respond "ok" }
  https=200
  data/caddy/pki/authorities/local/root.crt
  data/caddy/pki/authorities/local/intermediate.crt
  {"logger":"pki.ca.local","msg":"root certificate trust store installation disabled…"}
  ```
- 建议：改成「`localhost` 走 Caddy 内置本地 CA（Caddy Local Authority，Smallstep），浏览器不信任该根证书会告警」，并说明真正会触发公共 CA 限流的是真实域名。

#### [硬错] 「`handle` 按书写顺序匹配、静态资源写前面会先吃掉 `/api`」——matcher 无关的顺序结论错
- 位置：L63-L85
- 原文：> `handle` 块按书写顺序匹配，先匹配到的先执行 …… 如果静态资源写在前面，`/api/count` 会被它先接住，然后去 `/app/api/count` 找文件，找不到就 404。
- 问题：Caddy 会对同名指令按 matcher 排序，「无 matcher 的指令排在最后」，无 matcher 的 `handle` 是兜底路由，与书写顺序无关。文中 L51-L63 那个「能用的 Caddyfile」正是 `handle` 写在前面，却依然工作——自相矛盾。
- 证据/复现：`caddy adapt` 该 Caddyfile 后 srv0.routes 顺序为
  ```
  match= []                handlers= ['vars', 'encode']
  match= [{'path': ['/api/*']}] handlers= ['subroute']
  match= []                handlers= ['subroute']      # 无 matcher 的 handle 被排到最后
  ```
  实测 `curl http://127.0.0.1:18080/api/count` → 后端日志 `BACKEND GOT GET /count`，`[http 200]`。
  官方文档：「A directive with no matcher (i.e. matching all requests) is sorted last.」「A handle with no matcher acts like a fallback route.」
- 建议：改为「同名 `handle` 按 matcher 具体度排序，无 matcher 的 `handle` 永远排在最后做兜底；真正会抢走 `/api` 的是把 `file_server` 或带 `/`-匹配的块写在 `handle` 之外」；并删掉「书写顺序决定一切」的说法。

#### [硬错] `rewrite * /api{uri}` 会把前缀翻倍成 `/api/api/count`
- 位置：L188-L197（同类 L415-L417）
- 原文：> `handle /api/*` + `rewrite * /api{uri}` …… 选哪个取决于后端路由怎么定义。后端是 `/api/count`，用 `handle`
- 问题：`{uri}` 已含原始路径 `/api/count`，前面再拼 `/api` 得到 `/api/api/count`。该配置不是「保留前缀」，而是「加一层前缀」，后端必 404。L417 的 `rewrite * /internal{uri}` 同理，得到 `/internal/api/count` 而非 `/internal/count`。
- 证据/复现：以该配置起 caddy，`curl http://127.0.0.1:18082/api/count`：
  ```
  ok /api/api/count [http 200]
  BACKEND GOT GET /api/api/count
  ```
- 建议：后端带 `/api` 时直接 `handle /api/* { reverse_proxy … }`（不改写）；确需换前缀用 `handle /api/* { uri strip_prefix /api; rewrite * /internal{uri} }` 或 `handle_path` 后按剩余路径拼接。

#### [硬错] `tls off` 在 Caddy 2 中不存在，配置直接加载失败
- 位置：L292-L292（同类：L115、L349、L369）
- 原文：> `tls off` | 关闭自动 HTTPS | 本地调试用，端口场景 —— 本地没有域名时……并在块内加 `tls off`
- 问题：`tls` 指令只接受 `internal` / 邮箱 / 证书私钥 / 配置块，没有 `off`；关闭自动 HTTPS 的做法是站点地址前缀 `http://` 或全局 `auto_https off`。文中把不存在的键当成「正确姿势」推荐了 4 次。
- 证据/复现：
  ```
  caddy adapt --config Caddyfile.tls …
  Error: parsing caddyfile tokens for 'tls': single argument must either be 'internal' or an email address, at Caddyfile.tls:2
  # 改用全局 auto_https off → adapt exit=0
  ```
- 建议：全部替换为 `http://localhost:5573 { … }` 或全局块 `{ auto_https off }`，并同步 L115/L349/L351/L369 的验证步骤。

#### [硬错] `{path}` 被说成「文件系统路径」
- 位置：L447-L447
- 原文：> `{path}` 是文件系统路径，`{uri}` 是请求 URI，静态文件匹配用 `{path}`
- 问题：`{path}` = `{http.request.uri.path}`，是请求路径（不含 query），与文件系统无关；它之所以能用于 `try_files`，是因为 `root` 把请求路径映射到磁盘。
- 证据/复现：`respond "{path} | {uri}"` + `curl /a/b?x=1` → `/a/b | /a/b?x=1`；官方占位符表 `{path}` `{http.request.uri.path}`。
- 建议：改为「`{path}` 是请求路径（不含 query），`{uri}` 是请求路径加 query；两者都不是文件系统路径，磁盘位置由 `root` 决定」。

#### [严谨性] 「`rewrite * pass` 少斜线会 404」——实测是 400
- 位置：L214-L214
- 原文：> 如果写成 `rewrite * pass`（少了斜线），Caddy 会把它当成相对路径，拼出来的地址不对，表现还是 404。
- 问题：`rewrite` 的目标必须是绝对 URI，写相对路径时请求直接被判坏请求，返回 400，不是 404；把两种症状混为一谈会误导排查方向。
- 证据/复现：`rewrite * pass` 起服务后 `curl http://127.0.0.1:18083/api/count` → `[http 400]`，后端日志无任何请求。
- 建议：改为「目标是相对路径时请求被判 400（非法 URI），不是 404」。

#### [严谨性] 「只暴露 443 会签发失败」表述过强
- 位置：L237-L237（另见 L394）
- 原文：> 只暴露 443 会导致 HTTP 挑战失败，只暴露 80 会导致 HTTPS 访问不了。
- 问题：Caddy 默认同时启用 HTTP-01 与 TLS-ALPN-01，后者走 443；只开放 443 时通常仍能签发（本文 L235 自己也列了 TLS-ALPN-01）。「两者都必须暴露」是运维建议，不是签发硬前提。
- 证据/复现：官方 ACME challenges 段落：「The first two challenge types are enabled by default.」
- 建议：改为「HTTP-01 需要 80、TLS-ALPN-01 只需要 443；实际部署建议两者都放行，但只开 443 并非必然签发失败」。

### 3. 深入前端-监控平台-ClickHouse表结构的排序键与写入批次.md

#### [硬错] 断言 `ORDER BY tuple()` 不是合法写法，且同篇自我否定
- 位置：L97-L97（另见 L484）
- 原文：> 实际上 `ORDER BY tuple()` 与省略 `ORDER BY` 都不是合法写法（MergeTree 必须指定 `ORDER BY` 或 `PRIMARY KEY`）。它唯一的用途是「我知道不该这样，但先让它建起来」。
- 问题：前半句错（`tuple()` 是官方推荐的「无排序键」写法，同篇 L93、L207、L388 都在用），后半句「唯一用途是先让它建起来」属臆测；且 L484 追问里明确写「它是合法写法」，同篇互冲。
- 证据/复现：官方 MergeTree 文档：「If no sorting is required, you can use syntax `ORDER BY tuple()`.」「You can create a table without a primary key using the `ORDER BY tuple()` syntax.」文档示例本身即 `ORDER BY tuple()`。
- 建议：整段改写为「`ORDER BY tuple()` 是合法写法，表示空排序键、无主键；省略 `ORDER BY` 才不合法（MergeTree 必须写 `ORDER BY`）」，并删掉「唯一用途是让它建起来」。

#### [硬错] `parts_to_throw_insert` 默认值写成「100 到 300」的区间
- 位置：L248-L248（另见 L549）
- 原文：> 单表活跃 part 数超过 100 到 300（取决于 `parts_to_throw_insert`）就会拒绝写入 …… 默认 `parts_to_throw_insert` 在 100 到 300 之间
- 问题：默认值是单一数值，不存在「100 到 300 之间」这种默认；当前官方文档 `parts_to_throw_insert` 默认 3000、`parts_to_delay_insert` 默认 1000（旧版本为 300 / 150）。文中把「延迟插入」与「拒绝写入」两个阈值混成一个模糊区间。
- 证据/复现：merge-tree-settings 页面内嵌 settings 索引：
  ```
  {"name":"parts_to_delay_insert","default":"1000"},
  {"name":"parts_to_throw_insert","default":"3000"}
  ```
- 建议：写成「旧版本默认 `parts_to_delay_insert=150`、`parts_to_throw_insert=300`，新版本为 1000/3000；超过 throw 阈值报 `Too many parts`，超过 delay 阈值开始人为降速」，并注明版本。

#### [硬错] `MATERIALIZED` 列与排序键的结论在同句内互斥
- 位置：L446-L446
- 原文：> 但它不能被排序键使用（排序键必须在 `ORDER BY` 里声明，且 `MATERIALIZED` 列可以进排序键，只是需要重建表）
- 问题：括号内外结论相反（「不能」vs「可以」），读者无法据此决策；「排序键必须在 ORDER BY 里声明」也是同义反复，不构成限制说明。
- 证据/复现：原文自带矛盾，`grep -n "不能被排序键使用"` → L446 一条，同句后半即自我否定。
- 建议：二选一定稿。若想表达「已建表再加 MATERIALIZED 列无法直接进已有排序键，要重建表」，就只写这一点，删掉「不能被排序键使用」与括号里「可以进排序键」的并置。

#### [硬错] Demo 声称第一个 `EXPLAIN` 的 Selected/Granules 会明显小于 1，示例数据下必然为 1
- 位置：L414-L433
- 原文：> 第一个 `EXPLAIN` 会显示 `Granules` 与 `Selected` 的比例明显小于 1（用了主键索引），第二个会显示全量扫描。
- 问题：示例写入的 10 万行 `app_id` 全为 `'app-1'`、`created_at` 全取默认 `now64(3)` 落在同一分区；查询 `app_id='app-1' AND created_at >= now()-1 DAY` 命中全部行，所有 granule 都被 Selected，比值必然为 1，与「明显小于 1」相反。
- 证据/复现（按示例数据算式，本机无 ClickHouse 可跑）：
  ```
  行数 100000 ÷ index_granularity 8192 = 12.21 → 13 个 granule
  INSERT 中 app_id 常量 'app-1'（L414-416）→ 条件命中 100000/100000 行
  Selected = 13，Granules = 13，13/13 = 1（不是 <1）
  ```
- 建议：示例里插入多个 `app_id`（如 `concat('app-', toString(number % 10))`）并让 `created_at` 分散，或把查询条件换成能裁剪的 `app_id='app-1'` 之外的选择性条件，才能演示出比值 < 1。

#### [严谨性] 声称「品牌前缀与明文凭据已改写」，但密码仍是 `heyiclickhouse`
- 位置：L357-L362（另见 L573）
- 原文：> 密码明文写在源码里 …… `password: 'heyiclickhouse'`；验证与边界又写「原文含品牌前缀与明文凭据，文中已改写」
- 问题：`heyi` 前缀仍在示例凭据里，与「已改写」的自我声明不一致；也仍然示范了把明文密码写进代码。
- 证据/复现：`grep -n "heyiclickhouse"` → L361 一处；同篇 L573 声明「文中已改写」。
- 建议：换成 `password: process.env.CLICKHOUSE_PASSWORD` 之类的占位，与 L365 的「应走 ConfigModule」结论保持一致。

### 4. 深入前端-监控平台-DockerCompose的服务编排与容器网络.md

#### [硬错] 「素材里」课堂残留 9 处
- 位置：L43-L474
- 原文：> 素材里的现场是：ClickHouse 默认 `8123`，本机已经有服务占用……
- 问题：成稿仍以「素材」为叙述来源，属转写残留；共 9 行命中。
- 证据/复现：`grep -n "素材"` 命中 L43、113、122、210、232、254、258、308、474（9 条）。
- 建议：改为直接陈述现场与结论（如「一次启动时 ClickHouse 的 8123 已被占用，报 `port is already allocated`」），删除来源指代。

#### [硬错] 「六个容器」与拓扑表 7 行对不上
- 位置：L25-L25（表 L47-L55，另见 L515）
- 原文：> 一条命令拉起六个容器 …… 把六个容器的启动顺序、端口、网络、数据落点固化
- 问题：拓扑表列了 7 个容器：pg、redis、kafka、clickhouse、dsn-server、monitor-server、monitor-web。4 + 2 + 1 = 7，标题与总结的「六个」与表不符；且 L258 又说这套编排「没有用 `depends_on`」，与「固化启动顺序」再冲一次。
- 证据/复现：表行数 `grep -c "^| \`monitor-\|^| \`dsn-server"` = 7；算式 4 中间件 + 2 自建服务 + 1 前端 = 7。
- 建议：统一为「七个容器」，或把 `monitor-web` 从拓扑表移出（文中 L57 已说明前端通常不放在同一份编排里），并把「启动顺序」改为「依赖关系」。

#### [硬错] `POSTGRESQL_ALLOW_EMPTY_PASSWORD` 不是 Bitnami 支持的变量名
- 位置：L163-L169
- 原文：> `- POSTGRESQL_ALLOW_EMPTY_PASSWORD=yes`
- 问题：Bitnami PostgreSQL 的空密码开关是通用变量 `ALLOW_EMPTY_PASSWORD`（无 `POSTGRESQL_` 前缀），带前缀的写法不被识别，等于没设；镜像会因缺 `POSTGRESQL_PASSWORD` 直接启动失败。同篇 Demo L355 用的又是 `POSTGRESQL_PASSWORD`，前后不一致。
- 证据/复现：Bitnami `bitnami/postgresql` README 变量表：
  ```
  ALLOW_EMPTY_PASSWORD   Allow password-less access        no
  POSTGRESQL_USERNAME    PostgreSQL default username       postgres
  POSTGRESQL_PASSWORD    Password for the created user     nil
  （文档中不存在 POSTGRESQL_ALLOW_EMPTY_PASSWORD，也无别名）
  ```
- 建议：改为 `ALLOW_EMPTY_PASSWORD=yes`，并在 L160 的「前缀统一」说法里补一句「通用开关类变量不带服务前缀」。

#### [硬错] 说「Redis 要关保护模式」，示例里没有任何对应的变量
- 位置：L184-L190
- 原文：> Redis 需要显式关掉保护模式，否则只允许本机连接：`ALLOW_EMPTY_PASSWORD=yes` / `REDIS_DISABLE_COMMANDS=FLUSHDB,FLUSHALL`
- 问题：给出的两个变量一个管空密码、一个管禁命令，都不涉及 protected-mode；正文承诺的「显式关掉」在示例中不存在，读者照抄仍会只允许本机连接。
- 证据/复现：示例全文 2 个变量（L188-L189），无 `protected-mode` / `REDIS_PROTECTED_MODE` 之类；且 L192 只解释了 `REDIS_DISABLE_COMMANDS`。
- 建议：删掉这句话，或改成可执行做法（挂自定义 `redis.conf` 写 `protected-mode no`；或说明「Bitnami 镜像在设置建议时默认已放宽，仍需容器内 `redis-cli CONFIG SET protected-mode no` 验证」）。

#### [硬错] Kafka 双监听声称宿主可连 `localhost:9094`，但从未发布 9094 端口
- 位置：L246-L254（另见 L405）
- 原文：> 宿主上的调试工具连 `localhost:9094`，两边都能通
- 问题：容器端口不 `ports:` 发布，宿主就不可达；文中给的 Kafka 片段只有 environment，全文（含 L335-L347 编排与 L347 的 ports 列表）都没有 `9094:9094`，该「两边都能通」的结论不成立。
- 证据/复现：`grep -n "9094"` → 仅 L248、L249、L254、L405 四处，全部是监听器/文案，无端口映射；编排片段里 Kafka 相关 `ports` 一项都没有。
- 建议：在 Kafka 服务补 `ports: - '9094:9094'`，并在 9092 与 9094 的用途说明里点明「EXTERNAL 监听器必须发布到宿主」。

#### [严谨性] 「`depends_on` 只能保证容器先启动」已不适用于 Compose v2
- 位置：L256-L260（另见 L519）
- 原文：> `depends_on` 只能保证"容器先启动"，不能保证"服务已就绪" …… 用 `healthcheck` 代替 `depends_on`
- 问题：Compose v2 支持 `depends_on: {db: {condition: service_healthy}}`，它正是靠 healthcheck 门控就绪；「代替」的表述会让读者放弃现成机制。只有 v1 时代的短语法才是「仅等启动」。
- 证据/复现：官方 compose 文件规范示例：
  ```
  services: app: depends_on: db: condition: service_healthy
  ```
- 建议：改为「`depends_on` 默认（短语法）只等启动；要用 `condition: service_healthy` 才能等到就绪——本项目故意不用，是为了让服务在宿主上 `pnpm dev` 跑，不依赖编排」。

### 5. 深入前端-监控平台-FID的first-input语义与INP的取代关系.md

#### [硬错] 验证步骤「把 `report(true)` 改成 `report()`」得不到文中说的现象
- 位置：L371-L382（验证点 L410-L410）
- 原文：> 把 `report(true)` 改成 `report()`，在延迟恰好为 0 的环境里能看到不上报。
- 问题：Demo 的 `report` 里第二行就是 `if (!force) return;`，改成 `report()` 后任何延迟都不会上报，与「延迟恰好为 0」无关；真正被 delta 判断挡掉 0 值的场景需要保留 force、只去掉「必须 force」这个自设门槛。该验证点跑不出宣称的现象。
- 证据/复现：Demo 原文 L372-L374：
  ```
  const report = force => {
    if (metric.value < 0) return;
    if (!force) return;      // 任何非 force 调用直接返回
  ```
  真实 `bindReporter` 是 `if (forceReport || reportAllChanges)` + `if (delta || prevValue === undefined)`，首报 0 值会因 `prevValue === undefined` 被送出。
- 建议：Demo 改为照 `bindReporter` 实现（`force || reportAllChanges` 后再判 delta），验证点改成「把 `report(true)` 换成 `report()` 并关掉 `reportAllChanges`」，或干脆删掉这一个「动手点」。

#### [存疑] 引用的行号（`onFID.ts` 第 52 行、`onINP` 第 40 行）与官方 4.x 对不上
- 位置：L73-L73（另见 L248）
- 原文：> 值的计算在 `onFID.ts` 第 52 行 …… `onINP` 的第 40 行有一道入口门控
- 问题：官方 web-vitals 4.2.4 中该式在 `onFID.ts:63`、门控在 `onINP.ts:70-72`；若项目 fork 的是 3.x 则行号可能正好是 52/40。无法排除「引用的是项目自有副本」，故不能定性为错。
- 证据/复现：
  ```
  /tmp/b39/node_modules/web-vitals/src/onFID.ts:63:  metric.value = entry.processingStart - entry.startTime;
  /tmp/b39/node_modules/web-vitals/src/onINP.ts:72: 'interactionId' in PerformanceEventTiming.prototype
  ```
- 缺什么证据才能定性：需要 `monitor-platform` 仓库里 `browser-utils/src/metrics/onFID.ts` 与 `onINP.ts` 的实际内容与行号（`wc -l` + `grep -n`）。若与 4.x 相同，则两条行号均为误引，应降级为硬错。

#### [严谨性] 没写官方时间线，且「与 2023 年之前的定义一致」说法不准
- 位置：L541-L541（另见 L242）
- 原文：> 用这套 SDK 采集出来的 FID 与 2023 年之前的定义一致，可以跨年份对比 …… 新版本的 Chrome 已经不再把 FID 作为 Core Web Vital
- 问题：本篇主题就是「FID 被 INP 取代」，但全文没有 INP 进入 CWV 与 FID 退出的具体日期；「2023 年之前」这个分界也不成立——FID 定义到支持结束都没变，变化的是它是否属于 CWV。
- 证据/复现：web.dev FID 页原文：「Warning: First Input Delay (FID) is no longer a Core Web Vital, and has been replaced by the Interaction to Next Paint (INP) metric. As a consequence, support for FID ended on September 9, 2024.」；同页 `web.dev/blog/inp-cwv-launch` 为 INP 成为 CWV 的公告（2024-03）。
- 建议：在「问题背景」补一句「INP 于 2024 年 3 月成为 CWV 取代 FID，FID 支持于 2024-09-09 结束」；L541 改为「定义未变，可跨年份纵向比较，但 2024-09-09 之后它不再参与 CWV 评级」。

#### [严谨性] 「`entry.startTime < firstHiddenTime` 只接受可见期间的输入」表述不准
- 位置：L118-L124
- 原文：> 这个判断的含义是：只接受页面可见期间产生的输入。
- 问题：过滤条件是「早于首次隐藏时刻」，一旦页面隐藏过，之后再回到前台产生的输入也会被拒；「可见期间」会让读者以为「回到前台点击会算」。
- 证据/复现：源码 `if (entry.startTime < visibilityWatcher.firstHiddenTime)`（`onFID.ts:62`），`firstHiddenTime` 只在首次 hidden 时赋值一次，之后不再刷新。
- 建议：改为「只接受首次进入隐藏状态之前产生的输入；隐藏—可见—再点击的这一下也不会被计入」。
