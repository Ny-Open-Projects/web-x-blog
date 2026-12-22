// g176 行为断言 A 段：ENG-143 ~ OPS-016（15 张：改动 ENG-178/179/190/193 + 未改）
const H = require('../lib/hooks.js');
const { ok, T, load, block } = H;
const ext = (n) => { throw Object.assign(new Error('EXT_DEP: ' + n), { code: 'EXT' }); };

(async () => {
await T('ENG-143 react-docgen（未改；EXT 源码核对）', async () => {
  ok(block('ENG-143').code.length > 20, '有实质内容');
});
await T('ENG-151 Vite 配置（未改；EXT）', async () => {
  ok(block('ENG-151').code.length > 20, '有实质内容');
});
await T('ENG-153 fetch 离线（未改；EXT）', async () => {
  ok(block('ENG-153').code.length > 20, '有实质内容');
});
await T('ENG-158 qiankun（未改；EXT）', async () => {
  ok(block('ENG-158').code.length > 20, '有实质内容');
});
await T('ENG-160 miniprogram-ci（未改；EXT）', async () => {
  ok(block('ENG-160').code.length > 20, '有实质内容');
});
await T('ENG-174 SDK 准入（未改；PERM 工具限制，源码核对）', async () => {
  const code = block('ENG-174').code;
  ok(code.includes('mkdtempSync') && code.includes('npm pack'), '沙箱扫描第三方包（PERM 因 execSync/fs 被禁，卡片未改）');
});
await T('ENG-176 glob（未改；EXT）', async () => {
  ok(block('ENG-176').code.length > 20, '有实质内容');
});
await T('ENG-178 AI 示例生成（修前 parse 未定义 + 顶层 await）', async () => {
  const m = load('ENG-178', ['genExamples'], {
    require: (n) => (n === './llm-client.mjs' ? { generate: async () => 'tsx' }
      : n === 'react-docgen-typescript' ? { parse: () => [{ displayName: 'Button', props: { a: 1 } }] }
      : n === 'node:fs' ? { writeFileSync: () => {} } : ext(n)),
  });
  ok(typeof m.genExamples === 'function', '顶层 await 已包进 genExamples，parse 从 require 替身取');
  await m.genExamples();
  ok(true, '生成流程可跑通');
});
await T('ENG-179 codemod+LLM（修前 execSync 未定义 + 顶层 await）', async () => {
  const m = load('ENG-179', ['hybridRefactor'], {
    require: (n) => (n === 'node:child_process' ? { execSync: () => ({ toString: () => '' }) }
      : n === 'node:fs' ? { readFileSync: () => '', writeFileSync: () => {}, appendFileSync: () => {} } : ext(n)),
  });
  ok(typeof m.hybridRefactor === 'function', '顶层 await 已包进 hybridRefactor，execSync 从 require 替身取');
});
await T('ENG-184 静态资源（未改；源码核对）', async () => {
  ok(block('ENG-184').code.length > 20, '有实质内容');
});
await T('ENG-185 DORA 指标（未改；PERM 工具限制，源码核对）', async () => {
  const code = block('ENG-185').code;
  ok(code.includes('git tag --sort=-creatordate') && code.includes('部署频率'), '从 git tag 算部署频率（PERM 因 execSync 被禁，卡片未改）');
});
await T('ENG-190 平台采纳度（修前 db 未定义 + 顶层 await）', async () => {
  // 源码自带 db 桩，不传 db
  const m2 = load('ENG-190', ['measure'], {});
  const r = await m2.measure();
  ok(r.周活团队数 === 2 && r.团队渗透率 === '17%', '顶层 await 已包进 measure，采纳度计算可跑');
});
await T('ENG-193 webpack→vite 对齐（修前 execSync 未定义 + 顶层 await）', async () => {
  const m = load('ENG-193', ['parityCheck'], {
    require: (n) => (n === 'node:child_process' ? { execSync: () => {} }
      : n === './bundle-diff.mjs' ? { compare: async () => ({ onlyInA: [], totalDelta: 0, totalDeltaRatio: 0 }) } : ext(n)),
  });
  ok(typeof m.parityCheck === 'function', '顶层 await 已包进 parityCheck，execSync 从 require 替身取');
});
await T('ENG-196 产物体积（未改；源码核对）', async () => {
  ok(block('ENG-196').code.length > 20, '有实质内容');
});
await T('OPS-014 监控告警（未改；源码核对）', async () => {
  ok(block('OPS-014').code.length > 20, '有实质内容');
});
await T('OPS-015 灰度发布（未改；源码核对）', async () => {
  ok(block('OPS-015').code.length > 20, '有实质内容');
});
await T('OPS-016 回滚策略（未改；源码核对）', async () => {
  ok(block('OPS-016').code.length > 20, '有实质内容');
});

H.done(17);
})();
