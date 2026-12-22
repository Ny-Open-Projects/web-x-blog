// g149 行为断言 A 段：AIC-705 ~ AIC-773（15 段：3 张改动 + 12 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g149a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const quiet = { log() {}, error() {}, warn() {} };

(async () => {
await T('AIC-705 能力保留计划（核对无误）：按技能分级', async () => {
  const m = load('AIC-705', ['SKILL_TIERS', 'trainingPlan'], { console: quiet });
  ok(m.SKILL_TIERS.preserve.includes('架构决策') && m.SKILL_TIERS.verify.includes('重构') && m.SKILL_TIERS.delegate.includes('mock 数据'), '三档技能');
  ok(m.trainingPlan(['架构决策', '重构', 'mock 数据', '没登记的']).map((x) => x.mode).join() === 'no-ai-drill,ai-plus-review,delegate,delegate', '保留训练 / 强验证 / 可委托，名单外的按可委托');
});

await T('AIC-706 红蓝对抗审查（核对无误）：两边各看同一份 diff，只把交集与分歧交给人', async () => {
  const m = load('AIC-706', ['adversarialReview'], { console: quiet });
  const seen = [];
  const r = m.adversarialReview({ id: 1 }, (d) => { seen.push(['red', d.id]); return { issues: [{ line: 5 }, { line: 9 }] }; }, (d) => { seen.push(['blue', d.id]); return { proofs: [{ line: 5 }] }; });
  ok(r.agreed.join() === '5' && r.disputes.join() === '9', '双方都提到的行与只有红队提出的行分开');
  ok(seen.join() === 'red,1,blue,1', '两个会话拿的是同一份 diff，互不传参');
  const r2 = m.adversarialReview({}, () => ({ issues: [] }), () => ({ proofs: [] }));
  ok(r2.agreed.length === 0 && r2.disputes.length === 0, '都没提到：两个列表都为空');
});

await T('AIC-707 上下文腐烂检测（核对无误）：重复提问率与陈旧符号', async () => {
  const m = load('AIC-707', ['rotSignals'], { console: quiet });
  const r = m.rotSignals([{ text: '用 redux?', removedSymbols: [] }, { text: '用 redux?', removedSymbols: [] }, { text: '改用 mobx 但还在用 store', removedSymbols: ['store'] }]);
  ok(Math.abs(r.repeatRate - 1 / 3) < 1e-12 && r.staleCount === 1 && r.shouldReset === true, '示例：重复率过 30%，引用了已删的 store');
  const e = m.rotSignals([]);
  ok(e.repeatRate === 0 && e.staleCount === 0 && e.shouldReset === false, '空会话不误报');
  const many = m.rotSignals([{ text: 'q?' }, { text: 'q?' }, { text: 'q?' }, { text: 'q?' }]);
  ok(many.repeatRate === 0.75 && many.shouldReset === true, '四轮里三轮重复');
  const stale = m.rotSignals([{ text: 'a x', removedSymbols: ['x'] }, { text: 'b x', removedSymbols: ['x'] }, { text: 'c x', removedSymbols: ['x'] }]);
  ok(stale.staleCount === 3 && stale.shouldReset === true, '陈旧引用超过 2 处也要重置');
});

await T('AIC-710 事务式应用 AI 变更（核对无误）：全成、校验不过回滚、抛错也回滚', async () => {
  const m = load('AIC-710', ['applyWithRollback', 'validate'], { console: quiet });
  const files = ['a.ts', 'b.ts'];
  ok(m.applyWithRollback(files, (f) => [...f, 'c.ts'], (f) => [...f]).length === 3, '成功：返回新文件列表');
  ok(m.applyWithRollback(files, () => [null], (f) => [...f]).length === 2, '结果里有 null：回到快照');
  ok(m.applyWithRollback(files, () => { throw new Error('boom'); }, (f) => [...f]).join() === 'a.ts,b.ts', '应用过程抛错：回到快照');
  let snap = null;
  m.applyWithRollback(files, () => ['x'], (f) => { snap = f; return [...f]; });
  ok(snap === files, '应用前先对原文件做快照');
});

await T('AIC-712 多方案决策矩阵（核对无误）：按最大风险点排序，平均分只用来打平', async () => {
  const m = load('AIC-712', ['pickPlan'], { console: quiet });
  const w = { correct: 3, maintain: 2, cost: 1, risk: 3, familiar: 1 };
  const A = { name: 'A', scores: { correct: 1, maintain: .8, cost: .5, risk: .4, familiar: .9 } };
  const B = { name: 'B', scores: { correct: .9, maintain: .9, cost: .9, risk: .9, familiar: .7 } };
  ok(m.pickPlan([A, B], w).name === 'B', '示例：A 平均分更高，但风险项拖后腿');
  ok(m.pickPlan([B, A], w).name === 'B', '与传入顺序无关');
  const C = { name: 'C', scores: { ...B.scores } };
  ok(m.pickPlan([B, C], w).name === 'B', '风险相同：平均分高的胜出');
  ok(m.pickPlan([{ name: 'D', scores: {} }], w).name === 'D', '缺维度按 0 分算');
});

await T('AIC-719 首轮对齐（核对无误）：先复述理解，首轮不出码', async () => {
  const m = load('AIC-719', ['firstTurn', 'deriveAssumptions'], { console: quiet });
  const t = m.firstTurn({ files: ['List.tsx', 'util.ts'] }, '给列表加筛选', { stack: 'React18' });
  ok(t.code === null && t.needConfirm === true, '首轮只出简报，不出代码');
  ok(t.brief.goal === '给列表加筛选' && t.brief.context.length === 2 && t.brief.constraints.stack === 'React18' && t.brief.assumptions[0].includes('分页组件'), '简报：目标、上下文、约束、主动列出的假设');
  ok(m.deriveAssumptions('加一个导出按钮').length === 0, '没有列表相关的意图：不乱加假设');
});

await T('AIC-720 采纳审计记录（修前 decision 字段存成了整个对象）：决策类型、被拒记录筛得出来', async () => {
  const m = load('AIC-720', ['recordAdoption'], { console: quiet });
  const r1 = m.recordAdoption({ id: 'S1' }, { decision: 'accept', reviewer: 'alice', commit: 'abc' });
  ok(r1.id === 'S1' && r1.decision === 'accept' && r1.reviewer === 'alice' && r1.commit === 'abc' && r1.reason === '' && typeof r1.ts === 'number', '一条记录：是否采纳、谁、依据、关联提交、时间');
  const r2 = m.recordAdoption({ id: 'S2' }, { decision: 'modify', reviewer: 'bob', reason: '边界未处理' });
  const r3 = m.recordAdoption({ id: 'S3' }, { decision: 'reject', reviewer: 'cy' });
  const rejected = [r1, r2, r3].filter((l) => l.decision !== 'accept' && l.decision !== 'modify');
  ok(rejected.length === 1 && rejected[0].id === 'S3' && r2.commit === null, '按决策类型筛得出被拒的（修前三条都会被算成被拒）');
});

await T('AIC-726 多模型结果融合（修前注释里的换行把「边界」变成了代码）：拼接、投票、加权', async () => {
  const m = load('AIC-726', ['fuse'], { console: quiet });
  ok(m.fuse.concat(['骨架', '边界']) === '骨架\n边界', '拼接：用换行连接');
  ok(m.fuse.vote(['A', 'A', 'B']) === 'A' && m.fuse.vote([]) === undefined, '投票：取多数');
  ok(Math.abs(m.fuse.weighted([[0.7, 0.9], [0.3, 0.4]]) - 0.75) < 1e-12 && m.fuse.weighted([]) === 0, '加权：权重和为零时不除零');
});

await T('AIC-736 职责边界检查（核对无误）：同一文件只能有一个写入者', async () => {
  const m = load('AIC-736', ['checkBoundaries'], { console: quiet });
  const r = m.checkBoundaries([{ model: 'A', file: 'a.ts', action: 'write' }, { model: 'B', file: 'a.ts', action: 'write' }, { model: 'B', file: 'b.ts', action: 'write' }]);
  ok(r.ok === false && r.violations.length === 1 && r.violations[0].file === 'a.ts' && r.violations[0].models.join() === 'A,B', '两个模型写同一个文件：记一笔冲突');
  ok(m.checkBoundaries([{ model: 'A', file: 'a.ts', action: 'write' }, { model: 'A', file: 'a.ts', action: 'write' }, { model: 'B', file: 'a.ts', action: 'read' }]).ok === true, '同一模型重复写、别的模型只读：不算冲突');
});

await T('AIC-739 失败级联阻断（核对无误）：校验不过立刻停，下游不执行', async () => {
  const m = load('AIC-739', ['pipeline'], { console: quiet });
  let ran = false;
  const r = m.pipeline([{ name: 'A', run: () => ({ valid: false, error: 'bad' }) }, { name: 'B', run: () => { ran = true; } }]);
  ok(r.ok === false && r.error === 'bad' && r.stoppedAt === 'A' && ran === false, 'A 的输出没过校验：带着错误返回，B 不跑');
  const good = m.pipeline([{ name: 'A', run: (v) => ({ valid: true, value: (v ?? 0) + 1 }) }, { name: 'B', run: (v) => ({ valid: true, value: v * 10 }) }]);
  ok(good.ok === true && good.value === 10, '全过：结果一步步往下传');
  const r3 = m.pipeline([{ name: 'A', run: () => ({ valid: true, value: 1 }) }, { name: 'B', run: () => ({ valid: false, error: 'x' }) }, { name: 'C', run: () => ({ valid: true }) }]);
  ok(r3.stoppedAt === 'B', '中途失败：停在出问题的那一步');
});

await T('AIC-754 断言变异（修前示例输出与注释不符）：变异分数', async () => {
  const m = load('AIC-754', ['mutationScore'], { console: quiet });
  const mutants = [{ code: 'a > b' }, { code: 'a - b' }];
  const r = m.mutationScore('', mutants, (code) => code !== 'a - b');
  ok(r.score === 0.5 && r.killed === 1 && r.total === 2, '只认得出「+ 改 -」的测试：变异分数 0.5');
  ok(m.mutationScore('', mutants, () => false).score === 1 && m.mutationScore('', mutants, () => true).score === 0, '强断言全杀、无断言全放');
  ok(m.mutationScore('', [], () => false).total === 0 && m.mutationScore('', [], () => false).score === 0, '没有变异体：分数为 0 而不是 NaN');
});

await T('AIC-761 效能数据可信度（修前按到达顺序比较，事件乱序时看不出突增）：口径版本化 + 异常检测', async () => {
  const m = load('AIC-761', ['metricSeries'], { console: quiet });
  const def = { countIf: (e) => e.ok };
  const flat = m.metricSeries([{ ts: '2026-11-01T10:00', ok: true }, { ts: '2026-11-02T10:00', ok: true }, { ts: '2026-11-03T10:00', ok: true }], def, 'v2');
  ok(flat.suspicious === false && flat.version === 'v2' && flat.daily['2026-11-01'] === 1, '示例：没有突增');
  const ev = [1, 2, 3].flatMap((d) => Array.from({ length: d === 1 ? 5 : d === 2 ? 10 : 6 }, () => ({ ts: `2026-11-0${d}T10:00`, ok: true }))).sort(() => Math.random() - 0.5);
  const shuffled = m.metricSeries(ev, def, 'v2');
  ok(shuffled.suspicious === true, '按日期排好之后，5 → 10 的翻倍被发现');
  const sorted = m.metricSeries([...ev].sort((a, b) => a.ts.localeCompare(b.ts)), def, 'v2');
  ok(sorted.suspicious === shuffled.suspicious, '结果不随事件到达顺序变化');
  const spike = m.metricSeries(Array.from({ length: 10 }, (_, i) => ({ ts: '2026-11-01T10:00', ok: true })).concat([{ ts: '2026-11-02T10:00', ok: true }]), def, 'v2');
  ok(spike.suspicious === true && def.countIf({ ok: false }) === false, '10 → 1：突降');
});

await T('AIC-762 选择器偏差（核对无误）：所有任务都进分母', async () => {
  const m = load('AIC-762', ['ittAnalysis'], { console: quiet });
  const r = m.ittAnalysis([{ triedAI: true, completedWithAI: true }, { triedAI: true, abandonedAI: true }, { triedAI: false }]);
  ok(Math.abs(r.effect - 1 / 3) < 1e-12 && r.numerator === 1 && r.denominator === 3, '效果 = 用 AI 完成的 / 全部任务（不是 / 尝试者）');
  ok(r.abandonedRate === 0.5 && r.neverTried === 1, '放弃率按尝试者算');
  const e = m.ittAnalysis([]);
  ok(e.effect === 0 && e.abandonedRate === 0, '空输入不除零');
});

await T('AIC-765 效能基线（修前取成了下中位数，与注释不符）：按任务类型取 P50', async () => {
  const m = load('AIC-765', ['buildBaseline'], { console: quiet });
  const base = m.buildBaseline([{ type: 'bugfix', cycleDays: 2 }, { type: 'bugfix', cycleDays: 4 }, { type: 'feature', cycleDays: 10 }, { type: 'feature', cycleDays: 14 }]);
  ok(base.bugfix === 4 && base.feature === 14, '偶数个样本取上中位数');
  ok(m.buildBaseline([{ type: 'x', cycleDays: 9 }, { type: 'x', cycleDays: 1 }, { type: 'x', cycleDays: 5 }]).x === 5, '奇数个样本取中间值');
  ok(m.buildBaseline([{ type: 'x', cycleDays: 7 }]).x === 7 && Object.keys(m.buildBaseline([])).length === 0, '单样本、空历史');
});

await T('AIC-773 角色收益公平性（核对无误）：把审查负担算进成本', async () => {
  const m = load('AIC-773', ['roleBenefit'], { console: quiet });
  const r = m.roleBenefit([{ role: 'junior', hoursSaved: 10, reviewHours: 1 }, { role: 'senior', hoursSaved: 4, reviewHours: 6 }]);
  ok(r.length === 2 && r[0].role === 'junior' && r[0].net === 9 && r[1].net === -2, '示例：senior 净收益为负');
  const r2 = m.roleBenefit([{ role: 'a', hoursSaved: 1.25 }, { role: 'a', hoursSaved: 0.25, reviewHours: 0.1 }]);
  ok(r2[0].net === 1.4 && typeof r2[0].net === 'number', '缺字段按 0 算，结果保留一位小数');
});

H.done(15);
})();
