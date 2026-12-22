// g199 行为断言 a 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g199.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-1101 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1101 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1104 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1104 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1106 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1106 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1107 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1107 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1111 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1111 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1112 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1112 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1118 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1118 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1119 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1119 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1120 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1120 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1122 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1122 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1127 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1127 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1128 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1128 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-113 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-113 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1131 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1131 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1134 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1134 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
