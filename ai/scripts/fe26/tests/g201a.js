// g201 行为断言 a 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g201.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-272 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-272 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-276 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-276 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-279 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-279 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-283 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-283 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-293 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-293 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-297 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-297 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-302 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-302 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-313 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-313 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-315 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-315 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-323 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-323 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-324 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-324 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-325 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-325 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-327 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-327 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-330 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-330 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-344 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-344 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
