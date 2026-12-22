// g198 行为断言 c 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g198.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-1052 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1052 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1055 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1055 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-106 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-106 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1063 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1063 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1070 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1070 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1071 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1071 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1078 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1078 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1080 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1080 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1081 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1081 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1083 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1083 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1087 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1087 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-109 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-109 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1094 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1094 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1095 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1095 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1099 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1099 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
