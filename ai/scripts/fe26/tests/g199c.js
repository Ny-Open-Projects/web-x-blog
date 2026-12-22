// g199 行为断言 c 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g199.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-1187 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1187 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1188 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1188 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1193 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1193 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1194 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1194 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-124 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-124 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-126 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-126 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-127 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-127 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-129 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-129 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-131 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-131 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-134 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-134 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-135 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-135 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-137 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-137 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-139 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-139 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-141 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-141 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-148 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-148 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
