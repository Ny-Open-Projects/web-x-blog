// g208 行为断言 C 段：AGT-802 ~ NODE-008（9 张：7 张改动 + 2 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g208c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;

(async () => {
await T('AGT-802 模型路由：租户策略 ∩ 能力匹配，便宜优先，失败转移留痕', async () => {
  const logs = []; const chats = []; let failCode = null;
  const m = load('AGT-802', ['MODEL_CATALOG', 'GATEWAY'], {
    capsMatch: (mod, needs) => needs.every((n) => mod.caps[n]),
    byCostThenQuality: (x, y) => x.cost - y.cost,
    adapter: (mod) => ({ chat: async (req) => { chats.push([mod.id, req]); if (failCode) throw Object.assign(new Error('x'), { retryable: failCode !== 'FATAL', code: failCode }); return 'OK:' + mod.id; } }),
    alternates: (mod) => m.MODEL_CATALOG.filter((x) => x !== mod),
    vendorOf: (mod) => mod.vendor, breaker: { isOpen: (v) => v === 'a' },
    audit: { log: (e) => { logs.push(e); } }, failOver: (req, next) => 'FO:' + next.map((x) => x.id).join(),
  });
  const [big, small, local] = m.MODEL_CATALOG;
  const tenant = { id: 't1', policy: { allowedModels: [big, local, small] } };
  ok(m.GATEWAY.route({ needs: ['tools'] }, tenant) === small, '能力都满足时选便宜的');
  ok(m.GATEWAY.route({ needs: ['tools', 'vision'] }, tenant) === small && m.GATEWAY.route({ needs: [] }, tenant) === local, '按需求逐项匹配能力：没要求就选最便宜');
  ok(tenant.policy.allowedModels.map((x) => x.id).join() === 'big,local,small', '排序不动租户的策略表');
  ok((await H.throws(() => m.GATEWAY.route({ needs: ['tools'] }, { id: 't2', policy: { allowedModels: [local] } }))).includes('没有同时满足'), '约束冲突（本地模型不支持工具调用）：明确报错而不是硬发');
  const req = { needs: ['tools'] };
  ok(await m.GATEWAY.send(req, small, tenant) === 'OK:small' && chats.at(-1)[0] === 'small', '主模型可用');
  failCode = 'RATE';
  ok(await m.GATEWAY.send(req, small, tenant) === 'FO:local' && logs.at(-1).event === 'failover' && logs.at(-1).from === small && logs.at(-1).to === local && logs.at(-1).reason === 'RATE' && logs.at(-1).tenant === 't1', '可重试错误：备选要过租户策略、且供应商没在熔断里；转移留痕');
  failCode = 'FATAL';
  ok((await H.throws(() => m.GATEWAY.send(req, small, tenant))) === 'x' && logs.length === 1, '不可重试的错误直接抛出');
});

await T('AGT-817 扇出一致性：幂等键贯穿、可撤销的失败整单回滚、不可撤销的留给人', async () => {
  const comps = []; const keys = []; let fail = null;
  const mk = (s) => ({ call: async (task, o) => { keys.push(o.idemKey); if (fail === s) throw Object.assign(new Error('down'), { code: 'E_' + s }); return { id: 'REF_' + s }; } });
  const adapters = { crm: mk('crm'), mail: mk('mail'), erp: mk('erp') };
  const m = load('AGT-817', ['fanOut', 'ADAPTERS'], { adapters, compensate: async (rs, key) => { comps.push([rs.map((r) => r.system).join(), key]); } });
  m.ADAPTERS.erp = { idempotent: true, reversible: true };
  const task = { key: 'K1' };
  const a = await m.fanOut(task, ['crm', 'mail']);
  ok(a.map((r) => r.system + ':' + r.ref).join() === 'crm:REF_crm,mail:REF_mail' && keys.join() === 'K1crm,K1mail', '全部成功：返回各系统单号；幂等键 = 任务键 + 系统');
  fail = 'crm'; keys.length = 0;
  const b = await m.fanOut(task, ['mail', 'crm']);
  ok(comps.length === 1 && comps[0].join() === 'mail,K1' && b[0].ok === true && b[0].compensated === true && b[1].ok === false && b[1].error === 'E_crm' && b[1].needsHuman === false, '可撤销的系统失败：回滚本任务已成功的步骤并标注，整单可安全重试');
  fail = 'mail'; keys.length = 0;
  const c = await m.fanOut(task, ['crm', 'mail', 'erp']);
  ok(comps.length === 1 && c.map((r) => r.system + ':' + r.ok).join() === 'crm:true,mail:false,erp:true' && c[1].needsHuman === true, '不可撤销的系统失败（如邮件已发出）：不回滚、留给人处理，其余系统继续');
});

await T('AGT-833 商务条款即配置：配额 / 单价 / 超额策略，条款变更不发代码', async () => {
  const m = load('AGT-833', ['contractConfig', 'invoice'], {
    contracts: { at: (t, mo) => 'CFG:' + t + ':' + mo }, gateway: { usage: () => [{ id: 1 }, { id: 2 }] }, lineItem: (r, cfg) => ({ id: r.id, cfg, amount: r.id * 10 }),
  });
  const c = m.contractConfig;
  ok(c.quota === 10_000_000 && c.unitPrice.input === 15 && c.unitPrice.output === 60 && c.factor === 1.15 && c.overage === 'billed' && c.effectiveFrom === '2026-01-01', '配置项齐全：配额、单价、超额系数与策略、生效日期');
  const inv = m.invoice('acme', '2026-01');
  ok(inv.detail.length === 2 && inv.detail[0].cfg === 'CFG:acme:2026-01' && inv.detail[1].amount === 20 && inv.total === 30 && inv.dryRun === true, '账单：每笔带当时的配置快照、有合计、先预览');
});

await T('AGT-856 故障响应自动化分级：L1 白名单动作限频、L2 起草、L3 叫人', async () => {
  let level = 'L1'; let counts = {};
  const m = load('AGT-856', ['respond', 'AUTO_LEVELS'], {
    pickLevel: () => level, countToday: (a) => counts[a] || 0,
    executeReversible: (a, o) => 'EXEC:' + a + ':' + JSON.stringify(o), draftForReview: (a) => 'DRAFT:' + a.action, pageEngineer: () => 'PAGE',
  });
  ok(await m.respond({}, { action: 'toggleFlag' }) === 'EXEC:toggleFlag:{"snapshot":true,"undoable":true}', 'L1 + 白名单动作：直接执行，但留快照、可撤销');
  counts = { toggleFlag: 2 };
  ok(await m.respond({}, { action: 'toggleFlag' }) === 'DRAFT:toggleFlag', '同类动作当天已达上限：降为起草');
  ok(await m.respond({}, { action: 'dropTable' }) === 'DRAFT:dropTable', '不在白名单里的动作：即使判成 L1 也不直接执行');
  level = 'L2';
  ok(await m.respond({}, { action: 'draftFixPR' }) === 'DRAFT:draftFixPR', 'L2：起草修复方案，人工确认');
  level = 'L3';
  ok(await m.respond({}, { action: 'x' }) === 'PAGE', 'L3：直接叫人');
});

await T('AGT-877 AI 扫存量组件的三态缺失', async () => {
  const scans = [];
  const m = await load('AGT-877', ['scanMissingStates', 'THREE_STATE_TEMPLATE'], { aiScan: (c, o) => { scans.push(o); return 'TICKETS'; } });
  ok((await m.scanMissingStates([{ name: 'A' }, { name: 'B' }])) === 'TICKETS' && scans[0].check.join() === 'errorBoundary,loadingState,emptyState' && scans[0].out === '工单清单', '扫描项：错误态、加载态、空态，产出工单清单');
  ok(m.THREE_STATE_TEMPLATE.includes('ErrorBoundary') && m.THREE_STATE_TEMPLATE.includes('Suspense') && m.THREE_STATE_TEMPLATE.includes('XEmpty'), '三态模板：错误边界 + 加载占位 + 空态');
});

await T('AGT-881 CI 自愈（核对无误）：允许清单内才自愈，禁区直接找人', async () => {
  const logs = []; const healed = [];
  const m = load('AGT-881', ['ciSelfHeal', 'HEAL_POLICY'], {
    classify: (f) => f.kind, page: (o) => 'PAGE:' + o, heal: async (k, f) => { healed.push([k, f]); return { action: 'scale+2' }; }, logPipeline: (s) => { logs.push(s); },
  });
  ok((await m.ciSelfHeal({ kind: 'env-scale', owner: 'dev1' })).action === 'scale+2' && healed[0][0] === 'env-scale' && logs.join() === 'AI自愈：env-scale（scale+2）', '清单内：执行预案并在流水线日志显著标注');
  ok(await m.ciSelfHeal({ kind: 'skip-failing-test', owner: 'dev2' }) === 'PAGE:dev2' && healed.length === 1 && logs.length === 1, '禁区（跳过失败测试）：不自愈，直接找人');
  ok(await m.ciSelfHeal({ kind: 'never-seen', owner: 'dev3' }) === 'PAGE:dev3', '没登记过的失败类型同样按禁区处理');
});

await T('AIC-246 模型路由与降级链：涉密任务只走本地模型', async () => {
  const logs = []; const calls = []; let dead = new Set();
  const m = load('AIC-246', ['route', 'callWithFallback'], {
    call: async (mod) => { calls.push(mod); if (dead.has(mod)) throw Object.assign(new Error('down'), { code: 'E' }); return 'OK:' + mod; }, log: (ev, o) => { logs.push([ev, o.from]); },
  });
  ok(m.route({ sensitivity: 'secret' }) === 'local-private' && m.route({ kind: 'completion', loc: 900 }) === 'fast-mini' && m.route({ loc: 10 }) === 'fast-mini', '涉密 → 本地私有模型；补全类或改动很小 → 快速小模型');
  ok(m.route({ kind: 'arch-review', loc: 100 }) === 'strong-max' && m.route({ loc: 501 }) === 'strong-max' && m.route({ loc: 100 }) === 'default-balanced', '架构评审或大改动 → 强模型；其余 → 均衡模型');
  ok(await m.callWithFallback({ sensitivity: 'normal', loc: 100 }) === 'OK:default-balanced' && calls.join() === 'default-balanced', '主模型可用就不降级');
  dead = new Set(['default-balanced']); calls.length = 0;
  ok(await m.callWithFallback({ sensitivity: 'normal', loc: 100 }) === 'OK:local-private' && calls.join() === 'default-balanced,local-private' && logs.length === 1 && logs[0][0] === 'fallback', '普通任务：主模型挂了依次退到均衡、本地模型，降级事件留痕');
  dead = new Set(); calls.length = 0;
  ok(await m.callWithFallback({ sensitivity: 'secret', kind: 'arch-review', loc: 900 }) === 'OK:local-private' && calls.join() === 'local-private', '涉密任务不管多大都不上云');
  dead = new Set(['local-private', 'local-backup']); calls.length = 0;
  ok((await H.throws(() => m.callWithFallback({ sensitivity: 'secret' }))).includes('all models failed') && calls.join() === 'local-private,local-backup', '涉密任务的降级链只有本地模型；全挂了明确报错');
});

await T('NODE-006 Buffer 字节级处理（只改注释与示例）：长度、编码、二进制协议、跨块多字节字符', async () => {
  const out = [];
  const m = load('NODE-006', ['decodePacket'], { console: { log: (...a) => { out.push(a); } }, require: (n) => require(n) });
  ok(out[0][0] === 11 && out[1][0] === 'e5898de7abaf204e6f6465' && out[2][0] === '5YmN56uvIE5vZGU=', '「前端 Node」占 11 字节；十六进制与 base64 输出和注释一致');
  ok(out[3][0].length === 14 && out[3][0].type === 1 && out[3][0].payload === '{"msg":"ping"}', '二进制协议：长度 + 类型 + payload');
  const pkt = Buffer.concat([Buffer.from([0, 0, 0, 6, 0, 2]), Buffer.from('你好')]);
  const d = m.decodePacket(pkt);
  ok(d.length === 6 && d.type === 2 && d.payload === '你好', 'decodePacket 按字节长度切 payload');
  ok(out[4][0] === '""' && out[5][0] === '"前"', '多字节字符被块边界截断：StringDecoder 先缓冲、补齐后再输出');
});

await T('NODE-008 globalThis 与全局对象（只清卡尾残留）：单例、环境判断、process.env', async () => {
  const out = []; delete globalThis.__app_tracer__;
  const m = load('NODE-008', ['getTracer', 'port'], { console: { log: (...a) => { out.push(a); } }, process: { versions: { node: '20.11.0' }, env: {} } });
  ok(out.map((a) => (typeof a[0] === 'string' ? a[0] : JSON.stringify(a[0]))).join('|') === 'tracer 初始化一次|true|{"isNode":true,"isBrowser":false}|3000' && m.port === 3000, '单例只初始化一次；环境判断；env 里的 "0" 是非空字符串，要显式转数字');
  const t1 = globalThis.__app_tracer__;
  m.getTracer();
  ok(globalThis.__app_tracer__ === t1 && out.length === 4, '再次调用返回同一个实例');
  delete globalThis.__app_tracer__;
});

H.done(9);
})();
