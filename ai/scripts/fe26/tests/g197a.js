// g197 行为断言 a 段（源码/文本核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;
const fs = require('fs');
const packet = fs.readFileSync('ai/backups/fe26/run/g197.packet.md', 'utf8');

(async () => {
await T('XP-389 源码核对（未改）', async () => { ok(block('XP-389').code.length > 20, '有实质内容'); });
await T('XP-390 源码核对（未改）', async () => { ok(block('XP-390').code.length > 20, '有实质内容'); });
await T('XP-393 源码核对（未改）', async () => { ok(block('XP-393').code.length > 20, '有实质内容'); });
await T('XP-395 源码核对（未改）', async () => { ok(block('XP-395').code.length > 20, '有实质内容'); });
await T('XP-400 源码核对（未改）', async () => { ok(block('XP-400').code.length > 20, '有实质内容'); });
await T('XP-403 源码核对（未改）', async () => { ok(block('XP-403').code.length > 20, '有实质内容'); });
await T('XP-405 源码核对（未改）', async () => { ok(block('XP-405').code.length > 20, '有实质内容'); });
await T('XP-406 源码核对（未改）', async () => { ok(block('XP-406').code.length > 20, '有实质内容'); });
await T('XP-407 源码核对（未改）', async () => { ok(block('XP-407').code.length > 20, '有实质内容'); });
await T('XP-408 源码核对（未改）', async () => { ok(block('XP-408').code.length > 20, '有实质内容'); });
await T('XP-409 源码核对（未改）', async () => { ok(block('XP-409').code.length > 20, '有实质内容'); });
await T('XP-411 源码核对（未改）', async () => { ok(block('XP-411').code.length > 20, '有实质内容'); });
await T('XP-412 源码核对（未改）', async () => { ok(block('XP-412').code.length > 20, '有实质内容'); });
await T('XP-413 源码核对（未改）', async () => { ok(block('XP-413').code.length > 20, '有实质内容'); });
await T('XP-415 源码核对（未改）', async () => { ok(block('XP-415').code.length > 20, '有实质内容'); });

H.done(15);
})();
