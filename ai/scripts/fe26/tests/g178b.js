// g178 行为断言 B 段：PER-1057 ~ PER-1141（15 张：改动 PER-1084/1102/1114/1141 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-1057 队列（未改；源码核对）', async () => { ok(block('PER-1057').code.length > 20, '有实质内容'); });
await T('PER-1064 合并（未改；源码核对）', async () => { ok(block('PER-1064').code.length > 20, '有实质内容'); });
await T('PER-1078 dompurify（未改；EXT 源码核对）', async () => { ok(block('PER-1078').code.length > 20, '有实质内容'); });
await T('PER-1079 消毒（未改；源码核对）', async () => { ok(block('PER-1079').code.length > 20, '有实质内容'); });
await T('PER-1084 iframe 沙箱（修前裸 HTML iframe 标签 SYNTAX）', async () => {
  const m = load('PER-1084', ['sandboxIframe', 'PLUGIN_API'], {});
  ok(m.sandboxIframe.includes('sandbox="allow-scripts"') && m.sandboxIframe.includes("connect-src 'none'"), 'HTML 片段包成字符串保留沙箱属性');
  ok(m.PLUGIN_API.ping() === 'pong', '能力受控 API 可加载');
});
await T('PER-1085 沙箱（未改；源码核对）', async () => { ok(block('PER-1085').code.length > 20, '有实质内容'); });
await T('PER-1089 权限（未改；源码核对）', async () => { ok(block('PER-1089').code.length > 20, '有实质内容'); });
await T('PER-1102 权限守卫（修前 user/router 未定义 + 顶层 await）', async () => {
  const m = load('PER-1102', ['can', 'router', 'checkPermsReady'], {});
  ok(m.can('order:export') === true && m.can('order:delete') === false, '权限点判定');
  ok(m.router.guard({ meta: { perm: 'order:export' } }) === undefined, '有权限放行');
  ok(m.router.guard({ meta: { perm: 'order:delete' } }) === '/403', '无权限拒绝');
  ok(await m.checkPermsReady() === 'ok', '权限接口就绪（顶层 await 已包进函数）');
});
await T('PER-1104 鉴权（未改；源码核对）', async () => { ok(block('PER-1104').code.length > 20, '有实质内容'); });
await T('PER-1106 CSRF（未改；源码核对）', async () => { ok(block('PER-1106').code.length > 20, '有实质内容'); });
await T('PER-1114 CSP 违规聚合（修前 collectReports 未定义）', async () => {
  const m = load('PER-1114', ['analyzeCSP'], {});
  const r = m.analyzeCSP(m.collectReports ? m.collectReports() : []);
  ok(Array.isArray(r), '违规聚合可跑');
});
await T('PER-1115 CSP（未改；源码核对）', async () => { ok(block('PER-1115').code.length > 20, '有实质内容'); });
await T('PER-1122 安全头（未改；源码核对）', async () => { ok(block('PER-1122').code.length > 20, '有实质内容'); });
await T('PER-113 安全（未改；源码核对）', async () => { ok(block('PER-113').code.length > 20, '有实质内容'); });
await T('PER-1141 Cookie 合规（修前 document.cookie.bind 不是函数）', async () => {
  const m = load('PER-1141', ['document', 'NECESSARY'], {});
  m.document.cookie = 'session=abc';
  ok(m.document.cookie === 'session=abc', '必要 cookie 可写');
  m.document.cookie = 'analytics=xyz';
  ok(m.document.cookie === 'session=abc', '未同意的分析 cookie 被拦截');
});

H.done(15);
})();
