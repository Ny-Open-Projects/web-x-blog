const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;

const IDS = [
  'AIC-375', 'AIC-376', 'AIC-377', 'AIC-378', 'AIC-379', 'AIC-380', 'AIC-381', 'AIC-382',
  'AIC-383', 'AIC-385', 'AIC-386', 'AIC-387', 'AIC-389', 'AIC-390', 'AIC-391', 'AIC-392',
  'AIC-393', 'AIC-394', 'AIC-395', 'AIC-396', 'AIC-397', 'AIC-398', 'AIC-399', 'AIC-400',
  'AIC-401', 'AIC-404', 'AIC-412', 'AIC-420', 'AIC-422', 'AIC-427', 'AIC-429', 'AIC-430',
  'AIC-431', 'AIC-432', 'AIC-435', 'AIC-437', 'AIC-439', 'AIC-441', 'AIC-442', 'AIC-443',
  'AIC-446', 'AIC-449', 'AIC-452', 'AIC-455', 'AIC-478',
];

(async () => {
  await T('fA023 全量：24 块清除残留尾行 r，45 块全部可加载', async () => {
    for (const id of IDS) {
      const code = block(id).code;
      ok(!/\nr[ \t]*\n?$/.test(code), `${id} 仍残留独立尾行 r`);
      let err = '';
      try { load(id); } catch (e) { err = String((e && e.message) || e); }
      ok(err === '', `${id} 加载失败：${err}`);
    }
  });

  await T('AIC-378 多视角评审面板：注入 review 后可生成三角色结果', async () => {
    const { buildPanel } = load('AIC-378', ['buildPanel']);
    const calls = [];
    const panel = buildPanel({ diff: 'd', review: (role, diff) => { calls.push(role); return `${role}:${diff}`; } });
    ok(panel.roles.join('|') === 'security:d|perf:d|maintainability:d' && calls.length === 3,
      'AIC-378 三视角独立评审结果按角色返回');
    ok(panel.summary.includes('人工汇总') && panel.when.includes('重大架构决策'),
      'AIC-378 汇总说明与适用场景保留');
  });

  await T('AIC-401 glob 引擎：** 跨段、* 不跨段、? 单字符、{a,b} 展开', async () => {
    const { matchGlob, compileGlob } = load('AIC-401', ['matchGlob', 'compileGlob']);
    ok(matchGlob('src/**/*.ts', 'src/a/b/c.ts') === true, 'AIC-401 ** 跨段匹配');
    ok(matchGlob('src/*.ts', 'src/a/b.ts') === false, 'AIC-401 * 不跨段');
    ok(matchGlob('src/*.ts', 'src/a.ts') === true, 'AIC-401 * 单段匹配');
    ok(matchGlob('src/?.tsx', 'src/a.tsx') === true && matchGlob('src/?.tsx', 'src/ab.tsx') === false,
      'AIC-401 ? 恰好匹配单字符');
    const ex = compileGlob('src/{a,b}/*.ts');
    ok(Array.isArray(ex) && ex.length === 2 && ex.every(r => r instanceof RegExp), 'AIC-401 {a,b} 展开为平铺正则数组');
    ok(matchGlob('src/{a,b}/*.ts', 'src/b/x.ts') === true && matchGlob('src/{a,b}/*.ts', 'src/c/x.ts') === false,
      'AIC-401 {a,b} 展开匹配');
    ok(matchGlob('src/[a].ts', 'src/[a].ts') === true && matchGlob('src/[a].ts', 'src/a.ts') === false,
      'AIC-401 正则元字符正确转义');
    const c = block('AIC-401').code;
    ok(!c.includes('// false（? 单字符）') && c.includes('// true（? 单字符）'), 'AIC-401 修正 ? 示例注释');
  });

  await T('AIC-437 热点文件：占比 >40% 正确标记 hot', async () => {
    const { hotspots } = load('AIC-437', ['hotspots']);
    const r = hotspots([
      { files: ['a.ts', 'b.ts'] }, { files: ['a.ts'] }, { files: ['a.ts', 'c.ts'] },
    ]);
    ok(r[0].file === 'a.ts' && r[0].n === 3 && r[0].share === 0.6 && r[0].hot === true,
      `AIC-437 a.ts 占比 60% 应标 hot（实际 ${JSON.stringify(r[0])}）`);
    ok(r[1].hot === false && r[2].hot === false, 'AIC-437 低占比文件不标 hot');
    const c = block('AIC-437').code;
    ok(!c.includes('acc / total <= 0.4') && c.includes('n / total > 0.4'), 'AIC-437 修复 hot 判定方向与累计口径');
  });

  await T('AIC-443 迁移期双规范：最长 pattern 优先且 glob 跨段正确', async () => {
    const { pickRules, globMatch } = load('AIC-443', ['pickRules', 'globMatch']);
    ok(globMatch('src/**/*.ts', 'src/a/b/c.ts') === true, 'AIC-443 globMatch 支持 ** 跨段');
    const map = { 'src/migrated/**': 'v2', 'src/**': 'v1' };
    const r1 = pickRules('src/migrated/a.ts', map);
    ok(r1.version === 'v2' && r1.pattern === 'src/migrated/**', 'AIC-443 更具体 pattern 胜出');
    const r2 = pickRules('src/other/a.ts', map);
    ok(r2.version === 'v1' && r2.pattern === 'src/**', 'AIC-443 兜底最短命中');
    ok(pickRules('docs/a.md', map).pattern === 'default', 'AIC-443 无命中返回 default');
  });

  await T('AIC-446 知识条目检索：评分与注释一致', async () => {
    const { searchKB } = load('AIC-446', ['searchKB']);
    const r = searchKB([
      { id: 'k1', tags: ['ssr', 'cache'], refs: 5 },
      { id: 'k2', tags: ['ssr'], refs: 0 },
    ], '如何处理 ssr cache 一致性');
    ok(r[0].id === 'k1' && r[0].score === 2.2 && r[1].id === 'k2' && r[1].score === 1,
      `AIC-446 交集计分 + refs 封顶加成（实际 ${JSON.stringify(r)}）`);
    ok(block('AIC-446').code.includes('k1 2.2 > k2 1.0'), 'AIC-446 修正示例注释为实际分数 2.2');
  });

  await T('既有 OK 笔试题行为回归（解析/指标/预算/锚点/门禁）', async () => {
    const { findByTask } = load('AIC-412', ['findByTask']);
    const ft = findByTask([
      { sha: 'abc', message: 'feat: x\n\nCo-authored-by: cursor-agent <a@x>\nAi-Task-Id: T-1' },
      { sha: 'def', message: 'fix: y' },
    ], 'T-1');
    ok(ft.length === 1 && ft[0].sha === 'abc' && ft[0].model === 'cursor-agent', 'AIC-412 trailer 解析与归因');

    const { evalRetrieval } = load('AIC-420', ['evalRetrieval']);
    const er = evalRetrieval(['a.ts', 'b.ts', 'c.ts'], ['a.ts', 'd.ts']);
    ok(er.recall === 0.333 && er.precision === 0.5 && er.f1 === 0.4 && er.missed.join(',') === 'b.ts,c.ts',
      'AIC-420 召回/精确率/F1 正确');

    const { testGuard } = load('AIC-427', ['testGuard']);
    const tg = testGuard("it('a', () => { expect(x).toBe(1); expect(y).toBe(2); });",
      "it.skip('a', () => { expect(x).toBe(1); });");
    ok(tg.weakened === true && tg.details.length === 2, 'AIC-427 断言减少与新增 skip 均被识别');

    const { detectLoop } = load('AIC-430', ['detectLoop']);
    const dl = detectLoop([
      { action: 'read', target: 'a.ts' }, { action: 'read', target: 'b.ts' },
      { action: 'retry', target: 'test' }, { action: 'retry', target: 'test' },
      { action: 'retry', target: 'test' },
    ]);
    ok(dl && dl.start === 2 && dl.loop[0] === 'retry', 'AIC-430 三次重复动作识别为循环');

    const { checkTenant } = load('AIC-431', ['checkTenant']);
    const ct = checkTenant([
      'db.query("select * from orders where user_id=1")',
      'db.query("select * from orders where tenant_id=9")',
      'db.find("audit_log") // -- no-tenant',
    ]);
    ok(ct.length === 1 && ct[0].line === 1, 'AIC-431 缺 tenant_id 查询仅报第一条');

    const { perfBudget } = load('AIC-432', ['perfBudget']);
    const pb = perfBudget([
      { name: 'react', size: 45_000, firstLoad: true },
      { name: 'chart', size: 140_000, firstLoad: true },
      { name: 'admin', size: 200_000, firstLoad: false },
    ]);
    ok(pb.ok === false && pb.used === 185_000 && pb.overBy === 15_000
      && pb.suggest.join(',') === 'chart(140000),react(45000)', 'AIC-432 首屏预算超限与建议剔除 top3');

    const { sample } = load('AIC-435', ['sample']);
    const s1 = sample([1, 2, 3, 4, 5], 2, 42), s2 = sample([1, 2, 3, 4, 5], 2, 42);
    ok(s1.sampled.length === 2 && JSON.stringify(s1) === JSON.stringify(s2), 'AIC-435 确定性抽样可复现');

    const { buildReviewCtx } = load('AIC-441', ['buildReviewCtx']);
    const bc = buildReviewCtx(['a.ts'], { 'a.ts': ['b.ts', 'b.ts', 'c.ts'] }, f => `sig(${f})`);
    ok(bc.fullFiles.join(',') === 'a.ts' && bc.sigFiles.join(',') === 'sig(b.ts),sig(c.ts)',
      'AIC-441 diff 全文文件与依赖签名去重');

    const { scopeGuard } = load('AIC-442', ['scopeGuard']);
    const sg = scopeGuard(['src/a.ts'], ['src/a.ts', 'src/b.ts', 'pnpm-lock.yaml']);
    ok(sg.violations.join(',') === 'src/b.ts' && sg.allowedExtras.join(',') === 'pnpm-lock.yaml',
      'AIC-442 越界文件与允许的锁文件区分');

    const { relocate } = load('AIC-449', ['relocate']);
    const rl = relocate({ file: 'a.ts', line: 10, anchorText: 'expect(x)' },
      Array.from({ length: 20 }, (_, i) => (i === 14 ? 'expect(x).toBe(1)' : `line${i + 1}`)));
    ok(rl.line === 15 && rl.stale === false, 'AIC-449 锚点文本漂移修正到最近匹配行');

    const { promptDiff } = load('AIC-455', ['promptDiff']);
    const pd = promptDiff('输出必须为 JSON 格式\n评审代码', '评审代码');
    ok(pd.danger === true && pd.removed.length === 1, 'AIC-455 共享块删除识别为危险变更');

    const { ruleUsage } = load('AIC-478', ['ruleUsage']);
    const ru = ruleUsage([...Array(100).fill({ rules: ['base'] }), { rules: ['base', 'obscure-rule'] }]);
    const ob = ru.find(x => x.rule === 'obscure-rule');
    ok(ob.hitRate === 0.01 && ob.suggest.includes('移出 always'), 'AIC-478 低命中规则建议移出 always');

    const { lintAIOutput, rules } = load('AIC-404', ['lintAIOutput', 'rules']);
    const lo = lintAIOutput([{ path: 'a.tsx', content: 'const c = "#fff";\nfetch(url);\nfetch(u2);\nfetch(u3);\nfetch(u4);' }], rules);
    ok(lo.blocking.length === 1 && lo.comment.length === 3, 'AIC-404 高优阻断 + 单规则最多 3 条评论防刷屏');
  });

  H.done(7);
})();
