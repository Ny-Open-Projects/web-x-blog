// g172 行为断言 C 段：SCN-032 ~ SCN-1054（8 张：改动 062/104 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };
const flush = async (ms = 20) => { await new Promise((r) => setTimeout(r, ms)); };

(async () => {
await T('SCN-032 i18n 懒加载（EXT vue-i18n；源码核对）', async () => {
  const code = block('SCN-032').code;
  ok(code.includes('fallbackLocale: \'zh-CN\'') && code.includes('legacy: false'), '组合式 API + 回退中文');
  ok(code.includes('await import(`./locales/${lang}.json`)') && code.includes('setLocaleMessage'), '语言包动态 import 分包');
  ok(code.includes('document.documentElement.lang = lang'), '同步 html lang');
});

await T('SCN-052 接口证据链（EXT axios；源码核对）', async () => {
  const code = block('SCN-052').code;
  ok(code.includes('config.headers[\'X-Trace-Id\'] = crypto.randomUUID()'), '每请求打 traceId');
  ok(code.includes('response?.status >= 500') && code.includes('navigator.sendBeacon'), '5xx 上报完整现场');
  ok(code.includes('cost: Math.round(performance.now() - config.metadata.start)'), '记录耗时');
});

await T('SCN-062 草稿自动保存（修前顶层 await / useDebounceFn 未定义）', async () => {
  const m = load('SCN-062', ['restoreDraft', 'submit'], {
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  ok(await m.restoreDraft() === null, '无草稿返回 null（顶层 await 已包进函数）');
  ok(typeof m.submit === 'function', 'submit 可调用');
});

await T('SCN-066 搜索联想竞态（未改）', async () => {
  const code = block('SCN-066').code;
  ok(code.includes('if (hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.data'), 'TTL 5 分钟缓存');
  ok(code.includes('const mySeq = ++seq') && code.includes('if (mySeq !== seq) return null'), '序列号丢弃旧响应防覆盖');
  ok(code.includes('list.unshift(kw)') && code.includes('list.slice(0, 10)'), '历史去重置顶限 10 条');
});

await T('SCN-099 打包体积应急（EXT visualizer；源码核对）', async () => {
  const code = block('SCN-099').code;
  ok(code.includes("if (id.includes('echarts')) return 'echarts'"), '大依赖单独拆包');
  ok(code.includes("moment: 'dayjs'") && code.includes("lodash: 'lodash-es'"), '应急替换缩体积');
  ok(code.includes("dedupe: ['vue']") && code.includes("visualizer({ filename: 'stats.html'"), '去重 + 产物分析');
});

await T('SCN-104 CSRF 演练（修前 getCookie 未定义）', async () => {
  const m = load('SCN-104', ['csrfToken', 'http', 'app'], {});
  ok(m.csrfToken === 'token123', '从 cookie 读 XSRF-TOKEN');
  const reqInterceptor = m.http.interceptors.request.fn;
  const cfg = { method: 'post', headers: {} };
  reqInterceptor(cfg);
  ok(cfg.headers['X-CSRF-Token'] === 'token123', '写操作 header 携带 token');
  const cfgGet = { method: 'get', headers: {} };
  reqInterceptor(cfgGet);
  ok(cfgGet.headers['X-CSRF-Token'] === undefined, 'GET 不带 token');
});

await T('SCN-105 日志脱敏（未改）', async () => {
  const m = load('SCN-105', ['sanitize'], {});
  ok(m.sanitize('13812345678') === '138****5678', '手机号掩码');
  ok(m.sanitize({ password: 'x', token: 'y' }).password === '***' && m.sanitize({ token: 'y' }).token === '***', '字段名黑名单');
  ok(m.sanitize({ a: { b: '13812345678' } }).a.b === '138****5678', '递归对象脱敏');
  ok(m.sanitize([ '13812345678' ])[0] === '138****5678', '数组脱敏');
});

await T('SCN-1054 批量导入校验（未改）', async () => {
  const parseCsv = async () => [
    { address: '广东省深圳市南山区', weight: 2, desc: '普通件' },
    { address: 'x', weight: 2, desc: '普通件' },
    { address: '广东省深圳市', weight: 60, desc: '普通件' },
  ];
  const FORBIDDEN = ['火药', '毒品'];
  const reimport = () => 'retried';
  const m = load('SCN-1054', ['importWaybills', 'validateRow'], { parseCsv, FORBIDDEN, reimport });
  const r = await m.importWaybills({});
  ok(r.valid.length === 1 && r.errors.length === 2, '有效 1 条、错误 2 条');
  ok(r.errors[0].line === 2 && r.errors[0].reason === '地址不完整', '错误带行号与原因');
  ok(r.errors[1].reason === '重量超范围', '重量超 50 拒绝');
  ok(r.retryOnly() === 'retried', 'retryOnly 只重导错误行');
});

H.done(8);
})();
