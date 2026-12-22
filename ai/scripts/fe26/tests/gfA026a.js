const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-915', 'AIC-918', 'AIC-920', 'AIC-925', 'AIC-927', 'AIC-928', 'AIC-929', 'AIC-932',
  'AIC-933', 'AIC-935', 'AIC-938', 'AIC-944', 'AIC-945', 'AIC-946', 'AIC-948', 'AIC-949',
  'AIC-951', 'AIC-954', 'AIC-957', 'AIC-958', 'AIC-959', 'AIC-961', 'AIC-962', 'AIC-964',
  'AIC-966', 'AIC-967', 'AIC-968', 'AIC-969', 'AIC-970', 'AIC-973', 'AIC-979', 'AIC-981',
  'AIC-982', 'AIC-983', 'AIC-985', 'AIC-988', 'AIC-990', 'AIC-991', 'AIC-994', 'AIC-997',
  'AIC-998', 'AIC2-001', 'AIC2-003',
];
const quiet = (fn) => { const old = console.log; console.log = () => {}; try { return fn(); } finally { console.log = old; } };
const Q = (id, names, stubs) => quiet(() => load(id, names, stubs));
const J = JSON.stringify;

(async () => {
  await T('fA026 全量：43 个代码块均可加载', async () => {
    for (const id of IDS) {
      ok(!!block(id).code, `${id} 缺少代码块`);
      let err = '';
      try { quiet(() => load(id)); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
    // AIC2-002 为 HTML 规则示例、AIC2-004 为 YAML 资产元数据，均无 JS/TS 代码块
    ok(!IDS.includes('AIC2-002') && !IDS.includes('AIC2-004'), '两张非代码题卡不纳入代码块断言');
  });

  await T('AIC-915/918/920/925 语义冲突、契约先行、意图合并与分层规则', async () => {
    const { semanticConflict } = Q('AIC-915', ['semanticConflict']);
    const truth = [{ coupon: 'A', discount: 0.9, expect: 90 }, { coupon: 'A', discount: 1, expect: 100 }];
    const same = semanticConflict([{ name: 'A', fn: (c, d) => 100 * d }, { name: 'B', fn: (c, d) => Math.min(100, 100 * d) }], truth);
    ok(same.conflict === false && J(same.results[0].outputs) === '[90,100]' && J(same.results[1].outputs) === '[90,100]',
      'AIC-915 等价实现不误报冲突');
    const diverge = semanticConflict([
      { name: 'A', fn: (c, d) => 100 * d },
      { name: 'B', fn: (c, d) => c === 'A' && d === 0.9 ? 91 : 100 },
    ], truth);
    ok(diverge.conflict === true, 'AIC-915 输出不一致即判语义冲突');
    const bothBad = semanticConflict([
      { name: 'A', fn: () => 100 },
      { name: 'B', fn: () => 100 },
    ], truth);
    ok(bothBad.conflict === true, 'AIC-915 同样错误但与真值表不符也判冲突');

    const { canTransition, verifyContract } = Q('AIC-918', ['canTransition', 'verifyContract']);
    ok(canTransition('sending', 'sent') && !canTransition('sending', 'read') && canTransition('failed', 'sending'),
      'AIC-918 合法/非法状态转换判定');
    ok(verifyContract().length === 0, 'AIC-918 转换表契约门禁全通过');

    const { intentCoverage, cases, merged } = Q('AIC-920', ['intentCoverage', 'cases', 'merged', 'implA', 'implB']);
    const cov = intentCoverage([{ name: 'A', fn: (v) => (v ?? 0) }, { name: 'B', fn: (v) => (v == null ? v : Math.min(100, v)) }]);
    ok(cov.length === 2 && J(cov[0].coveredBy) === '["A"]' && J(cov[1].coveredBy) === '["B"]',
      `AIC-920 两方案意图各自覆盖（${J(cov)}）`);
    ok(cases.every(c => c.ok(merged)) && merged(null) === 0 && merged(1e9) === 100, 'AIC-920 超集合保留双方意图');

    const { finalPrice, layers } = Q('AIC-925', ['finalPrice', 'layers']);
    ok(layers.length === 4 && layers.map(l => l.name).join(',') === 'base,category,promo,coupon', 'AIC-925 四层管线顺序');
    ok(finalPrice({ price: 400, cat: 'digital' }, 'VIP') === 297, 'AIC-925 400 数码 VIP → 297');
    ok(finalPrice({ price: 400, cat: 'book' }, 'VIP') === 315, 'AIC-925 400 非数码 VIP → 315（不满减阈值）');
    ok(finalPrice({ price: 400, cat: 'book' }) === 350, 'AIC-925 400 非数码无券 → 350');
    ok(finalPrice({ price: 200, cat: 'digital' }, 'VIP') === 171, 'AIC-925 200 数码 VIP → 171');
    ok(finalPrice({ price: 100, cat: 'book' }) === 100, 'AIC-925 100 非数码无券 → 100');
  });

  await T('AIC-927/928/929/932/933/935/938 溯源、决策记录、哈希链审计与采样', async () => {
    const { traceLine, manifest } = Q('AIC-927', ['traceLine', 'manifest']);
    const t = traceLine(manifest, 50);
    ok(t && t.session === 's-1024' && t.round === 7 && t.promptVersion === 'p-v13' && t.model === 'gpt-x@2026-11-01',
      'AIC-927 行号反查到会话/轮次/prompt/模型');
    ok(traceLine(manifest, 42) && traceLine(manifest, 58) && traceLine(manifest, 41) === null && traceLine(manifest, 59) === null,
      'AIC-927 行号区间边界闭区间，区间外返回 null');

    const { toComment, decision } = Q('AIC-928', ['toComment', 'decision']);
    const c = toComment(decision);
    ok(c.startsWith('/* ADR:') && c.includes(decision.choice) && c.includes('why:') && c.includes('rejected:')
      && c.includes('浮点数 + toFixed') && c.includes('仍需') === false, 'AIC-928 ADR 注释含选型/理由/被否方案');
    ok(c.includes('避免浮点误差导致对账不平') && c.includes('边界仍会丢精度'), 'AIC-928 关键依据完整保留');

    const { makeRecord, verifyChain, hash } = Q('AIC-929', ['makeRecord', 'verifyChain', 'hash']);
    const r1 = makeRecord('0', { actor: 'alice', outHash: 1 });
    const r2 = makeRecord(r1.hash, { actor: 'bob', outHash: 2 });
    const r3 = makeRecord(r2.hash, { actor: 'carol', outHash: 3 });
    ok(verifyChain([r1, r2, r3]) === true, 'AIC-929 完整哈希链校验通过');
    ok(verifyChain([{ body: r1.body.replace('alice', 'mallory'), hash: r1.hash }, r2, r3]) === false,
      'AIC-929 篡改首条 body 重算哈希不匹配被抓出');
    ok(verifyChain([r1, { body: r2.body.replace('bob', 'x'), hash: hash(r2.body.replace('bob', 'x')) }, r3]) === false,
      'AIC-929 篡改 body 并重算自身哈希仍因下一条 prev 断链被抓出');
    ok(verifyChain([r1, { body: JSON.stringify({ actor: 'bob', prev: 999, at: 1 }), hash: hash(JSON.stringify({ actor: 'bob', prev: 999, at: 1 })) }]) === false,
      'AIC-929 伪造 prev 指针断链被抓出');

    const { lineage, codeAt } = Q('AIC-932', ['lineage', 'codeAt']);
    ok(J(lineage([{ id: 1, parent: null, code: 'v1' }, { id: 2, parent: 1, code: 'v2' },
      { id: 3, parent: 1, code: 'v2-fork' }], 3)) === '[1,3]', 'AIC-932 分叉轮次回溯链路 [1,3]');
    ok(codeAt([{ id: 1, parent: null, code: 'v1' }, { id: 3, parent: 1, code: 'v2-fork' }], 3) === 'v2-fork', 'AIC-932 轮次对应代码');
    ok(codeAt([], 1) === undefined && J(lineage([], 1)) === '[]', 'AIC-932 未知轮次返回空');

    const { gate } = Q('AIC-933', ['gate']);
    ok(J(gate('const k = crypto.getRandomValues(new Uint8Array(16))')) === '["标准算法已知向量"]',
      'AIC-933 仅缺标准向量时逐条报出');
    const g2 = gate("const secret = 'abcdefgh12345678'; const x = 1;");
    ok(g2.includes('无硬编码密钥') && g2.includes('使用安全随机源') && g2.includes('标准算法已知向量'),
      'AIC-933 硬编码密钥/非安全随机/无算法向量均被拦截');
    ok(gate('crypto.getRandomValues(buf); // aes-256-gcm').length === 0, 'AIC-933 满足三项约束时放行');

    const { buildCommitTrailer } = Q('AIC-935', ['buildCommitTrailer']);
    const m = { lines: [{ file: 'price.ts', from: 10, to: 20, session: 's-9', round: 3, promptVersion: 'p7', model: 'gpt-x@v2' }] };
    const trailer = buildCommitTrailer(m, 'price.ts', [12]);
    ok(trailer.includes('AI-Session: s-9') && trailer.includes('AI-Round: 3')
      && trailer.includes('AI-Prompt-Version: p7') && trailer.includes('AI-Model: gpt-x@v2'), 'AIC-935 commit trailer 四个锚点齐全');
    ok(buildCommitTrailer(m, 'price.ts', [30]) === '' && buildCommitTrailer(m, 'other.ts', [12]) === '',
      'AIC-935 行号或文件不匹配返回空');

    const { shouldSample } = Q('AIC-938', ['shouldSample']);
    ok(shouldSample({ traceId: 'x', highRisk: true, success: false, model: 'gpt-x' }, 0) === true, 'AIC-938 高危全留');
    ok(shouldSample({ traceId: 'x', highRisk: false, success: false, model: 'gpt-x' }, 0) === true, 'AIC-938 失败全留');
    ok(shouldSample({ traceId: 'x', highRisk: false, success: true, model: 'experimental' }, 0) === true, 'AIC-938 实验模型全留');
    const rec = { traceId: 't1', highRisk: false, success: true, model: 'gpt-x' };
    ok(shouldSample(rec, 0) === false && shouldSample(rec, 1) === true, 'AIC-938 普通记录按采样率判定');
    ok(shouldSample(rec) === shouldSample({ ...rec }), 'AIC-938 同 traceId 确定性采样结果一致');
  });

  await T('AIC-944/945/946/948/949/951 上下文选取、前缀缓存与约束守卫', async () => {
    const { evaluate } = Q('AIC-944', ['evaluate']);
    const tasks = [{ allCode: ['a.ts', 'price.ts', 'b.ts'], query: 'price', expect: 'ok' }];
    const full = evaluate('full', tasks, () => true);
    const rag = evaluate('rag', tasks, () => true);
    ok(full.strategy === 'full' && full.cost === 3 && full.passRate === 1, 'AIC-944 全量上下文成本 3');
    ok(rag.strategy === 'rag' && rag.cost === 1 && rag.passRate === 1, 'AIC-944 检索上下文成本 1');
    ok(evaluate('full', tasks, (ctx) => ctx.length === 1).passRate === 0
      && evaluate('rag', tasks, (ctx) => ctx.length === 1).passRate === 1, 'AIC-944 同一质量门槛下 RAG 更省');

    const { buildDebugContext } = Q('AIC-945', ['buildDebugContext']);
    const msgs = [1, 2, 3, 4, 5, 6].map(i => ({ id: i, seq: i, text: i === 2 ? 'ERROR 500' : 'ok' }));
    const ctx = buildDebugContext(msgs, { query: 'ERROR', centerId: 5, span: 1 });
    ok(ctx.map(m => m.id).join(',') === '2,4,5,6', `AIC-945 命中+时间窗合并去重排序（${ctx.map(m => m.id)}）`);
    ok(ctx.every(m => m.source === 'msg-' + m.id), 'AIC-945 每段带来源消息 ID');
    const emptyWin = buildDebugContext(msgs, { query: 'ZZZ', centerId: 99 });
    ok(emptyWin.length === 0, 'AIC-945 无命中无中心返回空');
    const onlyHit = buildDebugContext(msgs, { query: 'ERROR', centerId: 2, span: 0 });
    ok(onlyHit.length === 1 && onlyHit[0].id === 2, 'AIC-945 span=0 只保留中心与命中');

    const { buildPrompt } = Q('AIC-946', ['buildPrompt']);
    const p1 = buildPrompt({ rules: ['用TS', '禁止 any'], projectMap: 'src/*', task: '改价格', sessionId: 's1' });
    const p2 = buildPrompt({ rules: ['用TS', '禁止 any'], projectMap: 'src/*', task: '改库存', sessionId: 's2' });
    ok(p1.prefix === p2.prefix, 'AIC-946 任务/会话变化不影响稳定前缀');
    ok(p1.prefix.includes('用TS') && p1.prefix.includes('src/*') && !p1.prefix.includes('s1') && !p1.prefix.includes('改价格'),
      'AIC-946 前缀只含稳定内容，会话与任务放后缀');
    ok(p1.suffix.includes('会话:s1') && p1.suffix.includes('任务:改价格') && p1.suffix !== p2.suffix, 'AIC-946 变动内容在后缀');

    const { tools } = Q('AIC-948', ['tools', 'files']);
    const paths = tools.searchSymbol('computePrice');
    ok(J(paths) === '["price.ts"]', 'AIC-948 符号检索定位文件');
    ok(tools.readFile('price.ts', [0, 1]) === 'function computePrice(){}', 'AIC-948 按行区间读取片段');
    ok(tools.readFile('missing.ts', [0, 1]) === '', 'AIC-948 缺失文件返回空串');
    ok(tools.searchSymbol('nope').length === 0, 'AIC-948 无命中返回空数组');

    const { buildTaskContext } = Q('AIC-949', ['buildTaskContext']);
    const tc1 = buildTaskContext({ skuId: 'A001', copy: '限时5折' });
    const tc2 = buildTaskContext({ skuId: 'B002', copy: '满减' });
    ok(tc1.baseVersion === 'base-v3' && tc1.system === tc2.system && tc1.system.includes('用设计系统组件')
      && tc1.system.includes('Banner,CouponCard'), 'AIC-949 共享基线 system 逐字一致');
    ok(tc1.task === '商品:A001 文案:限时5折' && tc2.task === '商品:B002 文案:满减', 'AIC-949 任务只拼变量槽');

    const { verifyConstraints, sendWithGuard } = Q('AIC-951', ['verifyConstraints', 'sendWithGuard']);
    const OK_CTX = '必须处理空值 金额用整数分 禁止硬编码密钥';
    ok(J(verifyConstraints('只说了用TS')) === '["必须处理空值","金额用整数分","禁止硬编码密钥"]', 'AIC-951 缺失约束全列出');
    ok(verifyConstraints(OK_CTX).length === 0 && sendWithGuard(OK_CTX) === OK_CTX, 'AIC-951 约束完整时放行');
    let msg = '';
    try { sendWithGuard('必须处理空值'); } catch (e) { msg = e.message; }
    ok(msg.includes('约束缺失') && msg.includes('金额用整数分') && msg.includes('禁止硬编码密钥'), 'AIC-951 缺约束拒绝发送并告警');
  });

  await T('AIC-954/957/958/959/961/962 重构副作用、状态机与安全网', async () => {
    const { compareEffects, recordEffects } = Q('AIC-954', ['compareEffects', 'recordEffects']);
    const oldB = ctx => { ctx.fetch('/list'); };
    const newB = ctx => { ctx.fetch('/list'); ctx.fetch('/list'); };
    const eff = compareEffects(oldB, newB);
    ok(eff.equal === false && J(eff.old) === '["fetch:/list"]' && J(eff.new) === '["fetch:/list","fetch:/list"]',
      'AIC-954 多一次请求被副作用录制抓出');
    ok(compareEffects(oldB, oldB).equal === true, 'AIC-954 行为一致判 equal');
    ok(J(recordEffects(c => c.setTimer())) === '["timer"]', 'AIC-954 定时器副作用也被记录');

    const { canTo, allTransitionTests } = Q('AIC-957', ['canTo', 'allTransitionTests']);
    const cs = allTransitionTests();
    ok(cs.length === 25, 'AIC-957 枚举 5×5 全部转换组合');
    ok(cs.filter(c => c.legal).length === 6, 'AIC-957 合法转换共 6 条');
    const edge = cs.find(c => c.from === 'read' && c.to === 'recalled');
    ok(edge && edge.legal === true && canTo('read', 'recalled') === true, 'AIC-957 已读→撤回合法边界保留');
    ok(canTo('recalled', 'read') === false && canTo('sending', 'read') === false, 'AIC-957 非法转换被拒绝');

    const { executeStep, steps } = Q('AIC-958', ['executeStep', 'steps']);
    ok(steps.length === 3 && steps.every(s => s.verify && s.rollback), 'AIC-958 每步都有验证与回滚方案');
    ok(executeStep(steps[0], () => true) === '1 完成，可独立回滚', 'AIC-958 验证通过输出完成信息');
    let smsg = '';
    try { executeStep(steps[1], () => false); } catch (e) { smsg = e.message; }
    ok(smsg.includes('步骤2') && smsg.includes('revert commit-2'), 'AIC-958 验证失败立即停止并提示回滚');

    const { canDelete, hasDynamicCall } = Q('AIC-959', ['canDelete', 'hasDynamicCall']);
    const d1 = canDelete('computeDiscount', { staticRefs: [], runtimeHits: 0, inDomainList: true });
    ok(d1.safe === false && J(d1.reasons) === '["领域核心逻辑"]', 'AIC-959 领域核心逻辑禁止删除');
    ok(canDelete('helper', { staticRefs: [], runtimeHits: 0, inDomainList: false }).safe === true, 'AIC-959 无风险符号可删');
    const d2 = canDelete('helper', { staticRefs: ['obj[helper]'], runtimeHits: 1, inDomainList: false });
    ok(d2.safe === false && d2.reasons.includes('运行时有调用') && d2.reasons.includes('可能被动态调用'),
      'AIC-959 运行时调用与动态调用都被标记');
    ok(hasDynamicCall('helper', ['obj[helper]']) === true && hasDynamicCall('helper', ['helper()']) === false,
      'AIC-959 动态调用启发式识别');

    const { usePriceLogic, monitor } = Q('AIC-961', ['usePriceLogic', 'monitor'],
      { newComputePrice: x => x * 2, oldComputePrice: x => x });
    const base = { flag: { newPrice: true }, grayHit: () => true, input: 5 };
    ok(usePriceLogic(base) === 10 && usePriceLogic({ ...base, grayHit: () => false }) === 5
      && usePriceLogic({ ...base, flag: { newPrice: false } }) === 5, 'AIC-961 开关+灰度命中走新逻辑，否则回退旧逻辑');
    ok(J(monitor({ errorRate: 0.05, p95: 800 }, { errorRate: 0.01, p95: 500 })) === '["errorRate","p95"]', 'AIC-961 双指标越线触发回滚');
    ok(monitor({ errorRate: 0.005, p95: 400 }, { errorRate: 0.01, p95: 500 }).length === 0, 'AIC-961 指标正常不触发');

    const { assertStrength } = Q('AIC-962', ['assertStrength']);
    const weak = assertStrength([{ asserts: [1, 2], branches: ['a', 'b'] }], [{ asserts: [1], branches: ['a'] }]);
    ok(weak.ok === false && weak.before.assertions === 2 && weak.before.branches === 2
      && weak.after.assertions === 1 && weak.after.branches === 1, 'AIC-962 断言/分支减少判测试被改弱');
    ok(assertStrength([{ asserts: [1, 2], branches: ['a'] }], [{ asserts: [1, 2, 3], branches: ['a', 'b'] }]).ok === true,
      'AIC-962 断言与分支增加判通过');
    ok(assertStrength([{ asserts: [1], branches: ['a'] }], [{ asserts: [1], branches: ['a'] }]).ok === true,
      'AIC-962 等强不改判通过');
  });

  await T('AIC-964/966/967/968/969/970/973 重构门禁与规范治理', async () => {
    const { refactorGate } = Q('AIC-964', ['refactorGate']);
    const g1 = refactorGate({ behaviorDiff: { passed: true, failures: [] }, testStrength: { ok: true },
      scopeGuard: { ok: false, violations: ['package.json'] }, risk: { score: 2, level: '低' } });
    ok(g1.pass === false && J(g1.blockers) === '["变更范围: 越界改动: package.json"]'
      && g1.summary === '拦截：1项未通过', 'AIC-964 单守卫失败精确拦截');
    const g0 = refactorGate({});
    ok(g0.pass === false && J(g0.blockers) === '["无守卫数据"]', 'AIC-964 空 checks 返回 blockers=["无守卫数据"]');
    ok(refactorGate().blockers.join() === '无守卫数据' && refactorGate(null).pass === false, 'AIC-964 缺省/null fail-closed');
    const g2 = refactorGate({ behaviorDiff: { passed: false, failures: ['x'] }, testStrength: { ok: false },
      scopeGuard: { ok: false, violations: ['a.ts'] }, risk: { score: 90, level: '高' } });
    ok(g2.pass === false && g2.blockers.length === 4 && J(g2.blockers) === '["变更范围: 越界改动: a.ts","测试强度: 测试被改弱","行为等价: 差分校验未通过","风险分: 风险过高(90)"]',
      `AIC-964 四守卫失败全部列出并按守卫名排序（${J(g2.blockers)}）`);
    const g3 = refactorGate({ behaviorDiff: { passed: true, failures: [] }, testStrength: { ok: true },
      scopeGuard: { ok: true, violations: [] }, risk: { score: 2, level: '低' } });
    ok(g3.pass === true && g3.blockers.length === 0 && g3.summary === '放行：全部守卫通过', 'AIC-964 全部通过放行');
    const g4 = refactorGate({ behaviorDiff: { passed: true } });
    ok(g4.blockers.length === 3 && g4.blockers.every(b => b.includes('缺少数据')), 'AIC-964 部分守卫缺失按 fail-closed 报缺少数据');

    const { applyRule, adoption } = Q('AIC-966', ['applyRule', 'adoption']);
    ok(adoption.exemptions.length === 1 && adoption.inviteReviewers.length === 2, 'AIC-966 豁免与共建评审记录齐全');
    ok(applyRule('PRICE-INT', '资深A', '2026-11-23').enforce === false
      && applyRule('PRICE-INT', '资深A', '2026-11-23').reason === '对接遗留系统必须浮点', 'AIC-966 有效期内豁免生效');
    ok(applyRule('PRICE-INT', '资深A', '2026-12-02').enforce === true, 'AIC-966 过期后恢复强制');
    ok(applyRule('PRICE-INT', '资深B', '2026-11-23').enforce === true, 'AIC-966 豁免只绑定指定人');

    const { runCheckpoint, checkpoints } = Q('AIC-967', ['runCheckpoint', 'checkpoints']);
    ok(checkpoints.length === 4 && J(checkpoints.map(c => runCheckpoint(c, true, false)))
      === '["IDE: 通过","pre-commit: 拦截","CI: 拦截","PR: 通过"]', 'AIC-967 阻断点拦截/提示点通过');
    ok(runCheckpoint(checkpoints[1], true, true) === 'pre-commit: 紧急绕过(需事后补查)', 'AIC-967 紧急绕过留痕');
    ok(runCheckpoint(checkpoints[1], false, false) === 'pre-commit: 通过', 'AIC-967 无违规通过');

    const { adaptReport } = Q('AIC-968', ['adaptReport']);
    const v = [
      { file: 'a.ts', line: 5, rule: 'R1', msg: 'err', severity: 'error' },
      { file: 'b.ts', line: 1, rule: 'R2', msg: 'warn', severity: 'warn' },
      { file: 'c.ts', line: 2, rule: 'R3', msg: 'info', severity: 'info' },
    ];
    const ide = adaptReport(v, 'ide');
    ok(ide.diagnostics.length === 3 && ide.diagnostics[0].range.start.line === 4 && ide.diagnostics[0].range.start.character === 0
      && ide.diagnostics[0].severity === 1 && ide.diagnostics[1].severity === 2 && ide.diagnostics[2].severity === 3
      && ide.diagnostics[0].source === 'ai-rules', 'AIC-968 IDE 0-based 行号与 severity 映射正确');
    ok(ide.diagnostics.every((d, i) => d.file === v[i].file && d.message === v[i].msg && d.rule === v[i].rule),
      'AIC-968 IDE 报告保留 file/msg/rule');
    const ci = adaptReport(v, 'ci');
    ok(ci.passed === false && ci.summary === '1 errors, 2 warnings' && ci.annotations.length === 3
      && ci.annotations[0].annotation_level === 'error' && ci.annotations[1].annotation_level === 'warning'
      && ci.annotations[0].path === 'a.ts' && ci.annotations[0].start_line === 5, 'AIC-968 CI 报告通过/统计/注解正确');
    ok(ci.annotations.every((a, i) => a.rule === v[i].rule && a.message === v[i].msg), 'AIC-968 CI 注解保留 rule/msg');
    ok(adaptReport([], 'ide').diagnostics.length === 0 && adaptReport([], 'ci').passed === true
      && adaptReport([], 'ci').summary === '0 errors, 0 warnings', 'AIC-968 空违规边界');
    let terr = '';
    try { adaptReport([], 'bogus'); } catch (e) { terr = e.message; }
    ok(terr.includes('未知target'), 'AIC-968 未知 target 抛错');

    const { explain, RULE } = Q('AIC-969', ['explain', 'RULE']);
    const text = explain(RULE);
    ok(text.includes('【PRICE-INT】') && text.includes('金额用整数分存储') && text.includes('原因：') && text.includes('INC-2042')
      && text.includes('✓') && text.includes('✗'), 'AIC-969 规则含编号/要求/原因/正反例');

    const { resolveRule, rules } = Q('AIC-970', ['resolveRule', 'rules']);
    ok(resolveRule('imUI', 'naming') === 'kebab-case' && resolveRule('imCore', 'naming') === 'camelCase',
      'AIC-970 局部命名规则可各自覆盖');
    ok(resolveRule('imUI', 'security') === '禁止硬编码密钥' && resolveRule('imCore', 'commit') === 'conventional commits',
      'AIC-970 未覆盖项继承全局底线');
    ok(resolveRule('unknown', 'naming') === null && resolveRule('imUI', 'nope') === null, 'AIC-970 未知组/键返回 null');
    ok(rules.global.security === '禁止硬编码密钥', 'AIC-970 全局规则保留');

    const { activeRules, expiringSoon } = Q('AIC-973', ['activeRules', 'expiringSoon', 'rules']);
    const rl = [
      { id: 'PRICE-DUAL', from: '2026-11-20', to: '2026-11-30' },
      { id: 'ALWAYS-TS', from: '2026-01-01', to: null },
    ];
    ok(J(activeRules(rl, '2026-12-05').map(r => r.id)) === '["ALWAYS-TS"]', 'AIC-973 过期临时规则自动失效');
    ok(J(activeRules(rl, '2026-11-23').map(r => r.id)) === '["PRICE-DUAL","ALWAYS-TS"]', 'AIC-973 有效期内临时规则生效');
    ok(J(activeRules(rl, '2026-11-30').map(r => r.id)) === '["PRICE-DUAL","ALWAYS-TS"]', 'AIC-973 到期当日仍生效');
    ok(J(activeRules(rl, '2026-11-19').map(r => r.id)) === '["ALWAYS-TS"]', 'AIC-973 生效前不加载');
    ok(J(expiringSoon(rl, '2026-11-28').map(r => r.id)) === '["PRICE-DUAL"]', 'AIC-973 3 天内到期提醒复盘');
    ok(expiringSoon(rl, '2026-11-26').length === 0, 'AIC-973 超出提醒窗口不提示');
  });

  await T('AIC-979/981/982/983/985/988 AI Review 反馈、抑制、降权与信任', async () => {
    const { renderReview } = Q('AIC-979', ['renderReview']);
    const r = renderReview({ location: 'List.tsx:42', severity: 'warn', issue: '列表内重复计算',
      evidence: '每次渲染执行 O(n) 过滤', suggestion: '用 useMemo 缓存结果' });
    ok(r && r.title === '[warn] List.tsx:42: 列表内重复计算' && r.why.includes('O(n)') && r.patch.includes('useMemo'),
      'AIC-979 结构化反馈渲染 title/why/patch');
    ok(renderReview({ location: 'a', severity: 'warn', issue: 'x', evidence: 'y' }) === null, 'AIC-979 缺字段不展示');
    ok(renderReview({}) === null, 'AIC-979 全空不展示');

    const { isSuppressed, fingerprint } = Q('AIC-981', ['isSuppressed', 'fingerprint']);
    ok(isSuppressed('ANY-WARN', 'const x: any = parse(msg)', '2026-11-23') === true, 'AIC-981 命中指纹且未过期抑制');
    ok(isSuppressed('ANY-WARN', 'const  x:any=parse(msg)', '2026-11-23') === true
      && fingerprint('a b') === fingerprint('ab'), 'AIC-981 指纹忽略空白，写法微调仍抑制');
    ok(isSuppressed('ANY-WARN', 'const x: any = parse(msg)', '2027-01-01') === false, 'AIC-981 过期后不再抑制');
    ok(isSuppressed('OTHER', 'const x: any = parse(msg)', '2026-11-23') === false, 'AIC-981 抑制按规则粒度隔离');
    ok(isSuppressed('ANY-WARN', 'const y: any = other()', '2026-11-23') === false, 'AIC-981 同类但不同代码不误抑制');

    const { feedbackLoop } = Q('AIC-982', ['feedbackLoop']);
    const fb = feedbackLoop(
      [{ rule: 'ANY', label: 'falsePositive' }, { rule: 'ANY', label: 'falsePositive' }, { rule: 'KEY', label: 'truePositive' }],
      [{ id: 'ANY', weight: 1 }, { id: 'KEY', weight: 1 }, { id: 'NEW', weight: 1 }]);
    ok(fb.byRule.ANY.fp === 2 && fb.byRule.ANY.tp === 0 && fb.byRule.KEY.tp === 1, 'AIC-982 按规则汇总误报/真问题');
    ok(fb.updated.find(x => x.id === 'ANY').weight === 0.5 && fb.updated.find(x => x.id === 'KEY').weight === 1,
      'AIC-982 低精确率规则降权，高精确率保持');
    ok(fb.updated.find(x => x.id === 'NEW').weight === 1, 'AIC-982 无反馈规则不被误降权');

    const { prioritize } = Q('AIC-983', ['prioritize']);
    const pr = prioritize([
      { id: 1, severity: 'low', confidence: 0.9, corePath: false },
      { id: 2, severity: 'critical', confidence: 0.8, corePath: true },
      { id: 3, severity: 'high', confidence: 0.6, corePath: false },
    ]);
    ok(J(pr.map(w => w.id)) === '[2,3,1]' && pr[0].priority === 6.4 && pr[1].priority === 1.8 && pr[2].priority === 0.9,
      'AIC-983 严重性×置信度×核心路径排序正确');
    ok(prioritize([{ id: 9, severity: 'unknown', confidence: 1, corePath: false }])[0].priority === 1,
      'AIC-983 未知 severity 按最低档 1');

    const { buildReviewContext } = Q('AIC-985', ['buildReviewContext', 'blacklist']);
    const testCtx = buildReviewContext('foo.test.ts', [
      { pattern: '测试文件中的 any', example: 'const data: any = mock()', reason: 'mock无类型定义', scope: 'test' },
      { pattern: '全局豁免', example: 'dangerouslySetInnerHTML', reason: '已审计', scope: 'global' },
    ]);
    ok(testCtx.rules.length === 2 && testCtx.rules.some(x => x.includes('const data: any = mock()'))
      && testCtx.rules.some(x => x.includes('dangerouslySetInnerHTML')), 'AIC-985 测试文件加载 test+global 黑名单');
    const prodCtx = buildReviewContext('foo.ts', [
      { example: 'const data: any = mock()', reason: 'mock无类型定义', scope: 'test' },
      { example: 'dangerouslySetInnerHTML', reason: '已审计', scope: 'global' },
    ]);
    ok(prodCtx.rules.length === 1 && prodCtx.rules[0].includes('dangerouslySetInnerHTML'), 'AIC-985 生产文件不注入测试作用域黑名单');
    ok(testCtx.note.includes('不要误报'), 'AIC-985 注入提示语明确');

    const { trustLevel, authority, feedback } = Q('AIC-988', ['trustLevel', 'authority', 'feedback']);
    ok(trustLevel('SECRET') === 'provisional' && authority('provisional') === '仅提示', 'AIC-988 无数据为临时级仅提示');
    for (let i = 0; i < 20; i++) feedback.push({ rule: 'SECRET', actioned: true });
    ok(trustLevel('SECRET') === 'high' && authority(trustLevel('SECRET')) === '可自动阻断', 'AIC-988 近 20 次全采纳升为高信任可阻断');
    feedback.push({ rule: 'MID', actioned: false });
    for (let i = 0; i < 8; i++) feedback.push({ rule: 'MID', actioned: true });
    for (let i = 0; i < 2; i++) feedback.push({ rule: 'MID', actioned: false });
    ok(trustLevel('MID') === 'medium' && authority('medium') === '强提醒', 'AIC-988 精确率 0.8 为中信任强提醒');
    for (let i = 0; i < 20; i++) feedback.push({ rule: 'LOW', actioned: false });
    ok(trustLevel('LOW') === 'low' && authority('low') === '仅记录', 'AIC-988 低精确率降为仅记录');
    feedback.push({ rule: 'RECENT', actioned: false });
    for (let i = 0; i < 20; i++) feedback.push({ rule: 'RECENT', actioned: true });
    ok(trustLevel('RECENT') === 'high', 'AIC-988 只看最近 20 条反馈，旧误报不拖累当前等级');
  });

  await T('AIC-990/991/994/997/998 遗留代码补眼睛与迁移评估', async () => {
    const { buildBaseline, extractStructure, safeRun } = Q('AIC-990', ['buildBaseline', 'extractStructure', 'safeRun']);
    const bl = buildBaseline({ code: 'function f(){} function g(){}', inputs: [1, 2], run: x => x * 2,
      commits: [{ message: '修复价格四舍五入' }] });
    ok(J(bl.structure) === '["function f","function g"]', 'AIC-990 结构提取函数清单');
    ok(J(bl.behaviors) === '[{"input":1,"output":"2"},{"input":2,"output":"4"}]', 'AIC-990 特征化记录输入输出');
    ok(J(bl.hypotheses) === '["修复价格四舍五入"]', 'AIC-990 提交历史转假设清单');
    ok(safeRun(() => { throw new Error('x'); }, 1) === 'ERR', 'AIC-990 抛错行为记为 ERR 不中断');

    const { verify, oldCalls, oldApi, newApi, adapter } = Q('AIC-991', ['verify', 'oldCalls', 'oldApi', 'newApi', 'adapter']);
    ok(oldCalls.length === 2 && verify(oldCalls, oldApi).length === 0, 'AIC-991 旧实现与录制一致');
    ok(verify(oldCalls, newApi).length === 1, 'AIC-991 AI 适配层把 null 变 undefined 被回放抓出');
    ok(verify(oldCalls, adapter).length === 0 && adapter('BAD') === null && adapter('A001').price === 100,
      'AIC-991 显式修正隐式行为后差异归零');

    const { handoffDecision } = Q('AIC-994', ['handoffDecision']);
    const h1 = handoffDecision({ contextRecoverCost: 20, trialTime: 2, remainingModules: 10,
      expectedRework: 5, humanRate: 40, trialQuality: 0.9 });
    ok(h1.aiCost === 45 && h1.humanCost === 400 && h1.decision === 'AI接手' && h1.note === '', 'AIC-994 示例成本对比选 AI 接手');
    const h2 = handoffDecision({ contextRecoverCost: 100, trialTime: 2, remainingModules: 10,
      expectedRework: 5, humanRate: 40, trialQuality: 0.9 });
    ok(h2.note.includes('上下文缺失严重') && h2.aiCost === 125, 'AIC-994 上下文重建成本过高提示先补记录');
    ok(handoffDecision({ contextRecoverCost: 1, trialTime: 1, remainingModules: 1, expectedRework: 0,
      humanRate: 1, trialQuality: 0.5 }).decision === '人接手/冻结评估', 'AIC-994 小样质量不达标不交给 AI');

    const { overdue } = Q('AIC-997', ['overdue']);
    const td = [{ id: 'adapter-v1', created: '2026-06-01', expires: '2026-12-01', owner: 'a' },
      { id: 'flag-price', created: '2026-09-01', expires: '2026-11-20', owner: 'b' }];
    const od = overdue(td, '2026-11-23');
    ok(od.length === 1 && od[0].id === 'flag-price' && od[0].owner === 'b' && od[0].overdueDays === 3,
      'AIC-997 过期临时产物扫描出 flag-price 超期 3 天');
    ok(overdue(td, '2026-11-20').length === 0 && overdue(td, '2026-12-02').length === 2, 'AIC-997 到期当日不计逾期，之后全部上榜');

    const { usableKnowledge, knowledge } = Q('AIC-998', ['usableKnowledge', 'knowledge']);
    ok(knowledge.length === 2 && knowledge[1].verified === false, 'AIC-998 未验证知识默认不入库');
    const uk = usableKnowledge(knowledge, 'refund');
    ok(uk.length === 1 && uk[0] === '规则:退款金额必须向下取整到分 (出处:INC-1998事故)', 'AIC-998 只喂已验证知识并带出处');
    ok(usableKnowledge(knowledge, 'limit').length === 0 && usableKnowledge(knowledge, 'other').length === 0,
      'AIC-998 未验证条目不喂给 AI，未知模块返回空');
  });

  await T('AIC2-001/003 结对评审门禁与变异测试', async () => {
    const mark = { fail: null };
    const mk = (name) => async () => ({ name, ok: mark.fail !== name });
    const { gate } = Q('AIC2-001', ['gate'], {
      lint: mk('lint'), typecheck: mk('typecheck'), test: mk('test'),
      coverageDelta: mk('coverage'), dependencyWhitelist: mk('dep'),
    });
    const pBase = { meta: { aiAssisted: false, humanComments: 0 } };
    ok((await gate(pBase)).verdict === 'pass', 'AIC2-001 所有门禁通过且非 AI PR 放行');
    const aiNoComment = { meta: { aiAssisted: true, humanComments: 0 } };
    const r1 = await gate(aiNoComment);
    ok(r1.verdict === 'block' && r1.reasons[0].includes('human review comment'), 'AIC2-001 AI PR 无人工评论被拦截');
    ok((await gate({ meta: { aiAssisted: true, humanComments: 1 } })).verdict === 'pass', 'AIC2-001 AI PR 有人工评论放行');
    mark.fail = 'coverage';
    const r2 = await gate(pBase);
    ok(r2.verdict === 'block' && J(r2.reasons) === '["coverage"]', 'AIC2-001 单个门禁失败列出原因并 block');
    mark.fail = null;

    const { mutationCheck } = Q('AIC2-003', ['mutationCheck']);
    const res = mutationCheck('x => x > 0', (f) => { if (f(0)) throw new Error('0 应返回 false'); });
    ok(res.length === 3 && res[0].killed === false && res[1].killed === true && res[2].killed === false,
      `AIC2-003 能真正执行变异体并区分杀死/存活（${J(res)}）`);
    const res2 = mutationCheck('x => x >= 0', () => {});
    ok(res2.every(r => r.killed === false), 'AIC2-003 测试不检查时变异体存活');
    const res3 = mutationCheck('function f(x){ return x === 1; }', (f) => { if (!f(1)) throw new Error('x=1 应 true'); });
    ok(res3.some(r => r.killed === true), 'AIC2-003 测试覆盖边界时杀死 === → !== 变异体');
  });

  H.done(9);
})();
