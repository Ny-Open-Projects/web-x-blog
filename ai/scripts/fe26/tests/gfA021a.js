const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-284', 'AIC-285', 'AIC-286', 'AIC-287', 'AIC-288', 'AIC-289', 'AIC-290', 'AIC-291',
  'AIC-292', 'AIC-293', 'AIC-294', 'AIC-295', 'AIC-296', 'AIC-297', 'AIC-298', 'AIC-299',
  'AIC-301', 'AIC-302', 'AIC-303', 'AIC-304', 'AIC-305', 'AIC-306', 'AIC-307', 'AIC-308',
  'AIC-309', 'AIC-310', 'AIC-311', 'AIC-312', 'AIC-313', 'AIC-314', 'AIC-315', 'AIC-316',
  'AIC-317', 'AIC-318', 'AIC-319', 'AIC-320', 'AIC-321', 'AIC-322', 'AIC-323', 'AIC-325',
  'AIC-326', 'AIC-327', 'AIC-328', 'AIC-329',
];

(async () => {
  await T('fA021 全量：44 块去除残留尾行 r 且均可加载', async () => {
    const COMMENT_ONLY = new Set(['AIC-292', 'AIC-309']);
    for (const id of IDS) {
      const code = block(id).code;
      ok(!/\nr[ \t]*\n?$/.test(code), `${id} 仍残留独立尾行 r`);
      if (COMMENT_ONLY.has(id)) {
        ok(code.split('\n').filter(l => l.trim()).every(l => l.startsWith('//')), `${id} 应为纯 JS 注释块`);
        continue;
      }
      let err = '';
      try { load(id); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
  });

  await T('AIC-292/309 制度与汇报说明块保留原文', async () => {
    const c292 = block('AIC-292').code;
    ok(c292.includes('ai-tool-policy.yaml') && c292.includes("forbidden: { cloud-on: ['L4-*'] }")
      && c292.includes("incidentFlow: 'ai-incident.md'"), 'AIC-292 工具策略 YAML 内容保留');
    const c309 = block('AIC-309').code;
    ok(c309.includes('汇报模板') && c309.includes('剔除 docs-only PR') && c309.includes('负面披露'),
      'AIC-309 汇报口径三要素保留');
  });

  await T('AIC-316 特征测试示意可注入依赖执行', async () => {
    const { legacyBehaviorCharacterization } = load('AIC-316', ['legacyBehaviorCharacterization']);
    let seen = '';
    let asserted = null;
    legacyBehaviorCharacterization({
      it: (name, fn) => { seen = name; fn(); },
      expect: (v) => ({ toBe: (e) => { asserted = [v, e]; } }),
      legacyCalc: (x) => (x < 0.01 ? 0 : x),
    });
    ok(seen.includes('遗留规则') && asserted && asserted[0] === 0 && asserted[1] === 0,
      'AIC-316 特征测试执行并锁定 0.005 → 0 的历史怪癖');
  });

  await T('AIC-319 提示词库引用已定义版本常量', async () => {
    const { promptLibrary, v3 } = load('AIC-319', ['promptLibrary', 'v3']);
    ok(typeof v3 === 'string' && v3.includes('SSR') && promptLibrary.entry.prompt === v3,
      'AIC-319 v3 版本提示词已定义且被条目引用');
    ok(promptLibrary.entry.metrics.passRate === 0.86 && promptLibrary.entry.metrics.n === 21,
      'AIC-319 效果数据保留');
  });

  await T('AIC-289/295/305 成本与质量决策逻辑正确', async () => {
    const { tco3y } = load('AIC-289', ['tco3y']);
    const tco = tco3y({ perDev: 100 }, { gpu: 100000, ops: 1000, power: 500 }, 10);
    ok(tco.cloudCost === 36000 && tco.localCost === 154000 && tco.breakEvenDevs === 43,
      `AIC-289 三年 TCO 与盈亏平衡人数正确（${JSON.stringify(tco)}）`);

    let nextRate = 0.75;
    const { upgradeGate } = load('AIC-295', ['upgradeGate'], {
      currentVersion: 'v1',
      runBench: async (v) => ({ passRate: v === 'v1' ? 0.8 : nextRate }),
    });
    const bad = await upgradeGate('v2');
    ok(Math.abs(bad.drift + 0.05) < 1e-9 && bad.ok === false && bad.action === 'hold-and-investigate',
      'AIC-295 版本下降超过 3% 暂缓升级');
    nextRate = 0.78;
    const good = await upgradeGate('v2');
    ok(Math.abs(good.drift + 0.02) < 1e-9 && good.ok === true && good.action === 'rollout-canary',
      'AIC-295 降幅在 3% 内允许灰度');

    const { healthGate } = load('AIC-305', ['healthGate']);
    const red = healthGate({ cycleDelta: -0.2 }, { bugEscape: 130, bugEscapeBaseline: 100 });
    ok(red.verdict === 'red-freeze', 'AIC-305 缺陷逃逸上升超 20% 红线冻结');
    const green = healthGate({ cycleDelta: -0.1 }, { bugEscape: 105, bugEscapeBaseline: 100 });
    ok(green.verdict === 'green', 'AIC-305 质量达标且周期改善判绿');
    const yellow = healthGate({ cycleDelta: 0.1 }, { bugEscape: 105, bugEscapeBaseline: 100 });
    ok(yellow.verdict === 'yellow', 'AIC-305 质量达标但周期未改善判黄');
  });

  await T('AIC-326/329 设计稿转码与 XSS 修复流程正确', async () => {
    let usedToken = false;
    const { designToCode } = load('AIC-326', ['designToCode'], {
      toStructuredSpec: async () => ({ colors: usedToken ? ['color.text.primary'] : ['#fff'] }),
      isToken: (c) => c.startsWith('color.'),
      generate: (spec, opts) => ({ status: 'generated', opts }),
      designSystem: { Button: {} },
    });
    const bad = await designToCode({});
    ok(bad.status === 'review-needed' && bad.violations[0] === '#fff', 'AIC-326 设计稿硬编码色值需先评审');
    usedToken = true;
    const good = await designToCode({});
    ok(good.status === 'generated' && good.opts.style === 'tokens-only', 'AIC-326 全 token 时生成代码');

    let blocked = true;
    const { fixXSS } = load('AIC-329', ['fixXSS'], {
      genPoC: async () => 'poc',
      aiFix: async () => ({ patch: 'diff' }),
      runPoC: async () => ({ blocked }),
      pr: (fix, opts) => ({ opened: true, opts }),
      reject: (fix) => ({ rejected: true }),
    });
    const opened = await fixXSS({});
    ok(opened.opened === true && opened.opts.reviewers.includes('sec-team'), 'AIC-329 PoC 打不穿时提交安全评审');
    blocked = false;
    const rej = await fixXSS({});
    ok(rej.rejected === true, 'AIC-329 修复后仍可打穿则拒绝提交');
  });

  await T('AIC-314 任务调度：冲突分桶并行 + 迁移任务串行队列', async () => {
    const tasks = [
      { id: 't1', touchesMigration: true },
      { id: 't2', touchesMigration: false },
      { id: 't3', touchesMigration: false },
    ];
    const { schedule } = load('AIC-314', ['schedule'], {
      packByFileConflict: () => [[tasks[0], tasks[1]], [tasks[2]]],
    });
    const groups = schedule(tasks);
    ok(groups.length === 2 && groups[0].mode === 'worktree-parallel' && groups[1].mode === 'direct',
      'AIC-314 单任务桶直接执行、多任务桶 worktree 并行');
    ok(groups[0].serialQueue.join(',') === 't1', 'AIC-314 迁移类任务进入串行队列');
  });

  H.done(7);
})();
