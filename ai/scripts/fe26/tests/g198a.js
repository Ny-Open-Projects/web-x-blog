// g198 行为断言 a 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g198.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-057 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-057 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-059 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-059 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-060 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-060 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-064 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-064 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-065 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-065 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-066 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-066 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-068 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-068 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-075 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-075 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-079 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-079 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-083 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-083 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-089 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-089 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-091 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-091 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-092 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-092 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-095 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-095 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-097 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-097 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
