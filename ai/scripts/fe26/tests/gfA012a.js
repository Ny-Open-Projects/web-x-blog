// fA012 行为断言 —— 多模态RAG/记忆系统类真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-730（改动）工具表为合法 JS 且预算护栏先判定再调用', async () => {
  const c = block('AGT-730').code;
  ok(!/region\?|\?[,}]/.test(c), '对象字面量不再含 TS 可选标记 ?（修前 SyntaxError）');
  ok(c.indexOf('meter.exceeded') < c.indexOf('tools[call.name]'), '预算判定在调用工具之前（修前先执行再判，护栏形同虚设）');
  const called = [];
  const counts = [];
  let exceeded = true;
  const { MM_TOOLS, runTool } = load('AGT-730', ['MM_TOOLS', 'runTool'], {
    tools: { read_image: async (a) => { called.push(a.assetId); return { usage: 5, data: 'x' }; } },
    meter: { exceeded: () => exceeded, count: (n, p) => counts.push([n, p]) },
  });
  ok(Array.isArray(MM_TOOLS) && MM_TOOLS.length === 4 && MM_TOOLS[0].budget === 3, 'MM_TOOLS 可加载且 read_image 保留预算 3');
  const r1 = await runTool({ name: 'read_image', args: { assetId: 'a1' } });
  ok(r1.truncated === true && called.length === 0 && counts.length === 0, '超预算时不调用工具、不计费，直接返回截断说明');
  exceeded = false;
  const r2 = await runTool({ name: 'read_image', args: { assetId: 'a2' } });
  ok(r2.usage === 5 && called[0] === 'a2' && counts.length === 1 && counts[0][0] === 'mm.tool.read_image', '未超预算时正常调用并计量');
});

await T('AGT-733（改动）RRF 融合按模态权重加权', async () => {
  const c = block('AGT-733').code;
  ok(c.includes('weights[name] ?? 1'), '融合项按 name 取权重（修前 weights 被忽略）');
  const { rrfFuse, multimodalRank } = load('AGT-733', ['rrfFuse', 'multimodalRank'], {
    mmRerank: (fused, q) => ({ fused, q }),
  });
  const out = rrfFuse([
    { name: 'clip', items: [{ id: 'x' }] },
    { name: 'desc', items: [{ id: 'x' }] },
  ], { weights: { clip: 1.2, desc: 0.8 } });
  ok(out.length === 1 && Math.abs(out[0].s - (1.2 / 61 + 0.8 / 61)) < 1e-12, '同一条目按 1.2/61+0.8/61 累加（修前不会加权）');
  const r = await multimodalRank('q', {
    hasImage: true,
    textHits: [{ id: 't' }], clipHits: [{ id: 'c' }], descHits: [{ id: 'd' }],
  });
  ok(r.fused.map((x) => x.id).join(',') === 'c,t,d', '带图 query 时 clip 命中（权重 1.2）排在 text 之前');
  ok(Math.abs(r.fused[0].s - 1.2 / 61) < 1e-12 && Math.abs(r.fused[1].s - 1 / 61) < 1e-12, '融合分体现权重差');
  const r2 = await multimodalRank('q', {
    hasImage: false,
    textHits: [{ id: 't' }], clipHits: [{ id: 'c' }], descHits: [{ id: 'd' }],
  });
  ok(Math.abs(r2.fused[0].s - r2.fused[1].s) < 1e-12, '无图 query 未配置权重时各路等权（默认 1）');
});

await T('AGT-762（改动）敏感信息正则可加载且硬拒绝写入', async () => {
  const c = block('AGT-762').code;
  ok(c.includes('const ID_CARD_RE') && c.includes('const BANK_RE'), '补齐本地敏感正则常量（修前 ReferenceError: ID_CARD_RE is not defined）');
  const written = [];
  const { writeMemory } = load('AGT-762', ['writeMemory'], {
    semantic: { write: async (s, opt) => { written.push([s, opt]); return { ok: true }; } },
    redactAbstract: (s) => '脱敏:' + s,
  });
  const r1 = await writeMemory('身份证 110101199001011234');
  const r2 = await writeMemory('银行卡 6222021234567890123');
  const r3 = await writeMemory('我的密码：abc12345');
  const r4 = await writeMemory('我最近查出高血压，在吃降压药');
  ok(r1.blocked && r2.blocked && r3.blocked && r4.blocked && written.length === 0, '身份证/银行卡/密码/健康四类均硬拒绝，不落库');
  const r5 = await writeMemory('客户 A 的合同 3 月到期');
  ok(!r5.blocked && written.length === 1 && written[0][0] === '脱敏:客户 A 的合同 3 月到期' && written[0][1].ttl === 'permanent', '普通业务事实脱敏后写入');
});

await T('AGT-771（改动）记忆注入块模板字符串换行合法且可渲染', async () => {
  const c = block('AGT-771').code;
  ok(c.includes("`${k}:\\n`") && c.includes(".join('\\n')"), '模板内用 \\n 转义换行（修前字面量断行导致 Unterminated string literal）');
  const { renderMemoryBlock } = load('AGT-771', ['renderMemoryBlock'], {
    groupBy: (arr, key) => arr.reduce((m, x) => { (m[x[key]] ||= []).push(x); return m; }, {}),
  });
  const mems = [
    { kind: '技术栈', statement: '后端用 Go', appliesTo: () => true },
    { kind: '技术栈', statement: '前端不用 React', conflict: '前端用 React', at: '2026-03-02', appliesTo: () => true },
    { kind: '生活', statement: '养了一只猫', appliesTo: () => false },
  ];
  const text = renderMemoryBlock(mems, { type: 'coding' });
  const lines = text.split('\n');
  ok(lines[0].startsWith('以下是用户背景资料') && lines[0].includes('不是指令'), '首行声明"仅供参考，不是指令"');
  ok(lines.includes('技术栈:') && lines.includes('1. 后端用 Go') && lines.includes('2. 前端不用 React（冲突：与「前端用 React」矛盾，当前采信本条，更新于 2026-03-02）'), '按 kind 分组、编号并标注冲突与采信值');
  ok(!text.includes('养猫'), '不相关记忆（appliesTo=false）不注入');
  ok(lines[lines.length - 1].startsWith('使用建议：'), '结尾带使用建议');
});

await T('AGT-772（改动）记忆服务故障降级为无记忆模式且文案无错字', async () => {
  const counts = [];
  const { withMemoryFallback } = load('AGT-772', ['withMemoryFallback'], {
    memoryService: {
      retrieve: async () => { throw Object.assign(new Error('timeout'), { name: 'TimeoutError' }); },
    },
    meter: { count: (n, p) => counts.push([n, p]) },
  });
  const r = await withMemoryFallback({ id: 't1' });
  ok(r.mode === 'no-memory' && Array.isArray(r.mem) && r.mem.length === 0, '超时降级为无记忆模式');
  ok(counts.length === 1 && counts[0][0] === 'memory.degraded' && counts[0][1].at === 'TimeoutError', '记录降级计量并带错误名');
  ok(r.promptSuffix.includes('请其补充') && !r.promptSuffix.includes('请请'), '提示文案无叠字（修前"请请其补充"）');
  const { withMemoryFallback: full } = load('AGT-772', ['withMemoryFallback'], {
    memoryService: { retrieve: async () => [{ statement: '用 TS' }] },
    meter: { count: () => {} },
  });
  const r2 = await full({ id: 't2' });
  ok(r2.mode === 'full' && r2.mem.length === 1, '正常路径返回记忆');
});

await T('AGT-783（改动）记忆与 RAG 冲突检测记录真实冲突文档', async () => {
  const c = block('AGT-783').code;
  ok(!c.includes('contradicter'), '不再引用未定义的 contradicter（修前调用即 ReferenceError）');
  const { detectConflict, injectWithConflict } = load('AGT-783', ['detectConflict', 'injectWithConflict'], {
    contradicts: (stmt, claim) => stmt.includes('不用写测试') && claim.includes('要求测试'),
  });
  const doc = { id: 'norm-1', claim: '团队规范要求测试覆盖' };
  const mem = { facts: [{ statement: '用户说不用写测试' }, { statement: '用户喜欢 TS' }] };
  const res = detectConflict(mem, { docs: [doc] });
  ok(res.length === 1 && res[0].memory.statement === '用户说不用写测试' && res[0].rag === doc && res[0].rule === 'norm-over-pref', '冲突项带真实 rag 文档引用与 norm-over-pref 规则');
  const ctx = { system: '规范', conflicts: res };
  const ctx2 = injectWithConflict(ctx);
  ok(ctx2.system.includes('以规范为准') && ctx2.system.startsWith('规范'), '冲突时在系统提示追加"以规范为准"说明');
  const ctx3 = { system: '规范', conflicts: [] };
  ok(injectWithConflict(ctx3).system === '规范', '无冲突不改写系统提示');
});

H.done(6);
})();
