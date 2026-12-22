// g182 行为断言 B 段：ALG-033 ~ ALG-046（15 张，未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

(async () => {
await T('ALG-033 removeSubtree（未改）', async () => {
  const m = load('ALG-033', ['removeSubtree'], {});
  const tree = { id: 1, children: [{ id: 2, children: [{ id: 3 }] }, { id: 4 }] };
  const r = m.removeSubtree(tree, 3);
  ok(r.children[0].children.length === 0 && r.children.length === 2, '删除指定子树');
});
await T('ALG-034 isValid 括号匹配（未改）', async () => {
  const m = load('ALG-034', ['isValid'], {});
  ok(m.isValid('({[]})') === true && m.isValid('([)]') === false && m.isValid('(') === false, '括号栈匹配');
});
await T('ALG-035 calculate（未改）', async () => {
  const m = load('ALG-035', ['calculate'], {});
  ok(m.calculate('3+2*4-6/2') === 8, '四则运算优先级');
});
await T('ALG-036 MyQueue（未改）', async () => {
  const m = load('ALG-036', ['MyQueue'], {});
  const q = new m.MyQueue(); q.push(1); q.push(2); q.push(3);
  ok(q.peek() === 1 && q.pop() === 1 && q.pop() === 2 && q.size === 1, '双栈队列 FIFO');
});
await T('ALG-037 MinStack（未改）', async () => {
  const m = load('ALG-037', ['MinStack'], {});
  const s = new m.MinStack(); s.push(3); s.push(1); s.push(2);
  ok(s.getMin() === 1 && s.top() === 2, 'O(1) 取最小值');
  s.pop(); ok(s.getMin() === 1, '弹出后最小值仍正确');
});
await T('ALG-038 nextLowerPrice（未改）', async () => {
  const m = load('ALG-038', ['nextLowerPrice'], {});
  ok(m.nextLowerPrice([100, 90, 95, 80]).join() === '1,2,1,0', '下一个更低价格天数');
});
await T('ALG-039 BrowserHistory（未改）', async () => {
  const m = load('ALG-039', ['BrowserHistory'], {});
  const h = new m.BrowserHistory('a'); h.visit('b'); h.visit('c');
  ok(h.goBack() === 'b' && h.goBack() === 'a' && h.goForward() === 'b', '前进后退双栈');
  h.visit('d'); ok(h.goForward() === 'd', '新访问清空前进栈');
});
await T('ALG-040 DanmakuPool（未改）', async () => {
  const m = load('ALG-040', ['DanmakuPool'], {});
  const p = new m.DanmakuPool(2); p.push('a'); p.push('b'); p.push('c');
  ok(p.drain().join() === 'b,c', '池满挤掉最旧');
});
await T('ALG-041 reverseList（未改）', async () => {
  const m = load('ALG-041', ['reverseList', 'ListNode'], {});
  const head = new m.ListNode(1, new m.ListNode(2, new m.ListNode(3)));
  const r = m.reverseList(head);
  ok(r.val === 3 && r.next.next.val === 1, '反转单链表');
});
await T('ALG-042 mergeLogs（未改）', async () => {
  const m = load('ALG-042', ['mergeLogs'], {});
  const node = (t, next) => ({ time: t, next });
  const r = m.mergeLogs(node(1, node(3)), node(2, node(4)));
  const times = []; let cur = r; while (cur) { times.push(cur.time); cur = cur.next; }
  ok(times.join() === '1,2,3,4', '合并有序链表');
});
await T('ALG-043 hasCycle 链表（未改）', async () => {
  const m = load('ALG-043', ['hasCycle'], {});
  const a = {}, b = {}, c = {}; a.next = b; b.next = c; c.next = b;
  ok(m.hasCycle(a) === true && m.hasCycle({ next: {} }) === false, '快慢指针环检测');
});
await T('ALG-044 removeNthFromEnd（未改）', async () => {
  const m = load('ALG-044', ['removeNthFromEnd'], {});
  const node = (v, next) => ({ val: v, next });
  const r = m.removeNthFromEnd(node(1, node(2, node(3))), 2);
  ok(r.val === 1 && r.next.val === 3, '删除倒数第 N 个');
});
await T('ALG-045 detectCycle（未改）', async () => {
  const m = load('ALG-045', ['detectCycle'], {});
  const a = {}, b = {}, c = {}; a.next = b; b.next = c; c.next = b;
  ok(m.detectCycle(a) === b, '环入口定位');
});
await T('ALG-046 getIntersection（未改）', async () => {
  const m = load('ALG-046', ['getIntersection'], {});
  const common = { v: 'c' }, a = { v: 'a', next: common }, b = { v: 'b', next: common };
  ok(m.getIntersection(a, b) === common, '相交节点');
});
await T('ALG-047 双向链表 LRU（未改）', async () => {
  ok(block('ALG-047') && block('ALG-047').code.includes('moveToHead'), 'ALG-047 有双向链表操作');
});

H.done(15);
})();
