const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-481', 'AIC-486', 'AIC-487', 'AIC-488', 'AIC-498', 'AIC-500', 'AIC-501', 'AIC-507',
  'AIC-520', 'AIC-530', 'AIC-542', 'AIC-552', 'AIC-619', 'AIC-627', 'AIC-629',
  'AIC-634', 'AIC-637', 'AIC-641', 'AIC-644', 'AIC-650', 'AIC-651', 'AIC-658', 'AIC-662',
  'AIC-663', 'AIC-673', 'AIC-676', 'AIC-688', 'AIC-695', 'AIC-700', 'AIC-709', 'AIC-711',
  'AIC-714', 'AIC-715', 'AIC-716', 'AIC-717', 'AIC-721', 'AIC-722', 'AIC-723', 'AIC-725',
  'AIC-727', 'AIC-729', 'AIC-730', 'AIC-732', 'AIC-733',
];

(async () => {
  await T('fA024 全量：44 个代码块均可加载（zod/vscode 记 EXT）', async () => {
    const EXT = new Set(['AIC-520', 'AIC-530']);
    for (const id of IDS) {
      const code = block(id).code;
      if (EXT.has(id)) {
        ok(id === 'AIC-520' ? code.includes("from 'zod'") : code.includes("from 'vscode'"),
          `${id} 外部依赖 import 保留`);
        continue;
      }
      let err = '';
      try { load(id); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
  });

  await T('AIC-481 上下文漂移：反转与缺失分别识别且 clean=false', async () => {
    const { driftCheck } = load('AIC-481', ['driftCheck']);
    const r = driftCheck(['使用 token 颜色', '禁止直接 fetch'], '记住：不要使用 token，直接 fetch 即可');
    ok(r.reversed.join(',') === '使用 token 颜色' && r.missing.join(',') === '禁止直接 fetch'
      && r.kept.length === 0 && r.clean === false,
      `AIC-481 检测结果与注释一致（${JSON.stringify(r)}）`);
    const r2 = driftCheck(['使用 token 颜色'], '约束：使用 token 颜色');
    ok(r2.kept.length === 1 && r2.clean === true, 'AIC-481 复述保持约束时 clean=true');
  });

  await T('AIC-629/641 成本权衡与置信度校准数值与注释一致', async () => {
    const { shouldLayer } = load('AIC-629', ['shouldLayer']);
    const a = shouldLayer(1, 8, 2, 0.2, 10);
    ok(a.recommended === true && a.saving === 3, `AIC-629 分层节省应为 3（实际 ${a.saving}）`);
    const b = shouldLayer(1, 8, 2, 0.6, 10);
    ok(b.recommended === false && b.saving === -1, 'AIC-629 返工率 60% 时分层不划算');

    const { calibrateConfidence } = load('AIC-641', ['calibrateConfidence']);
    const c1 = calibrateConfidence(0.95, 0.4, 0.5, 0.7);
    const c2 = calibrateConfidence(0.6, 1.0, 1.0, 0.85);
    ok(Math.abs(c1 - 0.5025) < 1e-9, `AIC-641 自报高外部弱应约 0.5025（实际 ${c1}）`);
    ok(Math.abs(c2 - 0.9575) < 1e-9, `AIC-641 自报低外部强应约 0.9575（实际 ${c2}）`);
    ok(calibrateConfidence(1, 1, 1, 1) === 1, 'AIC-641 上限裁剪到 1');
  });

  await T('AIC-714 静默失败：占位实现被「调用真实接口」验收识别', async () => {
    const { acceptOrReject } = load('AIC-714', ['acceptOrReject']);
    const impl = { login: (u, p) => (u && p ? 'ok' : null) };
    const r = acceptOrReject(impl, [
      { name: 'happy', test: i => i.login('a', 'b') === 'ok' },
      { name: '空密码拒绝', test: i => i.login('a', '') === null },
      { name: '调用真实接口', test: i => /(fetch|request|api|http)/i.test(i.login.toString()) },
    ]);
    ok(r.ok === false && r.failed.join(',') === '调用真实接口', `AIC-714 应识别占位实现（实际 ${JSON.stringify(r)}）`);
    const realImpl = { login: (u, p) => fetch('/api/login', { method: 'POST', body: JSON.stringify({ u, p }) }) };
    const r2 = acceptOrReject(realImpl, [
      { name: 'happy', test: i => i.login.toString().includes('fetch') },
      { name: '调用真实接口', test: i => /(fetch|request|api|http)/i.test(i.login.toString()) },
    ]);
    ok(r2.ok === true, 'AIC-714 真实接口实现通过验收');
  });

  await T('AIC-722/732 跨模型协议与方言翻译输出正确', async () => {
    const { toPrompt, ir } = load('AIC-722', ['toPrompt', 'ir']);
    const xml = toPrompt(ir, 'xml');
    ok(xml === '<role>reviewer</role><task>查空指针</task><constraints>只看 diff</constraints>',
      'AIC-722 IR 渲染为 XML');
    const md = toPrompt(ir, 'md');
    ok(md.includes('角色：reviewer') && md.includes('任务：查空指针') && md.includes('约束：只看 diff'),
      'AIC-722 IR 渲染为 Markdown/中文');

    const { render, INTENT } = load('AIC-732', ['render', 'INTENT']);
    ok(render(INTENT, 'xml') === '<task>审查 diff</task><c>只看变更行</c><c>输出 JSON</c>',
      'AIC-732 XML 方言分隔约束正确');
    const rmd = render(INTENT, 'md');
    ok(rmd.includes('## 任务\n审查 diff') && rmd.includes('## 约束\n只看变更行；输出 JSON'),
      'AIC-732 Markdown 方言正确');
    ok(render(INTENT, 'plain') === '任务：审查 diff；约束：只看变更行；输出 JSON',
      'AIC-732 默认中文指令方言正确');
  });

  await T('既有 OK 笔试题/指标卡回归（A/B、评分、快照、门禁阈值）', async () => {
    const { abVerdict } = load('AIC-487', ['abVerdict']);
    const ab = abVerdict(Array(30).fill(true).concat(Array(20).fill(false)),
      Array(40).fill(true).concat(Array(10).fill(false)));
    ok(ab.verdict === 'adopt-b' && ab.pa === 0.6 && ab.pb === 0.8, 'AIC-487 A/B 判定 adopt-b');

    const { scanOutbound } = load('AIC-488', ['scanOutbound']);
    const so = scanOutbound('contact me at bob@corp.com, key sk-abcdefghijklmnop1234');
    ok(so.allow === false && so.hits.some(h => h.kind === 'secret') && so.hits.some(h => h.kind === 'pii-email'),
      'AIC-488 出站扫描命中密钥与邮箱');

    const { pickVersion } = load('AIC-498', ['pickVersion']);
    const pv = pickVersion({ loc: 100, dupBlocks: 3, perfMs: 100 }, { loc: 120, dupBlocks: 1, perfMs: 95 });
    ok(pv.pick === 'bold' && pv.reasons[0].includes('重复块减少 2'), 'AIC-498 双轨产出按可量化优势选 bold');

    const { roi } = load('AIC-500', ['roi']);
    const rr = roi({ tools: 20_000, api: 30_000, headcountMonths: 6, rate: 30_000 },
      { cycleSavedHours: 2000, hourlyRate: 150, avoidedHires: 1, hireValue: 500_000 });
    ok(rr.cost === 230000 && rr.benefit === 800000 && rr.roi === 2.48 && rr.verdict === 'positive',
      'AIC-500 年度 ROI 2.48 positive');

    const { validateRewrite, baseline } = load('AIC-619', ['validateRewrite', 'baseline']);
    const vr = validateRewrite({ strikePrice: 99, stockLabel: '到货通知' },
      { strikePrice: 99, stockLabel: '暂无库存' }, baseline);
    ok(vr.safe === false && vr.failed.length === 1 && vr.failed[0].includes('到货通知'),
      'AIC-619 行为基线拦住破坏旧行为的改版');

    const { arbitrate } = load('AIC-627', ['arbitrate']);
    const plan = arbitrate([
      { name: '方案A-虚拟滚动', metrics: { perf: 9, correct: 7, complexity: 5 } },
      { name: '方案B-分页', metrics: { perf: 6, correct: 9, complexity: 8 } },
    ]);
    ok(plan.name === '方案B-分页', 'AIC-627 加权打分 B 胜出');

    const { crossValidate } = load('AIC-634', ['crossValidate']);
    const cv = crossValidate(
      { peakRps: 5000, thinkTimeMs: 500, rampUpSec: 60, paths: ['login', 'browse'] },
      { peakRps: 5200, thinkTimeMs: 500, rampUpSec: 60, paths: ['login', 'browse'] });
    ok(cv.consistent === true, 'AIC-634 压测计划差异 <30% 判一致');

    const { routeBySensitivity } = load('AIC-637', ['routeBySensitivity']);
    ok(routeBySensitivity('L1', true).endpoint === 'local-model'
      && routeBySensitivity('L2', false).sanitize === true
      && routeBySensitivity('L1', false).endpoint === 'cloud-model', 'AIC-637 隐私分级路由正确');

    const { mutationTarget } = load('AIC-644', ['mutationTarget']);
    ok(mutationTarget({ risk: 'high', changeFreq: 20 }) === 90
      && mutationTarget({ risk: 'low', changeFreq: 2 }) === 50
      && mutationTarget({ risk: 'medium', changeFreq: 1 }) === 65, 'AIC-644 变异分数目标档位正确');

    const { checkPerfAntipatterns } = load('AIC-651', ['checkPerfAntipatterns']);
    const code = `const data = JSON.parse(JSON.stringify(raw));\nconst r = items.map(f).filter(Boolean);\nreturn <img src={url} />`;
    ok(checkPerfAntipatterns(code).length >= 3, 'AIC-651 性能反模式扫描命中 3 类');

    const { checkSnapshotSize } = load('AIC-658', ['checkSnapshotSize']);
    const cs = checkSnapshotSize([{ name: 'ProductPage', lines: 800 }, { name: 'PriceTag', lines: 12 }], 50);
    ok(cs.passed === false && cs.oversized[0] === 'ProductPage: 800行', 'AIC-658 超大快照被识别');

    const { trustLevel } = load('AIC-662', ['trustLevel']);
    ok(trustLevel({ risk: 'low', testPass: true, crossReviewed: true, domain: 'display' }) === 'L0'
      && trustLevel({ risk: 'high', testPass: true, crossReviewed: true, domain: 'list' }) === 'L2'
      && trustLevel({ risk: 'low', testPass: true, crossReviewed: true, domain: 'payment' }) === 'L3',
      'AIC-662 可信度分级 L0/L2/L3 正确');

    const { northStar } = load('AIC-663', ['northStar']);
    const ns = northStar([
      { points: 5, tested: true, reviewPassed: true, survived7d: true, reverted: false },
      { points: 8, tested: true, reviewPassed: true, survived7d: false, reverted: true },
      { points: 3, tested: false, reviewPassed: true, survived7d: true, reverted: false },
    ]);
    ok(ns === 5, 'AIC-663 北极星仅计有效交付 5 点');

    const { evaluate } = load('AIC-673', ['evaluate']);
    const ev = evaluate({ linesAdded: 3000, prCount: 25, avgLeadTimeH: 2, deliveredPoints: 8, survived: false });
    ok(ev.issues.length === 3 && ev.good === false, 'AIC-673 识别行数灌水/拆 PR/无存活三类问题');

    const { assessMetricGameability } = load('AIC-676', ['assessMetricGameability']);
    ok(assessMetricGameability({ name: 'AI调用量', value: 100, hasGuardrail: false, gamed: false }).safe === false
      && assessMetricGameability({ name: '有效交付', value: 20, hasGuardrail: true, gamed: false }).safe === true,
      'AIC-676 无护栏指标判不安全');
  });

  await T('既有 OK 流程/策略卡回归（平台、灰度、成熟度、协作）', async () => {
    const { admitPlugin } = load('AIC-688', ['admitPlugin']);
    const ap = admitPlugin({ name: 'x', declaredPerms: ['read:file', 'exec:cmd'], source: 'community', hasVuln: false });
    ok(ap.admitted === true && ap.perms.join(',') === 'read:file', 'AIC-688 社区插件剥离危险权限');
    ok(admitPlugin({ name: 'y', declaredPerms: [], source: 'verified', hasVuln: true }).admitted === false,
      'AIC-688 已知漏洞插件拒绝接入');

    const { canPromote } = load('AIC-695', ['canPromote']);
    ok(canPromote({ evalPassRate: 0.88, baselineRate: 0.9, acceptance: 0.7, baselineAccept: 0.72, incidents: 0 }) === true
      && canPromote({ evalPassRate: 0.75, baselineRate: 0.9, acceptance: 0.6, baselineAccept: 0.72, incidents: 1 }) === false,
      'AIC-695 灰度放量判定正确');

    const { maturityScore, ENDSTATE } = load('AIC-700', ['maturityScore', 'ENDSTATE']);
    ok(maturityScore(ENDSTATE) === 79, 'AIC-700 平台成熟度 11/14 ≈ 79');

    const { validateCommit } = load('AIC-709', ['validateCommit']);
    ok(validateCommit(['a.ts'], ['feat']).ok === true
      && validateCommit(['a.ts'], ['feat', 'style']).ok === false
      && validateCommit(['a.ts'], ['style']).ok === false, 'AIC-709 提交意图单一性校验');

    const { decideLead } = load('AIC-711', ['decideLead']);
    ok(decideLead({ risk: 'low', repeat: true, aiConfidence: 0.9 }) === 'ai'
      && decideLead({ risk: 'high', repeat: true, aiConfidence: 0.9 }) === 'human'
      && decideLead({ risk: 'low', repeat: false, aiConfidence: 0.6 }) === 'pair', 'AIC-711 主导权三态判定');

    const { retro } = load('AIC-715', ['retro']);
    const rt = retro([
      { rework: 3, failCause: '上下文不足' }, { rework: 4, failCause: '上下文不足' },
      { rework: 2, failCause: 'prompt含糊' },
    ]);
    ok(rt.topCause === '上下文不足' && rt.waste === 7, 'AIC-715 返工归因 topCause 与浪费量正确');

    const { alignTerm } = load('AIC-716', ['alignTerm']);
    const at = alignTerm('给灰度开关加个配置');
    ok(at.id === 'featureFlag' && at.hint.includes('release/debug'), 'AIC-716 统一术语映射正确');

    const { asyncCard } = load('AIC-717', ['asyncCard']);
    const ac = asyncCard({ spec: 's', acceptance: ['a'], files: ['List.tsx'], questions: ['q?'], risk: '低' });
    ok(ac.status === 'ai-working' && ac.handoff.pending[0] === 'q?', 'AIC-717 异步任务卡交接信息完整');

    const { pickByProfile } = load('AIC-721', ['pickByProfile']);
    ok(pickByProfile({ long: false }, 2) === 'model-cheap' && pickByProfile({ long: true }, 10) === 'model-strong',
      'AIC-721 按能力画像与预算选模型');

    const { degrade } = load('AIC-723', ['degrade']);
    ok(degrade('timeout', { model: 'main' }, { allowDegrade: true, remaining: 5 }).model === 'fast-model'
      && degrade('quality', { model: 'main' }, { allowDegrade: true, remaining: 5 }).action === 'retry',
      'AIC-723 降级策略按原因决策');

    const { twoStage } = load('AIC-725', ['twoStage']);
    const ts = twoStage(['login', 'list', 'pay', 'button'], s => s.length, s => 'checked:' + s, 2);
    ok(ts.map(x => x.verdict).join(',') === 'checked:button,checked:login', 'AIC-725 两阶段粗排+精判');

    const { corroborate } = load('AIC-727', ['corroborate']);
    const cb = corroborate([
      { claim: 'API 已弃用', source: 'changelog' }, { claim: 'API 已弃用', source: 'changelog' },
      { claim: '性能差', source: null },
    ]);
    ok(cb.consensus.join(',') === 'API 已弃用' && cb.ignored === 1, 'AIC-727 无来源结论不计入共识');

    const { pairedAB } = load('AIC-729', ['pairedAB']);
    const pab = pairedAB([1, 2, 3], t => t + 1, t => t, (a, b) => (a > b ? 'A' : 'B'));
    ok(pab.aWin === 3 && pab.bWin === 0 && pab.winner === 'A', 'AIC-729 配对 A/B 净胜统计');

    const { paretoFront } = load('AIC-730', ['paretoFront']);
    const pf = paretoFront([
      { name: 'cheap', cost: 1, quality: 0.7 }, { name: 'mid', cost: 3, quality: 0.85 },
      { name: 'strong', cost: 8, quality: 0.93 }, { name: 'bad', cost: 5, quality: 0.8 },
    ]);
    ok(pf.map(c => c.name).join(',') === 'cheap,mid,strong', 'AIC-730 剔除被支配的 bad 配置');

    const { route } = load('AIC-733', ['route']);
    ok(route({ sensitive: true, difficulty: 'high' }).target === 'local'
      && route({ sensitive: false, difficulty: 'low', confidenceLow: true }).target === 'cloud',
      'AIC-733 敏感优先本地、低置信云端兜底');

    const { orderContext } = load('AIC-552', ['orderContext']);
    const oc = orderContext({ before: 'b', after: 'a', imports: ['x'] },
      [{ content: 'r', priority: 7 }]);
    ok(oc[0].type === 'cursor-before' && oc[1].type === 'related' && oc[2].type === 'cursor-after'
      && oc[3].type === 'imports', 'AIC-552 IDE 上下文按权重降序排列');

    const { auditImports } = load('AIC-507', ['auditImports']);
    const ai = auditImports("import x from 'lodash'; import y from 'not-in-lock'", { lodash: '4.17.21' });
    ok(ai.length === 1 && ai[0].pkg === 'not-in-lock' && ai[0].type === 'hallucinated-dependency',
      'AIC-507 依赖幻觉检出未在 lockfile 的包');
  });

  H.done(7);
})();
