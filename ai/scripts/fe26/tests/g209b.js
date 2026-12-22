// g209 行为断言 B 段：NODE-158 ~ NODE-200（15 段：10 张改动 + 5 张核对无误）
// 用法（仓库根目录）：node ai/scripts/fe26/tests/g209b.js
const H = require('../lib/hooks.js');
const { ok, T, load } = H;
const realReq = (n) => require(n);

(async () => {
await T('NODE-158 CommonJS 迁移 ESM：示例是合法的 ESM（用到 import.meta，实跑器按 cjs 跑不了）', async () => {
  const esbuild = require('../../fe26tools/node_modules/esbuild');
  const code = H.block('NODE-158').code;
  let err = '';
  try { esbuild.transformSync(code, { loader: 'js', format: 'esm', target: 'esnext' }); } catch (e) { err = String(e.message); }
  ok(err === '', '按 ESM 解析通过' + (err ? '：' + err.slice(0, 80) : ''));
  ok(code.includes("import { createRequire } from 'node:module'") && code.includes('createRequire(import.meta.url)') && code.includes('fileURLToPath(import.meta.url)') && code.includes("path.dirname(__filename)") && code.includes('await prisma.$connect()'), 'createRequire 兼容旧依赖、__dirname 用 import.meta.url 重建、顶层 await 初始化连接');
  ok(code.includes('app.listen(process.env.PORT)') && !code.includes('listen(env.PORT)'), '端口读 process.env（修前写的是不存在的 env.PORT）');
});

await T('NODE-159 CMS 发布：状态机、乐观锁、版本快照', async () => {
  const created = []; const updates = []; const pubs = []; const thrown = [];
  let article = { id: 'a1', status: 'in_review', version: 3, content: 'v3 内容' };
  let baseVersion = 3;
  const ctx = () => ({ params: { id: 'a1' }, request: { body: { baseVersion } }, throw(status, msg) { thrown.push([status, msg]); throw new Error(String(status)); } });
  const tx = {
    article: { findUnique: async ({ where }) => (where.id === 'a1' ? article : null), update: async (args) => { updates.push(args); return { id: 'a1', ...args.data }; } },
    articleVersion: { create: async ({ data }) => { created.push(data); } },
  };
  const m = load('NODE-159', ['registerCmsRoutes', 'TRANSITIONS'], { auth: (role) => ({ role }), db: { $transaction: async (fn) => fn(tx) }, mq: { publish: async (...a) => { pubs.push(a); } } });
  const routes = {}; m.registerCmsRoutes({ post: (p, ...h) => { routes[p] = h; } });
  const [mw, handler] = routes['/cms/articles/:id/publish'];
  ok(mw.role === 'editor' && typeof handler === 'function', '路由挂得上，带角色中间件（修前模块顶层引用未定义的 app）');
  const c = ctx(); await handler(c);
  ok(c.body.status === 'published' && created[0].articleId === 'a1' && created[0].version === 4 && created[0].snapshot === 'v3 内容' && updates[0].data.version.increment === 1 && pubs[0][0] === 'cms.article.published', '审核中且版本一致：先存内容快照，再更新为已发布、版本号加一，事务提交后发事件');
  for (const status of ['draft', 'published', 'archived']) {
    article = { ...article, status }; thrown.length = 0;
    await H.throws(() => handler(ctx()));
    ok(thrown[0] && thrown[0][0] === 400, `${status} 状态不允许发布：400`);
  }
  article = { ...article, status: 'in_review' }; baseVersion = 2; thrown.length = 0;
  await H.throws(() => handler(ctx()));
  ok(thrown[0][0] === 409 && updates.length === 1, '版本不一致（被人改过）：409，不写快照');
  article = null; thrown.length = 0;
  await H.throws(() => handler(ctx()));
  ok(thrown[0][0] === 404, '文章不存在：404（修前直接读 null 的属性，变成 500）');
});

await T('NODE-163 feed 推拉：大 V 不推；收件箱的扁平数组配对后再归并去重', async () => {
  const pipes = []; const cmds = []; let followers = 5;
  const m = load('NODE-163', ['onPost', 'getFeed'], {
    db: { follow: { count: async () => followers, findMany: async () => [{ followerId: 'f1' }, { followerId: 'f2' }] } },
    redis: { pipeline: (c) => { cmds.push(c); return { exec: async () => { pipes.push(c); } }; }, zrevrange: async () => ['p2', '5', 'p1', '11'] },
    followedBigVIds: async () => ['big1'], fetchBigVLatest: async () => [{ id: 'p1', score: 12 }, { id: 'p3', score: 7 }],
  });
  await m.onPost({ id: 'post9', authorId: 'u1', score: 100 });
  ok(pipes.length === 1 && cmds[0].map((c) => c.join()).join(';') === 'zadd,feed:f1,100,post9;zadd,feed:f2,100,post9', '普通用户发博：批量写进粉丝收件箱');
  followers = 10_001; pipes.length = 0;
  await m.onPost({ id: 'post10', authorId: 'u2', score: 100 });
  ok(pipes.length === 0, '大 V 不推，读时拉');
  const feed = await m.getFeed('u1', 0);
  ok(feed.map((p) => p.id + ':' + p.score).join() === 'p1:12,p3:7,p2:5', '收件箱与大 V 内容按分数归并、按 id 去重（修前把 ZSET WITHSCORES 的扁平数组当对象用，收件箱条目被当成重复全部丢弃）');
});

await T('NODE-171 图片服务：签名直传白名单、签名 URL 与参数一致', async () => {
  const routes = {}; const queue = []; const sigs = []; const thrown = [];
  const hmac = (s) => require('node:crypto').createHmac('sha1', 'sekrit').update(s).digest('base64url');
  const m = load('NODE-171', ['registerImageRoutes', 'signedImgUrl', 'onUploadCallback'], {
    auth: 'AUTH', ALLOW_MIME: new Set(['image/png']), randomUUID: () => 'uuid-1', path: require('node:path'), crypto: require('node:crypto'),
    oss: { signatureUrl: (k, o) => { sigs.push([k, o]); return 'https://oss/sign'; } }, IMG_CDN: 'https://cdn.example.com', CDN_SECRET: 'sekrit',
    processQueue: { add: (...a) => { queue.push(a); } },
  });
  m.registerImageRoutes({ post: (p, ...h) => { routes[p] = h; } });
  const [mw, handler] = routes['/api/images/sign'];
  ok(mw === 'AUTH', '路由挂得上（修前模块顶层引用未定义的 app）');
  const mk = (body) => ({ request: { body }, state: { uid: 9 }, throw(status) { thrown.push(status); throw new Error(String(status)); } });
  const c = mk({ name: 'a.PNG', size: 1024, mime: 'image/png' });
  await handler(c);
  ok(c.body.cdnUrl === 'https://cdn.example.com/img/9/uuid-1.PNG' && sigs[0][0] === 'img/9/uuid-1.PNG' && sigs[0][1].method === 'PUT' && sigs[0][1].expires === 600, '白名单格式：按 uid 生成对象键（防越权覆盖），返回签名上传地址与 CDN 地址');
  await H.throws(() => handler(mk({ name: 'a.exe', size: 1024, mime: 'application/x-exe' })));
  await H.throws(() => handler(mk({ name: 'a.png', size: 11 * 1024 * 1024, mime: 'image/png' })));
  ok(thrown.join() === '400,400', '格式或大小不合法：400');
  const u1 = new URL(m.signedImgUrl('img/9/a.png', { w: 100, h: 50, ttlSec: 60 }));
  const p1 = u1.searchParams;
  ok(u1.origin === 'https://cdn.example.com' && u1.pathname === '/img/9/a.png' && p1.get('w') === '100' && p1.get('h') === '50' && p1.get('s') === hmac(`img/9/a.png-100-50-${p1.get('e')}`) && Number(p1.get('e')) >= Math.floor(Date.now() / 1000) + 55, '处理参数进签名：拿 URL 上的参数能原样验出来');
  const u2 = new URL(m.signedImgUrl('k.png')); const p2 = u2.searchParams;
  ok(p2.get('w') === '0' && p2.get('h') === '0' && p2.get('s') === hmac(`k.png-0-0-${p2.get('e')}`), '没传尺寸：签名与 URL 参数都按 0 算（修前签名按 0 算、URL 里却是空串，校验对不上）');
  m.onUploadCallback('img/9/x.png');
  ok(queue[0].length === 3 && queue[0][0] === 'resize' && queue[0][1].key === 'img/9/x.png' && queue[0][2].attempts === 3, '上传回调把任务投进队列（修前模块顶层引用未定义的 processQueue / key）');
});

await T('NODE-172 搜索服务（核对无误）：分词、filter、高亮、search_after', async () => {
  const reqs = [];
  const m = load('NODE-172', ['mapping', 'search'], { es: { search: async (q) => { reqs.push(q); return { hits: { hits: [{ _id: '1', _score: 1.5, _source: { title: 'T' }, highlight: { title: ['<em>T</em>'] } }] } }; } }, cursorOf: (page) => 'CUR:' + page });
  ok(m.mapping.properties.title.analyzer === 'ik_max_word' && m.mapping.properties.title.search_analyzer === 'ik_smart' && m.mapping.properties.status.type === 'keyword', '索引：索引细切、查询粗切，过滤字段 keyword');
  const r = await m.search('苹果');
  const body = reqs[0].body;
  ok(reqs[0].index === 'articles' && body.query.bool.must[0].multi_match.fields.join() === 'title^3,content' && body.query.bool.filter[0].term.status === 'published' && body.search_after === undefined && body.size === 20, 'multi_match 标题加权，过滤条件放 filter，首页不带 search_after');
  ok(body.highlight.pre_tags.join() === '<em>' && r[0].id === '1' && r[0].score === 1.5 && r[0].hl.title.join() === '<em>T</em>', '高亮片段随结果返回');
  await m.search('苹果', { page: 3 });
  ok(reqs[1].body.search_after === 'CUR:3', '深分页用 search_after');
});

await T('NODE-173 推荐位（核对无误）：曝光去重、预记曝光、过期时间', async () => {
  const sadd = []; const exp = []; let got = null;
  const m = load('NODE-173', ['recommend'], {
    redis: { smembers: async (k) => (k.startsWith('rec:pool') ? ['a', 'b', 'c', 'd'] : ['b']), sadd: async (...a) => { sadd.push(a); }, expire: async (...a) => { exp.push(a); } },
    dayKey: () => '20261219', hydrate: async (items) => { got = items; return 'DETAILS'; },
  });
  ok(await m.recommend('u1', { scene: 'home', size: 2 }) === 'DETAILS', '批量取详情后返回');
  const picked = [...sadd[0]].slice(1).sort().join();
  ok(sadd[0][0] === 'exposed:u1:20261219' && ['a,c', 'a,d', 'c,d'].includes(picked) && got.length === 2, '从当日没曝光过的候选里取 size 条（已曝光的 b 被滤掉），并预记到曝光集合');
  ok(exp[0].join() === 'exposed:u1:20261219,86400', '曝光集合一天后过期');
});

await T('NODE-174 通知中心：免打扰先于频控、按通道限频、成功一个即止', async () => {
  const sent = []; const logs = []; const skips = []; const counters = {}; const pex = [];
  const user = { id: 'u1', phone: '13800000000', email: 'a@b.c', pushToken: 'tok', locale: 'zh-CN', mute: [] };
  let fail = new Set();
  const sender = (ch) => async (msg) => { sent.push([ch, msg.to]); return fail.has(ch) ? { ok: false, id: 'x' } : { ok: true, id: 'id-' + ch }; };
  const m = load('NODE-174', ['notify', 'FREQ_LIMITS'], {
    sendSms: sender('sms'), sendEmail: sender('email'), sendPush: sender('push'), saveInbox: sender('inapp'),
    db: { user: { findUnique: async () => user }, notifyLog: { create: async ({ data }) => { logs.push(data); } } },
    redis: { incr: async (k) => { counters[k] = (counters[k] || 0) + 1; return counters[k]; }, pexpire: async (...a) => { pex.push(a); } },
    recordSkip: (...a) => { skips.push(a); }, renderTemplate: (t, p, loc) => `${t}:${loc}`,
  });
  ok(Object.keys(m.FREQ_LIMITS).join() === 'sms,push,email', '加载即通过：发送函数包成了一层（修前模块顶层引用未定义的 sendSms，import 即 ReferenceError）');
  const r1 = await m.notify({ uid: 'u1', template: 'wel' });
  ok(r1.delivered === 'push' && sent.join() === 'push,tok' && counters['freq:push:u1'] === 1 && pex[0].join() === 'freq:push:u1,3600000' && logs[0].status === 'SENT' && logs[0].ref === 'id-push', '默认 push → sms：push 成功即止；首次计数时给频控键设窗口');
  sent.length = 0; logs.length = 0; fail = new Set(['push']);
  ok((await m.notify({ uid: 'u1', template: 'wel' })).delivered === 'sms' && sent.map((s) => s[0] + '>' + s[1]).join() === 'push>tok,sms>13800000000' && logs.map((l) => l.status).join() === 'FAILED,SENT', 'push 失败：换下一通道；各通道的收件地址取对应字段（修前 push 取的是不存在的 user.push）');
  fail = new Set(); user.mute = ['push']; sent.length = 0; skips.length = 0; counters['freq:push:u1'] = 0;
  await m.notify({ uid: 'u1', template: 'wel' });
  ok(sent[0][0] === 'sms' && skips[0].join() === 'u1,push,muted' && counters['freq:push:u1'] === 0, '免打扰在频控之前检查：静音的通道直接跳过，不占频控额度（答句「mute 在频控之前检查」，修前先计数再看静音）');
  user.mute = []; counters['freq:push:u1'] = 20; sent.length = 0; skips.length = 0;
  await m.notify({ uid: 'u1', template: 'wel' });
  ok(sent[0][0] === 'sms' && skips[0].join() === 'u1,push,rate-limited' && counters['freq:push:u1'] === 21, '超过频控上限：跳到下一通道并记 skip 原因');
  sent.length = 0;
  ok((await m.notify({ uid: 'u1', template: 'wel', channels: ['inapp'] })).delivered === 'inapp' && sent.join() === 'inapp,u1' && counters['freq:inapp:u1'] === undefined, '站内信没配频控：不计数，收件地址是用户 id（修前解构 undefined 直接 TypeError）');
  fail = new Set(['sms', 'email']);
  ok(JSON.stringify(await m.notify({ uid: 'u1', template: 'wel', channels: ['sms', 'email'] })) === '{"delivered":null}', '全部失败：delivered 为 null');
});

await T('NODE-177 配置中心客户端：启动拉全量、长轮询热更、校验不过不应用、失败退避', async () => {
  const urls = []; const replies = []; const parsed = []; const saved = []; const hits = []; const timers = []; let parked = false;
  const all = (version, configs) => ({ ok: true, json: async () => ({ version, configs }) });
  const watch = (ok) => ({ ok, json: async () => (ok ? { changed: true } : null) });
  const m = load('NODE-177', ['ConfigClient'], {
    CENTER: 'http://center', fetch: async (url) => { urls.push(url); const r = replies.shift(); return typeof r === 'function' ? r() : r; },
    loadLocalSnapshot: () => ({ a: 'local' }), saveLocalSnapshot: (s) => { saved.push(s); },
    EnvShape: { parse: (c) => { parsed.push(c); if (c.bad) throw new Error('schema'); } },
    setTimeout: (fn, ms) => { timers.push(ms); if (!parked) setImmediate(fn); return {}; },
  });
  const c1 = new m.ConfigClient();
  replies.push(Promise.reject(new Error('down')), watch(false));
  parked = true;
  await c1.start();
  await H.tick(10);
  ok(c1.get('a') === 'local' && urls[0] === 'http://center/configs/all' && urls.at(-1) === 'http://center/watch?version=null' && timers[0] === 1000, '中心拉不到：用本地 last-good 快照；长轮询带上当前版本，没等到变更就退避（修前 this.watchLoop() 调不到私有方法，一启动就 TypeError）');
  const c2 = new m.ConfigClient();
  c2.onChange('a', (v) => { hits.push(['a', v]); }); c2.onChange('b', (v) => { hits.push(['b', v]); });
  parked = false;
  replies.push(all(3, { a: 1, b: 2 }), watch(true), all(4, { a: 9, b: 2 }), watch(true), all(5, { a: 9, b: 2, bad: true }), watch(true), all(5, { a: 9, b: 3 }), () => { parked = true; return watch(false); });
  const mark = urls.length;
  await c2.start();
  await H.tick(10);
  const watchUrls = urls.slice(mark).filter((u) => u.includes('/watch?version=')).map((u) => u.slice(-9));
  ok(watchUrls.join() === 'version=3,version=4,version=4,version=5', '长轮询始终带「已生效」的版本号（修前版本号从没被赋过值，一直问 version=undefined）');
  ok(hits.join() === 'a,9,b,3' && saved.at(-1).b === 3 && c2.version === 5 && c2.get('a') === 9, '有变更：重新拉全量、热更、落本地快照，只通知值变了的 key');
  ok(parsed.length === 3 && parsed[1].bad === true && timers.at(-1) === 1000 && timers.length === 3, 'schema 校验不过：不应用、版本号不动（下一轮仍按旧版本问，中心会再次通知），退避后再问');
});

await T('NODE-180 短链跳转：两级缓存、302、统计异步投递', async () => {
  const sets = []; const gets = []; const hits = []; const lru = new Map(); const thrown = [];
  const m = load('NODE-180', ['shorten', 'registerRedirectRoute'], {
    assertSafeDomain: (u) => { if (u.includes('evil')) throw new Error('blocked'); }, idSegment: { next: async () => 125 }, base62: (n) => 'b' + n,
    redis: { set: async (...a) => { sets.push(a); }, get: async (k) => { gets.push(k); return k === 'u:zzz' ? 'https://long.example/x' : null; } },
    localLRU: { get: (k) => lru.get(k), set: (k, v) => { lru.set(k, v); } }, statsQueue: { add: (...a) => { hits.push(a); } },
  });
  const r = await m.shorten('https://long.example/x');
  ok(r.code === 'b125' && r.url === 'https://s.example.com/b125' && sets[0].join() === 'u:b125,https://long.example/x' && lru.get('b125') === 'https://long.example/x', '创建短链：取号、base62、写 Redis 与本地 LRU');
  await H.throws(() => m.shorten('https://evil.example'));
  ok(sets.length === 1, '黑名单域名：创建时拒绝');
  const routes = {}; m.registerRedirectRoute({ get: (p, h) => { routes[p] = h; } });
  const mk = (code) => ({ params: { code }, status: 0, set(k, v) { this[k] = v; }, get(h) { return h === 'referer' ? 'https://ref' : 'UA'; }, ip: '1.2.3.4', throw(s) { thrown.push(s); throw new Error(String(s)); } });
  const c1 = mk('b125'); await routes['/:code'](c1);
  ok(c1.status === 302 && c1.location === 'https://long.example/x' && gets.length === 0 && hits[0][0] === 'hit' && hits[0][1].code === 'b125' && hits[0][1].referer === 'https://ref' && hits[0][1].ua === 'UA' && hits[0][1].ip === '1.2.3.4' && hits[0][2].removeOnComplete === 1000, '路由挂得上（修前模块顶层引用未定义的 app）；本地 LRU 命中不查 Redis；302 + 异步投递统计事件');
  const c2 = mk('zzz'); await routes['/:code'](c2);
  ok(gets[0] === 'u:zzz' && c2.status === 302 && c2.location === 'https://long.example/x', 'LRU 没命中：查 Redis');
  const c3 = mk('nope'); await H.throws(() => routes['/:code'](c3));
  ok(thrown[0] === 404, '查不到：404');
});

await T('NODE-190 点赞服务（核对无误）：SADD 判重、计数、落库方向保护', async () => {
  const calls = []; let saddRet = 1; let sremRet = 1; let interval = null; const sqls = [];
  const redis = {
    sadd: async (...a) => { calls.push(['sadd', ...a]); return saddRet; }, pexpire: async (...a) => { calls.push(['pexpire', ...a]); },
    hincrby: async (...a) => { calls.push(['hincrby', ...a]); }, hget: async (...a) => { calls.push(['hget', ...a]); return '41'; }, srem: async (...a) => { calls.push(['srem', ...a]); return sremRet; },
    hgetall: async () => ({ 'post:1': '41', 'post:2': '5' }),
  };
  const m = load('NODE-190', ['like', 'unlike'], { redis, db: { query: async (sql, params) => { sqls.push([sql, params]); } }, setInterval: (fn) => { interval = fn; return { unref() {} }; } });
  ok(JSON.stringify(await m.like('u1', 'post', '1')) === '{"first":1,"count":41}' && calls.map((c) => c[0]).join() === 'sadd,pexpire,hincrby,hget' && calls[1][2] === 7 * 86_400_000, '首次点赞：SADD 判重、去重键 7 天过期、计数加一');
  calls.length = 0; saddRet = 0;
  ok((await m.like('u1', 'post', '1')).first === 0 && calls.map((c) => c[0]).join() === 'sadd,hget', '重复点赞：天然幂等，不重复计数');
  calls.length = 0;
  await m.unlike('u1', 'post', '1');
  ok(calls[0][0] === 'srem' && calls[1].join() === 'hincrby,likes:count,post:1,-1', '取消点赞：SREM + 计数减一');
  calls.length = 0; sremRet = 0;
  await m.unlike('u2', 'post', '1');
  ok(calls.length === 1, '没点过赞：计数不动');
  await interval();
  ok(sqls.length === 2 && sqls[0][0].includes('count < ?') && sqls[0][1].join() === '41,post:1,41', '定时落库：只在 DB 计数小于 Redis 计数时更新（防回退）');
});

await T('NODE-192 排行榜：并列名次、分页、个人名次从 1 起', async () => {
  const calls = [];
  const m = load('NODE-192', ['topN', 'addScore'], { redis: { zrevrange: async (...a) => { calls.push(a); return ['a', '10', 'b', '10', 'c', '9']; }, zincrby: async () => {}, zrevrank: async () => 4 } });
  const r = await m.topN('daily');
  ok(r.map((x) => x.rank + ':' + x.member + ':' + x.score).join() === '1:a:10,1:b:10,3:c:9' && calls[0].join() === 'board:daily,0,19,WITHSCORES', '同分并列同名次（修前把扁平数组当 [成员, 分数] 解构，拿到的是单个字符）');
  ok((await m.topN('daily', 2))[0].rank === 21 && calls[1][1] === 20, '第二页从第 21 名起');
  ok(await m.addScore('daily', 'zed', 5) === 5, '个人名次从 1 起（ZREVRANK 返回的是从 0 起的下标）');
});

await T('NODE-193 签到与积分：连续签到计数、7 天奖励翻倍', async () => {
  const bits = {}; const pts = []; let day = 8; let wasSet = false;
  const m = load('NODE-193', ['checkin'], {
    dayjs: () => ({ format: () => '202612', date: () => day }), addPoints: async (...a) => { pts.push(a); },
    redis: { setbit: async (k, off, v) => { bits[off] = v; return wasSet ? 1 : 0; }, getbit: async (k, off) => bits[off] || 0 },
  });
  for (let d = 2; d <= 7; d++) bits[d - 1] = 1;      // 第 2~7 天签了，第 1 天没签
  bits[7] = 0;
  const r = await m.checkin('u1');
  ok(JSON.stringify(r) === '{"ok":true,"streak":7,"points":2}' && bits[7] === 1 && pts[0].join() === 'u1,2,checkin:202612:8', '第 8 天签到且前 6 天连续：连签 7 天，奖励翻倍（答句写的是「连 7 天翻倍」，修前是 10 倍）');
  wasSet = true;
  ok(JSON.stringify(await m.checkin('u1')) === '{"ok":false,"msg":"already"}' && pts.length === 1, '重复签到：不加分');
  wasSet = false; day = 4; for (let d = 0; d < 31; d++) bits[d] = 0; bits[1] = 1; bits[2] = 1;
  const r2 = await m.checkin('u2');
  ok(r2.streak === 3 && r2.points === 1 && pts[1].join() === 'u2,1,checkin:202612:4', '只连续到前两天：连签 3 天，普通奖励');
});

await T('NODE-194 抽奖服务：权重随机、一人一次、库存售罄降级', async () => {
  const routes = {}; const evals = []; const recs = []; const reviews = []; const thrown = []; const setArgs = [];
  let rnd = 0; let once = 'OK'; let left = 3;
  const m = load('NODE-194', ['drawOnce', 'registerLuckyRoutes', 'PRIZES'], {
    Math: { random: () => rnd }, limiter: (o) => ({ limiter: o.per }), ROUND: 'r1', DECR_LUA: 'LUA',
    redis: { set: async (...a) => { setArgs.push(a); return once; }, eval: async (...a) => { evals.push(a); return left; } },
    db: { luckyRecord: { create: async ({ data }) => { recs.push(data); } } }, auditQueue: { add: async (...a) => { reviews.push(a); } },
  });
  ok(m.PRIZES.reduce((s, p) => s + p.weight, 0) === 1000, '权重合计 1000');
  ok(m.drawOnce() === 'iphone' && (rnd = 0.02, m.drawOnce()) === 'coupon50' && (rnd = 0.5, m.drawOnce()) === 'thanks' && (rnd = 0.999999, m.drawOnce()) === 'thanks', '权重随机：随机数落在哪个区间就中哪个');
  m.registerLuckyRoutes({ post: (p, ...h) => { routes[p] = h; } });
  const [mw, handler] = routes['/lucky/draw'];
  const mk = () => ({ state: { uid: 'u1' }, throw(s, msg) { thrown.push([s, msg]); throw new Error(msg); }, body: null });
  ok(mw.limiter === '1s', '路由挂得上，带限流中间件（修前模块顶层引用未定义的 app）');
  rnd = 0; left = 3; let c = mk(); await handler(c);
  ok(setArgs[0][0] === 'lucky:once:r1:u1' && setArgs[0][1] === 1 && setArgs[0].slice(2).join() === 'PX,86400000,NX' && c.body.prizeId === 'iphone' && evals[0][1] === 1 && evals[0][2] === 'lucky:stock:iphone' && reviews[0][0] === 'review' && reviews[0][1].uid === 'u1' && recs[0].prizeId === 'iphone', '抽中且有库存：Lua 原子扣库存，大奖进人工复核，落流水');
  rnd = 0; left = -1; c = mk(); await handler(c);
  ok(c.body.prizeId === 'thanks' && recs[1].prizeId === 'thanks' && reviews.length === 1, '库存扣到负数：降级谢谢参与');
  once = null; c = mk(); await H.throws(() => handler(c));
  ok(thrown[0][0] === 409, '已参与过：409');
});

await T('NODE-195 投票服务：一人一票、风控撤销、截止前不开票', async () => {
  const calls = []; const queue = []; let hsetnx = 1; let risky = false; let poll = { id: 'p1', hideUntilResult: true, endAt: Date.now() + 1000 }; const thrown = [];
  const m = load('NODE-195', ['vote', 'registerPollRoutes'], {
    redis: { hsetnx: async (...a) => { calls.push(['hsetnx', ...a]); return hsetnx; }, hdel: async (...a) => { calls.push(['hdel', ...a]); }, hincrby: async (...a) => { calls.push(['hincrby', ...a]); }, hgetall: async () => ({ o1: '3' }) },
    riskBlocked: async () => risky, voteQueue: { add: async (...a) => { queue.push(a); } }, db: { poll: { findUnique: async () => poll } },
  });
  ok(JSON.stringify(await m.vote('u1', 'p1', 'o1')) === '{"ok":true}' && calls.map((c) => c[0]).join() === 'hsetnx,hincrby' && calls[0][2] === 'u1' && calls[0][3] === 'o1' && queue[0][0] === 'persist' && queue[0][1].optionId === 'o1', '首次投票：HSETNX 判重、计数、异步落库流水');
  hsetnx = 0;
  ok((await m.vote('u1', 'p1', 'o1')).msg === 'voted', '重复投票拒绝');
  hsetnx = 1; risky = true; calls.length = 0;
  ok((await m.vote('u9', 'p1', 'o1')).msg === 'risk' && calls.map((c) => c[0]).join() === 'hsetnx,hdel' && queue.length === 1, '风控不过：撤销判重标记，不计数');
  const routes = {}; m.registerPollRoutes({ get: (p, h) => { routes[p] = h; } });
  const mk = () => ({ params: { id: 'p1' }, throw(s) { thrown.push(s); throw new Error(String(s)); } });
  let c = mk(); await routes['/api/poll/:id/result'](c);
  ok(c.body.hidden === true && c.body.endAt === poll.endAt, '结果接口挂得上（修前模块顶层引用未定义的 app）；截止前只返回「未开票」与截止时间');
  poll = { ...poll, endAt: Date.now() - 1 }; c = mk(); await routes['/api/poll/:id/result'](c);
  ok(c.body.o1 === '3', '截止后：返回计票');
  poll = null; c = mk(); await H.throws(() => routes['/api/poll/:id/result'](c));
  ok(thrown[0] === 404, '投票不存在：404（修前直接读 null 的属性，变成 500）');
});

await T('NODE-200 模块边界治理（核对无误）：依赖方向只允许向下', async () => {
  const m = load('NODE-200', [], {});
  const rule = m.rules['boundaries/element-types'][1];
  const allow = Object.fromEntries(rule.rules.map((r) => [r.from[0], r.allow]));
  ok(rule.default === 'disallow' && allow.routes.join() === 'service' && allow.service.join() === 'repo,service' && allow.repo.join() === 'infra' && allow.infra.length === 0, '默认禁止；routes → service → repo → infra 单向依赖，infra 不依赖业务层');
  ok(m.settings['boundaries/elements'].map((e) => e.type + '=' + e.pattern).join() === 'routes=src/routes/**,service=src/services/**,repo=src/repos/**,infra=src/infra/**', '四类元素的路径模式');
});

H.done(15);
})();
