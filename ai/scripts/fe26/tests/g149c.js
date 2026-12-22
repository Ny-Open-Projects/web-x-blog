// g149 行为断言 C 段：AIC-971 ~ NODE-055（15 段：5 张改动 + 10 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g149c.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { once } = require('node:events');
const realReq = (n) => require(n);
const quiet = { log() {}, error() {}, warn() {} };
const cardDir = 'work/target/26-fe-interview/23-NodeJS专题/02-运行时与核心机制';
// 题卡有多个代码块时，取第 nth 块来加载（H.load 只加载第一块）
const loadBlock = (id, nth, names, stubs = {}) => {
  const esbuild = require('../../fe26tools/node_modules/esbuild');
  const src = H.block(id, nth).code + `\nmodule.exports = { ${names.join(', ')} };`;
  const js = esbuild.transformSync(src, { format: 'cjs', target: 'esnext', loader: 'js' }).code;
  const mod = { exports: {} }; const keys = Object.keys(stubs);
  new Function('require', 'module', 'exports', ...keys, js)(realReq, mod, mod.exports, ...keys.map((k) => stubs[k]));
  return mod.exports;
};

(async () => {
await T('AIC-971 规范采纳度（修前通过率的分母把「绕过」事件也算进去）', async () => {
  const m = load('AIC-971', ['adoptionMetrics'], { console: quiet });
  const r = m.adoptionMetrics([{ type: 'check', passed: true, initiatedBy: 'human' }, { type: 'check', passed: false, initiatedBy: 'ci' }, { type: 'bypass' }]);
  ok(r.passRate === 0.5 && r.activeRate === 0.5 && r.bypassRate === 0.33, '两次检查：通过 1 次、人工主动发起 1 次；绕过占总事件的 1/3');
  const e = m.adoptionMetrics([]);
  ok(e.passRate === 0 && e.activeRate === 0 && e.bypassRate === 0, '空输入不除零');
});

await T('AIC-974 规范冲突仲裁（核对无误）：安全底线 + 有条件的补偿控制', async () => {
  const m = load('AIC-974', ['arbitrate', 'rules'], { console: quiet });
  const r = m.arbitrate(m.rules, { compensatingControl: 'enhanced-monitoring', approvedBy: 'sec-lead' });
  ok(r.winner === 'SPEED(有条件)' && r.conditions.length === 3, '有等价补偿控制且有人批：效率规则有条件放行');
  ok(m.arbitrate(m.rules, {}).winner === 'SEC-REVIEW' && m.arbitrate(m.rules, { compensatingControl: 'enhanced-monitoring' }).winner === 'SEC-REVIEW', '没有补偿控制、或没人批：安全规则说了算');
  ok(m.arbitrate(m.rules, { compensatingControl: 'nothing', approvedBy: 'x' }).conditions.length === 0, '不给无效的补偿控制附条件');
});

await T('AIC-976 规范变更评审（核对无误）：语法、冲突、样例三重校验', async () => {
  const m = load('AIC-976', ['reviewRuleChange'], { console: quiet });
  const samples = [{ code: 'const x=1', shouldPass: true }, { code: 'eval("x")', shouldPass: false }];
  ok(m.reviewRuleChange({ id: 'R2', check: (src) => !src.includes('eval(') }, [{ id: 'R1' }], samples).approved === true, '示例：通过');
  const bad = m.reviewRuleChange({ id: 'R1', check: (src) => true }, [{ id: 'R1' }], samples);
  ok(bad.issues.join() === '规则ID冲突,漏放违规场景x1', 'ID 撞车、放过了该拦的样例');
  const fp = m.reviewRuleChange({ id: 'R3', check: (src) => src.includes('eval(') }, [], samples);
  ok(fp.issues.join() === '误伤合法场景x1,漏放违规场景x1', '误伤与漏放都报出来');
  ok(m.reviewRuleChange({ id: '', check: null }, [], []).issues[0] === '语法不完整', '语法不完整');
});

await T('AIC-977 误报治理（核对无误）：按规则算精确率，低的降权', async () => {
  const m = load('AIC-977', ['tuneRules'], { console: quiet });
  const r = m.tuneRules([{ rule: 'any告警', wasActioned: false }, { rule: 'any告警', wasActioned: false }, { rule: '硬编码密钥', wasActioned: true }]);
  ok(r.length === 2 && r[0].rule === 'any告警' && r[0].precision === 0 && r[0].action === '降权/关闭' && r[1].action === '保留', '示例：没人处理的规则降权');
  ok(m.tuneRules(Array.from({ length: 10 }, (_, i) => ({ rule: 'x', wasActioned: i < 3 })))[0].action === '保留', '处置率刚好 30%：保留');
});

await T('AIC-978 误报率度量（核对无误）：精确率', async () => {
  const m = load('AIC-978', ['reviewMetrics', 'labels'], { console: quiet });
  const r = m.reviewMetrics(m.labels);
  ok(r.length === 2 && r[0].rule === 'R1' && r[0].precision === 0.5 && r[1].precision === 1, 'R1 一半是误报');
});

await T('AIC-986 误报与漏报的平衡（核对无误）：分层阈值 + 互补手段', async () => {
  const m = load('AIC-986', ['shouldReport', 'complementaryCheck', 'rules'], { console: quiet });
  ok(m.shouldReport(m.rules[0], 0.5) === true && m.shouldReport(m.rules[1], 0.5) === false && m.shouldReport(m.rules[1], 0.85) === true, '安全规则低门槛、风格规则高门槛');
  ok(m.complementaryCheck('const secret = "abc"', false).staticCaught === '密钥泄露(AI漏报)' && m.complementaryCheck('const secret = "abc"', true).staticCaught === null && m.complementaryCheck('const x = 1', false).staticCaught === null, '静态分析补上 AI 漏掉的高风险问题');
});

await T('AIC-989 遗留迁移的 AI 边界（核对无误）：按风险分级', async () => {
  const m = load('AIC-989', ['aiAutonomy', 'verifyPlan', 'snippets'], { console: quiet });
  ok(m.aiAutonomy(m.snippets.a) === 'human-led' && m.aiAutonomy(m.snippets.b) === 'ai-can-draft' && m.aiAutonomy('window.foo = 1') === 'review-required' && m.aiAutonomy('el.innerHTML = x') === 'human-led', 'DOM / jQuery 操作人主导，全局依赖要评审，纯逻辑可起草');
  ok(Object.keys(m.verifyPlan).length === 3 && m.verifyPlan['human-led'].includes('特征化测试'), '每一档都有对应的验证强度');
});

await T('AIC-993 双读影子校验（核对无误）', async () => {
  const m = load('AIC-993', ['shadowCheck'], { console: quiet });
  const msgs = [{ id: 1, type: 'text', body: 'hi', formattedAt: 'today' }];
  ok(m.shadowCheck(msgs, (x) => ({ type: x.type, body: x.body, formattedAt: '昨天' }), (x) => ({ type: x.type, body: x.body, formattedAt: 'today' })).pass === true, '已知可控差异（时间格式）被忽略');
  const d = m.shadowCheck(msgs, (x) => ({ type: x.type, body: '你好' }), (x) => ({ type: x.type, body: x.body, extra: 1 }));
  ok(d.pass === false && d.diffs.length === 2 && d.diffs[0].field === 'body' && d.diffs[0].old === '你好' && d.diffs[0].new === 'hi' && d.diffs[1].field === 'extra', '正文不同、新解析器多出字段：都算差异');
});

await T('AIC-995 封版期红线（核对无误）', async () => {
  const m = load('AIC-995', ['canTouchInFreeze', 'screenTasks', 'safeZone'], { console: quiet });
  const r = m.screenTasks([{ coreChain: true, rewrites: true, verifiable: false }, { coreChain: false, rewrites: false, verifiable: true }]);
  ok(r[0].ok === false && r[0].why === '核心链路重写' && r[1].ok === true, '示例：核心链路重写被拦，可验证的非核心改动放行');
  ok(m.canTouchInFreeze({ hasConcurrency: true, verifiable: false }).why === '时序行为无法验证' && m.canTouchInFreeze({ verifiable: false }).why === '缺乏等效验证手段', '验证不了的时序行为、没有验证手段的改动都不碰');
  ok(m.safeZone.allowed.length === 4, '安全区四类');
});

await T('NODE-009 Stream 四种类型（核对无误）：真流跑一遍', async () => {
  const out = []; const logs = [];
  const m = load('NODE-009', ['numbers', 'addPrefix', 'collector'], { require: realReq, process: { stdout: { write: (c) => { out.push(c); return true; } } }, console: { log: (...a) => { logs.push(a.join(' ')); } } });
  await once(m.collector, 'finish');
  const text = Buffer.concat(out.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(String(c))))).toString();
  ok(text === Array.from({ length: 100 }, (_, i) => String(i)).join(''), 'Readable 生成 0~99，全部写进 Writable');
  ok(logs[0] === 'socket 是 Duplex: true' && m.addPrefix instanceof realReq('node:stream').Transform && m.numbers.readable === false, 'net.Socket 是 Duplex；addPrefix 是 Transform');
});

await T('NODE-010 背压与管道（修前加载就读文件、示例用 pipe 演示 compose、多余的 compose 导入）：真文件跑 pipeline 与 compose', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-010-')); const src = path.join(dir, 'access.log'); const content = 'line\n'.repeat(2000);
  fs.writeFileSync(src, content);
  const logs = [];
  const m = load('NODE-010', ['gzipFile', 'doubleGzip'], { require: realReq, console: { ...quiet, log: (s) => { logs.push(s); }, error: (s) => { logs.push(s); } } });
  ok(logs.length === 0, '加载模块不读任何文件（修前一加载就 open access.log）');
  const gz = path.join(dir, 'a.gz');
  await m.gzipFile(src, gz);
  ok(zlib.gunzipSync(fs.readFileSync(gz)).toString() === content && logs[0] === '压缩完成', 'pipeline：文件压缩成功');
  const gz2 = path.join(dir, 'a.gz2');
  await m.doubleGzip(src, gz2);
  ok(zlib.gunzipSync(zlib.gunzipSync(fs.readFileSync(gz2))).toString() === content && logs[1] === 'compose 组合完成', 'stream.compose 组出来的流交给 pipeline：双重压缩成功');
  let e = null; try { await m.gzipFile(path.join(dir, 'nope.log'), path.join(dir, 'x.gz')); } catch (x) { e = x; }
  ok(e && e.code === 'ENOENT', '源文件不存在：pipeline reject，错误集中到一处');
  fs.rmSync(dir, { recursive: true, force: true });
});

await T('NODE-014 流的错误处理（修前加载就写 /tmp/demo.txt；卡尾源书章节标题已清）', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fe26-014-')); const src = path.join(dir, 'a.txt'); const dest = path.join(dir, 'b.txt');
  fs.writeFileSync(src, 'hello');
  const logs = []; const errs = [];
  const m = load('NODE-014', ['copyWithCleanup', 'eventOrderDemo'], { require: realReq, console: { log: (s) => { logs.push(s); }, error: (...a) => { errs.push(a.join(' ')); } } });
  ok(logs.length === 0, '加载模块不产生副作用');
  await m.copyWithCleanup(src, dest);
  ok(fs.readFileSync(dest, 'utf8') === 'hello', '复制成功');
  const bad = path.join(dir, 'nope.txt'); const dest2 = path.join(dir, 'half.txt');
  let e = null; try { await m.copyWithCleanup(bad, dest2); } catch (x) { e = x; }
  await H.tick(10);
  ok(e && e.code === 'ENOENT' && !fs.existsSync(dest2) && errs[0] === '复制失败，资源已释放: ENOENT', '读端出错：reject、写一半的文件被清掉');
  const demo = m.eventOrderDemo(path.join(dir, 'demo.txt'));
  await once(demo, 'close');
  ok(logs.join('|') === '1. finish 数据写完|2. close 资源释放' && demo.destroyed, '事件顺序：finish 在前，close 在后');
  const card = fs.readFileSync(path.join(cardDir, fs.readdirSync(cardDir).find((f) => f.startsWith('NODE-014-'))), 'utf8');
  ok(!card.includes('## 三、HTTP 服务') && !/\n---\n\s*$/.test(card.trimEnd() + '\n'), '卡尾没有源书章节标题残留');
  fs.rmSync(dir, { recursive: true, force: true });
});

await T('NODE-036 OAuth2 授权码流程（修前在 Koa 的 app 上直接调 app.get / app.post：koa 是外部依赖）', async () => {
  const routes = {};
  class Router { get(p, fn) { routes['GET ' + p] = fn; } post(p, fn) { routes['POST ' + p] = fn; } routes() { return 'ROUTES'; } }
  class Koa { constructor() { this.stack = []; } use(...a) { this.stack.push(...a); } listen(p) { this.port = p; } }
  const m = load('NODE-036', ['router', 'app', 'authCodes', 'clients'], { require: (n) => (n === 'koa' ? Koa : n === '@koa/router' ? Router : realReq(n)) });
  ok(m.app.stack.join() === 'ROUTES' && m.app.port === 9000 && Object.keys(routes).sort().join() === 'GET /oauth/authorize,POST /oauth/token', '两个端点挂在 koa-router 上，再挂到 Koa');
  const mk = (query, body) => ({ query: query || {}, request: { body: body || {} }, throw(s, msg) { throw Object.assign(new Error(msg || String(s)), { status: s }); }, redirect(u) { this.url = u; } });
  let e = null; try { await routes['GET /oauth/authorize'](mk({ client_id: 'app-frontend', redirect_uri: 'https://evil.example/cb', state: 's', response_type: 'code' })); } catch (x) { e = x; }
  ok(e && e.status === 400 && m.clients['app-frontend'].redirectUris[0] === 'https://app.example.com/cb', 'redirect_uri 不在白名单：400');
  e = null; try { await routes['GET /oauth/authorize'](mk({ client_id: 'app-frontend', redirect_uri: 'https://app.example.com/cb', state: 's', response_type: 'token' })); } catch (x) { e = x; }
  ok(e && e.status === 400, '只支持授权码模式');
  const c = mk({ client_id: 'app-frontend', redirect_uri: 'https://app.example.com/cb', state: 'xyz', response_type: 'code' });
  await routes['GET /oauth/authorize'](c);
  const code = new URL(c.url).searchParams.get('code');
  ok(c.url.startsWith('https://app.example.com/cb?code=') && new URL(c.url).searchParams.get('state') === 'xyz' && m.authCodes.get(code).clientId === 'app-frontend' && m.authCodes.get(code).expires - Date.now() > 9 * 60 * 1000, '签发一次性 code（10 分钟有效），带 state 回跳');
  const tok = async (body) => { const c = mk(null, body); await routes['POST /oauth/token'](c); return c; };
  e = null; try { await tok({ code: 'nope', client_id: 'app-frontend', client_secret: 's3cret', redirect_uri: 'https://app.example.com/cb' }); } catch (x) { e = x; }
  ok(e && e.status === 400, 'code 不存在：400');
  e = null; try { await tok({ code, client_id: 'app-frontend', client_secret: 'wrong', redirect_uri: 'https://app.example.com/cb' }); } catch (x) { e = x; }
  ok(e && e.status === 401 && m.authCodes.has(code), '密钥不对：401，code 不作废');
  e = null; try { await tok({ code, client_id: 'app-frontend', client_secret: 's3cret', redirect_uri: 'https://evil.example/cb' }); } catch (x) { e = x; }
  ok(e && e.status === 400 && e.message === 'redirect_uri 不一致', '换 token 时的 redirect_uri 与授权时不一致：400');
  const okc = await tok({ code, client_id: 'app-frontend', client_secret: 's3cret', redirect_uri: 'https://app.example.com/cb' });
  ok(okc.body.token_type === 'Bearer' && okc.body.expires_in === 3600 && !m.authCodes.has(code), '换到 token，code 一次性作废');
  e = null; try { await tok({ code, client_id: 'app-frontend', client_secret: 's3cret', redirect_uri: 'https://app.example.com/cb' }); } catch (x) { e = x; }
  ok(e && e.status === 400, '同一个 code 不能再用');
});

await T('NODE-039 mysql2 连接池封装（mysql2 是外部依赖；修前顶层 await）：池参数、慢查询、断连、命名参数', async () => {
  let opts = null; const execs = []; const warns = []; const errs = []; let now = 0; let cost = 0; let rows = [{ id: 1 }];
  const pool = { execute: async (sql, params) => { execs.push([sql, params]); now += cost; if (params && params.boom) throw Object.assign(new Error('lost'), { code: 'PROTOCOL_CONNECTION_LOST' }); return [rows]; } };
  const m = load('NODE-039', ['pool', 'query', 'listActiveUsers'], { require: (n) => (n === 'mysql2/promise' ? { createPool: (o) => { opts = o; return pool; } } : realReq(n)), process: { env: { DB_HOST: 'h', DB_USER: 'u', DB_PASSWORD: 'p' } }, Date: { now: () => now }, console: { ...quiet, warn: (s) => { warns.push(s); }, error: (...a) => { errs.push(a.join(' ')); } } });
  ok(opts.connectionLimit === 20 && opts.queueLimit === 100 && opts.connectTimeout === 5000 && opts.enableKeepAlive === true && opts.waitForConnections === true && opts.namedPlaceholders === true && opts.host === 'h' && opts.password === 'p', '建池参数与凭证');
  ok((await m.query('SELECT 1', []))[0].id === 1 && warns.length === 0, '正常查询返回行');
  cost = 250; await m.query('SELECT 2', []); cost = 0;
  ok(warns.length === 1 && JSON.parse(warns[0]).event === 'slow_query' && JSON.parse(warns[0]).cost === 250, '超过 200ms：记慢查询');
  let e = null; try { await m.query('SELECT 3', { boom: 1 }); } catch (x) { e = x; }
  ok(e && e.code === 'PROTOCOL_CONNECTION_LOST' && errs[0] === 'DB 连接中断，池会自动重连: PROTOCOL_CONNECTION_LOST', '连接中断：记日志后原样抛出');
  ok((await m.listActiveUsers())[0].id === 1 && execs.at(-1)[0].includes(':status') && execs.at(-1)[1].status === 'active', '命名占位符的调用示例');
});

await T('NODE-055 getServerSideProps（核对无误，两个 ESM 代码块）：并行拉数 + 超时降级、匿名缓存', async () => {
  const bff = 'https://bff';
  const m = loadBlock('NODE-055', 0, ['getServerSideProps'], { parseSid: (c) => (c === 'sid=1' ? 7 : null), fetchJSON: async (url, ms) => (url.includes('reviews') && failReviews ? Promise.reject(new Error('timeout')) : { url, ms }), BFF: bff });
  var failReviews = false;
  let headers = null;
  const req = { headers: { cookie: '' } }; const res = { setHeader: (k, v) => { headers = [k, v]; } };
  const r = await m.getServerSideProps({ params: { id: 'p1' }, req, res });
  ok(r.props.product.url === bff + '/product/p1' && r.props.reviews.ms === 500 && typeof r.props.ssrCost === 'number' && headers[0] === 'cache-control' && headers[1].includes('s-maxage=60'), '匿名请求：并行拉商品与评论，响应头让 CDN 缓存整页');
  headers = null; req.headers.cookie = 'sid=1';
  const r2 = await m.getServerSideProps({ params: { id: 'p1' }, req, res });
  ok(headers === null && r2.props.product.url.includes('p1'), '登录用户：不设公共缓存头');
  failReviews = true;
  const r3 = await m.getServerSideProps({ params: { id: 'p1' }, req: { headers: { cookie: '' } }, res: { setHeader() {} } });
  ok(Array.isArray(r3.props.reviews) && r3.props.reviews.length === 0 && r3.props.product.url.includes('p1'), '评论超时：降级成空数组，商品照常');
  const s = loadBlock('NODE-055', 1, ['getStaticProps'], { getDoc: async (slug) => ({ slug }) });
  const st = await s.getStaticProps({ params: { slug: 'a' } });
  ok(st.props.doc.slug === 'a' && st.revalidate === 300, '内容不变的页面用 SSG + ISR');
});

H.done(15);
})();
