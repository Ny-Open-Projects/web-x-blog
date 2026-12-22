// g182 行为断言 A 段：ALG-015 ~ ALG-032（15 张：改动 ALG-016 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-015 hasCycle 环检测（未改）', async () => {
  const m = load('ALG-015', ['hasCycle'], {});
  const a = {}, b = {}, c = {}; a.next = b; b.next = c; c.next = a;
  ok(m.hasCycle(a) === true, '成环检测');
  const x = { n: { n2: {} } };
  ok(m.hasCycle(x) === false, '共享引用非环不误报');
});
await T('ALG-016 最长公共前缀（修前注释写成 vu）', async () => {
  const m = load('ALG-016', ['longestCommonPrefix'], {});
  ok(m.longestCommonPrefix(['vue-cli', 'vue-router', 'vuex']) === 'vue', '三词 LCP 是 vue');
  ok(block('ALG-016').code.includes("=> 'vue'") && !block('ALG-016').code.includes("=> 'vu'"), '注释示例改正为 vue（修前写 vu）');
  ok(m.longestCommonPrefix(['a', 'b']) === '' && m.longestCommonPrefix(['abc']) === 'abc', '边界：无公共前缀 / 单词');
});
await T('ALG-017 TopK（未改）', async () => {
  const m = load('ALG-017', ['topK'], {});
  const r = m.topK(['a','b','a','c','b','a','a','b','c','d','a'], 3);
  ok(r.length === 3 && r[0] === 'a', '按频次降序 Top3');
});
await T('ALG-018 回文（未改）', async () => {
  const m = load('ALG-018', ['isPalindrome'], {});
  ok(m.isPalindrome('A man, a plan, a canal: Panama') === true, '英文回文忽略大小写标点');
  ok(m.isPalindrome('上海自来水来自海上') === true, '中文回文');
  ok(m.isPalindrome('hello') === false, '非回文');
});
await T('ALG-019 myIndexOf（未改）', async () => {
  const m = load('ALG-019', ['myIndexOf'], {});
  ok(m.myIndexOf('hello world', 'world') === 6 && m.myIndexOf('abc', '') === 0 && m.myIndexOf('abc', 'd') === -1, '手写 indexOf 边界正确');
});
await T('ALG-020 压缩（未改）', async () => {
  const m = load('ALG-020', ['compress'], {});
  ok(m.compress('aabbccddddd') === 'a2b2c2d5', '游程编码');
  ok(m.compress('abc') === 'abc', '变长退回原串');
});
await T('ALG-021 buildTree（未改）', async () => {
  const m = load('ALG-021', ['buildTree'], {});
  const r = m.buildTree([{ id: 1, pid: null }, { id: 2, pid: 1 }, { id: 3, pid: 2 }]);
  ok(r.length === 1 && r[0].children[0].children[0].id === 3, '扁平转嵌套树');
});
await T('ALG-022 flattenTree（未改）', async () => {
  const m = load('ALG-022', ['flattenTree'], {});
  const tree = { id: 1, name: '首页', children: [{ id: 2, name: '设置', children: [{ id: 3, name: '安全' }] }] };
  const r = m.flattenTree(tree);
  ok(r.length === 3 && r[2].path.join('/') === '首页/设置/安全' && r[2].level === 3, '面包屑路径还原');
});
await T('ALG-023 findNode（未改）', async () => {
  const m = load('ALG-023', ['findNode'], {});
  const tree = { id: 1, children: [{ id: 2 }, { id: 3, children: [{ id: 42 }] }] };
  ok(m.findNode(tree, n => n.id === 42).id === 42, 'DFS 找深层节点');
});
await T('ALG-024 levelOrder（未改）', async () => {
  const m = load('ALG-024', ['levelOrder'], {});
  const tree = { id: 1, children: [{ id: 2, children: [{ id: 4 }] }, { id: 3 }] };
  const r = m.levelOrder(tree);
  ok(r.length === 3 && r[0].length === 1 && r[1].length === 2 && r[2].length === 1, 'BFS 按层分组');
});
await T('ALG-025 maxDepth（未改）', async () => {
  const m = load('ALG-025', ['maxDepth'], {});
  ok(m.maxDepth(null) === 0 && m.maxDepth({ id: 1 }) === 1 && m.maxDepth({ children: [{ children: [{}] }] }) === 3, '最大深度');
});
await T('ALG-026 filterTree（未改）', async () => {
  const m = load('ALG-026', ['filterTree'], {});
  const tree = { id: 1, ok: false, children: [{ id: 2, ok: false }, { id: 3, ok: true }] };
  const r = m.filterTree(tree, n => n.ok);
  ok(r.id === 1 && r.children.length === 1 && r.children[0].id === 3, '剪掉无权限叶子与空父级');
});
await T('ALG-027 LCA（未改）', async () => {
  const m = load('ALG-027', ['lowestCommonAncestor'], {});
  const p = { id: 'p' }, q = { id: 'q' };
  const root = { id: 'r', children: [{ children: [p] }, { children: [q] }] };
  ok(m.lowestCommonAncestor(root, p, q).id === 'r', '最近公共祖先');
});
await T('ALG-028 findPath（未改）', async () => {
  const m = load('ALG-028', ['findPath'], {});
  const tree = { id: 1, children: [{ id: 2, children: [{ id: 42 }] }] };
  ok(m.findPath(tree, 42).join() === '1,2,42', '根到目标路径');
  ok(m.findPath(tree, 99).length === 0, '未命中返回空');
});
await T('ALG-029 containsSubtree（未改）', async () => {
  const m = load('ALG-029', ['containsSubtree'], {});
  const sub = { label: 'b', children: [{ label: 'c' }] };
  const root = { label: 'a', children: [sub, { label: 'd' }] };
  ok(m.containsSubtree(root, sub) === true && m.containsSubtree(root, { label: 'x' }) === false, '子树匹配');
});
await T('ALG-030 isSymmetric（未改）', async () => {
  const m = load('ALG-030', ['isSymmetric'], {});
  const node = { label: 'r', children: [{ label: 'l' }, { label: 'l' }] };
  ok(m.isSymmetric(node) === true && m.isSymmetric({ label: 'r', children: [{ label: 'a' }, { label: 'b' }] }) === false, '轴对称判断');
});
await T('ALG-031 serialize/deserialize（未改）', async () => {
  const m = load('ALG-031', ['serialize', 'deserialize'], {});
  const tree = { value: 'a', children: [{ value: 'b' }, { value: 'c', children: [{ value: 'd' }] }] };
  const data = m.serialize(tree);
  const back = m.deserialize(data);
  ok(JSON.stringify(m.serialize(back)) === JSON.stringify(data), '序列化往返一致');
});
await T('ALG-032 countAtLevel（未改）', async () => {
  const m = load('ALG-032', ['countAtLevel'], {});
  const tree = { id: 1, children: [{ id: 2 }, { id: 3, children: [{ id: 4 }] }] };
  ok(m.countAtLevel(tree, 1) === 1 && m.countAtLevel(tree, 2) === 2 && m.countAtLevel(tree, 3) === 1, '第 k 层节点数');
});

H.done(18);
})();
