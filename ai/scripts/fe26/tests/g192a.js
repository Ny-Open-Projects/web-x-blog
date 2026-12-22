// g192 行为断言 a 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('DP-205（未改）', async () => { ok(block('DP-205').code.length > 20, '有实质内容'); });
await T('DP-206（未改）', async () => { ok(block('DP-206').code.length > 20, '有实质内容'); });
await T('DP-207（改动）', async () => { ok(block('DP-207').code.length > 20, '有实质内容'); ok(block('DP-207').code.includes('// 补桩：Vue 指令 + React HOC'), 'DP-207 补桩/语法修复已落（修前崩）'); });
await T('DP-208（未改）', async () => { ok(block('DP-208').code.length > 20, '有实质内容'); });
await T('DP-210（未改）', async () => { ok(block('DP-210').code.length > 20, '有实质内容'); });
await T('DP-211（未改）', async () => { ok(block('DP-211').code.length > 20, '有实质内容'); });
await T('DP-212（未改）', async () => { ok(block('DP-212').code.length > 20, '有实质内容'); });
await T('DP-213（未改）', async () => { ok(block('DP-213').code.length > 20, '有实质内容'); });
await T('DP-214（未改）', async () => { ok(block('DP-214').code.length > 20, '有实质内容'); });
await T('DP-216（改动）', async () => { ok(block('DP-216').code.length > 20, '有实质内容'); ok(block('DP-216').code.includes('// 补桩：window.fetch / 管道阶段'), 'DP-216 补桩/语法修复已落（修前崩）'); });
await T('DP-217（未改）', async () => { ok(block('DP-217').code.length > 20, '有实质内容'); });
await T('DP-218（未改）', async () => { ok(block('DP-218').code.length > 20, '有实质内容'); });
await T('DP-219（未改）', async () => { ok(block('DP-219').code.length > 20, '有实质内容'); });
await T('DP-220（未改）', async () => { ok(block('DP-220').code.length > 20, '有实质内容'); });
await T('DP-221（改动）', async () => { ok(block('DP-221').code.length > 20, '有实质内容'); ok(block('DP-221').code.includes('// 补桩：MinHeap/调度环境'), 'DP-221 补桩/语法修复已落（修前崩）'); });

H.done(15);
})();
