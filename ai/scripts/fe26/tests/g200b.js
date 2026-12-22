// g200 行为断言 b 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g200.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-196 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-196 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-197 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-197 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-199 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-199 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-200 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-200 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-201 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-201 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-204 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-204 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-205 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-205 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-209 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-209 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-211 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-211 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-214 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-214 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-215 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-215 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-216 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-216 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-217 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-217 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-219 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-219 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-220 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-220 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
