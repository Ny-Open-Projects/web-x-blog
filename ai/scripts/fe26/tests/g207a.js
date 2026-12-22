// g207 行为断言 A 段：AGT 057~118（15 张：10 张改动 + 5 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g207a.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const noDep = (n) => { throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); };
const zod = (z) => ({ require: (n) => (n === 'zod' ? { z } : noDep(n)) });

(async () => {
await T('AGT-057 并行工具调用：全部执行、失败也回传、按 tool_call_id 对齐', async () => {
  const wt = []; let live = 0; let peak = 0; const args = [];
  const track = async (label) => { live++; peak = Math.max(peak, live); await sleep(5); live--; return 'R:' + label; };
  const registry = new Map([
    ['ok', (a) => { args.push(a); return track(a.x); }],
    ['boom', async () => { await sleep(5); throw new Error('db down'); }],
  ]);
  const m = load('AGT-057', ['runToolTurn'], { withTimeout: (p, ms) => { wt.push(ms); return p; } });
  const tc = (id, name, a) => ({ id, type: 'function', function: { name, arguments: a } });
  const toolCalls = [tc('c1', 'ok', '{"x":1}'), tc('c2', 'ok', '{"x":2}'), tc('c3', 'nope', '{}'), tc('c4', 'boom', '{}'), tc('c5', 'ok', '{bad')];
  const msgs = [{ role: 'user', content: 'hi' }];
  const out = await m.runToolTurn({ choices: [{ message: { role: 'assistant', content: null, tool_calls: toolCalls } }] }, registry, msgs);
  const tools = msgs.slice(2);   // 第 1 条是 user，第 2 条是 assistant
  ok(out === msgs && msgs.length === 7 && msgs[1].tool_calls === toolCalls && wt.length === 3 && wt.every((x) => x === 30000), 'assistant + 全部 tool 消息一次追加；走到执行这一步的调用都套了超时');
  ok(tools.every((t) => t.role === 'tool') && tools.map((t) => t.tool_call_id).join() === 'c1,c2,c3,c4,c5', '每条结果用对应的 tool_call_id 对齐');
  ok(tools[0].content === 'R:1' && tools[1].content === 'R:2' && args.length === 2 && peak === 2, '成功的回结果，且是并行执行');
  ok(tools[2].content === '工具执行失败：Error: 未知工具 nope' && tools[3].content === '工具执行失败：Error: db down' && tools[4].content.startsWith('工具执行失败：SyntaxError'), '未知工具、执行抛错、坏 JSON 都作为结果回传，不拖垮其他');
  const msgs2 = [{ role: 'user', content: 'q' }];
  const out2 = await m.runToolTurn({ choices: [{ message: { role: 'assistant', content: '直接回答' } }] }, registry, msgs2);
  ok(out2 === msgs2 && msgs2.length === 2, '没有 tool_calls：只追加 assistant 消息');
});

await T('AGT-067 工具语义路由：top-k + 阈值 / 置信不足回退全量', async () => {
  const embedded = [];
  const m = load('AGT-067', ['pickTools', 'ToolRouter'], {
    embed: async (s) => { embedded.push(s); return s.startsWith('a ') ? [1, 0] : s.startsWith('b ') ? [0.8, 0.2] : s === 'q' ? [1, 0] : [0, 0]; },
    cosine: (a, b) => a[0] * b[0] + a[1] * b[1],
  });
  const router = new m.ToolRouter();
  await router.buildIndex([{ name: 'a', description: '查订单', sampleQueries: ['订单状态', '我的单'] }, { name: 'b', description: 'x', sampleQueries: [] }, { name: 'c', description: 'y', sampleQueries: [] }]);
  ok(embedded[0] === 'a 查订单 订单状态 我的单' && embedded.length === 3, '名称 + 描述 + 示例问题一起编码');
  ok((await router.route('q')).join() === 'a,b', '按相似度排序取 top-k');
  ok((await router.route('q', 1)).join() === 'a' && (await router.route('q', 8, 0.9)).join() === 'a', 'k 与阈值都生效');
  ok((await router.route('zz')).length === 0, '都低于阈值：空数组表示置信不足');
  const allTools = [{ function: { name: 'a' } }, { function: { name: 'b' } }, { function: { name: 'c' } }];
  ok((await m.pickTools(router, 'q', allTools)).map((t) => t.function.name).join() === 'a,b', '有候选：只把候选给模型');
  ok((await m.pickTools(router, 'zz', allTools)) === allTools, '置信不足：回退全量工具列表');
});

await T('AGT-068 每步输出协议（核对无误）：discriminatedUnion / 按类型分派', async () => {
  const z = {
    discriminatedUnion: (k, opts) => ({ _du: k, opts }), object: (shape) => ({ _obj: shape }), literal: (v) => ({ _lit: v }),
    string: () => 'string', record: (v) => ({ _rec: v }), unknown: () => 'unknown', number: () => ({ min: (a) => ({ max: (b) => ['number', a, b] }) }), infer: () => ({}),
  };
  const seen = []; let step = { type: 'act', thought: 't', tool: 'search', args: { q: 'x' } };
  const m = load('AGT-068', ['StepSchema', 'nextStep', 'dispatch'], {
    ...zod(z), structuredLLM: async (msgs, schema, n) => { seen.push({ msgs, schema, n }); return step; },
    runTool: async (name, args) => 'obs:' + name + ':' + args.q,
  });
  ok(m.StepSchema._du === 'type' && m.StepSchema.opts.map((o) => o._obj.type._lit).join() === 'think,act,final', '三类步骤按 type 区分');
  ok(m.StepSchema.opts[2]._obj.confidence.join() === 'number,0,1' && m.StepSchema.opts[1]._obj.args._rec === 'unknown', 'final 带置信度，act 的 args 是开放记录');
  ok((await m.nextStep([{ role: 'user', content: 'u' }])) === step && seen[0].schema === m.StepSchema && seen[0].n === 1, '模型输出被 schema 强约束');
  ok((await m.dispatch(step)) === 'obs:search:x', 'act：执行工具并返回观察结果');
  ok((await m.dispatch({ type: 'final', thought: '', answer: 'a', confidence: 0.9 })) === null, 'final：null 表示任务结束');
  ok((await m.dispatch({ type: 'think', thought: 'x' })) === '', 'think：只推进上下文');
});

await T('AGT-074 增量索引：先写后删 / 只嵌入变化的块 / 失败不动旧索引', async () => {
  const mk = (old, newText) => {
    const seq = []; const st = { embeds: 0, fail: false };
    const m = load('AGT-074', ['syncDocument'], {
      stableHash: (s) => 'h:' + s,
      vectorStore: {
        listByDoc: async () => old, delete: async (ids) => { seq.push('del:' + ids.join()); },
        upsert: async (e) => { if (st.fail) throw new Error('es down'); seq.push('up:' + e.id); },
      },
      splitByToken: (t) => t.split('|'), embed: async (c) => { st.embeds++; return [c.length]; },
    });
    return { m, seq, st };
  };
  const chunk = (h) => ({ chunkHash: 'h:' + h, vectorId: 'v' + h });
  const t1 = mk([chunk('A'), chunk('B')], 'A|B|C');
  const r1 = await t1.m.syncDocument('doc', 'A|B|C');
  ok(JSON.stringify(r1) === '{"deleted":0,"upserted":1,"unchanged":2}' && t1.seq.join() === 'up:doc#h:C' && t1.st.embeds === 1, '只对新增的块做 embedding');
  const t2 = mk([chunk('A'), chunk('B')], 'A|B');
  ok(JSON.stringify(await t2.m.syncDocument('doc', 'A|B')) === '{"deleted":0,"upserted":0,"unchanged":2}' && t2.seq.length === 0 && t2.st.embeds === 0, '内容没变：什么都不做');
  const t3 = mk([chunk('A'), chunk('B')], 'A|D');
  const r3 = await t3.m.syncDocument('doc', 'A|D');
  ok(JSON.stringify(r3) === '{"deleted":1,"upserted":1,"unchanged":1}' && t3.seq.join() === 'up:doc#h:D,del:vB', '先写后删：新版块可用之后才删旧向量（修前先删后写，同步窗口期有检索空洞）');
  const t4 = mk([chunk('A'), chunk('B')], 'A|D');
  t4.st.fail = true;
  ok((await H.throws(() => t4.m.syncDocument('doc', 'A|D'))) === 'es down' && !t4.seq.some((s) => s.startsWith('del:')), '写入失败：旧向量原样保留，重试即可');
  const t5 = mk([], 'A|A');
  const r5 = await t5.m.syncDocument('doc', 'A|A');
  ok(r5.upserted === 1 && t5.seq.join() === 'up:doc#h:A', '同文档内重复的块只处理一次');
});

await T('AGT-078 多模型路由：按任务类型选模型 / 免费用户一律小模型', async () => {
  const logs = [];
  const m = load('AGT-078', ['routeModel', 'classifyTask'], { log: { info: (o) => logs.push(o) } });
  const msg = (content) => ({ role: 'user', content });
  ok(m.classifyTask([msg('分类这条工单')]) === 'classify' && m.routeModel([msg('分类这条工单')], 'pro') === 'gpt-4o-mini' && logs.at(-1).kind === 'classify', '分类任务走 classify 档（修前 classify 永远选不到）');
  ok(m.classifyTask([msg('总结一下')]) === 'extract' && m.classifyTask([msg('你好')]) === 'chat' && m.classifyTask([msg('为什么这里会内存泄漏')]) === 'reason' && m.classifyTask([msg('x'.repeat(20001))]) === 'longform', '抽取 / 对话 / 推理 / 长文档');
  ok(m.routeModel([msg('x'.repeat(20001))], 'pro') === 'claude-3-5-sonnet' && m.routeModel([msg('分析架构')], 'pro') === 'gpt-4o', '长文档、推理用大模型');
  ok(logs.length === 3 && logs.every((l) => l.event === 'model_routed' && l.model && l.kind), '路由决策留痕');
  ok(m.routeModel([msg('分析架构')], 'free') === 'gpt-4o-mini' && logs.length === 3, '免费用户一律小模型');
});

await T('AGT-081 推理参数模板（仅去掉未使用的 import）', async () => {
  const m = load('AGT-081', ['buildRequest', 'PARAM_MATRIX'], {});
  const sql = m.buildRequest('sql', [{ role: 'user', content: 'q' }]);
  ok(sql.model === 'gpt-4o-mini' && sql.temperature === 0 && sql.top_p === 1 && sql.max_tokens === 512 && sql.stop.join() === ';' && sql.messages.length === 1, 'SQL：确定、小模型、遇分号停');
  const ex = m.buildRequest('extract', []); const chat = m.buildRequest('chat', []);
  ok(ex.response_format.type === 'json_object' && chat.response_format === undefined && chat.model === 'gpt-4o' && chat.temperature === 0.7 && chat.top_p === 0.9 && !('stop' in chat), '抽取走 JSON mode；对话不设 stop');
  ok(m.buildRequest('code', []).stop[0] === String.fromCharCode(96).repeat(3) && m.buildRequest('code', []).max_tokens === 4096 && m.buildRequest('creative', []).temperature === 1, '代码遇围栏停；创意高温');
  ok(Object.keys(m.PARAM_MATRIX).sort().join() === 'chat,code,creative,extract,sql', '五个场景');
});

await T('AGT-089 图片压缩：按目标宽高绘制 / detail 分档', async () => {
  let bmp = { width: 4000, height: 3000 }; let draw = null; let closed = 0; let blobOpts = null; let lastReader = null; const sent = [];
  class FakeCanvas {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext() { return { drawImage: (b, ...rest) => { draw = [b.width, b.height, ...rest]; } }; }
    async convertToBlob(o) { blobOpts = o; return 'BLOB'; }
  }
  class FakeReader { readAsDataURL(blob) { this.blob = blob; this.result = 'data:image/jpeg;base64,QUJD'; lastReader = this; setTimeout(() => this.onload(), 0); } }
  const m = load('AGT-089', ['describeImage', 'fileToDataURL'], {
    createImageBitmap: async () => ({ ...bmp, close() { closed++; } }), OffscreenCanvas: FakeCanvas, FileReader: FakeReader,
    chatOnce: async (messages) => { sent.push(messages); return '一张图'; },
  });
  const url = await m.fileToDataURL('file');
  ok(draw[0] === 4000 && draw[1] === 3000 && draw[2] === 0 && draw[3] === 0 && near(draw[4], 1568, 1e-6) && near(draw[5], 1176, 1e-6), '长边压到 1568：绘制时传入目标宽高（修前不传宽高，小画布只留下左上角一块）');
  ok(url === 'data:image/jpeg;base64,QUJD' && lastReader.blob === 'BLOB' && blobOpts.type === 'image/jpeg' && blobOpts.quality === 0.85 && closed === 1, 'JPEG 0.85 编码后转 data URL，位图用完即释放');
  bmp = { width: 800, height: 600 };
  await m.fileToDataURL('file');
  ok(draw[4] === 800 && draw[5] === 600, '小图不放大');
  ok(await m.describeImage('file', '这是什么') === '一张图', 'vision 调用');
  const parts = sent[0][0].content;
  ok(parts[0].type === 'text' && parts[0].text === '这是什么' && parts[1].type === 'image_url' && parts[1].image_url.detail === 'low' && parts[1].image_url.url.startsWith('data:image/jpeg;base64,'), 'content parts：文本 + 图片，默认 detail 为 low');
  await m.describeImage('file', '精读', 'high');
  ok(sent[1][0].content[1].image_url.detail === 'high', '精读场景可指定 high');
});

await T('AGT-095 幻觉检测：上下文只向量化一次 / 启发式通过的不上 LLM / 空 claim 不出 NaN', async () => {
  const z = { object: (s) => s, array: (v) => v, string: () => 'string', enum: (v) => v };
  const embedded = []; const llm = []; let claimsOut = ['claim-a', 'claim-b'];
  const m = load('AGT-095', ['detectHallucination'], {
    ...zod(z),
    structuredLLM: async (msgs, schema) => {
      llm.push({ text: msgs[0].content, schema });
      if (schema.claims) return { claims: claimsOut };
      return { verdict: msgs[0].content.includes('claim-a') ? 'unrelated' : 'contradicted' };
    },
    embed: async (s) => { embedded.push(s); return s; },
    cosine: (a, b) => (b.startsWith('ctx-') ? (a === 'claim-a' ? 0.9 : 0.2) : 0),
  });
  const context = 'ctx-一句子一句子一句子一句子一句子一。ctx-二句子二句子二句子二。';
  const r = await m.detectHallucination('答案', context);
  ok(embedded.filter((s) => s.startsWith('ctx-')).length === 2 && embedded.length === 4, '上下文的 2 个句子各向量化一次（修前每条 claim 都把上下文重新向量化一遍）');
  ok(llm.length === 2 && JSON.stringify(r.checked[0]) === '{"claim":"claim-a","verdict":"supported","score":0.9}' && r.checked[1].verdict === 'contradicted' && r.checked[1].score === 0.2, '相似度够的直接通过，不够的才上 LLM 精判');
  ok(r.hallucinationRate === 0.5, '非 supported 的占比');
  claimsOut = [];
  const r2 = await m.detectHallucination('答案', context);
  ok(r2.checked.length === 0 && r2.hallucinationRate === 0, '没有 claim：风险是 0 而不是 NaN（修前 0/0）');
  claimsOut = ['claim-a', 'claim-b'];
  const r3 = await m.detectHallucination('答案', '');
  ok(r3.checked.every((c) => c.score === -Infinity && c.verdict !== 'supported') && llm.length === 6, '上下文为空：全部走精判');
});

await T('AGT-099 PII 脱敏：身份证不被手机号规则啃坏 / 历史消息一起脱敏 / 可逆', async () => {
  let seen = null;
  const m = load('AGT-099', ['maskPII', 'unmaskPII', 'maskedChat'], { chatOnce: async (msgs) => { seen = msgs; return '你的手机是 __PHONE_1__'; } });
  const text = '手机 13812345678，邮箱 tom@x.com，身份证 110101199003071234';
  const { masked, map } = m.maskPII(text);
  ok(masked === '手机 __PHONE_1__，邮箱 __EMAIL_2__，身份证 __ID_CARD_0__', '三类都换成占位符（修前手机号规则先跑，身份证被啃成「110101__PHONE_0__4」）');
  ok(!/\d{7}/.test(masked) && [...map.keys()].sort().join() === '__EMAIL_2__,__ID_CARD_0__,__PHONE_1__', '原文数字不残留，映射表记着占位符与原文');
  ok(m.unmaskPII(masked, map) === text && m.unmaskPII('__PHONE_9__', map) === '__PHONE_9__', '可逆还原；不认识的占位符原样保留');
  const x = m.maskPII('证件 11010119900307123X 尾号 X', new Map()).masked;
  ok(x === '证件 __ID_CARD_0__ 尾号 X', '末位 X 的身份证');
  ok(m.maskPII('订单号 913812345678000').masked === '订单号 913812345678000' && m.maskPII(''.padEnd(3, ' ')).masked === '   ', '夹在长数字串里的不误报为手机号；空串不报错');
  const history = [{ role: 'system', content: 's' }, { role: 'user', content: 'a 13812345678' }, { role: 'assistant', content: 'ok' }, { role: 'user', content: 'b 13999999999' }];
  const out = await m.maskedChat(history);
  ok(seen[0] === history[0] && seen[2] === history[2] && seen[1].content === 'a __PHONE_0__' && seen[3].content === 'b __PHONE_1__', '历史里的用户消息也脱敏，共用一张映射表（修前只处理最后一条）');
  ok(out === '你的手机是 13999999999', '输出里的占位符还原给用户本人');
});

await T('AGT-100 审计日志：只追加、带时间戳、按 traceId 回放', async () => {
  const appended = []; let now = 100;
  const sink = { append: async (e) => { now++; appended.push(e); }, query: async (q) => [...appended].reverse() };
  const m = load('AGT-100', ['AuditLog', 'recordApprovalChain'], { Date: { now: () => now } });
  const audit = new m.AuditLog(sink);
  const actor = { tenantId: 't1', userId: 'u1' };
  await audit.record({ traceId: 't', actor, action: 'export', detail: { rows: 3 } });
  ok(appended[0].ts === 100 && appended.length === 1, 'record：补时间戳后只追加');
  await m.recordApprovalChain(audit, { traceId: 't', actor }, { model: 'gpt-4o', promptVersion: 'v3', tokens: 120, costUsd: 0.002, tool: 'delete_records', args: { id: 9 }, approvalId: 'ap1', decidedBy: 'u9' });
  ok(appended.map((e) => e.action).join() === 'export,llm_call,tool_call,human_approval' && appended.every((e) => e.traceId === 't' && e.actor === actor), '典型记录点：三条记录靠同一个 traceId 串起来');
  ok(JSON.stringify(appended[2].detail) === '{"tool":"delete_records","args":{"id":9},"status":"awaiting_approval"}' && JSON.stringify(appended[3].detail) === '{"approvalId":"ap1","decision":"approved","decidedBy":"u9"}', '高危操作记下「谁批准的、基于什么参数」');
  const replay = await audit.replay('t');
  ok(replay.map((e) => e.ts).join() === '100,101,102,103', '按 traceId 回放，按时间排序');
});

await T('AGT-102 限流容灾：Retry-After 严格等待 / 网络错误可重试 / 队列超时', async () => {
  const waits = []; const warns = []; const ft = H.fakeTimers(); const intervals = []; let iid = 0;
  const m = load('AGT-102', ['callWithBackoff', 'TokenBucketQueue'], {
    log: { warn: (o) => warns.push(o) }, sleep: async (ms) => { waits.push(ms); },
    setTimeout: ft.set, clearTimeout: ft.clear,
    setInterval: (fn, ms) => { const id = ++iid; intervals.push({ id, fn, ms }); return id; },
    clearInterval: (id) => { const i = intervals.findIndex((x) => x.id === id); if (i >= 0) intervals.splice(i, 1); },
  });
  const err = (status, headers) => Object.assign(new Error(String(status)), { status, headers });
  const flaky = (n, e) => { let k = 0; return async () => { if (k++ < n) throw e; return 'ok:' + k; }; };
  ok(await m.callWithBackoff(flaky(2, err(429, { get: (k) => (k === 'retry-after' ? '2' : null) }))) === 'ok:3' && waits.join() === '2000,2000', '429 带 Retry-After：严格按它等待（修前还要再叠一层抖动）');
  ok(warns.length === 2 && warns[0].attempt === 1 && warns[0].status === 429, '每次重试留痕');
  waits.length = 0;
  await m.callWithBackoff(flaky(2, err(503)));
  ok(waits.length === 2 && waits[0] >= 500 && waits[0] <= 650 && waits[1] >= 1000 && waits[1] <= 1300, '没有 Retry-After：指数退避 + 抖动');
  waits.length = 0;
  ok(await m.callWithBackoff(flaky(1, new TypeError('fetch failed'))) === 'ok:2' && waits.length === 1, '网络层错误可重试（修前没有 status 直接抛出）');
  for (const s of [400, 401, 404]) { waits.length = 0; ok((await H.throws(() => m.callWithBackoff(flaky(1, err(s))))) === String(s) && waits.length === 0, s + ' 不重试'); }
  waits.length = 0; let tries = 0;
  ok((await H.throws(() => m.callWithBackoff(async () => { tries++; throw err(500); }))) === '500' && tries === 6 && waits.length === 5, 'maxRetry 5：最多 6 次');
  waits.length = 0;
  await m.callWithBackoff(flaky(1, err(429, { get: () => 'Wed, 21 Oct 2026 07:28:00 GMT' })));
  ok(waits[0] >= 500 && waits[0] <= 650, 'HTTP-date 形式的 Retry-After 不认，退回指数退避');
  const q = new m.TokenBucketQueue(10);
  ok(intervals.length === 1 && intervals[0].ms === 100, '按速率放行：每秒 10 个');
  const order = [];
  const p1 = q.run(async () => { order.push('a'); return 'A'; });
  const p2 = q.run(async () => { order.push('b'); return 'B'; });
  ok(order.length === 0 && ft.size() === 2, '先进队列，不立即执行');
  intervals[0].fn();
  ok(await p1 === 'A' && order.join() === 'a' && ft.size() === 1, '放行队首，等待计时一并清掉');
  intervals[0].fn();
  ok(await p2 === 'B' && ft.size() === 0, '再放行下一个');
  const p3 = q.run(async () => 'late', 50);
  const r3 = H.throws(() => p3);
  await ft.tick(50);
  ok((await r3) === '队列等待超过 50ms', '等不到就快速失败（修前无限挂起）');
  let ran = false;
  const p4 = q.run(async () => { ran = true; return 'x'; }, 30);
  const r4 = H.throws(() => p4);
  await ft.tick(30);
  intervals[0].fn();
  ok((await r4).includes('队列等待超过') && !ran, '超时的任务出队，之后不会被放行执行');
  q.close();
  ok(intervals.length === 0, 'close 清掉定时器（修前定时器永不清理）');
});

await T('AGT-103 密钥轮换：双 Key 过渡 / 解密失败不动现有 Key', async () => {
  let now = 1_000_000; let fail = false; let closed = null;
  const kms = { decrypt: async (ref) => { if (fail) throw new Error('kms down'); return 'sk-' + ref; } };
  const m = load('AGT-103', ['KeyManager'], { Date: { now: () => now }, setTimeout: (fn) => { closed = fn; return 1; } });
  const km = new m.KeyManager(kms);
  ok((await H.throws(() => Promise.resolve().then(() => km.getKey()))) === '无可用 Key', '一把 Key 都没有：明确报错');
  await km.rotate('a');
  ok(km.getKey() === 'sk-a', '新 Key 立即生效');
  await km.rotate('b');
  ok(km.getKey() === 'sk-b', '始终用最新的 Key');
  now += 24 * 3600_000 - 1;
  ok(km.getKey() === 'sk-b', '宽限期内旧 Key 还在表里');
  now += 2;
  ok(km.getKey() === 'sk-b', '过了宽限期旧 Key 被清掉');
  fail = true;
  ok((await H.throws(() => km.rotate('c'))) === 'kms down' && km.getKey() === 'sk-b', '解密失败：现有的 Key 不受影响');
  now += 3 * 24 * 3600_000;
  ok(km.getKey() === 'sk-b', '轮换失败后旧 Key 没有被标进宽限期，不会到期变成「无可用 Key」（修前先标记再解密）');
  fail = false;
  await km.rotate('d');
  ok(km.getKey() === 'sk-d', '恢复后可以继续轮换');
});

await T('AGT-109 知识库问答：拒答优于编造 / 引用带编号', async () => {
  const calls = {}; let top = 0.9; let empty = false;
  const chunks = (n) => Array.from({ length: n }, (_, i) => ({ text: 't' + (i + 1), source: 's' + (i + 1) }));
  const m = load('AGT-109', ['kbAnswer'], {
    ...zod({ object: (s) => s, string: () => 'string' }),
    rewriteQuery: async (h, q) => ({ queries: ['RW:' + q] }),
    hybridSearch: async (q, k) => { calls.search = [q, k]; return chunks(8); },
    reranker: { rerank: async (q, cs) => { calls.rerank = [q, cs.length]; return empty ? [] : cs.map((c, i) => ({ ...c, score: top - i * 0.1 })); } },
    structuredLLM: async (msgs) => { calls.prompt = msgs; return { answer: '结论甲[1]，结论乙[3]。' }; },
    answerWithCitations: async (q, numbered, retry) => { calls.align = [q, numbered.map((c) => c.id), retry]; return { aligned: [{ sentence: '结论乙[3]。', source: 's3' }, { sentence: '乙', source: 's5' }] }; },
  });
  const r = await m.kbAnswer('问题');
  ok(calls.search.join() === 'RW:问题,20' && calls.rerank.join() === '问题,8', '改写后取候选交给 rerank');
  ok(calls.align[0] === '问题' && calls.align[1].join() === '1,2,3,4,5' && calls.align[2] === 0, 'rerank 后取 top-5 重新编号');
  ok(r.answer === '结论甲[1]，结论乙[3]。' && JSON.stringify(r.citations) === '[{"id":1,"source":"s1"},{"id":3,"source":"s3"},{"id":5,"source":"s5"}]', '引用列表带 id：正文里的 [n] 能映射到出处');
  ok(calls.prompt[0].role === 'system' && calls.prompt[1].content.startsWith('资料：\n[1] t1\n[2] t2\n[3] t3\n[4] t4\n[5] t5\n\n问题：问题'), '提示词里的编号与引用 id 一致');
  top = 0.34;
  const r2 = await m.kbAnswer('问题');
  ok(r2.answer === '知识库中暂无相关内容，已为你转人工' && r2.citations.length === 0 && calls.prompt[1].content.includes('问题：问题'), '重排分数低于阈值：明确说没有，不去生成');
  top = 0.9; empty = true;
  ok((await m.kbAnswer('问题')).answer.startsWith('知识库中暂无'), '没有召回：同样拒答');
});

await T('AGT-112 会议纪要（核对无误）：分段摘要 → 汇总 → schema 化待办', async () => {
  class S { constructor(n) { this.kind = n ? 'string|null' : 'string'; } nullable() { return new S(true); } }
  const z = { object: (s) => s, string: () => new S(false), enum: (v) => v, array: (v) => v };
  const chat = []; let sl = null; let slm = null;
  const m = load('AGT-112', ['meetingMinutes', 'ActionItemSchema'], {
    ...zod(z), splitByToken: (t, n) => { sl = n; return ['s1', 's2', 's3']; },
    chatOnce: async (msgs) => { chat.push(msgs[0].content); return chat.length <= 3 ? '摘要' + chat.length : '纪要'; },
    structuredLLM: async (msgs, schema) => { slm = [msgs[0].content, schema]; return { items: [{ task: 't', owner: null, due: null, status: '待确认' }] }; },
  });
  const r = await m.meetingMinutes('全文');
  ok(sl === 3000 && chat.length === 4 && chat.slice(0, 3).every((c, i) => c.includes('s' + (i + 1)) && c.includes('说话人')), '分段摘要：每段一次调用，要求保留说话人');
  ok(chat[3].includes('摘要1\n---\n摘要2\n---\n摘要3') && chat[3].includes('核心决议 / 讨论要点 / 风险'), '汇总纪要（reduce）');
  ok(slm[0].includes('纪要') && slm[1].items.task.kind === 'string' && slm[1].items.owner.kind === 'string|null' && slm[1].items.due.kind === 'string|null' && slm[1].items.status.join() === '明确,待确认', '待办提取用 schema 约束，缺失字段可空');
  ok(JSON.stringify(r) === '{"minutes":"纪要","actionItems":[{"task":"t","owner":null,"due":null,"status":"待确认"}]}', '输出纪要与待办');
});

await T('AGT-118 TTFT 测量（核对无误）：首 token 计时、[DONE] 后不再处理', async () => {
  const times = [0, 600, 1200]; const rec = []; let up = null;
  const ev = (o) => ({ data: JSON.stringify(o) });
  const events = [ev({ choices: [{ delta: { role: 'assistant', content: '' } }] }), ev({ choices: [{ delta: { content: '你' } }] }), ev({ choices: [{ delta: { content: '好' } }] }), ev({ choices: [], usage: { total_tokens: 9 } }), { data: '[DONE]' }, ev({ choices: [{ delta: { content: 'X' } }] })];
  const m = load('AGT-118', ['streamWithTTFT'], {
    performance: { now: () => times.shift() }, metrics: { record: (k, v) => rec.push([k, v]) }, upStream: async (body) => { up = body; return { body: 'BODY' }; },
    parseSSE: async function* (body) { for (const e of events) yield e; },
  });
  const deltas = [];
  await m.streamWithTTFT([{ role: 'user', content: 'q' }], (t) => deltas.push(t));
  ok(deltas.join('') === '你好', '逐 delta 回调；[DONE] 之后的不再处理');
  ok(JSON.stringify(rec) === '[["ttft_ms",600],["total_ms",1200]]', 'TTFT 在第一个内容 chunk 处记录，总时长单独记');
  ok(up.stream === true && up.stream_options.include_usage === true && up.model === 'gpt-4o-mini', '流式请求带 usage');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(15);
})();
