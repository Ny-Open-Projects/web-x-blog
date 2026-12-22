---
title: "[Q6202] Django system check：--deploy 门禁比人工清单可靠"
date: 2026-11-24
categories: [PythonWeb后端]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6202 · Django system check：--deploy 门禁比人工清单可靠

> 难度：★★★★☆（P6） | 标签：Django、system check、check --deploy、CI 门禁、ERROR/WARNING、fail-level

**问**：上线前靠运维在群里发 checklist 逐条核对，人一忙就漏。Django 的 system check 框架是什么？`manage.py check --deploy` 与普通启动时自动跑的 check 有什么区别？自定义检查怎么注册？ERROR 和 WARNING 的分级怎么接进 CI 让「漏配」变成硬失败？

**答**：
结论：system check 是 Django 内置的**配置审计框架**：启动时自动跑一遍注册检查（`ALLOWED_HOSTS` 拼写、字段引用错误、URL 配置冲突等在启动期直接报错），而 `manage.py check --deploy` 会额外激活一批**部署专属检查**（DEBUG 是否关闭、SECRET_KEY 是否为默认值、CONN_MAX_AGE、SECURE_SSL_REDIRECT、静态文件配置等），这些检查在开发环境故意不跑，否则本地根本起不来。检查通过 `@register` 注册进框架，可声明标签和 `deploy=True`（仅部署模式执行），没有 severity 参数：级别由检查函数返回的对象类型决定（Error/Warning/Info）；`--fail-level` 让出现不低于该级别的问题时命令退出码非零，直接当 CI/CD 门禁。相比人工清单：检查代码化、可进版本库、随框架升级自动补充新条目。

取舍：a) 启动期自动 check 保持默认开启（`--skip-checks` 只该给性能敏感的本地工具用），配置错误在启动瞬间失败好过请求期500；b) 部署检查放进发布流水线（`python manage.py check --deploy --fail-level WARNING`）：自带的安全检查几乎都是 WARNING 级（实测 4.2.5 下 DEBUG=True、示例 SECRET_KEY 报的是 security.W018/W009），默认的 ERROR 档拦不住它们；c) 业务自定义检查（「生产禁用 email 后端 console」、「缓存必须配 Redis 不能 LocMem」）注册 `deploy=True`，把团队运维经验沉淀成代码；d) 检查要幂等、只读、不查外部服务（检查是启动路径/CI 路径，别让它连数据库），真要探活交给健康检查端点，两套机制别混淆；e) check 防配置错误，防不了数据/运行时故障，它是门禁不是监控。

实战：事故形态是「新环境从模板复制 settings，漏改 SECRET_KEY 且 DEBUG 保持 True，靠人肉 review 两次都漏掉；接 CI 后 `check --deploy --fail-level WARNING` 直接报 security.W009「SECRET_KEY 是示例值」，发布流水线红掉；顺手把'生产必须 Redis 缓存'写成自定义检查，运维经验代码化」。下面模拟 check 框架的注册与部署模式分级。

```python
CHECKS = []

# Django 的真实接口: @register(*tags, deploy=True, databases=...) 只接标签和 deploy/databases 这类开关,
# 没有 severity 参数; 级别由检查函数返回的对象类型决定(下面用 level 字段模拟 Error / Warning)
def register(*tags, deploy=False):
    def deco(func):
        CHECKS.append((func, set(tags), deploy))
        return func
    return deco


class Message:
    def __init__(self, level, text):
        self.level, self.text = level, text


@register()
def check_url_config():
    return []                                              # 没问题就返回空列表


@register("security", deploy=True)
def check_debug_off():
    return [Message("WARNING", "DEBUG 没关")]              # 对应 security.W018


@register("security", deploy=True)
def check_secret_key():
    return [Message("WARNING", "SECRET_KEY 是示例默认值")]  # 对应 security.W009


def run_checks(deploy=False, fail_level="ERROR"):
    """对应 manage.py check [--deploy] [--fail-level X]: 有不低于 fail_level 的问题就失败。"""
    order = {"DEBUG": 0, "INFO": 1, "WARNING": 2, "ERROR": 3, "CRITICAL": 4}
    messages = [m for func, _, only_deploy in CHECKS
                if not (only_deploy and not deploy) for m in func()]
    blocking = [m for m in messages if order[m.level] >= order[fail_level]]
    return messages, blocking


msgs, blocking = run_checks()
print("[1] 普通启动:", len(msgs), "个问题, 阻断", len(blocking), "个 —— deploy 专属检查未运行")
assert not msgs and not blocking
msgs, blocking = run_checks(deploy=True)
print("[2] check --deploy --fail-level ERROR:", len(msgs), "个问题, 阻断", len(blocking), "个 -> 门禁通过")
assert len(msgs) == 2 and not blocking, "安全告警都是 WARNING 级, 默认的 ERROR 档拦不住"
msgs, blocking = run_checks(deploy=True, fail_level="WARNING")
print("[3] check --deploy --fail-level WARNING: 阻断", len(blocking), "个 -> 门禁失败")
assert len(blocking) == 2
```

**追问**：1) 为什么 DEBUG=True 这类问题不在普通启动时报错，而要放到 --deploy？开发环境的合理配置就是生产环境的致命配置：本地调试需要 DEBUG、console 邮件后端、LocMem 缓存；如果启动期就报错，所有开发者都会用 `--skip-checks` 绕过，检查体系整体失效。所以框架把「仅在部署有意义」的检查用 `deploy=True` 分组，由部署模式显式激活。这是「同一套代码，两种运行语境」的分组设计，等价于测试环境和生产环境的策略差。

2) system check 和健康检查端点（/healthz）分工是什么？ check 是**静态配置审计**：不连外部依赖、幂等、秒级完成，回答「这次部署的配置有没有错误」，适合 CI 门禁与启动期；健康检查是**运行时探活**：真的连数据库/缓存探测，回答「这个实例现在能不能接流量」，适合 K8s 探针与负载均衡摘除。常见误用是把数据库探活写进 system check 导致 CI 依赖测试库，或把配置审计写进健康检查导致每次探针都跑全量检查。一句话：check 面向「部署对不对」，healthz 面向「实例活不活」。

## 背诵要点
- 启动自动跑基础 check；`check --deploy` 额外激活部署专属检查（DEBUG/SECRET_KEY/CONN_MAX_AGE 等）。
- 自定义检查 `@register(Tags.security, deploy=True)`，返回 Error 还是 Warning 决定级别；自带安全检查多是 WARNING，`--fail-level WARNING` 才能让 CI 硬失败，人肉 checklist 代码化。
- check 是静态配置审计（不连外部依赖），healthz 是运行时探活；门禁与探针不可互相替代。

## 复盘追问
- 为什么开发环境不该跑 deploy 检查？（开发配置=生产致命配置，启动期报错会逼所有人 skip-checks）
- 新环境漏改 SECRET_KEY 两次 review 都没拦住，什么机制能拦？（check --deploy --fail-level WARNING 级门禁）
