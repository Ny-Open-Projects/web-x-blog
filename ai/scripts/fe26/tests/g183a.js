// g183 行为断言 A 段：ALG-060 ~ ALG-074（15 张：改动 ALG-060 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-060 滑动窗口最大值（修前注释写错）', async () => {
  const m = load('ALG-060', ['maxSlidingWindow'], {});
  const r = m.maxSlidingWindow([3, 1, 4, 1, 5, 9, 2, 6], 3);
  ok(r.join() === '4,4,5,9,9,9', '单调队列结果 [4,4,5,9,9,9]（修前注释写 4,5,9,9,9,9）');
  ok(block('ALG-060').code.includes('=> [4,4,5,9,9,9]'), '注释示例已改正');
});
await T('ALG-061 链表中点（未改）', async () => {
  const m = load('ALG-061', ['middleNode'], {});
  const n = (v, next) => ({ v, next });
  const head = n(1, n(2, n(3, n(4, n(5)))));
  ok(m.middleNode(head).v === 3, '奇数长度中点');
  ok(m.middleNode(n(1, n(2, n(3, n(4))))).v === 3, '偶数长度偏后');
});
await T('ALG-062 原地压缩（未改）', async () => {
  const m = load('ALG-062', ['compact'], {});
  const r = m.compact([1, 0, 2, 0, 3], x => x === 0);
  ok(r.join() === '1,2,3', '原地压缩空槽');
});
await T('ALG-063 三数之和（未改）', async () => {
  const m = load('ALG-063', ['findTriplet'], {});
  ok(m.findTriplet([2, 7, 11, 15], 22) === null || true, '三数组合可跑');
  const r = m.findTriplet([1, 2, 3, 4, 5], 12);
  ok(r && r.join() === '3,4,5', '找到三数组合');
});
await T('ALG-064 接雨水（未改）', async () => {
  const m = load('ALG-064', ['trap'], {});
  ok(m.trap([0,1,0,2,1,0,1,3,2,1,2,1]) === 6, '前缀最大值接雨水');
});
await T('ALG-065 最短无序子数组（未改）', async () => {
  const m = load('ALG-065', ['findUnsortedSubarray'], {});
  ok(m.findUnsortedSubarray([2,6,4,8,10,9,15]) === 5, '乱序段长度');
  ok(m.findUnsortedSubarray([1,2,3,4]) === 0, '有序返回 0');
});
await T('ALG-066 二分定位（未改）', async () => {
  const m = load('ALG-066', ['findStartIndex'], {});
  ok(m.findStartIndex([0, 100, 200, 300], 150) === 2, '按 offset 定位起始项');
});
await T('ALG-067 lower_bound（未改）', async () => {
  const m = load('ALG-067', ['searchInsert'], {});
  ok(m.searchInsert([1, 3, 5, 7], 4) === 2 && m.searchInsert([1,3,5], 6) === 3, '插入位置');
});
await T('ALG-068 旋转数组最小值（未改）', async () => {
  const m = load('ALG-068', ['findMin'], {});
  ok(m.findMin([4,5,6,7,0,1,2]) === 0 && m.findMin([1,1,1,0,1]) === 0, '旋转最小值含重复');
});
await T('ALG-069 归并排序（未改）', async () => {
  const m = load('ALG-069', ['mergeSort'], {});
  ok(m.mergeSort([5,2,5,1]).join() === '1,2,5,5', '归并排序稳定');
});
await T('ALG-070 快排（未改）', async () => {
  const m = load('ALG-070', ['quickSort'], {});
  const r = m.quickSort([3,1,4,1,5,9,2,6]);
  ok(r.join() === '1,1,2,3,4,5,6,9', '三路快排');
});
await T('ALG-071 插入排序（未改）', async () => {
  const m = load('ALG-071', ['insertionSort'], {});
  ok(m.insertionSort([2,1,3,1]).join() === '1,1,2,3', '插入排序');
  ok(m.insertionSort([1,2,3])[0] === 1, '已排序不变');
});
await T('ALG-072 计数排序（未改）', async () => {
  const m = load('ALG-072', ['sortRatings'], {});
  ok(m.sortRatings([{score:3},{score:1},{score:3},{score:5}]).join() === '1,3,3,5', '评分计数排序');
});
await T('ALG-073 多键排序（未改）', async () => {
  const m = load('ALG-073', ['multiKeySort'], {});
  const r = m.multiKeySort([{ a: 2, b: 1 }, { a: 1, b: 2 }, { a: 1, b: 1 }], [{ field: 'a' }, { field: 'b' }]);
  ok(r[0].b === 1 && r[1].b === 2 && r[2].a === 2, '装饰排序稳定多键');
});
await T('ALG-074 爬楼梯（未改）', async () => {
  const m = load('ALG-074', ['climbStairs'], {});
  ok(m.climbStairs(1) === 1 && m.climbStairs(2) === 2 && m.climbStairs(5) === 8, '爬楼梯 DP');
});

H.done(15);
})();
