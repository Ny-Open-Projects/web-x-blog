// g200 行为断言 c 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g200.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-230 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-230 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-231 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-231 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-235 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-235 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-236 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-236 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-238 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-238 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-245 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-245 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-247 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-247 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-249 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-249 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-253 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-253 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-256 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-256 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-259 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-259 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-262 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-262 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-263 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-263 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-266 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-266 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-267 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-267 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
