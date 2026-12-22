// g206 行为断言 B 段：AGT 19 张（14 张改动 + 5 张未改动卡的冒烟断言）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g206b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const F = '\u0060'.repeat(3);

(async () => {
await T('AGT-001 服务端代理：import 不发请求 / 基址可配 / 非 2xx 抛错', async () => {
  const calls = []; let fail = false; let env = {};
  const fetchStub = async (url, opts) => {
    calls.push({ url, opts });
    return fail ? { ok: false, status: 500, text: async () => 'oops' } : { ok: true, json: async () => ({ choices: [{ message: { content: 'hi' } }] }) };
  };
  const m1 = load('AGT-001', ['chat', 'demo', 'OPENAI_BASE_URL'], { fetch: fetchStub, process: { env } });
  ok(calls.length === 0, '加载模块不发请求（修前顶层 await：import 即发请求）');
  ok(m1.OPENAI_BASE_URL === 'https://api.openai.com/v1', '没配环境变量用官方地址');
  ok(await m1.demo() === 'hi' && calls.length === 1 && calls[0].url === 'https://api.openai.com/v1/chat/completions' && JSON.parse(calls[0].opts.body).model === 'gpt-4o-mini', 'demo：发一次请求、拿到回复');
  env = { OPENAI_BASE_URL: 'http://proxy/v1', OPENAI_API_KEY: 'k' }; fail = true;
  const m2 = load('AGT-001', ['chat'], { fetch: fetchStub, process: { env } });
  const err = await H.throws(() => m2.chat([{ role: 'user', content: 'x' }]));
  ok(err === 'LLM 调用失败：500 oops' && calls[1].url === 'http://proxy/v1/chat/completions' && calls[1].opts.headers.Authorization === 'Bearer k', '基址与 Key 走环境变量；非 2xx 明确报错');
});

await T('AGT-004 上下文截断：窗口从最新往前装 / 超限兜底重试', async () => {
  const m = load('AGT-004', ['truncate', 'estimateTokens', 'sendWithFallback', 'isContextOverflow'], {});
  ok(m.estimateTokens('你好ab') === 3 && m.estimateTokens('abcdefgh') === 2 && m.estimateTokens('') === 0, 'token 估算：中文 1 字 1 token，其余 4 字符 1 token');
  const msg = (k) => ({ role: 'user', content: 'x'.repeat(4 * k) });
  const sys = { role: 'system', content: 'sys' };
  const t1 = m.truncate([sys, msg(2), msg(3), msg(5)], 1500 + 1 + 6);
  ok(t1.length === 2 && t1[0] === sys && t1[1].content.length === 20, 'system 永远保留，其余从最新往前装，装不下就停');
  const t2 = m.truncate([sys, msg(2), msg(3), msg(5)], 1500 + 1 + 10);
  ok(t2.length === 4, '预算够就全留');
  const t3 = m.truncate([msg(3), msg(4)], 1500 + 4);
  ok(t3.length === 1 && t3[0].content.length === 16, '没有 system：首条也进窗口（修前首条被当成 system 甩出窗口）');
  const t4 = m.truncate([sys, msg(7000)], 8000);
  ok(t4.length === 1 && t4[0] === sys, '单条就超预算：只留 system，不抛错');
  const calls = []; let n = 0;
  const call = async (msgs) => { calls.push(msgs.length); if (++n === 1) throw new Error('400 {"code":"context_length_exceeded"}'); return 'ok'; };
  const big = [sys, msg(3000), msg(3000)];
  ok(await m.sendWithFallback(big, call) === 'ok' && calls.join() === '3,1', '超限：预算砍半重试一次');
  n = 0;
  const twice = async () => { throw new Error('maximum context length exceeded'); };
  ok(await m.sendWithFallback(big, twice) === '对话太长了，新开一个会话继续吧', '再超限：给用户一句人话');
  ok((await H.throws(() => m.sendWithFallback(big, async () => { throw new Error('rate limit'); }))) === 'rate limit', '别的异常照常抛出');
  ok(m.isContextOverflow(new Error('too many tokens')) && !m.isContextOverflow(new Error('500')) && !m.isContextOverflow('x'), '超限识别');
});

await T('AGT-007 TTFT：首 chunk 计时 / 取消剩余流 / 非 2xx 报错', async () => {
  let times = [100, 700]; let cancelled = 0; let fail = false; const calls = []; const logs = [];
  const reader = { read: async () => ({ done: false, value: 1 }), cancel: () => { cancelled++; } };
  const fetchStub = async (url, opts) => { calls.push(JSON.parse(opts.body)); return fail ? { ok: false, status: 503, text: async () => 'busy' } : { ok: true, body: { getReader: () => reader } }; };
  const m = load('AGT-007', ['measureTTFT', 'demo'], { fetch: fetchStub, performance: { now: () => times.shift() }, process: { env: {} }, console: { log: (x) => logs.push(x) } });
  const ttft = await m.measureTTFT([{ role: 'user', content: 'hi' }]);
  ok(ttft === 600 && cancelled === 1 && calls[0].stream === true, '首 chunk 到达即计时；剩余流立刻取消（修前不取消，整段回答照样计费）');
  fail = true; times = [0, 5];
  ok((await H.throws(() => m.measureTTFT([{ role: 'user', content: 'hi' }]))) === 'LLM 调用失败：503 busy' && cancelled === 1, '错误响应不当成「首字」');
  fail = false; times = [0, 600];
  await m.demo();
  ok(logs.join() === 'TTFT：600ms', 'demo 输出');
});

await T('AGT-009 JSON mode：语法合法 + 结构校验', async () => {
  let content = '{"title":"t","tags":["a","b"]}'; let okRes = true; const bodies = [];
  const fetchStub = async (url, opts) => { bodies.push(JSON.parse(opts.body)); return okRes ? { ok: true, json: async () => ({ choices: [{ message: { content } }] }) } : { ok: false, status: 500 }; };
  const m = load('AGT-009', ['extractMeta', 'parseJson'], { fetch: fetchStub, process: { env: {} } });
  const r = await m.extractMeta('一段文本');
  ok(JSON.stringify(r) === '{"title":"t","tags":["a","b"]}' && bodies[0].response_format.type === 'json_object' && bodies[0].messages[1].content === '一段文本', '合法 JSON：按约定结构返回');
  for (const raw of ['不是 JSON', '{"title":1,"tags":[]}', '{"title":"x"}', 'null']) {
    content = raw;
    const err = await H.throws(() => m.extractMeta('x'));
    ok(err.startsWith(raw === '不是 JSON' ? '模型输出不是合法 JSON' : '模型输出不符合约定结构'), `「${raw}」：明确报错`);
  }
  okRes = false;
  ok((await H.throws(() => m.extractMeta('x'))) === 'LLM 调用失败：500', '非 2xx 报错');
});

await T('AGT-010 few-shot（核对无误）：示例对在前、用户输入在后', async () => {
  let last = null;
  const { classify } = load('AGT-010', ['classify'], { fetchCompletion: async (messages) => { last = messages; return { choices: [{ message: { content: ' bug \n' } }] }; } });
  ok(await classify('页面白屏') === 'bug' && last.length === 10, '回复去空白；9 条示例消息 + 1 条用户输入');
  ok(last[0].role === 'system' && last.at(-1).role === 'user' && last.at(-1).content === '页面白屏' && last.slice(1, 9).every((m2, i) => m2.role === (i % 2 ? 'assistant' : 'user')), '消息顺序');
  ok(last[8].content === 'bug', '边界示例（既是 feature 又含 bug）标成 bug');
});

await T('AGT-011 模板插值：缺参报错 / 原型键不算数', async () => {
  const m = load('AGT-011', ['renderPrompt', 'prompt', 'templates'], {});
  ok(m.prompt.startsWith('请审查以下 typescript 代码，重点关注 内存泄漏 问题：\n' + F + '\nwindow.__cache.push(document.createElement("div"))\n' + F), '加载时的示例渲染完整');
  ok(m.renderPrompt('code-review', { language: 'ts', focus: '内存', code: 'let a' }).includes(F + '\nlet a\n' + F), '围栏原样保留');
  for (const vars of [{ language: 'ts' }, { language: 'ts', focus: 'x', code: undefined }, Object.create({ language: 'a', focus: 'b', code: 'c' })]) {
    let err = ''; try { m.renderPrompt('code-review', vars); } catch (e) { err = e.message; }
    ok(err.startsWith('模板 code-review 缺少变量 '), '缺参报错：' + err);
  }
  ok(m.templates['code-review'].version === 'v3', '版本号随模板维护');
});

await T('AGT-013 工具定义：非 2xx 报错 / 原样返回 choice', async () => {
  let fail = false; const bodies = [];
  const choice = { finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1' }] } };
  const m = load('AGT-013', ['runWithTools', 'tools'], { fetch: async (url, opts) => { bodies.push(JSON.parse(opts.body)); return fail ? { ok: false, status: 429 } : { ok: true, json: async () => ({ choices: [choice] }) }; }, process: { env: {} } });
  ok((await m.runWithTools([{ role: 'user', content: '北京天气' }])) === choice && JSON.stringify(bodies[0].tools) === JSON.stringify(m.tools) && bodies[0].tools[0].function.parameters.required.join() === 'city', '工具定义随请求下发');
  ok(m.tools[0].function.parameters.properties.unit.enum.join() === 'celsius,fahrenheit', '枚举参数由 JSON Schema 约束');
  fail = true;
  ok((await H.throws(() => m.runWithTools([]))) === 'LLM 调用失败：429', '非 2xx 报错');
});

await T('AGT-014 工具回填：未知工具 / 坏 JSON / 执行出错都以 error 回填', async () => {
  const calls = [];
  const choice = (msg, fin) => ({ choices: [{ finish_reason: fin, message: msg }] });
  const toolMsg = { role: 'assistant', content: null, tool_calls: [
    { id: 'c1', function: { name: 'get_weather', arguments: '{"city":"北京"}' } },
    { id: 'c2', function: { name: 'no_such_tool', arguments: '{}' } },
    { id: 'c3', function: { name: 'get_weather', arguments: '{bad json' } },
  ] };
  const script = [choice(toolMsg, 'tool_calls'), choice({ role: 'assistant', content: '北京 晴 26 度' }, 'stop')];
  const m = load('AGT-014', ['handleToolCall'], { tools: [], fetchCompletion: async (req) => { calls.push(req); return script.shift(); } }, '\nconst __x = { executeTool, registry };');
  const direct = load('AGT-014', ['handleToolCall'], { tools: [], fetchCompletion: async () => choice({ role: 'assistant', content: '直接回答' }, 'stop') });
  ok(await direct.handleToolCall('你好') === '直接回答', '模型不调工具：直接返回');
  const reply = await m.handleToolCall('北京天气');
  const second = calls[1].messages;
  ok(reply === '北京 晴 26 度' && calls.length === 2 && second.length === 5, '二次请求拿最终回复');
  ok(second[1] === toolMsg, 'assistant 的 tool_calls 消息原样回传');
  ok(second[2].role === 'tool' && second[2].tool_call_id === 'c1' && second[2].content === '{"city":"北京","temp":26,"condition":"晴"}', '正常工具：结果回填');
  ok(second[3].tool_call_id === 'c2' && second[3].content === '{"error":"unknown tool: no_such_tool"}', '未知工具：error 回填（修前直接抛错，整轮对话崩掉）');
  ok(second[4].tool_call_id === 'c3' && typeof JSON.parse(second[4].content).error === 'string' && JSON.parse(second[4].content).error.length > 0, '坏 JSON：error 回填（' + JSON.parse(second[4].content).error.slice(0, 30) + '）');
  const boom = load('AGT-014', ['__x'], {}, '\nregistry.get_weather = async () => { throw new Error("service down"); };\nconst __x = { executeTool };');
  ok((await boom.__x.executeTool({ id: 'x', function: { name: 'get_weather', arguments: '{}' } })).content === '{"error":"service down"}', '工具执行抛错：error 回填');
});

await T('AGT-017 并行工具调用（核对无误）：完成顺序打乱也按原顺序回填', async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const { runParallelToolCalls } = load('AGT-017', ['runParallelToolCalls'], { safeExecute: async (c) => { await sleep(c.id === 'a' ? 15 : 1); if (c.id === 'b') throw new Error('boom'); return JSON.stringify({ ok: c.id }); } });
  const calls = ['a', 'b', 'c'].map((id) => ({ id, function: { name: 'w', arguments: '{}' } }));
  const out = await runParallelToolCalls(calls);
  ok(out.map((r) => r.tool_call_id).join() === 'a,b,c' && out.every((r) => r.role === 'tool'), '按原顺序回填');
  ok(out[0].content === '{"ok":"a"}' && out[2].content === '{"ok":"c"}' && out[1].content === '{"error":"Error: boom"}' && out.every((r) => typeof r.content === 'string'), '成功的给结果，失败的给 error（content 都是字符串）');
  ok((await runParallelToolCalls([])).length === 0, '空列表');
});

await T('AGT-022 文档切分：代码块与表格不被切断 / 超长段落滑动窗口', async () => {
  const logs = []; const reads = [];
  const code = F + 'ts\n\nconst a = 1;\n\n' + F;
  const doc = '# 标题\n\n第一段\n\n' + code + '\n\n第二段\n\n' + 'y'.repeat(600) + '\n\n## 小节\n| a | b |\n|---|---|\n| 1 | 2 |';
  const m = load('AGT-022', ['splitParagraphs', 'chunkDocument', 'chunkFile'], {
    console: { log: (x) => logs.push(x) },
    require: (n) => { if (n === 'node:fs') return { readFileSync: (p) => { reads.push(p); return doc; } }; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); },
  });
  const paras = m.splitParagraphs(doc);
  ok(paras.length === 6 && paras[2] === code, '围栏代码块里的空行不当成分段（修前代码块被空行拦腰切断）');
  ok(m.splitParagraphs('~~~py\n\nx\n\n~~~\n\n后一段').length === 2, '波浪线围栏同样识别');
  ok(m.splitParagraphs('').length === 0 && m.splitParagraphs('  \n \n').length === 0 && m.splitParagraphs('只有一段').length === 1 && m.splitParagraphs('a\n\nb\n').length === 2, '空文档、纯空白行不出空段落（修前返回一个空串段落）');
  const chunks = m.chunkDocument(doc);
  ok(chunks.every((c) => c.length <= 500) && chunks.filter((c) => /^y+$/.test(c)).map((c) => c.length).join() === '500,150', '超长段落：滑动窗口 + overlap（步长 = maxLen − overlap），每个 chunk 不超长');
  ok(chunks.includes(code) && chunks.includes('## 小节\n| a | b |\n|---|---|\n| 1 | 2 |') && chunks.includes('第一段') && chunks.includes('第二段'), '代码块、表格各成一个 chunk');
  ok(!chunks.some((c) => c.includes('const a') && !c.startsWith(F)), '没有把代码块切一半的 chunk');
  ok(JSON.stringify(m.chunkFile('a.md')) === JSON.stringify(chunks) && reads.join() === 'a.md' && logs[0] === `共切出 ${chunks.length} 个 chunk`, 'chunkFile：读文件不写在模块顶层');
});

await T('AGT-023 Embedding：分批 / 乱序响应按 index 归位', async () => {
  const batches = []; let fail = false;
  const fetchStub = async (url, opts) => {
    const body = JSON.parse(opts.body); const off = batches.length * 64; batches.push(body.input);
    if (fail) return { ok: false, status: 401 };
    return { ok: true, json: async () => ({ data: body.input.map((_, j) => ({ index: body.input.length - 1 - j, embedding: 'v' + (off + body.input.length - 1 - j) })) }) };
  };
  const m = load('AGT-023', ['embed', 'embedQuery'], { fetch: fetchStub, process: { env: {} } });
  const texts = Array.from({ length: 150 }, (_, i) => 't' + i);
  const vecs = await m.embed(texts);
  ok(batches.length === 3 && batches.map((b) => b.length).join() === '64,64,22' && batches.flat().every((t, i) => t === texts[i]), '按 64 一批，顺序不变');
  ok(vecs.length === 150 && vecs.every((v, i) => v === 'v' + i), '响应乱序也按 index 归位');
  batches.length = 0;
  ok(await m.embedQuery('q') === 'v0' && batches[0].length === 1, '单条查询');
  fail = true;
  ok((await H.throws(() => m.embed(['a']))) === 'Embedding 失败：401', '非 2xx 报错');
});

await T('AGT-024 向量检索：零向量不出 NaN / TopK 排序', async () => {
  const m = load('AGT-024', ['cosineSimilarity', 'topK'], {});
  ok(near(m.cosineSimilarity([1, 2, 3], [2, 4, 6]), 1) && near(m.cosineSimilarity([1, 0], [0, 1]), 0) && near(m.cosineSimilarity([1, 0], [-1, 0]), -1), '同向 1、正交 0、反向 -1');
  ok(m.cosineSimilarity([0, 0], [1, 1]) === 0 && m.cosineSimilarity([1, 1], [0, 0]) === 0, '零向量约定 0（修前 NaN，排序结果不可预期）');
  const docs = [{ id: 'same', vector: [1, 0] }, { id: 'zero', vector: [0, 0] }, { id: 'half', vector: [1, 1] }, { id: 'anti', vector: [-1, 0] }];
  ok(m.topK([1, 0], docs).map((d) => d.id + ':' + d.score.toFixed(2)).join() === 'same:1.00,half:0.71,zero:0.00,anti:-1.00', 'TopK 排序');
  ok(m.topK([1, 0], docs, 2).map((d) => d.id).join() === 'same,half' && m.topK([1, 0], []).length === 0, 'k 截断与空库');
});

await T('AGT-032 markdown 管线（核对无误）：未知语言回退 / 消毒配置', async () => {
  let inst = null; let used = null; const sanitized = [];
  const marked = { Renderer: class { constructor() { inst = this; } }, use: (o) => { used = o; }, parse: (md, opts) => '<p>raw:' + md + '</p>' };
  const hljs = { getLanguage: (l) => l === 'ts' || l === 'js', highlight: (text, { language }) => ({ value: '[' + language + ']' + text }) };
  const DOMPurify = { sanitize: (html, opts) => { sanitized.push([html, opts]); return 'CLEAN'; } };
  const m = load('AGT-032', ['renderMarkdown'], { require: (n) => { if (n === 'marked') return { marked }; if (n === 'highlight.js') return hljs; if (n === 'dompurify') return DOMPurify; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); } });
  ok(used.breaks === true && used.gfm === true && used.renderer === inst, 'marked 配置了自定义 renderer');
  ok(inst.code({ text: 'a<b', lang: 'ts' }) === '<pre><code class="hljs language-ts">[ts]a<b</code></pre>', '已知语言：高亮');
  ok(inst.code({ text: 'x', lang: 'nope' }) === '<pre><code class="hljs language-plaintext">[plaintext]x</code></pre>' && inst.code({ text: 'x' }).includes('language-plaintext'), '未知语言、没写语言：回退 plaintext');
  ok(m.renderMarkdown('# hi') === 'CLEAN' && sanitized[0][0] === '<p>raw:# hi</p>' && sanitized[0][1].FORBID_TAGS.join() === 'style,iframe,form' && sanitized[0][1].FORBID_ATTR.join() === 'onerror,onclick,onload', '渲染结果过消毒，禁标签与禁属性按配置');
});

await T('AGT-034 生成中断：并发两路后停止仍有效 / 主动中断不算错误', async () => {
  const signals = []; const resolvers = [];
  const aborted = (sig) => new Promise((_, reject) => {
    const stop = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (sig.aborted) stop(); else sig.addEventListener('abort', stop);
  });
  const parseSSE = (body) => new Promise((resolve, reject) => { resolvers.push(resolve); aborted(body.sig).catch(reject); });
  const fetchStub = (url, opts) => { signals.push(opts.signal); return Promise.resolve({ body: { sig: opts.signal } }); };
  const { chat } = load('AGT-034', ['chat'], { fetch: fetchStub, parseSSE });
  const p1 = chat.start([{ role: 'user', content: 'a' }], () => {});
  const p2 = chat.start([{ role: 'user', content: 'b' }], () => {});
  ok(signals.length === 2 && signals[0].aborted && !signals[1].aborted, '第二路启动即中断第一路');
  await p1;
  chat.stop();
  ok(signals[1].aborted, '上一路的 finally 执行过之后，stop 仍能中断当前这一路（修前 finally 把新 controller 清掉，停止按钮失效）');
  await p2;
  const p3 = chat.start([{ role: 'user', content: 'c' }], () => {});
  ok(!signals[2].aborted, 'stop 之后可以重新开始');
  chat.stop();
  await p3;
  const broken = load('AGT-034', ['chat'], { fetch: fetchStub, parseSSE: async () => { throw new Error('network down'); } });
  ok((await H.throws(() => broken.chat.start([], () => {}))) === 'network down', '真正的错误照常抛出');
});

await T('AGT-046 流式文本：每帧一次 setState / 结束立即 flush / 切会话清空', async () => {
  const listeners = new Set();
  const state = new Map([['s1', { text: '', done: false }], ['s2', { text: '', done: false }]]);
  const stream = { subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, get: (id) => state.get(id) };
  const emit = (id, s) => { state.set(id, s); for (const fn of [...listeners]) fn(); };
  const hh = H.h(); const raf = H.fakeRaf();
  const { useStreamedText, onScroll } = load('AGT-046', ['useStreamedText', 'onScroll'], { ...H.hookStubs(hh), requestAnimationFrame: raf.raf, cancelAnimationFrame: raf.caf });
  const Comp = (p) => useStreamedText(p.stream, p.sessionId);
  hh.mount(Comp, { stream, sessionId: 's1' });
  ok(hh.out().text === '' && listeners.size === 1 && hh.flush() === 1, '挂载即订阅');
  emit('s1', { text: 'a', done: false }); emit('s1', { text: 'ab', done: false }); emit('s1', { text: 'abc', done: false });
  ok(raf.size() === 1 && !hh.dirty(), '一帧内来 3 个 delta：只排 1 个 rAF，不 setState');
  raf.frame();
  ok(hh.flush() === 1 && hh.out().text === 'abc' && raf.size() === 0, '帧到：一次 setState 刷入最新文本');
  emit('s1', { text: 'abcd', done: true });
  ok(raf.size() === 0 && hh.flush() === 1 && hh.out().text === 'abcd', '流结束：立即 flush，不等下一帧');
  emit('s1', { text: 'x', done: false });
  ok(raf.size() === 1, '重新有流：排帧');
  emit('s1', { text: 'xy', done: true });
  ok(raf.size() === 0 && hh.flush() === 1 && hh.out().text === 'xy', '已排帧时流结束：撤掉 pending 帧，立即 flush');
  emit('s1', { text: 'zzz', done: false });
  hh.rerender({ stream, sessionId: 's2' });
  ok(hh.flush() === 1 && hh.out().text === '' && raf.size() === 0 && listeners.size === 1, '切会话：文本清空、上一路的帧撤掉、旧订阅退掉（修前残留文本和 pending 帧都会带到新会话）');
  raf.frame(); hh.flush();
  ok(hh.out().text === '', '上一路的帧不会把旧文本刷进来');
  emit('s2', { text: 'new', done: true });
  ok(hh.flush() === 1 && hh.out().text === 'new', '新会话的流正常');
  hh.unmount();
  ok(listeners.size === 0, '卸载：退订');
  emit('s2', { text: 'late', done: true });
  ok(hh.lateSets() === 0 && raf.size() === 0, '卸载后来消息：不再 setState、不再排帧');
  const stick = { current: true };
  onScroll({ currentTarget: { scrollHeight: 1000, scrollTop: 100, clientHeight: 900 } }, stick);
  ok(stick.current === true, '离底部 < 40px：继续跟随');
  onScroll({ currentTarget: { scrollHeight: 1000, scrollTop: 100, clientHeight: 500 } }, stick);
  ok(stick.current === false, '用户上滑：暂停跟随');
});

await T('AGT-049 结构化 CoT（核对无误）', async () => {
  const seen = []; let fail = false;
  const z = { object: (shape) => ({ _object: shape }), string: () => 'string' };
  const m = load('AGT-049', ['solveWithCoT', 'useCoT', 'COT_TEMPLATE'], { require: (n) => { if (n === 'zod') return { z }; throw Object.assign(new Error('EXT: ' + n), { code: 'EXT' }); }, structuredLLM: async (msgs, schema) => { seen.push({ msgs, schema }); if (fail) throw new Error('bad json'); return { reasoning: 'r1', answer: 'a1' }; } });
  const r = await m.solveWithCoT('1+1?');
  ok(JSON.stringify(r) === '{"answer":"a1","reasoningCollapsed":"r1"}', '只把结论当 answer，推理过程折叠');
  ok(seen[0].msgs.length === 1 && seen[0].msgs[0].role === 'user' && seen[0].msgs[0].content === m.COT_TEMPLATE + '\n\n题目：1+1?', '提示词模板 + 题目');
  ok(JSON.stringify(seen[0].schema) === '{"_object":{"reasoning":"string","answer":"string"}}', '用 schema 约束输出字段');
  ok(m.useCoT('reason') === true && m.useCoT('classify') === false && m.useCoT('extract') === false, '简单任务不开 CoT');
  fail = true;
  ok((await H.throws(() => m.solveWithCoT('x'))) === 'bad json', '解析失败向上抛');
});

await T('AGT-051 本地化提示词：未支持语种回退 / 非法 tag 不抛错', async () => {
  const m = load('AGT-051', ['localizedMessages'], {});
  const zh = m.localizedMessages('zh-CN', '你好');
  ok(zh.length === 2 && zh[0].role === 'system' && zh[0].content.includes('产品助手') && zh[0].content.includes('component=组件') && zh[0].content.includes('日期使用 zh-CN 本地格式') && zh[1].content === '你好' && !zh[0].content.includes('注意：'), '中文：本地提示词 + 本地日期格式');
  const en = m.localizedMessages('fr', 'hi');
  ok(en[0].content.startsWith('You are a product assistant') && en[0].content.includes('日期使用 en 本地格式') && !en[0].content.includes('undefined'), '未支持的语种回退英文');
  ok(m.localizedMessages('zh-CN', 'hi', 'en')[0].content.includes('用户使用 en 提问'), '用户语种与界面语种不同：提醒跟随用户');
  for (const bad of ['zh_CN', 'constructor', '__proto__', 'toString']) {
    let err = ''; let out = null;
    try { out = m.localizedMessages(bad, 'x'); } catch (e) { err = e.message; }
    ok(err === '' && out[0].content.startsWith('You are a product assistant'), `locale=${bad} 不抛错且回退英文`);
  }
  const ja = m.localizedMessages('ja', 'x');
  ok(ja[0].content.includes('コンポーネント、state=ステート') && !ja[0].content.includes('ステート，'), '日语术语表用日语顿号');
});

await T('AGT-052 提示词注册表（核对无误）：稳定灰度 / 使用记录', async () => {
  const logs = []; const sent = [];
  const m = load('AGT-052', ['pickPrompt', 'render', 'summarize'], { chatOnce: async (msgs) => { sent.push(msgs); return 'ok'; }, log: { info: (o) => logs.push(o) } });
  ok(m.render('{{a}}-{{b}}', { a: 'x' }) === 'x-', '缺参渲染成空串');
  const ids = Array.from({ length: 4000 }, (_, i) => 'u' + i);
  const cand = ids.filter((id) => m.pickPrompt('summary', id).version === 'v2').length;
  ok(cand / ids.length > 0.05 && cand / ids.length < 0.15, `实验组比例 ≈ 10%（实际 ${(cand / ids.length * 100).toFixed(1)}%）`);
  ok(m.pickPrompt('summary', 'u7') === m.pickPrompt('summary', 'u7'), '同一用户稳定命中同一组');
  const v1 = ids.find((id) => m.pickPrompt('summary', id).version === 'v1'), v2 = ids.find((id) => m.pickPrompt('summary', id).version === 'v2');
  await m.summarize('正文', v1); await m.summarize('正文', v2);
  ok(sent[0][0].content === '请总结以下内容：\n正文' && sent[1][0].content.startsWith('请用不超过 3 个要点总结以下内容') && sent[1][0].content.endsWith('正文'), '两版模板各自渲染');
  ok(logs.length === 2 && logs[0].version === 'v1' && logs[0].userId === v1 && logs[1].version === 'v2' && logs[0].event === 'prompt_used' && logs[0].name === 'summary', '使用记录按版本聚合');
});

await T('AGT-056 工具结果截断：留头部 / 翻页 / 过期清理', async () => {
  let now = 1_000_000; let seq = 0;
  const m = load('AGT-056', ['shrinkToolResult', 'readMore', 'readMoreSpec', 'resultStore', 'RESULT_TTL_MS'], { Date: { now: () => now }, crypto: { randomUUID: () => 'id-' + (++seq) } });
  ok(m.RESULT_TTL_MS === 30 * 60_000 && m.readMoreSpec.function.name === 'read_more' && m.readMoreSpec.function.parameters.required.join() === 'resultId,offset', '翻页工具的声明');
  const short = m.shrinkToolResult('abc');
  ok(short.content === 'abc' && short.truncated === false && m.resultStore.size === 0, '短结果不截断、不暂存');
  const raw = Array.from({ length: 9500 }, (_, i) => String(i % 10)).join('');
  const r = m.shrinkToolResult(raw);
  ok(r.truncated === true && r.resultId === 'id-1' && r.content.startsWith(raw.slice(0, 4000)) && r.content.includes('结果共 9500 字符') && r.content.includes('resultId=id-1') && r.content.length < 4200, '长结果：保留头部并明确告知截断');
  const p1 = m.readMore({ resultId: 'id-1', offset: 4000 });
  ok(p1.startsWith(raw.slice(4000, 8000)) && p1.endsWith('[后面还有 1500 字符，继续读请把 offset 设为 8000]'), '翻一页：给内容、告知余量与下一页位置');
  ok(m.readMore({ resultId: 'id-1', offset: 8000 }) === raw.slice(8000, 9500), '最后一页：纯内容');
  ok(m.readMore({ resultId: 'id-1', offset: 9500 }) === '[已到末尾]', '读完：明确信号');
  ok(m.readMore({ resultId: 'nope', offset: 0 }) === 'resultId 不存在或已过期', '未知 resultId');
  now += 31 * 60_000;
  ok(m.readMore({ resultId: 'id-1', offset: 4000 }) === 'resultId 不存在或已过期' && !m.resultStore.has('id-1'), '过期即删，不再回填');
  m.shrinkToolResult(raw, 10);
  ok(m.resultStore.size === 1 && m.resultStore.has('id-2'), '暂存表不会无限增长');
  ok(H.noUnhandled.length === 0, '没有未处理拒绝：' + H.noUnhandled.join());
});

H.done(19);
})();
