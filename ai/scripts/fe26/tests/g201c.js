// g201 行为断言 c 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g201.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-396 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-396 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-403 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-403 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-404 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-404 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-406 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-406 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-407 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-407 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-412 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-412 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-416 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-416 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-421 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-421 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-423 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-423 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-425 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-425 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-428 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-428 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-430 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-430 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-432 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-432 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-435 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-435 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-438 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-438 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
