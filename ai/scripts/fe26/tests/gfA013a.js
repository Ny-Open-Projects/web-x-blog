// fA013 行为断言 —— 企业 Agent 平台/工程化类真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-803（改动）工具元数据补齐参数 schema 且下线看引用', async () => {
  const c = block('AGT-803').code;
  ok(c.includes('const paramsSchema = {'), '补齐 paramsSchema 定义（修前 ReferenceError: paramsSchema is not defined）');
  const { TOOL_META, canRetire } = load('AGT-803', ['TOOL_META', 'canRetire'], {
    registry: { referrers: (t) => t.refs },
  });
  ok(TOOL_META.schema.type === 'object' && TOOL_META.schema.required.includes('customerId'), '工具元数据带可校验的参数 schema');
  ok(TOOL_META.risk === 'read' && TOOL_META.sensitivity === 'PII', '评审字段保留');
  ok(canRetire({ refs: [] }) === true, '无引用可下线');
  ok(canRetire({ refs: [{ migratedTo: 'crm.query.v3' }] }) === true, '引用方全部迁移后可下线');
  ok(canRetire({ refs: [{ migratedTo: 'crm.query.v3' }, {}] }) === false, '仍有未迁移引用则不许下线');
});

await T('AGT-806（改动）配额数值化且突发窗口同步计数', async () => {
  const c = block('AGT-806').code;
  ok(c.includes('Number(q.month') && c.includes("hincrby(`quota:${tenant}`, 'burst'"), '配额先转数值且 burst 同步自增（修前字符串拼接 + burst 永不增长）');
  const inc = []; let exceeded = 0; let throttled = 0;
  let q = { month: '900', monthLimit: '1000', burst: '0', burstLimit: '100' };
  const { checkQuota } = load('AGT-806', ['checkQuota'], {
    redis: {
      hgetall: async () => ({ ...q }),
      hincrby: async (k, f, n) => { inc.push([k, f, n]); },
    },
    policy: { onExceed: () => { exceeded++; return { stop: true }; } },
    throttle: () => { throttled++; return { throttled: true }; },
  });
  const r1 = await checkQuota('t1', { tokens: 50 });
  ok(r1.ok === true && exceeded === 0 && inc.length === 2 && inc[0][1] === 'month' && inc[1][1] === 'burst' && inc[1][2] === 50, '未超限时月配额与突发计数一并原子扣减（修前 "900"+50 被当字符串比较误判超限）');
  q = { month: '980', monthLimit: '1000', burst: '0', burstLimit: '100' };
  const r2 = await checkQuota('t1', { tokens: 50 });
  ok(r2.stop === true && exceeded === 1 && inc.length === 2, '月度超限走 onExceed 且不扣减');
  q = { month: '100', monthLimit: '1000', burst: '90', burstLimit: '100' };
  const r3 = await checkQuota('t1', { tokens: 20 });
  ok(r3.throttled === true && throttled === 1 && inc.length === 2, '突发超限走限速（修前 burst 永不增长导致该分支不可达）');
});

await T('AGT-810（改动）Agent 包清单可加载且评测结果被 await', async () => {
  const c = block('AGT-810').code;
  ok(c.includes("version: '1.4.0'") && c.includes('await runEval'), '清单常量落地且评测 await（修前 version 未定义 & Promise 直接随包发布）');
  const published = [];
  let reviewed = 0;
  const { AGENT_PKG, publish } = load('AGT-810', ['AGENT_PKG', 'publish'], {
    validate: (m) => { if (!m.version) throw new Error('manifest 缺 version'); },
    securityReview: async () => { reviewed++; },
    store: { publish: async (pkg, opt) => { published.push([pkg, opt]); return { id: 'pkg-1' }; } },
    runEval: async (t) => ({ suite: t, passRate: 0.95 }),
  });
  ok(AGENT_PKG.manifest.name === 'crm-assistant' && AGENT_PKG.manifest.tools[0] === 'crm.query', '包清单含名称与工具引用');
  ok(AGENT_PKG.prompt.version === 'v3' && AGENT_PKG.tests === 'min-eval-suite', '提示词版本与最小评测套件声明齐全');
  const r = await publish(AGENT_PKG, { dept: 'sales' });
  ok(r.id === 'pkg-1' && reviewed === 1 && published.length === 1, '发布前经过安全评审并列发布');
  const ev = published[0][1].minEval;
  ok(ev && typeof ev.then !== 'function' && ev.passRate === 0.95 && published[0][1].visibility === 'sales', '评测报告是已解析结果而非 Promise（修前 runEval 未 await）');
});

await T('AGT-827（改动）计费保留缓存标记并正确折算折扣', async () => {
  const c = block('AGT-827').code;
  ok(c.includes('cached: r.cached'), '计费行保留 cached 标记（修前 map 丢掉该字段，缓存折扣恒为 0）');
  const { billTenant } = load('AGT-827', ['billTenant'], {
    gateway: {
      usage: () => [
        { model: 'm1', usage: { total: 100 }, at: 1, cached: true },
        { model: 'm1', usage: { total: 50 }, at: 1, cached: false },
        { model: 'm1', usage: { total: 70 }, at: 1, isRetry: true, cached: false },
      ],
    },
    price: () => 2,
    sum: (arr) => arr.reduce((s, v) => s + v, 0),
  });
  const r = billTenant({ factor: 1 }, '2026-03');
  ok(r.rows.length === 2, '重试行不转嫁（被过滤）');
  ok(r.rows[0].cached === true && r.rows[0].amount === 200, '缓存命中行原价 200');
  ok(Math.abs(r.cachedDiscount - 140) < 1e-9, '缓存折扣 = 200 × 0.7 = 140（修前丢弃 cached 恒为 0）');
  ok(Math.abs(r.total - 160) < 1e-9, '合计 = 60 + 100 = 160');
});

await T('AGT-853（改动）批量重构声明进度与失败清单', async () => {
  const c = block('AGT-853').code;
  ok(c.includes('async function aiRefactor(modules, current = 0)') && c.includes('const failures = []'), '补齐 current 入参与 failures 数组（修前二者未声明即 ReferenceError）');
  const marked = []; const reverted = [];
  const { aiRefactor } = load('AGT-853', ['aiRefactor'], {
    runCodemod: async (name, mod) => ({ report: { mod } }),
    aiFixLeftovers: async (mod) => ({ mod }),
    verify: async (mod) => mod !== 'm2',
    git: { revert: async (mod) => { reverted.push(mod); } },
    ledger: { mark: (mod, st) => { marked.push([mod, st]); }, stats: () => ({ migrated: marked.length }) },
  });
  const mods = ['m1', 'm2', 'm3'];
  const r = await aiRefactor(mods);
  ok(JSON.stringify(r.failures) === '["m2"]' && reverted.length === 1 && reverted[0] === 'm2', '验证失败批次回滚并记入 failures');
  ok(marked.length === 2 && marked[0][0] === 'm1' && marked[1][0] === 'm3' && marked[0][1] === 'migrated', '通过批次登记 migrated');
  const marked2 = [];
  const { aiRefactor: re2 } = load('AGT-853', ['aiRefactor'], {
    runCodemod: async () => ({ report: {} }), aiFixLeftovers: async () => ({}), verify: async () => true,
    git: { revert: async () => {} },
    ledger: { mark: (m) => marked2.push(m), stats: () => ({ migrated: marked2.length }) },
  });
  await re2(['a', 'b', 'c'], 2);
  ok(marked2.join(',') === 'c', '支持传入起始进度 current 续跑');
});

H.done(5);
})();
