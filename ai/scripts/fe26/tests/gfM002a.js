// fM002 行为断言 —— 监控可观测组 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const crypto = require('crypto');

(async () => {
await T('AGT-612（改动）误命中率变量与 action 判定', async () => {
  const b = block('AGT-612').code;
  ok(!/falseHitRate\s*\(/.test(b), 'falseHitRate 不再被当函数调用');
  ok(b.includes('const falseHitRate = bad.length / Math.max(hit.length, 1)'), '先算数值变量');
  const { cacheHealth } = load('AGT-612', ['cacheHealth'], {
    sum: (arr, k) => arr.reduce((a, r) => a + r[k], 0),
  });
  const rs = cacheHealth([
    { fromCache: true, regen: false, dislike: false, 'cost.saved': 10 },
    { fromCache: true, regen: true, 'cost.saved': 10 },
    { fromCache: false },
  ]);
  ok(rs.falseHitRate === 0.5, '误命中率 1/2');
  ok(rs.action === 'raise_threshold', '超 5% 红线给动作');
  const rs2 = cacheHealth([{ fromCache: true, 'cost.saved': 5 }, { fromCache: false }]);
  ok(rs2.action === null, '未超阈值 action 为 null');
});

await T('AGT-420（改动）回放完整性校验', async () => {
  const b = block('AGT-420').code;
  ok(b.includes('storedInputHash: hash(input)'), '存脱敏后内容的完整性哈希');
  ok(!b.includes('hash(s.input) === s.inputHash'), '不再拿脱敏后内容去比原文指纹');
  const hash = (v) => crypto.createHash('sha256')
    .update(typeof v === 'string' ? v : JSON.stringify(v ?? null)).digest('hex');
  const { Tracer } = load('AGT-420', ['Tracer'], { uid: () => 's1', hash });
  const saved = {};
  const sink = {
    save: async (t) => { saved.t = JSON.parse(JSON.stringify(t)); },
    load: () => saved.t,
  };
  const tr = new Tracer({ sink });
  tr.startTask('t1', { riskLevel: 'high' });
  tr.span('t1', { id: 'sp1', type: 'tool', input: { password: 'secret', q: 1 }, output: { ok: true } });
  await tr.flush('t1');
  const r = tr.replay('t1');
  ok(r[0].input.password === '***', '脱敏生效');
  ok(r[0].integrity === 'ok', '脱敏后记录完整性校验通过（修前恒 tampered）');
});

H.done(2);
})();
