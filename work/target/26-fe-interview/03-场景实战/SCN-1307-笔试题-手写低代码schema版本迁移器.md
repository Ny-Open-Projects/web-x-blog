---
title: [SCN-1307] 笔试题：手写低代码 schema 版本迁移器（链式升级 / 回环保护 / 失败不改原对象）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 低代码]
type: 笔试题
---

## SCN-1307：手写低代码 schema 版本迁移器

**需求与边界**：
- 输入：`schema`（含 `version`，缺省按 1）、迁移表 `[{ from, to, migrate(schema) => schema }]`、目标版本 `targetVersion`。
- 输出：`{ ok, schema, applied, error? }`；`applied` 记录实际执行的迁移步骤。
- 边界：① 已有目标版本时零迁移且返回等价副本；② 迁移表缺环（如只有 1→2，却要求升到 3）返回失败并原样返回输入；③ 迁移表自身成环（1→2、2→1）必须检出，不能死循环；④ 任何失败都不能修改传入的 schema（纯函数）。

**答**：
```javascript
function migrate(schema, migrations, targetVersion) {
  const original = JSON.parse(JSON.stringify(schema));
  let cur = JSON.parse(JSON.stringify(schema));
  if (cur.version == null) cur.version = 1;
  const applied = [];
  const seen = new Set([cur.version]);

  while (cur.version !== targetVersion) {
    const m = migrations.find(x => x.from === cur.version);
    if (!m) {
      return { ok: false, schema: original, applied, error: `缺少 ${cur.version} -> ${targetVersion} 的迁移` };
    }
    if (seen.has(m.to)) {
      return { ok: false, schema: original, applied, error: `迁移回环 ${m.from} -> ${m.to}` };
    }
    const next = m.migrate(JSON.parse(JSON.stringify(cur)));
    if (!next || typeof next !== 'object') {
      return { ok: false, schema: original, applied, error: `${m.from}->${m.to} 未返回 schema` };
    }
    next.version = m.to;
    cur = next;
    seen.add(m.to);
    applied.push(`${m.from}->${m.to}`);
  }
  return { ok: true, schema: cur, applied };
}

const migrations = [
  {
    from: 1, to: 2,
    migrate: (s) => ({
      ...s,
      components: s.components.map(c => {
        const { label, ...rest } = c;
        return { ...rest, text: label };
      }),
    }),
  },
  {
    from: 2, to: 3,
    migrate: (s) => ({
      ...s,
      components: s.components.map(c => (c.type === 'input' ? { ...c, type: 'field.text' } : c)),
    }),
  },
];

const v1 = { version: 1, components: [{ id: 'name', type: 'input', label: '姓名' }] };
const up = migrate(v1, migrations, 3);
console.log(JSON.stringify(up));
console.log(JSON.stringify(migrate(up.schema, migrations, 3))); // 已目标版本：applied []
console.log('原对象未改动:', JSON.stringify(v1));
console.log(JSON.stringify(migrate(v1, [migrations[0]], 3)));  // 缺步：失败
console.log(JSON.stringify(migrate({ version: 1 }, [{ from: 1, to: 2, migrate: s => s }, { from: 2, to: 1, migrate: s => s }], 3)));
```

**评分点**：
- 用深拷贝隔离输入，任何失败路径返回 `original` 而不是半迁移结果；
- 按 `from` 链式推进到 `targetVersion`，无链可走明确报缺哪一步；
- 用 `seen` 集合检测迁移表回环，避免 `while` 死循环；
- 迁移函数返回非法值时有兜底，成功后强制写入 `next.version` 防止版本漂移；
- 迁移表可按 `from` 建 Map 优化查找（当前 `find` 适合步骤少的场景）。

**追问**：
- 迁移中途第 2 步抛异常如何保证原子性？——把整个 `migrate` 放进 `try/catch`，catch 中返回 `original`；因为每步都在副本上操作，原对象始终未被触碰。
- 支持降级怎么做？——降级不是逆转函数，而是为每个版本保留完整快照或反向迁移显式注册；产品上更推荐 schema 向前兼容 + 运行时兼容旧版本。
- 如何避免迁移重复执行？——目标版本号 + `seen` 双保险；上线前对存量 schema 做批量 dry-run 并记录 `applied` 分布。
