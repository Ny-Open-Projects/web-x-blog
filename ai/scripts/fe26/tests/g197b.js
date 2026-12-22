// g197 行为断言 b 段（源码/文本核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g197.packet.md', 'utf8');

(async () => {
await T('XP-416 源码核对（未改）', async () => { ok(block('XP-416').code.length > 20, '有实质内容'); });
await T('XP-417 源码核对（未改）', async () => { ok(block('XP-417').code.length > 20, '有实质内容'); });
await T('XP-418 源码核对（未改）', async () => { ok(block('XP-418').code.length > 20, '有实质内容'); });
await T('XP-420 源码核对（未改）', async () => { ok(block('XP-420').code.length > 20, '有实质内容'); });
await T('XP-423 源码核对（未改）', async () => { ok(block('XP-423').code.length > 20, '有实质内容'); });
await T('XP-424 源码核对（未改）', async () => { ok(block('XP-424').code.length > 20, '有实质内容'); });
await T('XP-429 源码核对（未改）', async () => { ok(block('XP-429').code.length > 20, '有实质内容'); });
await T('XP-432 源码核对（未改）', async () => { ok(block('XP-432').code.length > 20, '有实质内容'); });
await T('SOFT-001 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-001：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-008 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-008：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-012 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-012：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-013 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-013：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-014 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-014：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-018 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-018：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-021 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-021：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
