#!/usr/bin/env python3
"""v2.0 考点清单：每模块的子专题、题量下限、必须出现的考察点（关键词，顿号分隔）。scripts/coverage.py 用它核对覆盖。
格式：模块|子专题名|题量下限|考点关键词"""

import glob
import os

RAW = """
A01|Node.js 定位与架构|20|单线程、浏览器、Bun、Deno、V8、libuv、llhttp、非阻塞
A01|事件循环六阶段|20|timers、pending、poll、check、close、微任务
A01|微任务与 nextTick|20|nextTick、微任务、饿死、queueMicrotask、浏览器
A01|定时器家族|20|setImmediate、setInterval、setTimeout、unref、漂移、ref
A01|libuv 线程池|20|UV_THREADPOOL_SIZE、线程池、crypto、dns、fs
A01|模块加载深入|15|require、缓存、循环依赖、ESM、TDZ、双包
A01|V8 内存与 GC|15|堆、RSS、heapUsed、Buffer、GC、外部内存
A02|作用域与闭包|20|词法作用域、闭包、内存、循环变量、IIFE
A02|原型与继承|20|原型链、class、寄生组合、原型污染、new
A02|this 与执行上下文|20|绑定优先级、箭头函数、call、apply、bind
A02|Promise 与 A+ 规范|20|状态机、then、值穿透、手写、allSettled、race、any
A02|async/await 本质|20|生成器、微任务、错误捕获、并发、串行
A02|并发控制|20|并发池、限流、信号量、p-limit、重试
A02|错误处理|20|unhandledRejection、uncaughtException、AsyncLocalStorage、错误分类、try
A02|迭代器与生成器|20|异步迭代器、for await、背压、AsyncIterator、SSE、yield
A03|包管理与依赖|20|pnpm、幽灵依赖、lockfile、peerDependencies、overrides、yarn、安全
A03|构建与转译|20|esbuild、swc、tree-shaking、sourcemap、tsup、产物
A03|ESM/CJS 深入|20|exports、条件导出、import、require、双格式、双包
A03|工程化实践|20|monorepo、workspace、turbo、缓存、CI、测试
A03|代码质量|20|ESLint、提交规范、CI、审计、TypeScript
A03|Node 模块系统|15|require、解析、缓存、循环依赖、模块对象
A04|fs 与文件 IO|20|同步、异步、文件描述符、大文件、原子写、watch
A04|Buffer 与二进制|20|内存池、allocUnsafe、编码、零拷贝、字节序、subarray
A04|Stream 四类型|20|Readable、Writable、Duplex、Transform、流动模式、objectMode、highWaterMark
A04|背压与 pipeline|20|背压、drain、pipeline、pipe、错误传播、内存
A04|net / dgram / dns|20|TCP、粘包、DNS、UDP、dgram、缓存
A04|child_process|20|spawn、exec、fork、IPC、命令注入、僵尸、超时
A04|worker_threads / cluster|20|线程、进程、SharedArrayBuffer、Atomics、负载均衡、端口
A05|HTTP/1.1|25|keep-alive、管线化、队头阻塞、chunked、100-continue、报文、Connection
A05|HTTP/2 与 HTTP/3|20|多路复用、HPACK、服务端推送、QUIC、0-RTT、http2、队头阻塞
A05|HTTPS 与 TLS|20|握手、证书链、SNI、会话复用、mTLS、热更新、tls
A05|缓存与代理|25|强缓存、协商缓存、ETag、CDN、回源、Vary、X-Forwarded、代理
A05|WebSocket / SSE / 长轮询|20|握手、升级、心跳、重连、可靠投递、Last-Event-ID、长轮询
A05|TCP 与传输层|20|三次握手、四次挥手、TIME_WAIT、Nagle、滑动窗口、连接池、粘包
A05|跨域与安全头|10|CORS、预检、凭据、CORP、COEP、CSP、SameSite
A06|Express|20|中间件、路由、错误中间件、next、app.use、Router
A06|Koa|20|洋葱模型、ctx、compose、错误冒泡、中间件
A06|NestJS|25|DI、装饰器、元数据、作用域、拦截器、守卫、管道、Provider
A06|Fastify 与性能取向|10|schema、序列化、插件、封装、性能
A06|鉴权体系|25|Session、JWT、刷新、吊销、OAuth2、RBAC、ABAC、CSRF
A06|架构分层|25|三层、六边形、整洁架构、DDD、聚合、BFF、网关、微服务
A06|RPC 与 GraphQL|15|gRPC、protobuf、GraphQL、N+1、DataLoader、限流
A07|MySQL 索引|25|B+ 树、最左前缀、覆盖索引、索引失效、执行计划、回表
A07|事务与锁|25|ACID、隔离级别、幻读、MVCC、间隙锁、死锁、长事务
A07|Node 访问 MySQL|20|连接池、事务、ORM、N+1、批量插入、SQL 注入
A07|Redis 数据结构与用法|30|string、hash、list、set、zset、过期、淘汰、大 key、Pipeline、Lua、持久化、主从、哨兵、集群
A07|缓存三大问题|25|穿透、击穿、雪崩、一致性、双写、延迟双删、布隆
A07|分布式锁与限流|15|SETNX、Redlock、看门狗、续期、令牌桶、漏桶、滑动窗口
A07|消息队列|20|Kafka、RocketMQ、RabbitMQ、顺序、事务消息、幂等、积压、重复消费、死信
A07|分库分表与其他存储|10|分片键、跨分片、MongoDB、Elasticsearch
A08|性能度量|15|QPS、P99、perf_hooks、压测、瓶颈、延迟
A08|CPU 与火焰图|20|cpu-prof、0x、火焰图、热点、同步阻塞、JSON、事件循环延迟
A08|内存与 GC|25|堆快照、内存泄漏、GC、Buffer、external、weakMap、调参
A08|启动与冷启动|10|模块加载、依赖裁剪、V8 快照、冷启动、Serverless、懒加载
A08|缓存与并发优化|20|多级缓存、本地缓存、失效、连接池、批量合并、异步化、请求合并
A08|可观测性体系|30|日志、采样、指标、RED、USE、链路追踪、OpenTelemetry、SLI、SLO、告警、trace
A09|异常兜底|15|uncaughtException、unhandledRejection、domain、守护、重启、退出码
A09|优雅停机与发布|15|SIGTERM、摘流、排空、滚动发布、灰度、回滚、健康检查
A09|容错模式|25|超时、重试、退避、熔断、降级、隔离舱、雪崩、重试放大、舱壁
A09|Web 安全|35|SQL 注入、XSS、CSRF、SSRF、原型链污染、命令注入、越权、点击劫持、路径穿越、文件上传、反序列化、JWT、限流、CSP
A09|供应链与密钥|15|依赖投毒、lockfile、integrity、SBOM、密钥、轮换、typosquatting
A09|数据一致性|15|幂等、去重表、对账、补偿、最终一致性、事务消息、Outbox
A10|进程管理|15|PM2、cluster、systemd、信号、日志、端口、守护
A10|容器化|20|多阶段、镜像瘦身、非 root、健康检查、时区、信号、PID 1、dumb-init、alpine、distroless
A10|Kubernetes|25|探针、liveness、readiness、startup、requests、limits、OOMKilled、HPA、滚动更新、Service、Ingress、ConfigMap
A10|CI/CD|15|流水线、制品、版本、灰度、回滚、环境一致性、缓存、语义化版本、蓝绿
A10|网关与接入层|15|Nginx、反向代理、负载均衡、超时、限流、ip_hash、一致性哈希、四层、七层
A10|Linux 与 OS 基础|15|进程、线程、协程、IO 多路复用、epoll、select、虚拟内存、页缓存、用户态、内核态、零拷贝、top、strace、文件描述符、信号量、上下文切换
A11|框架源码|25|Express、路由树、Koa、compose、Nest、容器、依赖解析、源码
A11|Node 内核|20|启动、binding、事件循环、AsyncHooks、C++、JS 层、libuv
A11|AsyncLocalStorage|15|AsyncLocalStorage、上下文、透传、日志、链路、性能、async_hooks
A11|V8 相关|20|隐藏类、内联缓存、去优化、JIT、分层、Maglev、TurboFan、写法
A12|高并发系统设计|20|秒杀、削峰、读写分离、容量、压测、限流、缓存、队列
A12|技术选型与取舍|20|Node、Go、Java、边界、CPU 密集、IO 密集、选型、Bun、Deno
A12|团队与工程治理|20|规范、复盘、技术债、跨团队、Code Review、文档、指标、推动
A14|Promise 系列手写|15|Promise、all、race、allSettled、any、retry、并发池、超时、取消、串行
A14|函数技能手写|15|防抖、节流、柯里化、bind、call、apply、new、instanceof、浅拷贝
A14|数据结构手写|15|深拷贝、发布订阅、LRU、EventEmitter、数组扁平化、去重、树遍历、双向绑定
A14|并发与流程控制手写|15|并发池、限制、调度器、瀑布、队列、异步、semaphore、重试、缓存
B02|执行顺序预测|50|nextTick、Promise、setTimeout、setImmediate、queueMicrotask、await、I/O、顺序
B02|Promise 状态与链|40|pending、fulfilled、rejected、then、catch、finally、穿透、thenable、resolve
B02|async-await 陷阱|40|await、async、forEach、for、串行、并行、try、catch、返回值、错误
B02|定时器|30|setTimeout、setInterval、setImmediate、clearTimeout、unref、延迟、漂移、0ms
B03|Buffer|40|Buffer.from、alloc、allocUnsafe、byteLength、toString、编码、slice、subarray、concat、填充、越界、UTF-8
B03|Stream|50|Readable、Writable、Transform、pipe、pipeline、drain、highWaterMark、objectMode、错误、end、finish
B03|fs|40|readFile、writeFile、createReadStream、stat、watch、promises、权限、flags、目录、符号链接、追加
B03|path·os·util|30|path.join、resolve、extname、os.cpus、totalmem、promisify、inherits、TextDecoder、mkdir、normalize
B03|process 与 env|40|process.argv、process.env、exit、cwd、nextTick、stdout、stdin、pid、platform、exitCode、hrtime
B04|require 解析|30|require、解析顺序、node_modules、优先级、缓存、exports、main、扩展名、循环
B04|ESM 语义|30|import、export、default、提升、TDZ、顶层 await、import()、动态导入、JSON、Live、只读
B04|package.json|30|type、main、exports、bin、engines、scripts、dependencies、peerDependencies、lockfile
B04|构建与 TS|40|tsconfig、strict、interface、type、泛型、infer、Partial、Pick、收窄、esbuild、tree-shaking、sourcemap、enum、keyof、类型守卫
B05|状态码与头|40|200、301、302、304、400、401、403、404、429、500、502、504、Content-Type、Cookie、Set-Cookie、chunked、HEAD、幂等
B05|缓存|30|Cache-Control、Expires、ETag、Last-Modified、If-None-Match、no-cache、no-store、max-age、协商、强缓存
B05|HTTPS 与 TCP|35|TLS、证书、握手、SNI、三次握手、四次挥手、TIME_WAIT、HTTP/2、QUIC、keep-alive、对称、非对称、端口
B05|WebSocket 与跨域|55|WebSocket、101、Upgrade、心跳、SSE、CORS、预检、OPTIONS、Access-Control、Cookie、同源、token、XSS、CSRF、长轮询、EventSource
B06|SQL 与索引|60|SELECT、JOIN、GROUP BY、索引、最左前缀、覆盖、EXPLAIN、B+ 树、慢查询、UNIQUE、聚合、子查询、LIMIT、回表
B06|事务与锁|40|ACID、隔离级别、MVCC、幻读、脏读、不可重复读、间隙锁、死锁、行锁、REPEATABLE、提交、回滚
B06|Redis|60|string、hash、list、set、zset、EXPIRE、TTL、淘汰、LRU、LFU、RDB、AOF、主从、哨兵、集群、Pipeline、Lua、分布式锁、穿透、雪崩、击穿、大 key、热 key、INCR、SETNX
B07|Express·Koa|40|中间件、next、路由、app.use、洋葱、ctx、错误处理、Router、body-parser、静态、async
B07|NestJS|40|装饰器、@Injectable、Module、Controller、Provider、依赖注入、Guard、Interceptor、Pipe、Filter、作用域、生命周期
B07|中间件与鉴权|40|JWT、Session、Cookie、passport、OAuth、RBAC、bcrypt、刷新、CORS、限流、helmet
B08|输出预测|40|输出、console.log、顺序、变量提升、this、闭包、类型转换
B08|内存与闭包缺陷|40|内存泄漏、闭包、引用、Map、全局、事件监听、缓存、泄漏
B08|异步错误吞掉|40|try、catch、await、forEach、Promise、unhandledRejection、错误、吞掉、then
B08|安全漏洞代码|40|注入、XSS、eval、路径穿越、命令、SQL、原型、越权、漏洞、CSRF
B09|攻击面|50|SQL 注入、XSS、CSRF、SSRF、命令注入、原型链污染、越权、DDoS、中间人、点击劫持、路径穿越、JWT、攻击、漏洞、文件上传
B09|性能反模式|50|同步、readFileSync、阻塞、事件循环、内存、N+1、JSON、循环、缓存、连接池、性能、反模式、拷贝、正则
B10|数组字符串|30|数组、字符串、双指针、滑动窗口、回文、排序、去重、时间复杂度
B10|链表树|30|链表、反转、树、遍历、二叉树、递归、深度、环、层序
B10|哈希与堆|30|哈希、Map、Set、堆、TopK、优先队列、两数之和、计数
B10|动态规划入门|30|动态规划、爬楼梯、背包、斐波那契、最长、子序列、状态、转移、贪心
"""

CHECKLIST = {}
LINES = RAW.strip().splitlines()
# v2.1 补充清单：同目录下的 syllabus-*.txt，格式与 RAW 一致
for _fp in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'syllabus-*.txt'))):
    LINES += [_l for _l in open(_fp, encoding='utf-8').read().splitlines() if _l.strip() and not _l.startswith('#')]

for line in LINES:
    mod, name, quota, keys = line.split('|')
    CHECKLIST.setdefault(mod, []).append((name, int(quota), [k for k in keys.split('、') if k]))
