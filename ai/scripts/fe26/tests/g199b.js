// g199 行为断言 b 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g199.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-114 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-114 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1153 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1153 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1154 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1154 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1158 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1158 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1159 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1159 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1161 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1161 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1163 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1163 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1168 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1168 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1171 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1171 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1175 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1175 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1178 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1178 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1179 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1179 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1180 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1180 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1182 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1182 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-1184 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-1184 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
