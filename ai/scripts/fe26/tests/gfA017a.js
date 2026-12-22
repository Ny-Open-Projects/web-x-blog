// fA017 行为断言 —— AI 结对工程化：模板收函数 + 各种函数内真错
const H = require('../lib/hooks.js');
const { ok, T, load, block, throws } = H;

(async () => {
await T('AIC-080（改动）事故复盘模板收进函数', async () => {
  const c = block('AIC-080').code;
  ok(c.includes('function buildIncidentTemplate({ title, files, missingFacts })'), '模板收进函数（修前顶层引用 title 报 ReferenceError）');
  const { buildIncidentTemplate } = load('AIC-080', ['buildIncidentTemplate']);
  const t = buildIncidentTemplate({ title: '导出报错', files: 'export.ts', missingFacts: '未贴接口声明' });
  ok(t.includes('事故：导出报错') && t.includes('export.ts') && t.includes('未贴接口声明'), '标题/文件/事实缺口都注入');
});

await T('AIC-116（改动）ADR 一致性检查模板收进函数', async () => {
  const c = block('AIC-116').code;
  ok(c.includes('function buildAdrCheck(draft)'), '模板收进函数（修前顶层引用 draft 报 ReferenceError）');
  const { buildAdrCheck } = load('AIC-116', ['buildAdrCheck']);
  const t = buildAdrCheck('# ADR-12 选 zustand');
  ok(t.includes('<new_adr># ADR-12 选 zustand</new_adr>') && t.includes('反方最强论证'), '草稿注入且检查项保留');
});

await T('AIC-121（改动）commit-msg 校验收进函数，agent 分支强制 trailer', async () => {
  const c = block('AIC-121').code;
  ok(c.includes('function checkCommitMsg(msg, branch'), 'hook 逻辑收进函数（修前顶层 read/git.branch 直接执行）');
  const origErr = console.error;
  console.error = () => {};
  try {
    const { checkCommitMsg } = load('AIC-121', ['checkCommitMsg']);
    const bad = checkCommitMsg('feat: x', 'agent/123');
    const good = checkCommitMsg('feat: x\n\nAI-Task: T-1', 'agent/123');
    const main = checkCommitMsg('feat: x', 'main');
    ok(bad.ok === false && bad.exitCode === 1 && good.ok === true && main.ok === true, 'agent 分支缺 trailer 拒绝、带 trailer 或主干放行');
  } finally {
    console.error = origErr;
  }
});

await T('AIC-076（改动）脱敏网关实际命中才计数告警', async () => {
  const c = block('AIC-076').code;
  ok(c.includes('() => { hits++; return r.to; }'), '只在实际替换时累加 hits（修前按规则数自增，干净文本也告警）');
  const { sanitize } = load('AIC-076', ['sanitize']);
  const clean = sanitize('请帮我重构这段排序代码');
  ok(clean.hits === 0 && clean.level === 'PASS' && clean.masked === '请帮我重构这段排序代码', '无敏感内容不误报');
  const dirty = sanitize('联系 13800138000，密钥 sk-abcdefghijklmnop1234，内网 10.2.3.4');
  ok(dirty.hits === 3 && dirty.level === 'WARN_AND_LOG' && dirty.masked.includes('[PHONE]') && dirty.masked.includes('[TOKEN]') && dirty.masked.includes('[INTRANET]'), '手机号/密钥/内网 IP 均被脱敏并计数');
});

await T('AIC-082（改动）项目记忆过期判断先声明 staleDays', async () => {
  const c = block('AIC-082').code;
  ok(c.includes('const staleDays = diffDays'), '先算 staleDays 再放进返回对象（修前对象字面量里引用未声明变量）');
  const { loadMemory } = load('AIC-082', ['loadMemory'], {
    read: () => '# 项目记忆\nupdated: 2026-10-01\n决策：选 zustand',
    diffDays: () => 82,
    today: () => '2026-12-22',
  });
  const m = loadMemory('goods');
  ok(m.staleDays === 82 && typeof m.warning === 'string' && m.warning.includes('30 天'), '过期记忆返回 staleDays 并给出警示');
});

await T('AIC-084（改动）流水线修复结果回写，不丢弃 fixed', async () => {
  const c = block('AIC-084').code;
  ok(c.includes('code = fixed'), '修复结果回写并参与下一轮（修前 fixed 被丢弃，最终仍返回 gen）');
  const calls = [];
  const { pipeline } = load('AIC-084', ['pipeline'], {
    REVIEW_LIST: ['边界'],
    agent: async (role, payload) => {
      calls.push({ role, payload });
      if (role === 'coder') return 'v1';
      if (role === 'fixer') return 'v2';
      return payload.code === 'v1' ? { blockers: ['b1'] } : { blockers: [] };
    },
  });
  const r = await pipeline({ t: 1 });
  ok(r.code === 'v2' && r.passed === true && calls.filter(x => x.role === 'fixer')[0].payload.code === 'v1', '修复后代码成为最终产出且被重新审查');
});

await T('AIC-099（改动）窗口预算只按窗口乘一次配额', async () => {
  const c = block('AIC-099').code;
  ok(c.includes('cap = (k) => BUDGET[k] * windowTokens'), '预算只乘一次窗口大小（修前把 t=windowTokens 再乘一次，额度被平方放大）');
  const { allocate } = load('AIC-099', ['allocate'], { tokens: (s) => s.length });
  const msg = await throws(async () => allocate(1000, { rules: '', task: '', code: 'x'.repeat(600) }));
  ok(String(msg).includes('超预算'), '超 50% 窗口的代码上下文被拒');
  const b = allocate(1000, { rules: '', task: '', code: 'x'.repeat(400) });
  ok(b.rules === 200 && b.task === 200 && b.code === 500, '预算配额与 {20%,20%,50%} 一致');
});

await T('AIC-105（改动）健康度 flag 读取本地 explainRate', async () => {
  const c = block('AIC-105').code;
  ok(c.includes('const explainRate = m.explainedOK / m.reviewedCommits'), '先算 explainRate 再判 flag（修前读 m.explainRate 恒 undefined）');
  const { health } = load('AIC-105', ['health']);
  const [low, okm] = health([
    { name: '低解释率', aiCommits: 8, totalCommits: 10, explainedOK: 1, reviewedCommits: 2, noAiAssessment: { pass: true } },
    { name: '正常', aiCommits: 4, totalCommits: 10, explainedOK: 4, reviewedCommits: 5, noAiAssessment: { pass: true } },
  ]);
  ok(low.explainRate === 0.5 && low.flag === 'TALK' && okm.explainRate === 0.8 && okm.flag === 'OK', '解释率低于 0.6 标 TALK');
});

await T('AIC-112（改动）内部框架评测补齐总 API 数统计', async () => {
  const c = block('AIC-112').code;
  ok(c.includes('let total = 0'), '总 API 数本地累计（修前调用未定义的 totalApis 抛 ReferenceError）');
  const { evalInternal } = load('AIC-112', ['evalInternal']);
  let i = 0;
  const out = await evalInternal({ generate: async () => (++i === 1 ? { apis: ['FieldRule', 'FakeA'] } : { apis: ['retryPolicy', 'interceptor'] }) });
  ok(Math.abs(out.hallucinationRate - 0.25) < 1e-9, '幻觉率 = 编造 API 数 / 总 API 数 = 1/4');
});

H.done(9);
})();
