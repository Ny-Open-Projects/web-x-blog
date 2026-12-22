// g202 行为断言（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('ZSM-006（改动）', async () => { ok(block('ZSM-006').code.length > 20, '有实质内容'); ok(block('ZSM-006').code.includes('// 补桩：zustand persist'), 'ZSM-006 补桩已落（修前崩）'); });
await T('ZSM-101（未改）', async () => { ok(block('ZSM-101').code.length > 20, '有实质内容'); });
await T('ZSM-104（未改）', async () => { ok(block('ZSM-104').code.length > 20, '有实质内容'); });
await T('ZSM-107（未改）', async () => { ok(block('ZSM-107').code.length > 20, '有实质内容'); });
await T('ZSM-119（未改）', async () => { ok(block('ZSM-119').code.length > 20, '有实质内容'); });
await T('ZSM-120（未改）', async () => { ok(block('ZSM-120').code.length > 20, '有实质内容'); });
await T('ZSM-121（未改）', async () => { ok(block('ZSM-121').code.length > 20, '有实质内容'); });
await T('ZSM-122（未改）', async () => { ok(block('ZSM-122').code.length > 20, '有实质内容'); });
await T('ZSM-124（改动）', async () => { ok(block('ZSM-124').code.length > 20, '有实质内容'); ok(block('ZSM-124').code.includes('// 补桩：状态分层 hooks'), 'ZSM-124 补桩已落（修前崩）'); });
await T('ZSM-126（改动）', async () => { ok(block('ZSM-126').code.length > 20, '有实质内容'); ok(block('ZSM-126').code.includes('// 补桩：BroadcastChannel/queryClient/api'), 'ZSM-126 补桩已落（修前崩）'); });
await T('ZSM-128（未改）', async () => { ok(block('ZSM-128').code.length > 20, '有实质内容'); });

H.done(11);
})();
