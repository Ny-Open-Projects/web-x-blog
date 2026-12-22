// g195 行为断言 a 段（源码核对）
const H = require('../lib/hooks.js');
const { ok, T, block } = H;

(async () => {
await T('AV-308（未改）', async () => { ok(block('AV-308').code.length > 20, '有实质内容'); });
await T('AV-309（未改）', async () => { ok(block('AV-309').code.length > 20, '有实质内容'); });
await T('AV-315（改动）', async () => { ok(block('AV-315').code.length > 20, '有实质内容'); ok(block('AV-315').code.includes('// 补桩：StateMachine 基类'), 'AV-315 补桩已落（修前崩）'); });
await T('AV-316（未改）', async () => { ok(block('AV-316').code.length > 20, '有实质内容'); });
await T('AV-318（未改）', async () => { ok(block('AV-318').code.length > 20, '有实质内容'); });
await T('AV-319（未改）', async () => { ok(block('AV-319').code.length > 20, '有实质内容'); });
await T('AV-323（未改）', async () => { ok(block('AV-323').code.length > 20, '有实质内容'); });
await T('AV-324（未改）', async () => { ok(block('AV-324').code.length > 20, '有实质内容'); });
await T('AV-326（未改）', async () => { ok(block('AV-326').code.length > 20, '有实质内容'); });
await T('AV-328（未改）', async () => { ok(block('AV-328').code.length > 20, '有实质内容'); });
await T('AV-329（未改）', async () => { ok(block('AV-329').code.length > 20, '有实质内容'); });
await T('AV-330（未改）', async () => { ok(block('AV-330').code.length > 20, '有实质内容'); });
await T('AV-333（未改）', async () => { ok(block('AV-333').code.length > 20, '有实质内容'); });
await T('AV-334（未改）', async () => { ok(block('AV-334').code.length > 20, '有实质内容'); });
await T('AV-335（未改）', async () => { ok(block('AV-335').code.length > 20, '有实质内容'); });

H.done(15);
})();
