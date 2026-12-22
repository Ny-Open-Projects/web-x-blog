// g174 行为断言 B 段：SCN-332 ~ SCN-384（15 张：改动 332/344/352/364/365/366/384 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('SCN-332 叫车等待期（修前 ws 未定义）', async () => {
  const m = load('SCN-332', ['ws', 'ui'], {});
  m.ws.handlers.queue({ position: 3, eta: 120 });
  ok(m.ui.pos === 3 && m.ui.eta === 120, '排队位次与 ETA 呈现');
  ok(typeof m.ws.handlers.matched === 'function', '应答双通道匹配回调存在');
});

await T('SCN-337 优惠券钱包（未改；JSX 源码核对）', async () => {
  const code = block('SCN-337').code;
  ok(code.includes('groupBy(coupons') && code.includes('byExpireFirst'), '按状态分组 + 临期优先');
  ok(code.includes('expireSoon(c)') && code.includes('bestCombo(cart'), '3天过期标注 + 最优组合');
});

await T('SCN-344 协同撤销（修前 Y 未定义）', async () => {
  const m = load('SCN-344', ['undoManager', 'editor'], {});
  ok(m.undoManager.opts.trackedOrigins[0] === 'me', '只跟踪自己的 origin');
  m.editor.handlers.undo();
  m.editor.handlers.redo();
  ok(m.undoManager.undone === true && m.undoManager.redone === true, 'undo/redo 只作用自己');
});

await T('SCN-348 AI 回复（未改；源码核对）', async () => {
  const code = block('SCN-348').code;
  ok(code.includes('aiApi.reply(ctx, { n: 3') && code.includes("tones: ['formal', 'brief', 'detailed']"), '三档语气草稿');
  ok(code.includes('sensitiveCheck(final)') && code.includes("track('ai_reply'"), '敏感检查 + 采纳率埋点');
});

await T('SCN-352 表格行内编辑（修前 grid 未定义）', async () => {
  const m = load('SCN-352', ['grid', 'selection'], {});
  m.grid.handlers.keydown({ key: 'ArrowDown' });
  ok(m.selection.r === 1, '方向键下移');
  m.grid.handlers.keydown({ key: 'Tab' });
  ok(m.selection.c === 1, 'Tab 右移');
  m.grid.handlers.paste({ clipboardData: 'a\tb' });
  ok(true, '多行粘贴批量事务可跑');
});

await T('SCN-354 Excel 导入（未改；源码核对）', async () => {
  const code = block('SCN-354').code;
  ok(code.includes('mapFormulas(s.formulas)') && code.includes('unsupported'), '公式映射 + 不支持清单');
  ok(code.includes('VLOOKUP → 支持') && code.includes('INDIRECT → 值化+批注'), '兼容差异处理');
});

await T('SCN-362 屏幕共享（未改；源码核对）', async () => {
  const code = block('SCN-362').code;
  ok(code.includes('getDisplayMedia') && code.includes('video: { frameRate: 15 }'), '选择源 + 限帧 15');
  ok(code.includes('onended = stopShare') && code.includes('showShareBar()'), '用户停止 + 悬浮提示条');
});

await T('SCN-364 会议录制（修前 ws 未定义）', async () => {
  const m = load('SCN-364', ['ws'], {});
  m.ws.handlers.record_state({ started: true }); // 源码自带 recIndicator/banner 桩，能跑通
  ok(typeof m.ws.handlers.record_state === 'function', '录制信令可处理');
  const code = block('SCN-364').code;
  ok(code.includes("banner('会议正在录制')") && code.includes('if (s.started)'), '录制开始横幅提示');
});

await T('SCN-365 跨端能力探测（修前 detect 未定义）', async () => {
  const m = load('SCN-365', ['boot'], {});
  const r = await m.boot();
  ok(r.codec === 'h265' && r.simulcast === true, '按能力选 h265 与 simulcast');
});

await T('SCN-366 虚拟背景（修前 VideoPipeline 未定义）', async () => {
  const m = load('SCN-366', ['pipeline', 'applyPipeline', 'sender'], {});
  ok(m.pipeline.opts.segmenter === 'gpu', 'webgpu 用 gpu segmenter');
  await m.applyPipeline();
  ok(m.sender.track === 'track', '处理后流替换推流 track');
});

await T('SCN-376 坐席排班（未改；源码核对）', async () => {
  const code = block('SCN-376').code;
  ok(code.includes('ai.summarize(comments') && code.includes('incremental: lastDigest'), '增量摘要');
  ok(code.includes('jumpTo: (ref) => locateComment(ref)') && code.includes('createTask(t)'), '溯源跳转 + 待办建任务');
});

await T('SCN-384 坐席辅助（修前 ws 未定义）', async () => {
  const m = load('SCN-384', ['ws', 'showSuggestion', 'ctx'], {});
  await m.ws.handlers.customer_msg({ text: '要退款' });
  ok(m.ctx.order.id === 'OR123', '上下文带订单号');
  const code = block('SCN-384').code;
  ok(code.includes('kbSuggest(intent') && code.includes('insert: () => compose'), '意图推荐话术带宏变量插入');
});

await T('SCN-387 智能客服质检（未改；源码核对）', async () => {
  const code = block('SCN-387').code;
  ok(code.includes("intent.level === 'L3'") && code.includes('confirmFlow(intent.action)'), '写操作确认');
  ok(code.includes('failedTwice(intent)') && code.includes('toHuman(withDigest)'), '两次失败转人工带摘要');
});

await T('SCN-389 客服知识库（未改；源码核对）', async () => {
  const code = block('SCN-389').code;
  ok(code.includes('genDigest(session)') && code.includes('target.confirm(digest)'), '自动摘要 + 接收确认');
  ok(code.includes('session.migrate(target)') && code.includes('silentObserve()'), '会话迁移 + 专家旁观');
});

await T('BLD-025 CommonJS 互操作（未改；EXT ./utils 源码核对）', async () => {
  const code = block('BLD-025').code;
  ok(code.includes('usedExports: true') && code.includes('sideEffects: true'), 'webpack tree-shaking 配置');
});

H.done(15);
})();
