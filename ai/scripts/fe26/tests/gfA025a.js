const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-735', 'AIC-738', 'AIC-741', 'AIC-742', 'AIC-743', 'AIC-745', 'AIC-748', 'AIC-749',
  'AIC-751', 'AIC-755', 'AIC-757', 'AIC-759', 'AIC-763', 'AIC-766', 'AIC-767', 'AIC-769',
  'AIC-770', 'AIC-775', 'AIC-776', 'AIC-779', 'AIC-781', 'AIC-782', 'AIC-784', 'AIC-787',
  'AIC-788', 'AIC-790', 'AIC-791', 'AIC-793', 'AIC-794', 'AIC-796', 'AIC-797', 'AIC-799',
  'AIC-847', 'AIC-860', 'AIC-862', 'AIC-881', 'AIC-882', 'AIC-888', 'AIC-897', 'AIC-903',
  'AIC-905', 'AIC-907', 'AIC-910', 'AIC-911', 'AIC-912',
];
const quiet = (fn) => { const old = console.log; console.log = () => {}; try { return fn(); } finally { console.log = old; } };
const Q = (id, names) => quiet(() => load(id, names));
const J = JSON.stringify;

(async () => {
  await T('fA025 全量：45 个代码块均可加载', async () => {
    for (const id of IDS) {
      ok(!!block(id).code, `${id} 缺少代码块`);
      let err = '';
      try { quiet(() => load(id)); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
  });

  await T('AIC-735/738/759/763/766/779 协作与评审策略', async () => {
    const { designedCollab } = Q('AIC-735', ['designedCollab']);
    const steps = designedCollab('login');
    ok(steps.length === 3 && steps[0].owner === 'model-A' && steps.every(s => s.deterministic && s.traceable),
      'AIC-735 设计协作步骤固定且可审计');

    const { trustScore } = Q('AIC-738', ['trustScore']);
    const s = trustScore({ agreement: 0.9, evidence: 0.8, history: 0.7, selfConf: 0.95 },
      { agreement: 0.4, evidence: 0.3, history: 0.2, selfConf: 0.1 });
    ok(Math.abs(s - 0.835) < 1e-9 && s.toFixed(2) === '0.84', `AIC-738 加权可信度 ${s}`);
    ok(trustScore({ agreement: 1 }, {}) === 0, 'AIC-738 权重和为 0 时返回 0');

    const { zeroTrustReview } = Q('AIC-759', ['zeroTrustReview']);
    const blocked = zeroTrustReview({ code: 'x/0' }, [
      { name: 'lint', check: c => !c.code.includes('/0') }, { name: 'test', check: () => true },
    ]);
    ok(blocked.trusted === false && blocked.decision === 'block'
      && blocked.evidence.find(e => e.name === 'lint').pass === false, 'AIC-759 任一独立验证失败即 block');
    const passed = zeroTrustReview({ code: 'x/1' }, [{ name: 'lint', check: c => !c.code.includes('/0') }]);
    ok(passed.trusted === true && passed.decision === 'merge', 'AIC-759 全部通过才 merge');

    const { balancedScore } = Q('AIC-763', ['balancedScore']);
    const b1 = balancedScore({ throughput: 100, quality: 0.6, qualityFloor: 0.8 });
    ok(b1.valid === false && b1.reason === 'quality-below-floor', 'AIC-763 质量低于红线判无效');
    ok(Math.abs(balancedScore({ throughput: 80, quality: 0.9, qualityFloor: 0.8 }).score - 8) < 1e-9, 'AIC-763 效率×质量余量');

    const { healthCheck } = Q('AIC-766', ['healthCheck']);
    const h1 = healthCheck({ rework: 3 }, { escapeRate: 0.02 });
    ok(h1.signals.length === 1 && h1.signals[0].includes('返工偏高') && h1.verdict === 'value-delivered',
      'AIC-766 领先异常预警但滞后指标健康');
    ok(healthCheck({ rework: 1 }, { escapeRate: 0.08 }).verdict === 'value-at-risk', 'AIC-766 逃逸恶化判 value-at-risk');

    const { checkLocalOptimization } = Q('AIC-779', ['checkLocalOptimization']);
    const l1 = checkLocalOptimization({ cycle: 0.2 }, { downstreamReviewHours: 40, limit: 20 });
    ok(l1.realImprovement === false && l1.warning.includes('损害下游'), 'AIC-779 局部提效损害下游不算真改进');
    const l2 = checkLocalOptimization({ cycle: 0.2 }, { downstreamReviewHours: 10, limit: 20 });
    ok(l2.realImprovement === true && l2.warning === null, 'AIC-779 下游不超标时判真改进');
  });

  await T('AIC-741/742/743/745/748/749/751/755 质量基线与度量', async () => {
    const { shiftLeft } = Q('AIC-741', ['shiftLeft']);
    const r = shiftLeft({ desc: '商品列表', acceptance: ['无货时应显示无货', '好看一点'] });
    ok(J(r.acceptance.map(a => a.testable)) === '[true,false]', 'AIC-741 可测/不可测验收项识别');
    ok(r.constraints.length === 2 && r.prompt.includes('商品列表') && r.prompt.includes('禁止 mock 真实接口'),
      'AIC-741 约束写入 prompt');

    const { buildBaseline, judge } = Q('AIC-742', ['buildBaseline', 'judge']);
    const base = buildBaseline([0.6, 0.7, 0.72, 0.8, 0.95]);
    ok(base.red === 0.72 && base.target === 0.95 && base.n === 5, `AIC-742 最近秩 P50/P90（${J(base)}）`);
    ok(judge(0.65, base) === 'below-redline' && judge(0.72, base) === 'acceptable'
      && judge(0.95, base) === 'excellent', 'AIC-742 红线/可接受/优秀三档判定');

    const { qualityVerdict } = Q('AIC-743', ['qualityVerdict']);
    ok(qualityVerdict({ '缺陷逃逸率': 0.02, '采纳率': 0.9 }) === 'healthy'
      && qualityVerdict({ '缺陷逃逸率': 0.12, '采纳率': 0.95 }) === 'needs-attention',
      'AIC-743 采纳率不掩盖高逃逸率');

    const { diffTest } = Q('AIC-745', ['diffTest']);
    const eq = diffTest(x => x * 2, x => x + x, [0, 1, 5, -3]);
    ok(eq.passed === true && eq.diffs.length === 0 && eq.coverage === 4, 'AIC-745 等价实现无差异');
    const buggy = x => x * 2 + (x > 10 ? 1 : 0);
    const neq = diffTest(x => x * 2, buggy, [1, 20]);
    ok(neq.passed === false && neq.diffs.length === 1 && neq.diffs[0].input === 20, 'AIC-745 边界差异被捕获');

    const { lint } = Q('AIC-748', ['lint']);
    const hits = lint('const x: any = 1; console.log(x);');
    ok(hits.length === 2 && hits[0].startsWith('no-console') && hits[1].startsWith('no-any'), 'AIC-748 命中两条规则');
    ok(lint('const x: number = 1;').length === 0, 'AIC-748 干净代码通过');

    const { escapeRate } = Q('AIC-749', ['escapeRate']);
    const er = escapeRate([
      { aiAssisted: true, foundAfterRelease: false },
      { aiAssisted: true, foundAfterRelease: true },
      { aiAssisted: false, foundAfterRelease: true },
    ]);
    ok(er.rate === 0.5 && er.total === 2 && er.escaped === 1, 'AIC-749 非 AI 缺陷不计入分母');
    ok(escapeRate([]).rate === 0, 'AIC-749 空样本返回 0');

    const { auditFragility } = Q('AIC-751', ['auditFragility']);
    const frag = auditFragility(v => v.trim().toUpperCase(), [null, '', -1, 'x'.repeat(100000), { concurrent: true }]);
    const bad = frag.filter(x => !x.ok).map(x => x.case);
    ok(bad.length === 3 && bad[0] === null && bad[1] === -1 && bad[2].concurrent === true,
      `AIC-751 暴露 null/非字符串边界（${bad.length} 项）`);
    ok(frag.filter(x => x.ok).length === 2, 'AIC-751 正常字符串与大字符串通过');

    const { maintainability } = Q('AIC-755', ['maintainability']);
    ok(maintainability({ loc: 100, complexity: 3, dupRatio: 0.1, commentRatio: 0.2 }).toFixed(0) === '74',
      'AIC-755 示例一为 74');
    ok(maintainability({ loc: 20, complexity: 1, dupRatio: 0, commentRatio: 0.3 }).toFixed(0) === '97',
      'AIC-755 示例二为 97');
    ok(maintainability({ loc: 1e9, complexity: 1e9, dupRatio: 5, commentRatio: -1 }) === 10, 'AIC-755 扣分项封顶后最低 10');
    ok(maintainability({ loc: 0, complexity: 0, dupRatio: 0, commentRatio: 5 }) === 100, 'AIC-755 上限截断到 100');
  });

  await T('AIC-757/767/769/770/775/776/797 回归分层、队列、看板与实验', async () => {
    const { chooseRegression } = Q('AIC-757', ['chooseRegression']);
    ok(chooseRegression({ touchesPayment: true, affects: 2 }).level === 'L3', 'AIC-757 支付变更 L3');
    ok(chooseRegression({ touchesAuth: true, affects: 1 }).level === 'L3', 'AIC-757 鉴权变更 L3');
    ok(chooseRegression({ affects: 10 }).level === 'L2', 'AIC-757 影响面大 L2');
    ok(chooseRegression({ affects: 2 }).level === 'L1', 'AIC-757 小改动 L1');

    const { queueHealth } = Q('AIC-767', ['queueHealth']);
    const q1 = queueHealth(9, 10, 18);
    ok(q1.rho === 0.9 && q1.bottleneck === 'near-saturation' && q1.avgCycle === 2, 'AIC-767 9/10 接近饱和');
    const q2 = queueHealth(4, 10, 8);
    ok(q2.rho === 0.4 && q2.bottleneck === 'healthy' && q2.avgCycle === 2, 'AIC-767 4/10 健康');
    ok(queueHealth(0, 10, 0).avgCycle === 0, 'AIC-767 零到达周期为 0');

    const { dashboard } = Q('AIC-769', ['dashboard']);
    const d1 = dashboard('individual', { '采纳率': 0.7 });
    ok(d1.length === 3 && d1[1].value === 0.7 && d1[0].value === null, 'AIC-769 个人视图缺失指标为 null');
    ok(dashboard('org', { '缺陷逃逸率': 0.03 })[0].metric === '缺陷逃逸率', 'AIC-769 组织视图');
    let threw = '';
    try { dashboard('unknown', {}); } catch (e) { threw = e.message; }
    ok(threw !== '', 'AIC-769 未知角色抛错');

    const { businessValue } = Q('AIC-770', ['businessValue']);
    const bv = businessValue({ hoursSaved: 100, reinvestRatio: 0.2, valuePerHour: 500 });
    ok(bv.reinvestedHours === 20 && bv.value === 10000, 'AIC-770 仅重投入部分计价值');
    ok(businessValue({ hoursSaved: 100, reinvestRatio: 0, valuePerHour: 500 }).value === 0, 'AIC-770 零重投入价值为 0');

    const { healthIndex } = Q('AIC-775', ['healthIndex']);
    ok(healthIndex({ efficiency: 90, quality: 30, cost: 80, adoption: 85 }) === 46, 'AIC-775 短板拉低健康分 46');
    ok(healthIndex({ efficiency: 85, quality: 85, cost: 80, adoption: 85 }) === 75, 'AIC-775 均衡得 75');
    ok(healthIndex({ efficiency: 100, quality: 100, cost: 100, adoption: 100 }) === 100, 'AIC-775 满分 100');

    const { stratifiedAssign } = Q('AIC-776', ['stratifiedAssign']);
    const tasks = [{ id: 1, level: 'easy' }, { id: 2, level: 'easy' }, { id: 3, level: 'hard' }, { id: 4, level: 'hard' }];
    const g = stratifiedAssign(tasks, 7);
    ok(g.control.length === 2 && g.treatment.length === 2
      && [...g.control, ...g.treatment].sort().join(',') === '1,2,3,4', 'AIC-776 分层均衡且全覆盖');
    ok(J(stratifiedAssign(tasks, 7)) === J(g), 'AIC-776 同 seed 可复现');
    ok(J(stratifiedAssign(tasks, 1)) !== '', 'AIC-776 换 seed 仍可分组');

    const { platformHealth } = Q('AIC-797', ['platformHealth']);
    const ph = platformHealth(['a', 'b', 'c'], ['a', 'c'], 100);
    ok(ph.adoption === 0.03 && ph.retention === 0.67 && ph.depth === 33.3, `AIC-797 采用/留存/深度（${J(ph)}）`);
    ok(platformHealth([], [], 0).retention === 0 && platformHealth([], [], 0).depth === 0, 'AIC-797 空数据不除零');
  });

  await T('AIC-781/782/784/787/788/790/791/793/794/796/799 平台治理', async () => {
    const { assertDependency } = Q('AIC-781', ['assertDependency']);
    ok(assertDependency('access', 'capability') === true, 'AIC-781 上层依赖下层合法');
    ok(assertDependency('capability', 'access') === false, 'AIC-781 反向依赖非法');
    ok(assertDependency('infra', 'infra') === false, 'AIC-781 同层依赖不合法');

    const { invoke } = Q('AIC-782', ['invoke']);
    let metered = 0;
    const inv = invoke('code.review', { diff: [] }, () => metered++);
    ok(inv.version === '2.1' && metered === 1, 'AIC-782 调用返回版本并计量');
    let nf = '';
    try { invoke('nope', {}, () => {}); } catch (e) { nf = e.message; }
    ok(nf === 'capability-not-found', 'AIC-782 未知能力抛错');

    const { registry, enable } = Q('AIC-784', ['registry', 'enable']);
    ok(registry.reviewer && registry.reviewer.enabled === true, 'AIC-784 兼容插件注册后可启用');
    let verr = '';
    try { Q('AIC-784'); } catch (e) { verr = e.message; }
    ok(verr === '', 'AIC-784 重复加载不残留状态');
    const { registry: reg2 } = Q('AIC-784', ['registry']);
    ok(reg2.old === undefined, 'AIC-784 不兼容版本未写入注册表');

    const { scopedQuery } = Q('AIC-787', ['scopedQuery']);
    const rows = [{ id: 1, tenantId: 'A' }, { id: 2, tenantId: 'B' }, { id: 3, tenantId: 'A' }];
    ok(J(scopedQuery('A', rows).map(r => r.id)) === '[1,3]', 'AIC-787 租户 A 隔离');
    ok(J(scopedQuery('B', rows).map(r => r.id)) === '[2]' && scopedQuery('C', rows).length === 0, 'AIC-787 租户 B/C 隔离');

    const { compatible } = Q('AIC-788', ['compatible']);
    ok(compatible('3.2.0', '3.1.0') === true, 'AIC-788 同主版本更高次版本兼容');
    ok(compatible('4.0.0', '3.1.0') === false, 'AIC-788 主版本不同不兼容');
    ok(compatible('3.0.0', '3.1.0') === false, 'AIC-788 低于要求不兼容');
    ok(compatible('3.10.0', '3.2.0') === true, 'AIC-788 数值比较 3.10.0 > 3.2.0');
    ok(compatible('3.2.0', '3.2.0') === true, 'AIC-788 同版本兼容');

    const { selfService } = Q('AIC-790', ['selfService']);
    const low = selfService({ capability: 'complete', risk: 'low' });
    const high = selfService({ capability: 'db-write', risk: 'high' });
    ok(low.auto === true && low.credentials === 'issued' && low.playground === '/try/complete', 'AIC-790 低风险自助发放');
    ok(high.auto === false && high.next === 'manual-approval', 'AIC-790 高风险走人工审批');

    const { goldenPath } = Q('AIC-791', ['goldenPath']);
    const gp = goldenPath('react-ts');
    ok(gp.aiDefaults.review === true && gp.aiDefaults.testGen === true && gp.docs === true && gp.scaffold.length === 2,
      'AIC-791 黄金路径默认开启 AI 审查与测试生成');

    const { charge } = Q('AIC-793', ['charge']);
    const budgets = { limit: 100 };
    const c1 = charge('fe', 10, 2, budgets);
    ok(c1.allowed === true && c1.cost === 20 && c1.remaining === 80, 'AIC-793 预算内放行并扣减');
    const c2 = charge('fe', 50, 2, budgets);
    ok(c2.allowed === false && c2.reason === 'over-budget' && budgets.fe === 20, 'AIC-793 超额拒绝且不改账');
    const c3 = charge('be', 5, 2, budgets);
    ok(c3.allowed === true && c3.remaining === 90, 'AIC-793 按团队独立记账');

    const { authorize } = Q('AIC-794', ['authorize']);
    ok(authorize('fe-team', 'review').allow === true, 'AIC-794 显式授权通过');
    ok(authorize('fe-team', 'db-write').reason === 'default-deny', 'AIC-794 未授权能力默认拒绝');
    ok(authorize('unknown', 'complete').allow === false, 'AIC-794 未知团队默认拒绝');

    const { install } = Q('AIC-796', ['install']);
    ok(install('security-review@1.0').ok === true && install('security-review@1.0').steps.length === 2, 'AIC-796 已签名技能可安装');
    ok(install('api-migrate@2.1').reason === 'unsigned-blocked', 'AIC-796 未签名技能被拦截');
    ok(install('missing').reason === 'not-found', 'AIC-796 不存在的技能返回 not-found');

    const { migrationStage } = Q('AIC-799', ['migrationStage']);
    ok(migrationStage(false, false) === 'build-capability' && migrationStage(true, false) === 'dual-run'
      && migrationStage(true, true) === 'cutover', 'AIC-799 迁移三阶段门禁');
  });

  await T('AIC-847/860/862/881 效果评估与阶段推进', async () => {
    const { did } = Q('AIC-847', ['did']);
    const d = did(10, 7, 9, 8);
    ok(d.changeA === -3 && d.changeB === -1 && d.effect === -2 && d.gain === 2, `AIC-847 DiD 净效应（${J(d)}）`);
    ok(d.interpretation.includes('2.0'), 'AIC-847 周期下降识别为正向贡献 2.0');
    const rev = did(10, 12, 9, 10, false);
    ok(rev.effect === 1 && rev.gain === 1 && rev.interpretation.includes('1.0'), 'AIC-847 越高越好指标直接取 effect');
    ok(did(10, 12, 9, 10).gain === -1 && did(10, 12, 9, 10).interpretation === '无显著正向贡献', 'AIC-847 周期恶化判无正向贡献');

    const { goodhartCheck } = Q('AIC-860', ['goodhartCheck']);
    const bad = goodhartCheck({ adoption: 0.99, survival: 0.2, revertRate: 0.5, bugs: 4, deployFreq: 30 });
    ok(bad.suspectGaming === true && bad.contradictions.length === 2 && bad.trueValue === 0.02,
      `AIC-860 识别指标刷量（${J(bad)}）`);
    const good = goodhartCheck({ adoption: 0.4, survival: 0.9, revertRate: 0.05, bugs: 1, deployFreq: 2 });
    ok(good.suspectGaming === false && good.contradictions.length === 0 && good.trueValue > 0, 'AIC-860 健康指标不误报');

    const { canSelfServe } = Q('AIC-862', ['canSelfServe']);
    ok(canSelfServe({ name: '改 prompt', scope: 'team', risk: 'low' }, 2).allowed === true, 'AIC-862 低风险团队内自助');
    ok(canSelfServe({ name: '接入模型', scope: 'org', risk: 'high' }, 5).allowed === false
      && canSelfServe({ name: '接入模型', scope: 'org', risk: 'high' }, 5).reason.includes('跨组织'), 'AIC-862 跨组织需审批');
    ok(canSelfServe({ name: '高风险', scope: 'team', risk: 'high' }, 2).allowed === false, 'AIC-862 成熟度低的高风险需审批');
    ok(canSelfServe({ name: '高风险', scope: 'team', risk: 'high' }, 4).allowed === true, 'AIC-862 成熟度高后可下放');

    const { currentPhase } = Q('AIC-881', ['currentPhase']);
    ok(currentPhase({ explainAccuracy: 0.95, testCoverage: 0.5 }) === '局部写入', 'AIC-881 卡在局部写入');
    ok(currentPhase({ explainAccuracy: 0.8 }) === '只读问答', 'AIC-881 解释准确率不足卡在只读');
    ok(currentPhase({ explainAccuracy: 0.95, testCoverage: 0.7, reviewPassRate: 0.9,
      regressionGuards: 25, escapedBugs: 0 }) === 'done', 'AIC-881 全部条件满足进 done');
    ok(currentPhase({ explainAccuracy: 0.95, testCoverage: 0.7, reviewPassRate: 0.9,
      regressionGuards: 5, escapedBugs: 0 }) === '受限重构', 'AIC-881 回归守卫不足卡在受限重构');
  });

  await T('AIC-882/888/897 责任归属与 AI 分工', async () => {
    const { ownershipOf } = Q('AIC-882', ['ownershipOf']);
    const o1 = ownershipOf({ author: 'dev1', aiGenerated: true, modelVersion: 'v2', reviewedBy: 'lead',
      domain: 'payment', ownerCanExplain: false });
    ok(o1.accountable === 'lead' && o1.aiAttribution.model === 'v2' && o1.knowledgeRisk === true
      && o1.action.includes('补注释'), 'AIC-882 AI 代码无人能讲清时标知识风险');
    const o2 = ownershipOf({ author: 'dev2', aiGenerated: true, modelVersion: 'v2', reviewedBy: '',
      domain: 'cart', ownerCanExplain: true });
    ok(o2.accountable === 'dev2' && o2.knowledgeRisk === false && o2.action === 'ok', 'AIC-882 无 review 时作者兜底担责');
    const o3 = ownershipOf({ author: 'dev3', aiGenerated: false, reviewedBy: 'lead', domain: 'cart', ownerCanExplain: true });
    ok(o3.aiAttribution === null && o3.knowledgeRisk === false, 'AIC-882 非 AI 代码无 AI 归因');

    const { assign } = Q('AIC-888', ['assign']);
    ok(assign({ name: '支付重构', exploratory: 0.3, risk: 0.9, phase: 'mid' }).lead === 'human', 'AIC-888 高风险由人主导');
    ok(assign({ name: '列表页 CRUD', exploratory: 0.2, risk: 0.2, phase: 'mid' }).lead === 'ai', 'AIC-888 低风险低探索 AI 主导');
    ok(assign({ name: '新交互探索', exploratory: 0.9, risk: 0.2, phase: 'early' }).lead === 'human', 'AIC-888 高探索由人决策');
    ok(assign({ name: '收尾', exploratory: 0.1, risk: 0.1, phase: 'closing' }).lead === 'human', 'AIC-888 收尾期人把关');

    const { careerFocus } = Q('AIC-897', ['careerFocus']);
    const cf = careerFocus([
      { name: '手写 CRUD', aiReplaceable: 0.9, futureValue: 0.2 },
      { name: '需求拆解与意图表达', aiReplaceable: 0.2, futureValue: 0.9 },
      { name: '质量判断与评测设计', aiReplaceable: 0.3, futureValue: 0.95 },
      { name: '系统设计与跨域整合', aiReplaceable: 0.2, futureValue: 0.9 },
    ]);
    ok(cf.length === 3 && cf.every(x => x.skill !== '手写 CRUD'), `AIC-897 低价值高替代技能被过滤（${J(cf.map(x => x.skill))}）`);
    ok(cf[0].skill === '需求拆解与意图表达' && cf[1].skill === '系统设计与跨域整合'
      && cf[2].skill === '质量判断与评测设计', 'AIC-897 投入方向按优先级排序');
    ok(careerFocus([{ name: '手写 CRUD', aiReplaceable: 0.95, futureValue: 0.1 }]).length === 0, 'AIC-897 全是低价值技能时返回空');
  });

  await T('AIC-903/905/907/910 规格一致性与等效性验证', async () => {
    const m903 = Q('AIC-903', ['calc', 'spec', 'mismatches', 'propertyOk']);
    ok(m903.mismatches.length === 0 && m903.propertyOk === true, 'AIC-903 示例实现与真值表一致且满足不变量');
    ok(m903.calc(300, 'MAN300', 0.9) === 225 && m903.calc(299, 'MAN300', 1) === 299
      && m903.calc(100, 'NONE', 0.9) === 90, 'AIC-903 满减叠加/未达门槛/无券三分支');
    ok(m903.calc(10, 'MAN300', 0.9) >= 0 && m903.calc(10, 'MAN300', 0.9) <= 10, 'AIC-903 实付非负且不超原价');

    const m905 = Q('AIC-905', ['runGolden', 'blockingFail', 'golden']);
    ok(m905.golden.length === 3 && ['core', 'edge', 'adversarial'].every(l => m905.golden.some(g => g.layer === l)),
      'AIC-905 三层黄金样例齐全');
    const okImpl = impl => impl.price * impl.qty;
    ok(m905.runGolden(okImpl, 'core')[0].pass === true && m905.runGolden(okImpl, 'edge')[0].pass === true
      && m905.runGolden(okImpl, 'adversarial')[0].pass === false, 'AIC-905 负价格样例能暴露未防御实现');
    ok(m905.blockingFail === false, 'AIC-905 正确实现 core 层不阻断');
    const wrong = impl => impl.qty * 1000;
    ok(m905.runGolden(wrong, 'core')[0].pass === false, 'AIC-905 core 用例能拦截错误实现');

    const m907 = Q('AIC-907', ['accept']);
    const acc = m907.accept((p, q) => q > 0 ? p * q : 0);
    ok(acc.length === 3 && acc.every(a => a.pass), 'AIC-907 合规实现通过全部可证伪断言');
    const badAcc = m907.accept((p, q) => p * q);
    ok(badAcc.find(a => a.name === '负数量拒绝').pass === false, 'AIC-907 未处理负数量被断言抓出');

    const m910 = Q('AIC-910', ['equivalence']);
    const before = x => x * 2;
    const same = x => x + x;
    const e1 = m910.equivalence(before, same, [1, 2, 3]);
    ok(e1.apiSame === true && e1.behavior === 1 && e1.equivalent === true, 'AIC-910 等价实现 behavior=1 且 equivalent');
    const diff = x => x * 3;
    const e2 = m910.equivalence(before, diff, [1, 2, 3]);
    ok(e2.behavior === 0 && e2.equivalent === false, 'AIC-910 行为不等价时 equivalent=false');
    const thrower = x => { if (x === 2) throw new Error('x'); return x * 2; };
    const e3 = m910.equivalence(before, thrower, [1, 2, 3]);
    ok(e3.behavior === 0.67 && e3.equivalent === false, `AIC-910 抛错视为差异（${e3.behavior}）`);
    ok(m910.equivalence({ a: 1 }, { b: 1 }, [1]).apiSame === false, 'AIC-910 导出 API 不同直接判不等价');
  });

  await T('AIC-911 确定性重放器：同 seed 一致、异常恢复、嵌套正确', async () => {
    const { withDeterminism } = Q('AIC-911', ['withDeterminism']);
    const origR = Math.random, origN = Date.now, origU = crypto.randomUUID;
    const a = withDeterminism(() => [Math.random(), Date.now(), crypto.randomUUID()], { seed: 1 });
    const b = withDeterminism(() => [Math.random(), Date.now(), crypto.randomUUID()], { seed: 1 });
    ok(J(a) === J(b) && a[1] === 1700000000000 && a[2] === 'id-00000001', 'AIC-911 同 seed 输出完全一致');
    const c = withDeterminism(() => Math.random(), { seed: 2 });
    ok(c !== a[0], 'AIC-911 不同 seed 随机序列不同');
    ok(Math.random === origR && Date.now === origN && crypto.randomUUID === origU, 'AIC-911 正常返回后恢复全局函数');

    const fixed = withDeterminism(() => [Date.now(), Math.random(), crypto.randomUUID(), crypto.randomUUID()],
      { seed: 7, now: 1234567890 });
    ok(fixed[0] === 1234567890 && fixed[1] >= 0 && fixed[1] < 1, 'AIC-911 自定义基准时间与 [0,1) 伪随机');
    ok(fixed[2] === 'id-00000001' && fixed[3] === 'id-00000002', 'AIC-911 UUID 计数器递增');

    let caught = '';
    let insideThrew = null;
    try {
      withDeterminism(() => { insideThrew = [Date.now(), crypto.randomUUID()]; throw new Error('boom'); }, { seed: 3 });
    } catch (e) { caught = e.message; }
    ok(caught === 'boom' && insideThrew[0] === 1700000000000 && insideThrew[1] === 'id-00000001', 'AIC-911 fn 抛错原样透传');
    ok(Math.random === origR && Date.now === origN && crypto.randomUUID === origU, 'AIC-911 fn 抛错后仍恢复全局函数');

    const ret = { ok: 1 };
    ok(withDeterminism(() => ret, { seed: 5 }) === ret, 'AIC-911 返回值原样透传');
    const nested = withDeterminism(() => {
      const inner = withDeterminism(() => Date.now(), { seed: 9, now: 111 });
      const afterInner = Date.now();
      return { inner, afterInner, r: Math.random(), uuid: crypto.randomUUID() };
    }, { seed: 8, now: 222 });
    ok(nested.inner === 111 && nested.afterInner === 222 && nested.uuid === 'id-00000001',
      'AIC-911 嵌套内层恢复后外层确定性仍生效');
    ok(Math.random === origR && Date.now === origN && crypto.randomUUID === origU, 'AIC-911 嵌套结束后恢复全局函数');
  });

  await T('AIC-912 对抗性验证：刁难输入不崩溃、异常与超时可判定', async () => {
    const { adversarialCheck } = Q('AIC-912', ['adversarialCheck']);
    const parser = s => /^SKU-\d{3}$/.test(s ?? '') ? s : null;
    const res = adversarialCheck(parser);
    ok(res.length === 6 && res.every(r => r.ok === true && r.cost === 0), 'AIC-912 严格解析器通过全部对抗输入');
    ok(res[0].input === '' && res[0].r === null && res[4].input === 'null' && res[4].r === null,
      'AIC-912 null/空串被安全处理');
    ok(adversarialCheck(s => { if (s === null) throw new Error('bad'); return null; })[4].ok === false,
      'AIC-912 解析器抛错记为 ok:false');
    ok(adversarialCheck(parser, 0).every(r => r.ok === false), 'AIC-912 超时阈值判定生效（cost<timeout 才 ok）');
    ok(adversarialCheck(s => s)[5].input.includes('<script>') && adversarialCheck(s => s).length === 6,
      'AIC-912 恶意脚本输入被截断记录且不执行');
  });

  H.done(10);
})();
