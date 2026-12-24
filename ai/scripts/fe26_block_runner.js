#!/usr/bin/env node
'use strict';
/**
 * 26 号课题卡代码块实跑器（factcheck r3 辅助工具，只读题卡、不改题卡）。
 *
 * 做什么：把题卡里的 JS / TS / JSX 代码块逐个转译（esbuild）后在离线 vm 里真跑一遍，
 * 给出「语法 / 运行时错误 / 超时 / 实际输出」，供精读时核对注释与答句口径。
 *
 * 用法：
 *   node ai/scripts/fe26_block_runner.js 135 136            # 按组号（ai/factcheck/r3/groups/gNNN.txt）
 *   node ai/scripts/fe26_block_runner.js a.md b.md          # 指定题卡路径
 *   node ai/scripts/fe26_block_runner.js 135 --only VIZ-274 # 只跑指定编号（复核修复用）
 *   可选：--name X（产物名，默认取组号）--jobs N（并发，默认 6）--brief（只打印摘要）
 *
 * 产物：ai/backups/fe26/run/<name>.packet.md（题卡全文 + 每块实跑结果行）、<name>.summary.md、<name>.jsonl
 *        （产物目录被 .gitignore 忽略；不要放 /tmp——macOS 会清掉三天没访问的 /tmp 文件）
 * 依赖：ai/scripts/fe26tools/node_modules/esbuild（在该目录 npm i esbuild），缺失时无法转译 TS / JSX。
 *
 * 状态口径：
 *   OK / OK*（有未结束的 interval）／OK(shim)（纯 Node 报错、挂 DOM 垫片后跑通，附垫片记名）
 *   SYNTAX（转译失败）／ERR（运行时抛错）／TIMEOUT（死循环或永不结束）／EXT（外部依赖、网络）／PERM（沙箱拒绝 fs / 子进程）
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '../..');
const CARD_ROOT = path.join(ROOT, 'work/target/26-fe-interview');
const GROUP_DIR = path.join(CARD_ROOT, 'ai/factcheck/r3/groups');
const OUT_DIR = process.env.FE26_OUT || path.join(ROOT, 'ai/backups/fe26/run');
const TOOLS = process.env.FE26_TOOLS || path.join(__dirname, 'fe26tools/node_modules');
const HARD_TIMEOUT = 15000;
const MAX_OUT_LINES = 10;
// 标注语言 → 依次尝试的 loader（题卡里 TS 写进 javascript 围栏、JSX 写进 ts 围栏都很常见）
const LOADERS = {
  js: ['js', 'ts', 'jsx', 'tsx'], javascript: ['js', 'ts', 'jsx', 'tsx'], ts: ['ts', 'tsx'], typescript: ['ts', 'tsx'],
  jsx: ['jsx', 'tsx'], tsx: ['tsx'],
};
const isCodeLang = lang => !!LOADERS[lang];
const FAMILY = { js: 'js', javascript: 'js', ts: 'ts', typescript: 'ts', jsx: 'jsx', tsx: 'tsx' };
// 标注语言与实际转译 loader 不是同一家族时提示（如 javascript 围栏里写了 TS）
const loaderNote = b => (b.job && FAMILY[b.job.loader] !== FAMILY[b.lang] ? '→' + b.job.loader : '');

let esbuild = null;
try { esbuild = createRequire(path.join(TOOLS, 'x.js'))('esbuild'); } catch {}

// ---------- 参数与题卡清单 ----------
function parseArgs(argv) {
  const o = { groups: [], files: [], only: [], name: '', jobs: 6, brief: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') o.only.push(...argv[++i].split(',').map(s => s.trim()).filter(Boolean));
    else if (a === '--name') o.name = argv[++i];
    else if (a === '--jobs') o.jobs = Math.max(1, +argv[++i] || 1);
    else if (a === '--brief') o.brief = true;
    else if (a === '--files') { while (argv[i + 1] && !argv[i + 1].startsWith('--')) o.files.push(argv[++i]); }
    else if (/^\d{1,3}$/.test(a)) o.groups.push('g' + a.padStart(3, '0'));
    else if (/\.txt$/.test(a)) o.groups.push(path.basename(a, '.txt'));
    else o.files.push(a);
  }
  return o;
}

function resolveCards(o) {
  const out = []; const seen = new Set(); const missing = [];
  const push = rel => {
    const r = rel.trim();
    if (!r || seen.has(r)) return;
    const abs = path.resolve(CARD_ROOT, r);
    if (!fs.existsSync(abs)) { missing.push(r); return; }
    seen.add(r);
    out.push(path.relative(CARD_ROOT, abs));
  };
  for (const g of o.groups) for (const l of fs.readFileSync(path.join(GROUP_DIR, g + '.txt'), 'utf8').split('\n')) push(l);
  for (const f of o.files) push(path.relative(CARD_ROOT, path.resolve(f)));
  const cards = o.only.length ? out.filter(r => o.only.some(p => path.basename(r).startsWith(p + '-'))) : out;
  return { cards, missing };
}

const cardId = rel => (path.basename(rel).match(/^([A-Z0-9]{1,4}-\d{1,4})-/) || [])[1] || path.basename(rel, '.md');

// ---------- 围栏解析 ----------
function parseFences(lines) {
  const blocks = []; let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(`{3,})(.*)$/);
    if (m) {
      if (!cur) cur = { lang: m[3].trim().split(/\s/)[0].toLowerCase(), start: i, ticks: m[2].length, body: [] };
      else if (m[2].length >= cur.ticks && m[3].trim() === '') { cur.end = i; blocks.push(cur); cur = null; }
      else cur.body.push(lines[i]);
    } else if (cur) cur.body.push(lines[i]);
  }
  if (cur) { cur.end = lines.length - 1; cur.unclosed = true; blocks.push(cur); }
  return blocks;
}

// ---------- 转译 ----------
// 顶层 await 走不了 cjs：退回 esm、手工剥掉 import / export（只在行内删词），再包进 async IIFE
function stripEsm(c) {
  return c
    .replace(/^\s*import\s+(?:type\s+)?[\w*\s{},$\n]+?from\s*(['"])[^'"]+\1\s*;?/gm, '')
    .replace(/^\s*import\s*(['"][^'"]+['"])\s*;?/gm, '')
    .replace(/^\s*export\s*\{[^}]*\}\s*(from\s*(['"])[^'"]+\2\s*)?;?/gm, '')
    .replace(/^(\s*)export\s+default\s+/gm, '$1')
    .replace(/^(\s*)export\s+(?=(const|let|var|function|class|async)\b)/gm, '$1');
}

function transpile(code, lang) {
  if (!esbuild) return { err: '未安装 esbuild（见 FE26_TOOLS）' };
  // jsx automatic：与 Vite / Next 等现代工具链默认一致（题卡不必 import React 也能写 JSX）
  const opts = loader => ({ loader, format: 'cjs', target: 'esnext', jsx: 'automatic', sourcefile: 'block.js', sourcemap: 'external' });
  let first = null;
  for (const loader of LOADERS[lang]) {
    try {
      const r = esbuild.transformSync(code, opts(loader));
      return { code: r.code, loader, map: r.map ? JSON.parse(r.map) : null };
    } catch (e) {
      if (!e.errors || !e.errors.length) throw e;
      const err = e.errors[0];
      if (!first) first = err;
      if (/Top-level await/.test(err.text)) {
        try {
          const r = esbuild.transformSync(code, { loader, format: 'esm', target: 'esnext', jsx: 'automatic' });
          // 包装前缀写在同一行，行号与原块一致
          return { code: '(async()=>{' + stripEsm(r.code) + '\n})()', loader, map: null };
        } catch (e2) { if (!e2.errors || !e2.errors.length) throw e2; }
      }
    }
  }
  const loc = first.location;
  return { err: first.text + (loc ? ` @块内 L${loc.line}:${loc.column + 1}` : ''), line: loc ? loc.line : 0 };
}

// source map：生成坐标 → 块内原始行（取该行上列号不超过目标的最后一个映射段）
function origLine(map, genLine, genCol) {
  if (!map || !map.mappings) return genLine;
  const B64 = {};
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => { B64[c] = i; });
  const decode = arr => {
    const out = []; let shift = 0; let value = 0;
    for (const d of arr) {
      value += (d & 31) << shift;
      if (d & 32) shift += 5;
      else { out.push(value & 1 ? -(value >> 1) : value >> 1); value = 0; shift = 0; }
    }
    return out;
  };
  let srcLine = 0;
  const rows = map.mappings.split(';');
  if (genLine > rows.length) return genLine;
  let best = null;
  for (let gl = 0; gl < genLine; gl++) {
    let genCol = 0;
    for (const seg of rows[gl].split(',').filter(Boolean)) {
      const v = decode(seg.split('').map(c => B64[c]));
      genCol += v[0];
      if (v.length >= 4) { srcLine += v[2]; if (gl === genLine - 1 && genCol <= genCol) best = srcLine + 1; }
    }
  }
  return best === null ? genLine : best;
}

// ---------- 执行池（常驻子进程，--permission 下跑，fs / 子进程被拒） ----------
let childStderr = '';
class Worker {
  constructor() { this.ready = this.spawn(); }
  spawn() {
    this.child = spawn(process.execPath,
      ['--permission', '--allow-fs-read=' + __dirname, '--max-old-space-size=512', path.join(__dirname, 'fe26_exec_child.js')],
      { stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    this.child.stderr.on('data', d => { childStderr += d; });
    this.waiters = new Map(); this.seq = 0; this.dead = false;
    this.child.on('message', m => {
      const w = this.waiters.get(m.id);
      if (w) { this.waiters.delete(m.id); clearTimeout(w.t); w.resolve(m); }
    });
    this.child.on('exit', () => {
      for (const w of this.waiters.values()) { clearTimeout(w.t); w.reject(new Error('子进程退出')); }
      this.waiters.clear(); this.dead = true;
    });
    return new Promise((res, rej) => { this.child.on('spawn', res); this.child.on('error', rej); });
  }
  async run(code, shim) {
    if (this.dead || !this.child.connected) await this.spawn();
    const id = ++this.seq;
    const p = new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.waiters.delete(id); this.child.kill('SIGKILL'); reject(new Error('硬超时')); }, HARD_TIMEOUT);
      this.waiters.set(id, { resolve, reject, t });
    });
    this.child.send({ id, code, shim });
    return p;
  }
}

const opts = parseArgs(process.argv.slice(2));

async function runPass(jobs) {
  if (!jobs.length) return;
  const ws = Array.from({ length: Math.min(opts.jobs, 8) }, () => new Worker());
  await Promise.all(ws.map(w => w.ready));
  let next = 0;
  await Promise.all(ws.map(async w => {
    for (;;) {
      const i = next++;
      if (i >= jobs.length) return;
      const j = jobs[i];
      try { j.raw = await w.run(j.code, j.shim); } catch (e) { j.fail = e.message; }
      if (j.raw && j.raw.exit) w.child.kill();   // 留下句柄的子进程让位，下次用时重拉
    }
  }));
  for (const w of ws) w.child.kill();
}

// ---------- 结果归类 ----------
function classify(j) {
  if (j.fail) return j.fail === '硬超时' ? { status: 'TIMEOUT', msg: '硬超时（微任务死循环或无法中断）' } : { status: 'ERR', msg: '子进程异常：' + j.fail };
  const r = j.raw;
  const texts = [r.err && r.err.msg, ...r.problems.map(p => (typeof p === 'string' ? p : p.msg))].filter(Boolean);
  const joined = texts.join(' | ');
  const frames = [...(r.err ? r.err.frames : []), ...r.problems.flatMap(p => (typeof p === 'object' && p.frames) ? p.frames : [])];
  const base = { out: r.out, hits: r.hits || [], ms: r.ms, frames };
  if (r.status === 'TIMEOUT') return { ...base, status: 'TIMEOUT', msg: '同步死循环（vm 4s 中断）' };
  if (r.status !== 'ERR') return { ...base, status: r.status, msg: '' };
  if (/EXT_DEP|EXT /.test(joined)) return { ...base, status: 'EXT', msg: joined };
  if (/ERR_ACCESS_DENIED|has been restricted/.test(joined)) return { ...base, status: 'PERM', msg: joined };
  if (/dynamic import callback/.test(joined)) return { ...base, status: 'EXT', msg: '动态 import 离线不可用' };
  return { ...base, status: 'ERR', msg: joined };
}

// ---------- 主流程 ----------
async function main() {
  const { cards, missing } = resolveCards(opts);
  if (!cards.length) { console.error('没有可跑的题卡' + (missing.length ? `，缺 ${missing.length} 个` : '')); process.exit(2); }
  if (missing.length) console.error(`警告：${missing.length} 个路径不存在（示例：${missing.slice(0, 3).join(' ; ')}）`);

  const parsed = cards.map(rel => {
    const lines = fs.readFileSync(path.join(CARD_ROOT, rel), 'utf8').split('\n');
    const type = (lines.join('\n').match(/^type:\s*(\S+)/m) || [])[1] || '?';
    return { rel, id: cardId(rel), type, lines, blocks: parseFences(lines) };
  });

  const jobs = [];
  for (const c of parsed) c.blocks.forEach((b, bi) => {
    if (!isCodeLang(b.lang)) { b.res = { status: 'SKIP' }; return; }
    const t = transpile(b.body.join('\n'), b.lang);
    if (t.err) { b.res = { status: 'SYNTAX', msg: t.err, cardLine: t.line ? b.start + 1 + t.line : 0 }; return; }
    b.job = { bi, code: t.code, map: t.map, loader: t.loader, shim: false };
    jobs.push(b.job);
  });

  const t0 = Date.now();
  await runPass(jobs);
  for (const j of jobs) { j.first = classify(j); j.needShim = j.first.status === 'ERR'; }
  // 纯 Node 报错的块再挂 DOM 垫片跑一次
  const second = jobs.filter(j => j.needShim);
  for (const j of second) { j.shim = true; j.raw = null; j.fail = null; }
  await runPass(second);
  for (const j of jobs) j.result = j.needShim ? { ...classify(j), shimmed: true, first: j.first } : j.first;

  const resultOf = b => {
    if (!b.job) return b.res;
    const r = b.job.result || { status: 'ERR', msg: '未执行' };
    const lines = (r.frames || []).slice(0, 2).map(([l, col]) => b.start + 1 + (b.job.map ? origLine(b.job.map, l, col) : l));
    return { ...r, cardLines: [...new Set(lines)] };
  };

  const cut = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s);
  function runLine(b, i) {
    const r = b.res;
    const head = `⟦B${i} L${b.start + 1}-${b.end + 1} ${b.lang}${loaderNote(b)} `;
    if (r.status === 'SYNTAX') return head + `SYNTAX ${cut(r.msg, 200)}（题卡 L${r.cardLine}）⟧`;
    const out = (r.out || []).slice(0, MAX_OUT_LINES).map(s => cut(s, 220));
    const tail = out.length ? ` 输出▸${out.join(' ⏎ ')}` : '';
    if (r.status === 'ERR' || r.status === 'TIMEOUT') {
      return head + `${r.status} ${cut(r.msg || '', 320)}${r.cardLines && r.cardLines.length ? `（题卡 L${r.cardLines.join(',L')}）` : ''}${out.length ? ' 已输出▸' + out.join(' ⏎ ') : ''}⟧`;
    }
    if (r.status === 'EXT' || r.status === 'PERM') return head + `${r.status} ${cut(r.msg, 160)}${tail}⟧`;
    const hits = r.hits || [];
    const unknown = hits.filter(h => !/^(fake:|canvas-|webgl-)/.test(h)).slice(0, 8);
    const stubs = [...new Set(hits.filter(h => /^(fake:|canvas-|webgl-)/.test(h)).map(h => h.replace(/^fake:/, '假包:')))].slice(0, 5);
    let s = head + (r.shimmed ? `OK(shim)，纯 Node 报 ${cut(r.first.msg, 90)}` : r.status);
    if (stubs.length) s += `｜桩:${stubs.join(',')}`;
    if (unknown.length) s += `｜未知成员:${unknown.join(',')}`;
    return s + (out.length ? `｜输出▸${out.join(' ⏎ ')}` : '｜无输出') + '⟧';
  }

  // ---------- 产物 ----------
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const name = opts.name || opts.groups.join('+') || 'cards';
  const stat = {}; const bad = []; const jsonl = [];
  let cleanCards = 0;
  for (const c of parsed) {
    let dirty = false;
    c.blocks.forEach((b, i) => { b.res = resultOf(b); });
    const codeBlocks = c.blocks.map((b, i) => ({ b, i })).filter(x => isCodeLang(x.b.lang));
    for (const { b, i } of codeBlocks) {
      const key = b.res.status === 'OK' && b.res.shimmed ? 'OK(shim)' : b.res.status;
      stat[key] = (stat[key] || 0) + 1;
      if (/^(ERR|SYNTAX|TIMEOUT)$/.test(key)) {
        dirty = true;
        bad.push(`  ${c.id} B${i + 1} ${b.lang} L${b.start + 1} ${key} ${cut(b.res.msg || '', 200)}${b.res.cardLines && b.res.cardLines.length ? '（题卡 L' + b.res.cardLines.join(',L') + '）' : ''}`);
      }
    }
    if (!dirty) cleanCards++;
    if (!codeBlocks.length) dirty = true;
    c.dirty = dirty;
    jsonl.push(JSON.stringify({ id: c.id, rel: c.rel, type: c.type, blocks: codeBlocks.map(({ b, i }) => ({ i: i + 1, lang: b.lang, line: b.start + 1, ...b.res, out: (b.res.out || []).slice(0, 30) })) }));
  }

  const summary = [
    `# ${name} 实跑摘要`, '',
    `- 题卡 ${parsed.length} 张，代码块 ${jobs.length + parsed.reduce((s, c) => s + c.blocks.filter(b => isCodeLang(b.lang) && b.res.status === 'SYNTAX').length, 0)} 个，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`,
    `- 状态分布：${Object.entries(stat).sort().map(([k, v]) => `${k} ${v}`).join('，')}`,
    `- 无问题题卡 ${cleanCards}/${parsed.length}；无代码块题卡 ${parsed.filter(c => !c.blocks.some(b => isCodeLang(b.lang))).length}`, '',
    '## 需要看的问题块', '',
    ...(bad.length ? bad : ['  （无）']),
  ];
  fs.writeFileSync(path.join(OUT_DIR, `${name}.summary.md`), summary.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT_DIR, `${name}.jsonl`), jsonl.join('\n') + '\n');

  const packet = [];
  for (const c of parsed) {
    packet.push(``, `████ ${c.id} 〔${c.type}〕${c.dirty ? ' ⚠' : ''} ${c.rel}`);
    const byStart = new Map(c.blocks.map((b, i) => [b.start, i]));
    let i = 0;
    if (c.lines[0] === '---') { i = 1; while (i < c.lines.length && c.lines[i] !== '---') i++; i++; }   // 跳过 front-matter
    let blank = 0;
    for (; i < c.lines.length; i++) {
      if (byStart.has(i)) { const bi = byStart.get(i); const b = c.blocks[bi]; if (isCodeLang(b.lang)) packet.push(runLine(b, bi + 1) + (b.unclosed ? ' ⚠围栏未闭合' : '')); }
      if (c.lines[i].trim() === '') { if (++blank > 1) continue; } else blank = 0;
      packet.push(c.lines[i].replace(/\s+$/, ''));
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, `${name}.packet.md`), packet.join('\n') + '\n');

  console.log(summary.slice(1, 4).join('\n'));
  console.log(bad.slice(0, 80).join('\n') + (bad.length > 80 ? `\n  …另 ${bad.length - 80} 条见摘要` : ''));
  console.log(`\npacket: ${path.join(OUT_DIR, `${name}.packet.md`)}（${packet.length} 行）`);
  if (childStderr.trim()) console.log('子进程 stderr（前 600 字）:\n' + childStderr.slice(0, 600));
}

main().catch(e => { console.error(e); process.exit(1); });
