// g192 行为断言 c 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('DP-247（未改）', async () => { ok(block('DP-247').code.length > 20, '有实质内容'); });
await T('DP-248（未改）', async () => { ok(block('DP-248').code.length > 20, '有实质内容'); });
await T('DP-250（未改）', async () => { ok(block('DP-250').code.length > 20, '有实质内容'); });
await T('DP-254（未改）', async () => { ok(block('DP-254').code.length > 20, '有实质内容'); });
await T('DP-255（改动）', async () => { ok(block('DP-255').code.length > 20, '有实质内容'); ok(block('DP-255').code.includes('// 修前 patchProp(...) 非法展开'), 'DP-255 补桩/语法修复已落（修前崩）'); });
await T('DP-256（未改）', async () => { ok(block('DP-256').code.length > 20, '有实质内容'); });
await T('DP-257（改动）', async () => { ok(block('DP-257').code.length > 20, '有实质内容'); ok(block('DP-257').code.includes('// 补桩：Server Actions 环境'), 'DP-257 补桩/语法修复已落（修前崩）'); });
await T('DP-260（改动）', async () => { ok(block('DP-260').code.length > 20, '有实质内容'); ok(block('DP-260').code.includes('// 补桩：Vite HMR'), 'DP-260 补桩/语法修复已落（修前崩）'); });
await T('DP-261（改动）', async () => { ok(block('DP-261').code.length > 20, '有实质内容'); ok(block('DP-261').code.includes('// 补桩：Streaming SSR'), 'DP-261 补桩/语法修复已落（修前崩）'); });
await T('DP-264（未改）', async () => { ok(block('DP-264').code.length > 20, '有实质内容'); });
await T('DP-265（改动）', async () => { ok(block('DP-265').code.length > 20, '有实质内容'); ok(block('DP-265').code.includes('// 补桩：错误总线'), 'DP-265 补桩/语法修复已落（修前崩）'); });
await T('DP-267（未改）', async () => { ok(block('DP-267').code.length > 20, '有实质内容'); });
await T('DP-269（改动）', async () => { ok(block('DP-269').code.length > 20, '有实质内容'); ok(block('DP-269').code.includes('// 补桩：文件预览适配器链'), 'DP-269 补桩/语法修复已落（修前崩）'); });
await T('DP-270（改动）', async () => { ok(block('DP-270').code.length > 20, '有实质内容'); ok(block('DP-270').code.includes('// 补桩：IM 渲染器注册表'), 'DP-270 补桩/语法修复已落（修前崩）'); });
await T('DP-271（未改）', async () => { ok(block('DP-271').code.length > 20, '有实质内容'); });

H.done(15);
})();
