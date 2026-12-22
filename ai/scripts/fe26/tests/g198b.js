// g198 行为断言 b 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g198.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-098 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-098 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1001 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1001 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1004 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1004 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1007 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1007 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1010 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1010 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1013 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1013 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1015 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1015 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1016 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1016 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1020 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1020 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1021 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1021 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1024 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1024 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1027 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1027 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1029 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1029 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1042 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1042 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1049 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1049 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
