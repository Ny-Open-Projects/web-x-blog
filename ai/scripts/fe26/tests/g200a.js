// g200 行为断言 a 段（软技能卡文本核对）
const H = require('../lib/hooks.js');
const { ok, T } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g200.packet.md', 'utf8');
const cards = packet.split('\n████ ').slice(1);

(async () => {
await T('SOFT-150 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-150 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-151 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-151 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-159 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-159 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-171 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-171 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-175 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-175 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-179 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-179 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-180 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-180 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-181 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-181 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-182 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-182 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-183 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-183 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-184 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-184 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-187 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-187 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-192 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-192 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-193 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-193 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-195 软技能卡文本核对（未改）', async () => { const c = cards.find(x => x.startsWith('SOFT-195 ')); ok(!!c && c.includes('答') && c.includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
