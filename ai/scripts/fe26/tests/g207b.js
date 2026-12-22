// g207 行为断言 B 段：AGT 201~239（14 张：9 张改动 + 5 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g207b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const noDep = (n) => { throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };

(async () => {
await T('AGT-201 父子块分块（核对无误）：短父块不再切、超限才切子块', async () => {
  const calls = [];
  const m = load('AGT-201', ['splitDocument'], {
    splitByHeading: (d) => d.split('|'), tokenLen: (s) => s.length, PARENT_LIMIT: 10, CHILD_TOKENS: 4, OVERLAP: 1,
    semanticSplit: (p, n, o) => { calls.push([p, n, o]); return ['c1', 'c2']; },
  });
  const r = m.splitDocument('short|thisIsALongParent');
  ok(r.length === 2 && r[0].parent === 'short' && r[0].children[0] === 'short' && r[0].children.length === 1, '没超上限的父块：自己就是子块');
  ok(r[1].parent === 'thisIsALongParent' && r[1].children.join() === 'c1,c2' && calls.length === 1 && calls[0].join() === 'thisIsALongParent,4,1', '只有超限的父块才按语义切子块，带 overlap');
});

await T('AGT-202 两阶段检索（核对无误）：召回 100 → rerank → top 6', async () => {
  let seen = null;
  const m = load('AGT-202', ['retrieve'], {
    vectorSearch: async (q, k) => { seen = [q, k]; return Array.from({ length: k }, (_, i) => ({ id: i, text: 't' + i })); },
    rerank: async (q, c) => ({ ...c, score: (c.id * 37) % 101 }),
  });
  const top = await m.retrieve('q');
  const expect = Array.from({ length: 100 }, (_, i) => [(i * 37) % 101, i]).sort((a, b) => b[0] - a[0]).slice(0, 6).map((x) => x[1]);
  ok(seen.join() === 'q,100' && top.length === 6 && top.map((t) => t.id).join() === expect.join(), '候选逐个精排，按分数取前 6');
  ok(top.every((t, i) => i === 0 || top[i - 1].score >= t.score), '降序');
});

await T('AGT-203 RRF 融合（核对无误）：按排名倒数加权', async () => {
  const { rrf } = load('AGT-203', ['rrf'], {});
  const a = ['d1', 'd2', 'd3'], b = ['d3', 'd4', 'd1'];
  const out = rrf([a, b]);
  ok(out.map((x) => x[0]).join() === 'd1,d3,d2,d4', '两路都命中的排前面，单路的按排名');
  ok(near(out[0][1], 1 / 61 + 1 / 63) && near(out[2][1], 1 / 62) && near(out[3][1], 1 / 62), '分数 = 各路 1 / (k + rank + 1) 之和，k 默认 60');
  ok(rrf([[a[0]]], 1).map((x) => x[1]).join() === '0.5' && near(rrf([a], 1)[2][1], 0.25), 'k 可调');
  ok(rrf([]).length === 0, '空输入');
});

await T('AGT-204 查询改写（核对无误）：指代类问题才触发重写、双路取并集', async () => {
  const rrf = load('AGT-203', ['rrf'], {}).rrf;
  const calls = []; let prompt = ''; let rewrites = 0;
  const m = load('AGT-204', ['retrieveWithRewrite'], {
    smallLLM: async (p) => { rewrites++; prompt = p; return '改写后的问题'; },
    vectorSearch: async (q, k) => { calls.push([q, k]); return q === '改写后的问题' ? ['a', 'b', 'c'] : ['c', 'd']; }, rrf,
  });
  const history = ['h1', 'h2', 'h3', 'h4', 'h5'];
  const r = await m.retrieveWithRewrite(' 那第二个方案呢', history);
  ok(rewrites === 1 && prompt.includes('那第二个方案呢') && prompt.includes('h2,h3,h4,h5') && !prompt.includes('h1'), '指代类问题：带最近 4 条历史让小模型补全');
  ok(calls.map((c) => c.join(':')).join() === '改写后的问题:30, 那第二个方案呢:20', '改写后与原始 query 双路检索');
  ok(r.map((x) => x[0]).join() === 'c,a,b,d', '两路结果 RRF 融合');
  await m.retrieveWithRewrite('什么是向量数据库', history);
  ok(rewrites === 1 && calls.slice(2).map((c) => c.join(':')).join() === '什么是向量数据库:30,什么是向量数据库:20', '独立问题不触发重写');
});

await T('AGT-205 多跳检索：子问题改写后再检索 / 缺口声明 / 返回合成结果', async () => {
  const mk = (retriever) => load('AGT-205', ['multiHop'], {
    decompose: async () => ['q1', 'q2'], retrieve: async (q) => { got.push(q); return retriever(q); }, rewriteWith: (facts, q) => q + '+', synthesize: (q, facts) => 'S:' + facts.join(),
  });
  let got = [];
  let m = mk((q) => (q === 'q1' ? ['e1'] : q === 'q2+' ? ['e2'] : []));
  const r = await m.multiHop('问题');
  ok(r === 'S:e1,e2' && got.join() === 'q1,q2,q2+', '没检索到的子问题用已确认事实改写后再查（修前给 const 循环变量赋值，一到这里就 TypeError）');
  ok(r !== undefined, '合成结果要 return（修前漏了 return，永远得到 undefined）');
  got = [];
  m = mk((q) => (q === 'q1' ? ['e1'] : []));
  const r2 = await m.multiHop('问题');
  ok(JSON.stringify(r2) === '{"partial":true,"missing":"q2+++"}' && got.filter((q) => q.startsWith('q2')).length === 4, '跳数用尽仍缺证：返回部分结果并声明缺口，不编造');
});

await T('AGT-209 检索失败诊断：分层定位到索引 / 排名 / 过滤 / top-k / 生成', async () => {
  const ids = Array.from({ length: 100 }, (_, i) => 'd' + i);
  const mk = (raw, filtered) => load('AGT-209', ['diagnose'], { vectorSearch: async (q, o) => (o.noFilter ? raw : filtered).map((id) => ({ id })) });
  const without = (x) => ids.filter((i) => i !== x);
  ok((await mk(without('d5'), ids).diagnose('q', 'd5')).startsWith('索引/分块问题'), '金标块不在候选：索引或分块问题');
  ok((await mk(ids, ids).diagnose('q', 'd60')).startsWith('embedding 相关性弱'), '排在候选池 50 名之外：相关性弱');
  ok((await mk(ids, without('d5')).diagnose('q', 'd5')).startsWith('过滤问题'), '关掉过滤能召回、带过滤就没了：过滤条件错杀');
  const ranked = [...ids.slice(1, 13), 'd0', ...ids.slice(13)];   // d0 排在第 12 位
  ok((await mk(ranked, ranked).diagnose('q', 'd0')).startsWith('top-k 太浅'), '进了候选池但排在上下文条数之外（修前这种情况被误判成生成层问题）');
  ok((await mk(ranked, ranked).diagnose('q', 'd5')).startsWith('上下文/生成层问题'), '召回正常（在前 10 条里）：去查 prompt 与答案合成');
});

await T('AGT-211 CRAG：三分支处置 / 回退上限 / 诚实拒答', async () => {
  const mk = (verdicts) => load('AGT-211', ['crag'], {
    retrieve: async () => ['d1'], judge: async () => verdicts.shift(), refine: (d) => d.map((x) => x + '*'),
    webSearch: async () => { web++; return ['w1']; }, rewriteAndRetrieve: async () => { rewr++; return ['r1']; }, generate: async (q, d) => 'G:' + d.join(),
  });
  let web = 0; let rewr = 0;
  ok(await mk(['correct']).crag('q') === 'G:d1*' && rewr === 0 && web === 0, '召回正确：精炼后生成');
  ok(await mk(['ambiguous', 'correct']).crag('q') === 'G:d1**,r1*' && rewr === 1 && web === 0, '部分相关：精炼 + 补充检索（修前只精炼，没有补充检索）');
  ok(await mk(['incorrect', 'correct']).crag('q') === 'G:w1*,r1*' && web === 1, '不相关：丢弃，回退 Web 搜索 + 改写重检');
  const m = mk(['incorrect', 'incorrect', 'incorrect', 'correct']);
  ok((await m.crag('q')) === '知识库中未找到可靠依据，无法作答' && web === 3 && rewr === 4, '回退最多 2 轮，仍不对就拒答');
});

await T('AGT-215 增量索引同步：只处理变化块 / 新块清单随版本归档', async () => {
  const up = []; const del = []; const pub = []; let ver = { hash: 'old', chunks: [{ id: 'c1', hash: 'md5:gone' }, { id: 'c2', hash: 'md5:b' }] };
  const m = load('AGT-215', ['incrementalIndex'], {
    getCurrentVersion: async () => ver, chunk: (d) => d.text.split('|').map((text, i) => ({ id: 'n' + i, text })), md5: (s) => 'md5:' + s,
    diffByHash: (o, n) => ({ added: n.filter((c) => !o.some((x) => x.hash === c.hash)), removed: o.filter((x) => !n.some((c) => c.hash === x.hash)) }),
    upsert: async (c) => { up.push(c.id); }, softDelete: async (id) => { del.push(id); }, publishVersion: async (...a) => { pub.push(a); },
  });
  const doc = { id: 'd', hash: 'new', text: 'a|b' };
  await m.incrementalIndex(doc);
  ok(up.join() === 'n0' && del.join() === 'c1', '新增块 upsert、下线块软删除，未变的块不动');
  ok(pub.length === 1 && pub[0][0] === 'd' && pub[0][1] === 'new' && pub[0][2].length === 2 && pub[0][2][1].text === 'b', '新块清单随版本一起归档（修前只存 hash，下一次 diff 比不出旧块）');
  up.length = 0;
  ver = { hash: 'new', chunks: pub[0][2] };
  ok(JSON.stringify(await m.incrementalIndex(doc)) === '{"skipped":true}' && up.length === 0, '文档没变：直接跳过');
});

await T('AGT-216 RAG 评估（核对无误）：recall@10 与 MRR', async () => {
  let seen = null;
  const m = load('AGT-216', ['evalRAG'], {
    retrieve: async (q, o) => { seen = o; return q === 'q1' ? [{ id: 'x' }, { id: 'g1' }, { id: 'g9' }] : [{ id: 'a' }, { id: 'b' }]; },
    judgeAnswers: async (g) => ({ faithfulness: 4.5, n: g.length }),
  });
  const dataset = { retrieval: [{ query: 'q1', goldIds: ['g1'] }, { query: 'q2', goldIds: ['g9'] }], generation: [1, 2, 3] };
  const r = await m.evalRAG(dataset);
  ok(r.recall10 === 0.5 && r.mrr === 0.25 && r.faithfulness === 4.5 && r.n === 3 && seen.k === 10, '命中一次、排名第 2：recall 0.5、MRR 0.25；生成评测结果一并返回');
});

await T('AGT-217 权限检索：系统注入过滤 / 缓存按权限分桶 / 二次校验', async () => {
  const store = new Map(); const searches = []; const logs = [];
  const m = load('AGT-217', ['secureRetrieve'], {
    hash: (s) => 'H:' + s, cache: { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } },
    vectorSearch: async (q, o) => { searches.push([q, o]); return [{ acl: 'public', id: 1 }, { acl: 'secret', id: 2 }, { acl: 'hr', id: 3 }]; },
    audit: { log: async (e) => { logs.push(e); } }, mask: (s) => 'M:' + s,
  });
  const u1 = { id: 'u1', visibleTags: ['public', 'hr'] };
  ok((await m.secureRetrieve('查询', u1)).map((d) => d.id).join() === '1,3', '只返回用户可见的块（ACL 缺失的块也被二次校验挡住）');
  await m.secureRetrieve('查询', { id: 'u2', visibleTags: ['hr', 'public'] });
  ok(searches.length === 1, '权限相同（标签顺序不同）：命中同一份缓存（修前 cacheKey 算了没用，每次都重查）');
  await m.secureRetrieve('查询', { id: 'u3', visibleTags: ['public'] });
  await m.secureRetrieve('查询2', u1);
  ok(searches.length === 3 && store.size === 3, '权限不同、问题不同：各查一份');
  ok(searches.every(([, o]) => o.k === 10 && o.filter.acl.$in.length > 0) && logs[0].user === 'u1' && logs[0].query === 'M:查询' && logs[0].hit === 3, '权限过滤由系统注入；审计记下谁查了什么、命中多少，query 脱敏');
});

await T('AGT-222 历史压缩：system 提示不被吞 / 只压远期 / 边界提示 / 不死循环', async () => {
  const llmCalls = [];
  const key = (m) => (m.content.startsWith('早期对话纪要：') ? 'OLD<' + m.content.slice(7, 30) : m.content.slice(0, 3));   // 旧纪要取一段指纹，看它有没有被再合并
  const stubs = {
    tokens: (h) => h.reduce((s, m) => s + m.content.length, 0),
    cheapLLM: async (p, old) => { const k = old.map(key); llmCalls.push(k); return 'SUM<' + k.join(',') + '>'; },
  };
  const { compactHistory } = load('AGT-222', ['compactHistory'], stubs);
  const sys = { role: 'system', content: 'SYS' };
  const short = [sys, { role: 'user', content: '短' }];
  ok((await compactHistory(short)) === short && llmCalls.length === 0, '没超预算：原样返回，不调模型');
  const long = [sys, ...Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'm' + (i + 1) + 'x'.repeat(1000) }))];
  const out = await compactHistory(long);
  ok(llmCalls[0].join() === 'm1x,m2x,m3x,m4x', '最旧的几条拿去压缩，最近 6 条保留原文');
  ok(out.length === 8 && out[0] === sys && out.slice(2).every((m, i) => m === long[i + 5]), 'system 提示原样保留，近期消息原样保留（修前 system 提示会被卷进纪要）');
  ok(out[1].role === 'system' && out[1].content.startsWith('早期对话纪要：SUM<m1x,m2x,m3x,m4x>') && out[1].content.endsWith('（以上是早期对话纪要，以下是近期对话原文）'), '纪要带边界提示');
  ok(stubs.tokens(out) <= 8000, '压缩后在预算内');
  const out2 = await compactHistory(out, 5000);
  ok(out2[0] === sys && out2.length === 8 && out2[1].content.includes('SUM<OLD<SUM<m1x,m2x,m3x,m4x>'), '第二次压缩：旧纪要一并再合并（金字塔），system 仍在');
  const fat = [sys, { role: 'user', content: 'z'.repeat(9000) }, { role: 'assistant', content: 'y'.repeat(9000) }];
  const n = llmCalls.length;
  ok((await compactHistory(fat)) === fat && llmCalls.length === n, '剩下的都是近期消息、还是超预算：不再循环去压（修前会拿纪要反复压自己）');
  const noSys = [{ role: 'user', content: 'a'.repeat(5000) }, ...Array.from({ length: 7 }, (_, i) => ({ role: 'user', content: 'b'.repeat(1000) + i }))];
  const out3 = await compactHistory(noSys, 6000, 6);
  ok(out3.length === 7 && out3[0].content.startsWith('早期对话纪要：') && out3.slice(1).every((m, i) => m === noSys[i + 2]) && llmCalls.at(-1).join() === 'aaa,bbb', '没有 system 提示：首条也参与压缩');
});

await T('AGT-232 任务编排：依赖结果注入 / 重试次数随子任务声明 / 验收不过就抛', async () => {
  const retries = []; let prompt = ''; let aggregated = 0;
  const plan = [
    { id: 'a', goal: 'ga', deps: [], accept: 'A', maxSteps: 3 },
    { id: 'b', goal: 'gb', deps: ['a'], accept: 'B', maxSteps: 3, retries: 2 },
    { id: 'c', goal: 'gc', deps: ['a'], accept: 'C', maxSteps: 3 },
  ];
  const mk = (verify) => load('AGT-232', ['orchestrate'], {
    planLLM: async (p) => { prompt = p; return plan; }, validateDAG: () => {}, topoBatches: (p) => [[p[0]], [p[1], p[2]]],
    runWithRetry: async (fn, n) => { retries.push(n); return fn(); },
    worker: async (t, book) => 'R:' + t.id + JSON.stringify(book.context), depsContext: (t, done) => Object.fromEntries(t.deps.map((d) => [d, done.get(d)])),
    verify, aggregate: async (v) => { aggregated++; return v.join('|'); },
  });
  const r = await mk(() => {}).orchestrate('目标');
  ok(r === 'R:a{}|R:b{"a":"R:a{}"}|R:c{"a":"R:a{}"}' && retries.join() === '1,2,1', '逐层并行，子任务只拿到依赖结果；没声明 retries 的按 1 次兜底');
  ok(prompt.includes('retries') && plan[1].accept === 'B', '任务书格式里带重试次数');
  ok((await H.throws(() => mk((res, accept) => { if (accept === 'C') throw new Error('验收不过'); }).orchestrate('目标'))) === '验收不过' && aggregated === 1, '验收不过：抛错打回，不带病聚合');
});

await T('AGT-238 失败分级：致命短路 / 可重试退避 / 其余降级 / 全链路死线', async () => {
  const alerts = []; const retries = []; let now = 10;
  const err = (code) => Object.assign(new Error(code), { code });
  const seq = (steps) => { let i = 0; return () => { const s = steps[Math.min(i++, steps.length - 1)]; if (s instanceof Error) throw s; return s; }; };
  const script = { ok: seq(['OK']), rl: seq([err('RATE_LIMIT'), 'OK:rl']), to: seq([err('TIMEOUT'), 'OK:to']), other: seq([err('PARSE_ERROR')]), fatal: seq([err('PERMISSION')]) };
  const m = load('AGT-238', ['runNode'], {
    Date: { now: () => now }, exec: async (n) => script[n](), alert: (t, i) => { alerts.push([t, i.node, i.error]); },
    withRetry: async (fn, o) => { retries.push(o); return fn(); }, degrade: (n, c, e) => 'DEGRADED:' + n + ':' + e.code,
  });
  const ctx = { start: 0 };
  ok(await m.runNode('ok', ctx) === 'OK', '正常节点');
  ok(await m.runNode('rl', ctx) === 'OK:rl' && await m.runNode('to', ctx) === 'OK:to' && retries.length === 2 && retries.every((o) => o.max === 2 && o.backoff === 'expo'), '限流、超时：按策略重试');
  ok(await m.runNode('other', ctx) === 'DEGRADED:other:PARSE_ERROR' && retries.length === 2, '其余错误：走降级');
  ok((await H.throws(() => m.runNode('fatal', ctx))) === 'PERMISSION' && alerts.join() === 'fatal_node,fatal,Error: PERMISSION', '致命错误：告警并向上抛，短路整条链');
  now = 130_000;
  ok(JSON.stringify(await m.runNode('ok', ctx)) === '{"status":"partial","reason":"deadline"}', '超过全链路死线：整体降级');
});

await T('AGT-239 冲突聚合：阶梯处置 / 裁不了的保留分歧 / 冲突留痕', async () => {
  const m = load('AGT-239', ['aggregate'], {
    toSchema: (r) => r, detectConflicts: () => [{ a: { agent: 'A1' }, b: { agent: 'B1' }, field: 'x' }, { a: { agent: 'A2' }, b: { agent: 'B2' }, field: 'y' }],
    byEvidence: (c) => (c.field === 'x' ? { how: 'evidence', basis: 'hard data' } : null), byDomainWeight: () => null, escalate: () => null,
    merge: (al, rs) => 'M:' + al.length + ':' + rs.filter((r) => r.decision).length,
  });
  const r = m.aggregate([1, 2, 3, 4]);
  ok(r.conclusion === 'M:4:1', '合并时知道哪些冲突已裁、哪些仍有分歧');
  ok(JSON.stringify(r.audit) === '[{"between":["A1","B1"],"resolution":"evidence","basis":"hard data"},{"between":["A2","B2"],"resolution":"unresolved","basis":null}]', '已裁的记下依据；三级都裁不了的记 unresolved（修前这里会对 undefined 取属性而崩溃）');
});

H.done(14);
})();
