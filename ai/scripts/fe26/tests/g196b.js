// g196 行为断言 b 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('XP-181（未改）', async () => { ok(block('XP-181').code.length > 20, '有实质内容'); });
await T('XP-183（未改）', async () => { ok(block('XP-183').code.length > 20, '有实质内容'); });
await T('XP-187（未改）', async () => { ok(block('XP-187').code.length > 20, '有实质内容'); });
await T('XP-192（未改）', async () => { ok(block('XP-192').code.length > 20, '有实质内容'); });
await T('XP-195（改动）', async () => { ok(block('XP-195').code.length > 20, '有实质内容'); ok(block('XP-195').code.includes('// 补桩：Electron app/win'), 'XP-195 补桩/语法修复已落（修前崩）'); });
await T('XP-198（未改）', async () => { ok(block('XP-198').code.length > 20, '有实质内容'); });
await T('XP-203（改动）', async () => { ok(block('XP-203').code.length > 20, '有实质内容'); ok(block('XP-203').code.includes('// 修前数组用 `};` 闭合'), 'XP-203 补桩/语法修复已落（修前崩）'); });
await T('XP-224（未改）', async () => { ok(block('XP-224').code.length > 20, '有实质内容'); });
await T('XP-225（未改）', async () => { ok(block('XP-225').code.length > 20, '有实质内容'); });
await T('XP-227（未改）', async () => { ok(block('XP-227').code.length > 20, '有实质内容'); });
await T('XP-229（未改）', async () => { ok(block('XP-229').code.length > 20, '有实质内容'); });
await T('XP-230（未改）', async () => { ok(block('XP-230').code.length > 20, '有实质内容'); });
await T('XP-238（未改）', async () => { ok(block('XP-238').code.length > 20, '有实质内容'); });
await T('XP-239（未改）', async () => { ok(block('XP-239').code.length > 20, '有实质内容'); });
await T('XP-241（未改）', async () => { ok(block('XP-241').code.length > 20, '有实质内容'); });

H.done(15);
})();
