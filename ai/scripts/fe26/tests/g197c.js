// g197 行为断言 c 段（源码/文本核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g197.packet.md', 'utf8');

(async () => {
await T('SOFT-022 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-022：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-024 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-024：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-026 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-026：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-027 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-027：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-029 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-029：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-030 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-030：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-032 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-032：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-033 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-033：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-037 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-037：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-038 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-038：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-041 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-041：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-043 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-043：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-049 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-049：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-051 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-051：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });
await T('SOFT-053 软技能卡文本核对（未改）', async () => { const m = packet.match(/## SOFT-053：([\s\S]*?)(?=\n## |$)/); ok(!!m && m[1].includes('答') && m[1].includes('```'), '题面+答案+清单围栏齐全'); });

H.done(15);
})();
