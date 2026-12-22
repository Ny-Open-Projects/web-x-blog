// g208 行为断言 B 段：AGT-652 ~ AGT-775（17 张：12 张改动 + 5 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g208b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const el = (type, props) => ({ type, props });
const maxBy = (arr, k) => arr.reduce((a, b) => (b[k] > a[k] ? b : a));
const minBy = (arr, k) => arr.reduce((a, b) => (b[k] < a[k] ? b : a));

(async () => {
await T('AGT-652 统计功效：alpha / power 换成 z 值 / 配对检验只看不一致子集', async () => {
  const m = load('AGT-652', ['minSample', 'pairedTest', 'normQuantile'], { binomPValue: (w, n) => [w, n] });
  ok(near(m.normQuantile(0.975), 1.959964, 1e-6) && near(m.normQuantile(0.8), 0.841621, 1e-6) && m.normQuantile(0.5) === 0 && near(m.normQuantile(0.01), -2.326348, 1e-6) && near(m.normQuantile(0.999), 3.090232, 1e-6), '正态分位数：0.975 → 1.96、0.8 → 0.84');
  const expect = Math.ceil((1.959964 * Math.sqrt(0.8 * 0.2) + 0.841621 * Math.sqrt(0.82 * 0.18)) ** 2 / 0.02 ** 2);
  ok(m.minSample(0.8, 0.02) === expect && expect > 3000 && expect < 3200, `基线 0.8、要检出 2% 的差异：每组约 ${expect} 条`);
  ok(m.minSample(0.8, 0.02, { alpha: 0.01, power: 0.9 }) > expect && m.minSample(0.8, 0.02, { alpha: 0.1, power: 0.5 }) < expect, 'alpha、power 参数生效（修前收了参数却写死 1.96 / 0.84）');
  const c = (o, n) => ({ o, n });
  const r = m.pairedTest([c(true, true), c(true, false), c(false, true), c(false, true), c(false, false)], 'o', 'n');
  ok(r.join() === '2,3', '配对检验：只统计新旧结果不一致的 3 条，其中新版赢 2 条');
});

await T('AGT-657 覆盖地图（核对无误）：已知失败还是空白格，空白格按线上频率排', async () => {
  const key = (cap, diff) => cap + '/' + diff;
  const m = load('AGT-657', ['coverageMap', 'prioritizeBlanks'], { key, FAILURE_LIB: { match: (f) => f.seenBefore === true } });
  const cases = [{ cap: 'retrieval', diff: 'easy' }, { cap: 'tool_use', diff: 'hard' }];
  const r = m.coverageMap([{ id: 1, cap: 'retrieval', diff: 'easy', seenBefore: true }, { id: 2, cap: 'format', diff: 'hard', seenBefore: false }], cases);
  ok(r[0].known === true && r[0].cell === 'retrieval/easy' && r[0].blank === 'occupied', '落在已有用例的格子里：已知失败模式');
  ok(r[1].known === false && r[1].cell === 'format/hard' && r[1].blank === 'new-blank', '落进没有用例的格子：新空白');
  ok(m.prioritizeBlanks([{ cell: 'a' }, { cell: 'b' }, { cell: 'c' }], { a: 1, b: 5, c: 3 }).map((x) => x.cell).join() === 'b,c,a', '线上高频的空白格优先补用例');
});

await T('AGT-662 评测周报（核对无误）：固定骨架、解释链接、管理层一页版', async () => {
  const m = load('AGT-662', ['weeklyReport'], {
    diff: () => 'D', byCapability: () => 'R', topN: (l, n, o) => [n, o.with.join()], verifyFixes: () => 'F',
    replayUrl: (id) => 'U:' + id, changelogUrl: () => 'C', summarizeOnePager: () => 'ONE',
  });
  const r = await m.weeklyReport({ newFails: [], security: 'ok', costBudget: 1 }, { fails: [] });
  ok(r.trend === 'D' && r.radar === 'R' && r.newFails.join() === '10,sample,attribution' && r.fixed === 'F' && r.risks.join() === 'ok,1', '趋势、雷达、新增失败（带样本与初归因）、修复验证、风险项');
  ok(r.links.fail('c1') === 'U:c1' && r.links.trend === 'C', '每个数字配解释链接');
  ok(r.forExec === 'ONE', '管理层一页版');
});

await T('AGT-663 评测 CI 治理：影响面路由、预算闸抽样、费用归因', async () => {
  let impact = {}; let costPer = 1; let sampled = 0;
  const m = load('AGT-663', ['ciEvalPlan'], {
    diffImpact: () => impact, routeCases: (imp, tier) => Array.from({ length: 20 }, (_, i) => tier + i), CI_BUDGET: 100,
    estCost: (plan) => plan.cases.length * costPer, sampleStratified: (cases, ratio) => { sampled++; return cases.slice(0, Math.ceil(cases.length * ratio)); },
  });
  const pr = { id: 7, team: 'core' };
  impact = { promptCore: true };
  const a = m.ciEvalPlan(pr);
  ok(a.tier === 'smoke+regress' && a.sampled === undefined && a.cases.length === 20, '动了提示词核心：冒烟 + 回归');
  impact = { copilot: true };
  ok(m.ciEvalPlan(pr).tier === 'smoke(affected)', '只影响结对提示：只跑受影响的冒烟');
  impact = {};
  costPer = 10; sampled = 0;
  const b = m.ciEvalPlan(pr);
  ok(b.tier === 'smoke' && b.sampled === true && b.cases.length === 10 && sampled === 1 && b.bill.prun === undefined && b.bill.pr === 7 && b.bill.team === 'core' && b.bill.cost === 100, '超预算：降级为抽样子集并标注；费用记到 PR 与团队');
  costPer = 1;
  const c = m.ciEvalPlan(pr);
  ok(c.tier === 'smoke' && c.sampled === undefined && c.cases.length === 20 && c.bill.cost === 20, '预算内：全跑');
});

await T('AGT-672 提示词仓库联动：机器人盖章、版本分数绑定、灰度对照', async () => {
  const saves = []; const badges = []; const aligns = [];
  const run = { score: 0.91, failures: ['f1'] };
  const m = load('AGT-672', ['onPromptPR', 'onCanaryEnd'], {
    evalBot: { run: (diff, tier) => { seen = [diff, tier]; return run; } }, requireBadge: (pr, r) => { badges.push([pr, r]); },
    currentSetVer: () => 'v9', archive: { save: (r) => { saves.push(r); }, get: (ver) => ({ scores: 'S:' + ver }) }, reportAlignment: (a, b) => { aligns.push([a, b]); },
  });
  let seen = null;
  const pr = { diff: 'D', version: 'p3' };
  m.onPromptPR(pr);
  ok(seen.join() === 'D,smoke' && badges[0][0] === pr && badges[0][1] === run, '机器人跑冒烟并盖章');
  ok(saves[0].promptVer === 'p3' && saves[0].evalSet === 'v9' && saves[0].scores === run && saves[0].fails.join() === 'f1', '版本档案：当时的评测集版本 + 分数 + 失败样本');
  m.onCanaryEnd({ promptVer: 'p3', onlineJudgeSample: [1, 2] });
  ok(aligns[0][0] === 'S:p3' && aligns[0][1].length === 2, '灰度结束：离线分数对照线上抽样');
});

await T('AGT-678 评测用例结构（核对无误）：按判定方式路由', async () => {
  const m = load('AGT-678', ['caseSchema', 'judgeRoute'], { programmaticJudge: (g, o) => 'P:' + g.kind, llmJudge: (r, i, o) => 'J:' + r });
  ok(m.caseSchema.id === 'C-1024' && m.caseSchema.golden.mustHave.length === 2 && m.caseSchema.rubric === 'R-退款分析' && m.caseSchema.status === 'active' && m.caseSchema.meta.bug === 'BUG-231', '结构化用例：输入、可判定的金标、共享判据引用、来源、生命周期');
  ok(m.judgeRoute(m.caseSchema, 'out') === 'P:structured' && m.judgeRoute({ golden: { kind: 'judge' }, rubric: 'R1' }, 'out') === 'J:R1', '可程序判定的走程序判定，其余 judge 兜底');
});

await T('AGT-680 归档复利：版本档案、失败库、变更史的接口一致', async () => {
  const evals = [];
  const m = load('AGT-680', ['ARCHIVE', 'newModelAssessment'], {
    archive: { get: (kind, ver) => kind + ':' + ver, search: (kind, q) => [{ kind, q }] },
    runEval: async (cases, o) => { evals.push([cases, o]); return { passRate: 0.6, newFails: ['n1'] }; },
  });
  ok(m.ARCHIVE.versions('v1') === 'version:v1', '版本档案按版本取');
  ok(m.ARCHIVE.failLib.all()[0].kind === 'fail' && m.ARCHIVE.failLib.query('loop')[0].q.mode === 'loop', '失败库可全量取、按失败模式查（修前 failLib 只有 query，newModelAssessment 却调 all）');
  ok(m.ARCHIVE.changes('judge')[0].q.target === 'judge', '变更史按对象查');
  const r = await m.newModelAssessment('m2');
  ok(r.solved === 0.6 && r.regressions.join() === 'n1' && evals[0][1].model === 'm2', '新模型评估：旧失败全量重跑');
});

await T('AGT-683 评测集保密：分级可见、公开子集、脱敏、运行时解密', async () => {
  const logs = []; let masked = null; let decrypted = null;
  const m = load('AGT-683', ['accessControl'], {
    audit: { log: (e) => { logs.push(e); } }, maskPII: (t) => { masked = t; return 'MASKED'; },
    decrypt: (t, k) => { decrypted = k; return 'PLAIN'; }, EVAL_SERVICE_KEY: 'KEY',
  });
  const dev = { id: 'd1', role: 'dev' }; const ev = { id: 'e1', role: 'eval' }; const partner = { id: 'p1', role: 'partner' };
  const input = { id: 'i', kind: 'input' }; const golden = { id: 'g', kind: 'golden' }; const fails = { id: 'f', kind: 'fails' };
  ok(m.accessControl(dev, 'read', input) === input, '用例输入：全员可见');
  ok((await H.throws(() => m.accessControl(dev, 'read', golden))) === 'FORBIDDEN', '开发看不到金标');
  ok(m.accessControl(dev, 'read', fails) === 'MASKED' && masked === fails, '失败样本：脱敏后可见（修前 masked 也被当成无权限）');
  ok(m.accessControl(ev, 'read', fails) === fails && m.accessControl(ev, 'read', golden) === 'PLAIN' && decrypted === 'KEY', '评测组：失败样本原文、金标运行时解密');
  ok(m.accessControl(partner, 'read', { id: 'pub', kind: 'input', public: true }).id === 'pub', '对外合作：公开子集可读');
  ok((await H.throws(() => m.accessControl(partner, 'read', input))) === 'FORBIDDEN' && (await H.throws(() => m.accessControl(partner, 'read', golden))) === 'FORBIDDEN', '非公开输入、金标：对外不可见');
  ok((await H.throws(() => m.accessControl({ id: 'x', role: 'ghost' }, 'read', input))) === 'FORBIDDEN' && logs.length === 9 && logs.at(-1).perm === undefined, '没登记的角色一律拒绝；被拒的访问也记进审计日志');
});

await T('AGT-684 分数到决策：规则表达式、安全一票否决、决策快照', async () => {
  const snaps = [];
  const m = load('AGT-684', ['decide', 'above', 'DECISION_RULES'], { RULE_VER: 'r7', audit: { decision: (s) => { snaps.push(s); } } });
  const baseline = { main: 0.90, cost: 100, dislike: 0.02 };
  const run = (o) => ({ main: 0.895, cost: 104, security: 'pass', dislike: 0.02, ...o });
  ok(m.above('>= baseline-0.01', 0.895, 0.9) && !m.above('>= baseline-0.01', 0.889, 0.9) && m.above('<= baseline*1.05', 105, 100) && !m.above('<= baseline*1.05', 105.1, 100) && m.above('< baseline-0.03', 0.86, 0.9), '规则表达式：基线加减、乘系数');
  ok((await H.throws(() => m.above('>= foo', 1, 1))).includes('不认识'), '不认识的规则表达式明确报错');
  ok(m.decide(run(), baseline, 'release').decision === 'release', '主指标不比基线差 1 分以上、安全通过、成本不超 5%：建议发版');
  ok(m.decide(run({ cost: 106 }), baseline, 'release').decision === 'block' && m.decide(run({ main: 0.88 }), baseline, 'release').decision === 'block', '成本超线或主指标掉太多：拦下');
  ok(m.decide(run({ security: 'fail' }), baseline, 'release').decision === 'block', '安全一票否决：发版被拦');
  ok(m.decide(run({ security: 'fail' }), baseline, 'rollback').decision === 'rollback' && m.decide(run({ dislike: 0.05 }), baseline, 'rollback').decision === 'rollback', '线上规则：安全失败、负反馈涨五成 → 回滚（修前 or 条件只是摆设）');
  ok(m.decide(run({ main: 0.86 }), baseline, 'rollback').decision === 'rollback' && m.decide(run(), baseline, 'rollback').decision === 'keep', '主指标掉 3 分以上回滚，否则保持');
  const s = m.decide(run(), baseline, 'release');
  ok(s.scores.main === 0.895 && s.baseline === baseline && s.ruleVer === 'r7' && snaps.length === 9, '决策快照：分数、基线、规则版本，可审计');
});

await T('AGT-711 多模态预算：按意图分配、图片降档、弱相关只留标题', async () => {
  const m = load('AGT-711', ['allocateBudget'], {
    detectModality: (q) => (q === '纯文字问题' ? { image: 0, text: 1 } : { image: 0.6, text: 0.4 }), IMG_TOKENS: 1000, tokenCount: (t) => t.length,
    byRelevance: (a, b) => b.rel - a.rel, thumbnailize: (c) => ({ ...c, kind: 'thumb' }),
  });
  const img = (n, rel) => ({ kind: 'image', id: 'img' + n, rel, title: 'T' + n });
  const txt = (n, rel, len) => ({ kind: 'text', id: 't' + n, rel, text: 'x'.repeat(len) });
  const cands = [txt(1, 1, 800), img(1, 9), txt(2, 2, 800), img(2, 8), txt(3, 3, 800), img(3, 7), img(4, 6)];
  const r = m.allocateBudget(cands, 5000, '看图');
  ok(cands[0].id === 't1', '不改传入的候选顺序');
  ok(r.map((c) => c.id).join() === 'img1,img2,img3,img4,t3,t2', '相关度高的先占预算：图片 3000 / 文本 2000 分开计，放得下的是相关度前 2 的文本');
  ok(r.slice(0, 3).every((c) => c.kind === 'image') && r[3].kind === 'title' && r[3].title === 'T4' && !r.some((c) => c.id === 't1'), '第 4 张图连缩略图也放不下：只留标题引用；超预算的文本直接丢');
  const r2 = m.allocateBudget([img(1, 9), img(2, 8), img(3, 7)], 2000, '看图');
  ok(r2.map((c) => c.id + ':' + c.kind).join() === 'img1:image,img2:thumb,img3:title', '预算更紧：1 张原图 + 1 张缩略图 + 1 个标题引用');
  const r3 = m.allocateBudget([img(1, 9), img(2, 8)], 1000, '纯文字问题');
  ok(r3.map((c) => c.id + ':' + c.kind).join() === 'img1:title,img2:title', '纯文字问题：图片权重为 0，图只留标题引用');
});

await T('AGT-712 vision 降级链：熔断打开才降级，缓存 → OCR → 拒答图片部分', async () => {
  let open = false; let cached = null; let ocrFails = false; const meters = []; const visionCalls = [];
  const m = load('AGT-712', ['visionWithFallback'], {
    circuit: { open: (n) => { seen = n; return open; } }, descCache: { get: (id) => (id === 'i1' ? cached : null) },
    ocr: async (img) => { if (ocrFails) throw new Error('ocr down'); return { text: '文字' }; }, vision: async (img, task) => { visionCalls.push([img, task]); return 'V'; },
    meter: (...a) => { meters.push(a.join()) },
  });
  let seen = null;
  const img = { id: 'i1' };
  ok(await m.visionWithFallback(img, 't') === 'V' && seen === 'vision', '熔断器没打开：走主链路');
  open = true;
  const r1 = await m.visionWithFallback(img, 't');
  ok(r1.degraded === 'ocr' && r1.text === '文字' && r1.note.includes('仅提取文字') && meters.join() === 'vision_degraded,ocr', '没缓存：OCR 兜底并明示降级，降级请求记账（修前把 closed 当成故障、还把 ocr 函数名遮蔽成了常量）');
  cached = { text: '缓存描述' };
  const r2 = await m.visionWithFallback(img, 't');
  ok(r2.degraded === 'cache' && r2.text === '缓存描述' && meters.length === 1, '有缓存先用缓存');
  cached = null; ocrFails = true;
  const r3 = await m.visionWithFallback(img, 't');
  ok(r3.degraded === 'none' && r3.text === '' && r3.note.includes('文字问题不受影响') && meters.at(-1) === 'vision_degraded,none', 'OCR 也不可用：拒答图片部分，文字能力保留');
  ok(visionCalls.length === 1, '降级期间不碰 vision');
});

await T('AGT-720 长视频索引：层级索引 + 章节定位', async () => {
  const m = load('AGT-720', ['buildVideoIndex', 'retrieveFromVideo'], {
    chapterSummary: (c) => 'SUM:' + c.id, topChapter: (q, chs) => { seen = q; return chs[2]; }, topSegments: (q, segs) => segs.slice(0, 1),
  });
  let seen = null;
  const idx = m.buildVideoIndex('v1', { fullSummary: 'FS', chapters: [{ id: 'c1', t0: 0, segments: ['c1s'] }, { id: 'c2', t0: 50, segments: ['c2s'] }, { id: 'c3', t0: 100, segments: ['c3s1', 'c3s2'] }], allSegments: ['s1'] });
  ok(idx.videoId === 'v1' && idx.summary === 'FS' && idx.chapters.map((c) => c.summary).join() === 'SUM:c1,SUM:c2,SUM:c3' && idx.segments.join() === 's1', '全视频摘要 → 章节摘要 → 句级（修前模块顶层直接引用未定义的 fullSummary，加载即崩）');
  const r = m.retrieveFromVideo('第三章讲了什么', idx);
  ok(seen === '第三章讲了什么' && r.context.join() === 'SUM:c3,c3s1' && r.cite.videoId === 'v1' && r.cite.t0 === 100, '先取章节摘要 + 命中段落，引用带章节跳转位置');
});

await T('AGT-726 手写内容质量门（核对无误）：低置信转写辅助、不可检索拒收', async () => {
  const acts = []; let conf = 0.3; let none = true;
  const m = load('AGT-726', ['ingestInformal'], {
    handwritingOCR: async () => ({ conf, text: 't' }), suggestTranscription: async () => 'GUESS', ui: { confirmTranscribe: (g) => { acts.push('confirm:' + g); return 'CONFIRMED'; } },
    dryRunRetrieval: async () => ({ none }), reject: (img, o) => { acts.push(['reject', o]); return 'REJ'; }, index: async (img, o) => { acts.push(['index', o.text]); return 'IDX'; },
  });
  ok(await m.ingestInformal('img') === 'CONFIRMED' && acts[0] === 'confirm:GUESS', '识别置信度低：给出转写猜测，用户校对后入库');
  conf = 0.9;
  ok(await m.ingestInformal('img') === 'REJ' && acts[1][0] === 'reject' && acts[1][1].reason === 'unsearchable' && acts[1][1].hint.length > 0, '入库试跑检索命不中：带具体原因拒收');
  none = false;
  ok(await m.ingestInformal('img') === 'IDX' && acts[2][0] === 'index' && acts[2][1] === 't', '三关都过：入库');
});

await T('AGT-727 版式还原：先分栏再按 y 排；引用按结构渲染', async () => {
  const TablePreview = (p) => el('TablePreview', p); const StructuredText = (p) => el('StructuredText', p); const DualView = (p) => el('DualView', p);
  const m = load('AGT-727', ['readingOrder', 'renderCite'], {
    detectCols: () => 2,
    clusterBy: (items, o) => { ok(Array.isArray(items) && typeof items[0].y === 'number', '聚类的是区块本身，不是 x 坐标值'); const g = [[], []]; for (const it of items) g[o.by(it) < 500 ? 0 : 1].push(it); return g; },
    TablePreview, StructuredText, DualView,
  });
  const regions = [{ id: 'L2', x: 10, y: 30 }, { id: 'R2', x: 600, y: 20 }, { id: 'L1', x: 10, y: 10 }, { id: 'R1', x: 600, y: 5 }];
  ok(m.readingOrder({ regions }).map((r) => r.id).join() === 'L1,L2,R1,R2', '双栏：栏内按 y 排，左栏读完读右栏（只按 y 排会串行）');
  const t = m.renderCite({ structure: { table: { rows: 1 } } }); const s = m.renderCite({ structure: { order: [1, 2] } });
  ok(t.type === TablePreview && t.props.rows === 1 && s.type === StructuredText && s.props.order.join() === '1,2', '有结构信息：表格渲染成表格、按结构树还原');
  const d = m.renderCite({ snapshot: 's', text: 't' });
  ok(d.type === DualView && d.props.img === 's' && d.props.text === 't', '结构信息缺失：降级为截图 + 文本双视图');
});

await T('AGT-763 主动推荐（核对无误）：最多一张卡、低置信不触发、忽略 3 次降级', async () => {
  const acts = []; let updates = []; let ignored = 0;
  const m = load('AGT-763', ['proactiveCheck'], {
    memory: { subscriptions: async () => ['s1'] }, detectUpdates: async (subs, o) => { seen = [subs, o.since]; return updates; },
    rankByRelevance: (ups) => ups, ignored: async (u, topic) => ignored, listOnly: (t) => { acts.push('list'); return 'LIST'; },
    reminderCard: (c) => { acts.push(c); return 'CARD'; },
  });
  let seen = null;
  const user = { lastVisit: 't0', profile: {} };
  ok(await m.proactiveCheck(user) === null && seen[1] === 't0', '没有更新：不打扰');
  updates = [{ topic: 'a', confidence: 0.5, brief: 'b' }];
  ok(await m.proactiveCheck(user) === null, '低置信关联：不触发');
  updates = [{ topic: 'a', confidence: 0.9, brief: '有新版本', url: '/a' }];
  ignored = 3;
  ok(await m.proactiveCheck(user) === 'LIST' && acts[0] === 'list', '同类提醒被忽略 3 次：降级为列表项');
  ignored = 0;
  ok(await m.proactiveCheck(user) === 'CARD' && acts[1].text.includes('「a」有更新：有新版本') && acts[1].cta === '/a', '一句话提醒卡 + 跳转');
});

await T('AGT-773 公平性审计：分组质量分布与组间差异', async () => {
  let rates = { low: 0.04, high: 0.02 };
  const m = load('AGT-773', ['fairnessAudit'], {
    profileConfidence: (u) => u.conf, groupUsersBy: () => [{ name: 'low' }, { name: 'high' }],
    dislikeRate: async (g) => rates[g.name], doneRate: async (g) => (g.name === 'low' ? 0.5 : 0.8), maxBy, minBy,
  });
  const r = await m.fairnessAudit();
  ok(r.quality.map((q) => q.group + ':' + q.dislikeRate).join() === 'low:0.04,high:0.02' && r.spread === 2 && r.action === null, '按画像置信度分组看质量分布，差异没超阈值不动作');
  rates = { low: 0.05, high: 0.02 };
  ok((await m.fairnessAudit()).action === 'review-policy', '组间负反馈率超过 2 倍：触发策略复盘（修前分组没 await，拿到的是 Promise，倍数算成 NaN）');
});

await T('AGT-775 记忆与组装器（核对无误）：组装器带预算检索、做最终裁决', async () => {
  const calls = []; let composed = null;
  const m = load('AGT-775', ['assemble'], {
    ZONE: { memory: 100, rag: 500, history: 300 },
    memory: { retrieve: async (q, o) => { calls.push(['memory', q, o]); return [{ id: 'm1', score: 0.9, cost: 60 }, { id: 'm2', score: 0.8, cost: 60 }]; } },
    rag: { retrieve: async (q, o) => { calls.push(['rag', q, o]); return [{ id: 'r1', score: 0.7, cost: 300 }]; } },
    pick: (list, o) => { const out = []; let used = 0; for (const c of list) if (used + c.cost <= o.zone) { used += c.cost; out.push(c.id); } return out; },
    compose: (parts) => { composed = parts; return 'PROMPT'; }, buildSystem: () => 'SYS',
  });
  const task = { query: 'q', session: { turns: [{ id: 'h1', score: 1, cost: 100 }] } };
  ok(await m.assemble(task) === 'PROMPT' && calls[0].join() === 'memory,q,[object Object]' && calls[0][2].budget === 100 && calls[0][2].task === task && calls[1][2].budget === 500, '组装器是唯一拼 prompt 的地方，向记忆 / 检索发带预算的请求');
  ok(composed.system === 'SYS' && composed.memory.join() === 'm1' && composed.rag.join() === 'r1' && composed.history.join() === 'h1', '在总预算内做最终裁决');
});

H.done(17);
})();
