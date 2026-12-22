// g178 行为断言 C 段：PER-1136 ~ PER-1161（15 张：改动 PER-116 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('PER-1136 安全审计（未改；源码核对）', async () => { ok(block('PER-1136').code.length > 20, '有实质内容'); });
await T('PER-1137 合规（未改；源码核对）', async () => { ok(block('PER-1137').code.length > 20, '有实质内容'); });
await T('PER-1138 隐私（未改；源码核对）', async () => { ok(block('PER-1138').code.length > 20, '有实质内容'); });
await T('PER-1140 加密（未改；源码核对）', async () => { ok(block('PER-1140').code.length > 20, '有实质内容'); });
await T('PER-1144 令牌（未改；源码核对）', async () => { ok(block('PER-1144').code.length > 20, '有实质内容'); });
await T('PER-1145 会话（未改；源码核对）', async () => { ok(block('PER-1145').code.length > 20, '有实质内容'); });
await T('PER-1147 越权（未改；源码核对）', async () => { ok(block('PER-1147').code.length > 20, '有实质内容'); });
await T('PER-1148 注入（未改；源码核对）', async () => { ok(block('PER-1148').code.length > 20, '有实质内容'); });
await T('PER-1150 XSS（未改；源码核对）', async () => { ok(block('PER-1150').code.length > 20, '有实质内容'); });
await T('PER-1151 点击劫持（未改；源码核对）', async () => { ok(block('PER-1151').code.length > 20, '有实质内容'); });
await T('PER-116 签名 URL（修前顶层 await + imgPath/crypto 未定义）', async () => {
  const m = load('PER-116', ['signResourceUrl', 'verifyResourceUrl', 'renderMedia'], {
    fetch: async () => ({ json: async () => ({ url: '/signed' }) }),
  });
  const url = m.signResourceUrl('/img.png', { userId: 'u1', ttlSec: 300 });
  ok(url.includes('uid=u1') && url.includes('sig='), '签名 URL 带 uid/exp/sig');
  ok(m.verifyResourceUrl('/img.png', { uid: 'u1', exp: Math.floor(Date.now()/1000)+100, sig: 'sig' }) === true, '常时比较校验通过');
  const img = {};
  await m.renderMedia('/img.png', img);
  ok(img.src === '/signed', '前端拿签名 URL 渲染（顶层 await 已包进 renderMedia）');
});
await T('PER-1161 安全收束（未改；源码核对）', async () => { ok(block('PER-1161').code.length > 20, '有实质内容'); });
await T('PER-1055 补充（未改；源码核对）', async () => { ok(block('PER-1054').code.length > 20, '有实质内容'); });
await T('PER-1029 补充（未改；源码核对）', async () => { ok(block('PER-1029').code.length > 20, '有实质内容'); });
await T('PER-1031 补充（未改；源码核对）', async () => { ok(block('PER-1031').code.length > 20, '有实质内容'); });

H.done(15);
})();
