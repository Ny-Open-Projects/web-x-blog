// g201 行为断言 b 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g201.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-346 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-346 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-347 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-347 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-348 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-348 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-351 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-351 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-352 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-352 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-353 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-353 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-358 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-358 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-364 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-364 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-369 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-369 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-370 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-370 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-373 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-373 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-378 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-378 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-386 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-386 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-391 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-391 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-393 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-393 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
