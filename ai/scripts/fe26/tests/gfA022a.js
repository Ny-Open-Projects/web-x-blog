const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-330', 'AIC-331', 'AIC-332', 'AIC-333', 'AIC-334', 'AIC-335', 'AIC-336', 'AIC-337',
  'AIC-338', 'AIC-339', 'AIC-340', 'AIC-341', 'AIC-342', 'AIC-343', 'AIC-344', 'AIC-345',
  'AIC-346', 'AIC-347', 'AIC-348', 'AIC-349', 'AIC-350', 'AIC-351', 'AIC-352', 'AIC-353',
  'AIC-354', 'AIC-355', 'AIC-356', 'AIC-357', 'AIC-358', 'AIC-359', 'AIC-360', 'AIC-361',
  'AIC-362', 'AIC-363', 'AIC-364', 'AIC-365', 'AIC-366', 'AIC-367', 'AIC-368', 'AIC-369',
  'AIC-370', 'AIC-371', 'AIC-372', 'AIC-373', 'AIC-374',
];

(async () => {
  await T('fA022 全量：44 块清除残留尾行 r，45 块全部可加载', async () => {
    for (const id of IDS) {
      const code = block(id).code;
      ok(!/\nr[ \t]*\n?$/.test(code), `${id} 仍残留独立尾行 r`);
      let err = '';
      try { load(id); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
  });

  await T('AIC-362 选型提示词包为模板字符串且原文完整', async () => {
    const { prompt } = load('AIC-362', ['prompt']);
    ok(prompt.includes('Zustand/Jotan/Valtio/Redux') && prompt.includes('禁止「社区活跃」')
      && prompt.includes('列出反方观点'), 'AIC-362 选型约束/数据要求/反方观点保留');
  });

  await T('AIC-357 契约测试示意可注入依赖执行', async () => {
    const { parseInputContractTest } = load('AIC-357', ['parseInputContractTest']);
    let name = '';
    let asserted = null;
    parseInputContractTest({
      it: (n, fn) => { name = n; fn(); },
      expect: (v) => ({ toBeNull: () => { asserted = v; } }),
      parseInput: (x) => (x === 'bad' ? null : x),
    });
    ok(name.includes('parseInput 契约') && asserted === null, 'AIC-357 契约测试执行且非法输入返回 null');
    const c = block('AIC-357').code;
    ok(c.includes('toBeNull()') && c.includes('重构若改为 throw 即红'), 'AIC-357 契约断言语义保留');
  });

  await T('AIC-330/331 文档同步与 PR 拆分逻辑正确', async () => {
    const { docSync } = load('AIC-330', ['docSync'], {
      findStaleDocs: async () => [{ kind: 'comment' }, { kind: 'adr' }, { kind: 'api-doc' }],
      genDocPatch: async (fix) => ({ patched: fix.length }),
    });
    const r = await docSync({ diff: '' });
    ok(r.autoPR.patched === 2 && r.draft.length === 1 && r.draft[0].kind === 'adr',
      'AIC-330 注释/API 文档自动修复，ADR 留人工草稿');

    const { suggestSplit } = load('AIC-331', ['suggestSplit'], {
      depsGraph: {},
      topoGroups: () => [['a.ts'], ['b.ts']],
      slicePatch: (diff, g) => `patch:${g.join('+')}`,
      perGroupCriteria: (g) => [`criteria:${g.join('+')}`],
    });
    const okSplit = await suggestSplit({ files: ['a.ts', 'b.ts'], diff: '' });
    ok(Array.isArray(okSplit) && okSplit.length === 2 && okSplit[0].patch === 'patch:a.ts'
      && okSplit[1].acceptance[0] === 'criteria:b.ts', 'AIC-331 按依赖分组切片并给出各组验收标准');
    const { suggestSplit: ss2 } = load('AIC-331', ['suggestSplit'], { depsGraph: {}, topoGroups: () => [['a.ts']] });
    ok((await ss2({ files: ['a.ts'], diff: '' })) === 'ok', 'AIC-331 单组无需拆分');
  });

  await T('AIC-345/346/374 缺陷猎手/双通道/评审分歧逻辑正确', async () => {
    let i = 0;
    const { hunt } = load('AIC-345', ['hunt'], {
      scanByPatterns: async () => Array.from({ length: 35 }, (_, k) => ({ id: k })),
      genReproTest: async (c) => ({ fails: ++i % 2 === 1 }),
    });
    const hr = await hunt([{ pattern: 'x' }]);
    ok(hr.weeklyReport === 15 && hr.issues.length === 10, 'AIC-345 仅复现成功的候选进入 issues 且限 10 条');

    let advantage = 0.25;
    const { dualChannel } = load('AIC-346', ['dualChannel'], {
      gen: async (spec, opts) => ({ mode: opts.mode }),
      compare: async (safe, bold) => ({ boldAdvantage: advantage, safe: safe.mode, bold: bold.mode }),
    });
    const pickBold = await dualChannel({ spec: 1 });
    ok(pickBold.pick === 'bold' && pickBold.cmp.boldAdvantage === 0.25, 'AIC-346 优势≥0.2 选 bold');
    advantage = 0.1;
    const pickSafe = await dualChannel({ spec: 1 });
    ok(pickSafe.pick === 'safe', 'AIC-346 优势不足选保守方案');

    const { reviewDisagree } = load('AIC-374', ['reviewDisagree'], {
      intersect: () => ['common'],
      symmetricDiff: () => ['d1', 'd2'],
      judge: async (only) => ({ uncertain: [only[0]], clear: [only[1]] }),
    });
    const dr = await reviewDisagree(['a'], ['b']);
    ok(dr.consensus[0] === 'common' && dr.humanFocus[0] === 'd1' && dr.resolved[0] === 'd2',
      'AIC-374 共识/存疑转人工/已裁决分流正确');
  });

  await T('AIC-336/369 影响面分析与 IDB 迁移逻辑正确', async () => {
    const { apiImpact } = load('AIC-336', ['apiImpact'], {
      allCallers: async () => [{ id: 'c1' }, { id: 'c2' }],
      intent: async (c) => ({ id: c.id, dependentOnOldBehavior: c.id === 'c2' }),
      needsTypeChange: (c) => c.id === 'c1',
      plan: (callers, semantic) => `${callers.length}:${semantic.length}`,
    });
    const ir = await apiImpact('fn');
    ok(ir.compileBreak.length === 1 && ir.silentChange.length === 1 && ir.migrate === '2:2',
      'AIC-336 区分编译破坏与语义静默变更');

    const upCalls = [];
    const { migrateIDB } = load('AIC-369', ['migrateIDB'], {
      migrations: [
        { up: async () => { upCalls.push(1); } },
        { up: async () => { upCalls.push(2); throw new Error('corrupt'); } },
        { up: async () => { upCalls.push(3); } },
      ],
      fallback: (step, e) => ({ degraded: true, error: e.message }),
    });
    const mr = await migrateIDB({}, 0);
    ok(mr.degraded === true && mr.error === 'corrupt' && upCalls.join(',') === '1,2',
      'AIC-369 迁移失败进入降级回退并保留损失边界');
  });

  await T('AIC-372 评审人路由：静态 owner 优先、去重并限 3 人', async () => {
    const { routeReviewers } = load('AIC-372', ['routeReviewers'], {
      codeowners: () => ['alice', 'carol'],
      aiSuggest: async () => ['bob', 'alice'],
      activeExperts: () => [],
      currentReviewLoad: () => ({}),
      prTransferStats: () => ({}),
      dedupe: (arrs) => [...new Set(arrs.flat())],
    });
    const r = await routeReviewers({ files: ['a.ts'], diff: '' });
    ok(r.length === 3 && r.join(',') === 'alice,carol,bob', 'AIC-372 静态 owner 在前且去重');
  });

  H.done(7);
})();
