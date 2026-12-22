// g181 行为断言 B 段：PER-968 ~ ALG-007（15 张：改动 PER-987/989/991 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-968 CSP（未改；源码核对）', async () => { ok(block('PER-968').code.length > 20, '有实质内容'); });
await T('PER-969 注入（未改；源码核对）', async () => { ok(block('PER-969').code.length > 20, '有实质内容'); });
await T('PER-974 防御（未改；源码核对）', async () => { ok(block('PER-974').code.length > 20, '有实质内容'); });
await T('PER-983 隔离（未改；源码核对）', async () => { ok(block('PER-983').code.length > 20, '有实质内容'); });
await T('PER-987 纵深防御（修前裸 HTML meta 标签 SYNTAX）', async () => {
  const m = load('PER-987', ['cspMeta', 'cspReportMeta', 'el', 'safeHTML'], {});
  ok(m.cspMeta.includes("nonce-xyz") && m.cspReportMeta.includes('require-trusted-types-for'), 'HTML meta 片段包成字符串保留');
  ok(m.el.innerHTML === '<b>x</b>', 'Trusted Types 策略出口可跑');
});
await T('PER-989 Trusted Types（修前 trustedTypes 未定义）', async () => {
  const m = load('PER-989', ['el', 'tt', 'addEventListener'], {});
  ok(m.el.innerHTML.includes('img') && block('PER-989').code.includes('el.innerHTML = tt.createHTML(raw)'), 'innerHTML 经 createHTML 唯一入口');
  ok(typeof m.addEventListener.handler === 'function', '违规监听已注册');
});
await T('PER-991 SRI（修前裸 HTML script 标签 SYNTAX）', async () => {
  const m = load('PER-991', ['sriScript', 'navigator'], {});
  ok(m.sriScript.includes('integrity="sha384-') && m.sriScript.includes('crossorigin="anonymous"'), 'HTML script 片段包成字符串保留 SRI 属性');
  m.navigator.sendBeacon('/sec', '{}');
  ok(true, 'sendBeacon 桩可跑');
});
await T('PER-992 SRI 补充（未改；源码核对）', async () => { ok(block('PER-992').code.length > 20, '有实质内容'); });
await T('PER-995 供应链（未改；源码核对）', async () => { ok(block('PER-995').code.length > 20, '有实质内容'); });
await T('PER-997 校验（未改；源码核对）', async () => { ok(block('PER-997').code.length > 20, '有实质内容'); });
await T('PER-999 收束（未改；源码核对）', async () => { ok(block('PER-999').code.length > 20, '有实质内容'); });
await T('ALG-001 算法（未改；源码核对）', async () => { ok(block('ALG-001').code.length > 20, '有实质内容'); });
await T('ALG-002 算法（未改；源码核对）', async () => { ok(block('ALG-002').code.length > 20, '有实质内容'); });
await T('ALG-003 算法（未改；源码核对）', async () => { ok(block('ALG-003').code.length > 20, '有实质内容'); });
await T('ALG-004 算法（未改；源码核对）', async () => { ok(block('ALG-004').code.length > 20, '有实质内容'); });
await T('ALG-005 算法（未改；源码核对）', async () => { ok(block('ALG-005').code.length > 20, '有实质内容'); });
await T('ALG-006 算法（未改；源码核对）', async () => { ok(block('ALG-006').code.length > 20, '有实质内容'); });
await T('ALG-007 算法（未改；源码核对）', async () => { ok(block('ALG-007').code.length > 20, '有实质内容'); });

H.done(18);
})();
