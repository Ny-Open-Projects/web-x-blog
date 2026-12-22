// fA007 行为断言 —— 流式断线恢复 / 写作助手审核分支 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-294（改动）重连读取响应体并解构 pending', async () => {
  const c = block('AGT-294').code;
  ok(c.includes('events, active, pending'), '解构 pending（修前 pending 未声明，非 active 分支必 ReferenceError）');
  ok(c.includes('.then(r => r.json())'), '对 fetch 响应取 JSON（修前把 Response 当对象解构）');
  const calls = [];
  const { reconnect } = load('AGT-294', ['reconnect'], {
    fetch: async () => ({ json: async () => ({ events: ['e1', 'e2'], active: false, pending: true }) }),
    replay: (e) => calls.push('replay:' + e.join('|')),
    attachSSE: (id, seq) => calls.push('attach:' + id + ':' + seq),
    poll: (id) => calls.push('poll:' + id),
  });
  await reconnect('c1', 5);
  ok(calls.join(',') === 'replay:e1|e2,poll:c1', '非活跃任务走降级轮询（修前抛 ReferenceError）');

  const calls2 = [];
  const { reconnect: reconnect2 } = load('AGT-294', ['reconnect'], {
    fetch: async () => ({ json: async () => ({ events: [], active: true, pending: false }) }),
    replay: (e) => calls2.push('replay:' + e.length),
    attachSSE: (id, seq) => calls2.push('attach:' + id + ':' + seq),
    poll: (id) => calls2.push('poll:' + id),
  });
  await reconnect2('c2', 7);
  ok(calls2.join(',') === 'replay:0,attach:c2:7', '活跃任务续流（带 lastSeq）');
});

await T('AGT-306（改动）写作文案审核按数组结果判断', async () => {
  const c = block('AGT-306').code;
  ok(c.includes('audit.every(r => r.ok)'), '用每项审核的 ok 聚合判定（修前 Promise.all 返回数组，audit.ok 恒 undefined 必走重写）');
  ok(!c.includes('audit.ok'), '旧的数组属性误用已移除');
  const baseStubs = (results) => ({
    loadStyleGuide: () => ({ tone: 'friendly' }),
    retrieve: async () => ['fact1'],
    llm: async () => '草稿',
    styleJudge: async () => results[0],
    bannedScan: async () => results[1],
    factAudit: async () => results[2],
    rewrite: (d, notes) => ({ rewritten: d, notes }),
  });
  const { writeCopy } = load('AGT-306', ['writeCopy'], baseStubs([
    { ok: true }, { ok: true }, { ok: true },
  ]));
  const pass = await writeCopy({ brand: 'b', topic: 't' });
  ok(pass === '草稿', '三项审核全通过直接返回草稿（修前恒重写）');

  const { writeCopy: writeCopy2 } = load('AGT-306', ['writeCopy'], baseStubs([
    { ok: true }, { ok: false, notes: ['命中禁用词'] }, { ok: true },
  ]));
  const fail = await writeCopy2({ brand: 'b', topic: 't' });
  ok(fail && fail.rewritten === '草稿' && fail.notes.includes('命中禁用词'), '任一审核失败才重写并带失败项 notes');
});

H.done(2);
})();
