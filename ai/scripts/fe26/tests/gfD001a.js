// fD001 行为断言 —— 文档工程组 真错修复
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('AGT-925（改动）simhash 64 位 hashFn 与 BigInt 位运算', async () => {
  const c = block('AGT-925').code;
  ok(c.includes('function fnv(str)'), '提供 64 位 FNV-1a hashFn（修前 fnv 未定义）');
  ok(c.includes('(h >> BigInt(i)) & 1n'), '位投票用 BigInt 位移（修前 number >> i 在 i>=32 回绕）');
  ok(!/h >> i\b/.test(c), '旧的 number 位移已消除');
  const { simhash, hamming, near } = load('AGT-925', ['simhash', 'hamming', 'near']);
  const a = simhash('RAG 分块策略 很 重要');
  const b = simhash('RAG 分块策略 很 重要');
  ok(typeof a === 'bigint' && a === b, '同输入同输出且为 BigInt');
  ok(hamming(a, b) === 0, '相同文档 hamming 距离 0');
  ok(near('RAG 分块策略 很 重要', 'RAG 分块策略 很 重要！') === true, '标点差异近重复');
  ok(hamming(a, simhash('完全 不同 的 文档 内容 这里')) > 6, '不同文档距离大于阈值');
});

await T('AIC-384（改动）删除残留字符 r', async () => {
  const c = block('AIC-384').code;
  ok(!/\nr\s*$/.test(c), '末尾孤立 r 已删除');
  const { docsForBoth } = load('AIC-384', ['docsForBoth']);
  ok(Object.keys(docsForBoth).length === 3, 'meta/freshness/feedback 三项完整');
});

H.done(2);
})();
