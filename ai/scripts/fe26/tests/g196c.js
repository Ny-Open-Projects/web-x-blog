// g196 行为断言 c 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('XP-247（未改）', async () => { ok(block('XP-247').code.length > 20, '有实质内容'); });
await T('XP-249（未改）', async () => { ok(block('XP-249').code.length > 20, '有实质内容'); });
await T('XP-251（未改）', async () => { ok(block('XP-251').code.length > 20, '有实质内容'); });
await T('XP-264（未改）', async () => { ok(block('XP-264').code.length > 20, '有实质内容'); });
await T('XP-265（改动）', async () => { ok(block('XP-265').code.length > 20, '有实质内容'); ok(block('XP-265').code.includes('// 修前 `data: {...}` 空展开'), 'XP-265 补桩/语法修复已落（修前崩）'); });
await T('XP-271（未改）', async () => { ok(block('XP-271').code.length > 20, '有实质内容'); });
await T('XP-277（未改）', async () => { ok(block('XP-277').code.length > 20, '有实质内容'); });
await T('XP-282（未改）', async () => { ok(block('XP-282').code.length > 20, '有实质内容'); });
await T('XP-298（未改）', async () => { ok(block('XP-298').code.length > 20, '有实质内容'); });
await T('XP-322（未改）', async () => { ok(block('XP-322').code.length > 20, '有实质内容'); });
await T('XP-342（改动）', async () => { ok(block('XP-342').code.length > 20, '有实质内容'); ok(block('XP-342').code.includes('// 补桩：React 错误边界'), 'XP-342 补桩/语法修复已落（修前崩）'); });
await T('XP-367（未改）', async () => { ok(block('XP-367').code.length > 20, '有实质内容'); });
await T('XP-383（未改）', async () => { ok(block('XP-383').code.length > 20, '有实质内容'); });
await T('XP-385（未改）', async () => { ok(block('XP-385').code.length > 20, '有实质内容'); });

H.done(14);
})();
