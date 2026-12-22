// g183 行为断言 B 段：ALG-075 ~ ALG-089（15 张，未改）
const H = require('../lib/hooks.js');
const { ok, T, load } = H;

(async () => {
await T('ALG-075 打家劫舍（未改）', async () => {
  const m = load('ALG-075', ['rob'], {});
  ok(m.rob([1,2,3,1]) === 4 && m.rob([2,7,9,3,1]) === 12, '不相邻最大收益');
});
await T('ALG-076 最大子数组和（未改）', async () => {
  const m = load('ALG-076', ['maxSubArray'], {});
  ok(m.maxSubArray([-2,1,-3,4,-1,2,1,-5,4]) === 6, 'Kadane');
});
await T('ALG-077 零钱兑换（未改）', async () => {
  const m = load('ALG-077', ['coinChange'], {});
  ok(m.coinChange([1,2,5], 11) === 3 && m.coinChange([2], 3) === -1, '最少硬币数');
});
await T('ALG-078 LIS（未改；源码核对）', async () => {
  const m = load('ALG-078', ['getSequence'], {});
  const r = m.getSequence([2,6,8,3,4,5,1]);
  ok(Array.isArray(r) && r.length >= 3, 'LIS 下标数组');
});
await T('ALG-079 编辑距离（未改）', async () => {
  const m = load('ALG-079', ['minDistance'], {});
  ok(m.minDistance('horse', 'ros') === 3 && m.minDistance('intention', 'execution') === 5, 'Levenshtein');
});
await T('ALG-080 正则匹配（未改）', async () => {
  const m = load('ALG-080', ['isMatch'], {});
  ok(m.isMatch('aa', 'a') === false && m.isMatch('aa', 'a*') === true && m.isMatch('ab', '.*') === true, '通配符 DP');
});
await T('ALG-081 LCS（未改）', async () => {
  const m = load('ALG-081', ['lcs'], {});
  ok(m.lcs(['a','b','c'], ['b','d','c']) === 2, '最长公共子序列');
});
await T('ALG-082 区间调度（未改）', async () => {
  const m = load('ALG-082', ['maxBanners'], {});
  ok(m.maxBanners([{start:1,end:2},{start:2,end:3},{start:1,end:5}]) === 2, '最多不冲突档期');
});
await T('ALG-083 跳跃游戏（未改）', async () => {
  const m = load('ALG-083', ['canReach'], {});
  ok(m.canReach([2,3,1,1,4]) === true && m.canReach([3,0,0,0,1]) === false, '可达判断');
});
await T('ALG-084 分发饼干（未改）', async () => {
  const m = load('ALG-084', ['assignCoupons'], {});
  ok(m.assignCoupons([1,2,3], [1,1]) === 1, '贪心满足数');
});
await T('ALG-085 最大收益（未改）', async () => {
  const m = load('ALG-085', ['maxProfit'], {});
  ok(m.maxProfit([7,1,5,3,6,4]) === 5 && m.maxProfit([7,6,4,3,1]) === 0, '一次买卖最大收益');
});
await T('ALG-086 单词拆分（未改；注释示例实测正确）', async () => {
  const m = load('ALG-086', ['wordBreak'], {});
  ok(m.wordBreak('vueandreact', ['vue','react','and']) === true, '词典切分');
});
await T('ALG-087 拓扑排序（未改）', async () => {
  const m = load('ALG-087', ['canFinish'], {});
  ok(m.canFinish(2, [[0,1]]) === true && m.canFinish(2, [[0,1],[1,0]]) === false, '循环依赖检测');
});
await T('ALG-088 克隆图（未改）', async () => {
  const m = load('ALG-088', ['cloneGraph'], {});
  const a = { val: 1, neighbors: [] }; a.neighbors.push(a);
  const r = m.cloneGraph(a);
  ok(r !== a && r.neighbors[0] === r, '循环引用图克隆');
});
await T('ALG-089 岛屿数量（未改）', async () => {
  const m = load('ALG-089', ['numIslands'], {});
  const g = [['1','1','0'],['0','1','0'],['0','0','1']];
  ok(m.numIslands(g) === 2, '连通块计数');
});

H.done(15);
})();
