#!/usr/bin/env node
'use strict';

/**
 * 题库构建脚本
 * 1) 扫描 data 下所有 .jsonl，逐行解析校验
 * 2) 校验字段完整性、ID 唯一、模块与目录一致、选项索引合法、答案长度下限
 * 3) 回写 manifest 的 generated 统计
 * 4) 生成 app/data/bank.js 供离线页面直接加载
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_FILE = path.join(ROOT, 'app', 'data', 'bank.js');
const MANIFEST_FILE = path.join(DATA_DIR, 'manifest.json');

const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));

// 各题型的答案字数下限，防止出现「略」这类空答案
// 场景题的 L1/L2 放宽到 120 字：与 health_check.js 及批任务书口径一致
//（「场景题答案 ≥300 字，L1/L2 可放宽到 120 字」）
const MIN_ANSWER_LEN = { interview: 120, scenario: 300, algorithm: 80, written: 1 };
const SCENARIO_EASY_MIN = 120;
function minAnswerLen(q) {
  if (q.type === 'scenario' && (q.level === 'L1' || q.level === 'L2')) return SCENARIO_EASY_MIN;
  return MIN_ANSWER_LEN[q.type] ?? 1;
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (entry.name.endsWith('.jsonl')) acc.push(full);
  }
  return acc;
}

const files = walk(DATA_DIR).sort();
const questions = [];
const errors = [];
const notes = [];
const seenIds = new Map();

for (const file of files) {
  const rel = path.relative(DATA_DIR, file);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    const where = `${rel}:${idx + 1}`;
    let q;
    try {
      q = JSON.parse(line);
    } catch (e) {
      errors.push(`${where} JSON 解析失败: ${e.message}`);
      return;
    }

    // 必填字段
    for (const key of ['id', 'type', 'module', 'topic', 'level', 'stem', 'answer']) {
      if (!q[key]) errors.push(`${where} 缺少字段 ${key}`);
    }
    if (!q.id) return;

    // ID 唯一
    if (seenIds.has(q.id)) {
      errors.push(`${where} ID 重复: ${q.id}（首次出现在 ${seenIds.get(q.id)}）`);
    } else {
      seenIds.set(q.id, where);
    }

    // 模块与目录一致：data/a/A01.jsonl 或分片 A01-3.jsonl → A01
    const fileBase = path.basename(file, '.jsonl');
    const fileModule = fileBase.split('-')[0];
    if (q.module && q.module !== fileModule) {
      errors.push(`${where} 模块不一致: 字段 ${q.module} ≠ 文件名 ${fileModule}`);
    }

    // 难度与级别
    if (typeof q.difficulty !== 'number' || q.difficulty < 1 || q.difficulty > 5) {
      errors.push(`${where} difficulty 非法: ${q.difficulty}`);
    }

    // 选择题校验（填空、改错题不需要选项）
    if (q.type === 'written') {
      // analysis 是开放式分析题，本来就没有选项，与 health_check.js / check-answers.js 口径一致
      const needsOptions = q.subType !== 'fill' && q.subType !== 'bugfix' && q.subType !== 'analysis';
      if (needsOptions && (!Array.isArray(q.options) || q.options.length < 2)) {
        errors.push(`${where} 笔试题缺少 options`);
      } else if (needsOptions && q.subType !== 'multiple') {
        if (
          typeof q.answerIndex !== 'number' ||
          q.answerIndex < 0 ||
          q.answerIndex >= q.options.length
        ) {
          errors.push(`${where} answerIndex 越界: ${q.answerIndex}`);
        }
      }
      if (!q.subType) errors.push(`${where} 笔试题缺少 subType`);
    }

    // 答案长度
    const min = minAnswerLen(q);
    if (q.answer && q.answer.length < min) {
      errors.push(`${where} 答案过短(${q.answer.length} < ${min}): ${q.id}`);
    }

    questions.push(q);
  });
}

// 题间引用必须指向存在的题号（如 B11-0554）；放在收集完之后，因为引用可以指向后面才读到的题
const REF_RE = /\b[ABCD]\d{2}-\d{3,4}\b/g;
const badRefs = new Set();
for (const q of questions) {
  const texts = [q.stem, q.answer, q.explain, ...(q.followups || []), ...(q.options || [])].filter(Boolean);
  for (const t of texts) {
    for (const m of t.matchAll(REF_RE)) {
      if (!seenIds.has(m[0])) badRefs.add(`${m[0]}（被 ${q.id} 引用）`);
    }
  }
}
for (const r of [...badRefs].sort()) errors.push(`题间引用指向不存在的题号: ${r}`);

// 统计并回写 manifest
let totalGenerated = 0;
for (const [partKey, part] of Object.entries(manifest.parts)) {
  let partSum = 0;
  for (const [modKey, mod] of Object.entries(part.modules)) {
    const count = questions.filter((q) => q.module === modKey).length;
    mod.generated = count;
    partSum += count;
    // v2.0 起配额是「考点覆盖下限」：已写出的超额题保留，只提示不拦截
    if (count > mod.planned) {
      notes.push(`模块 ${modKey} 超出规划 ${count - mod.planned} 题（保留）`);
    }
  }
  part.generated = partSum;
  totalGenerated += partSum;
}
manifest.total.generated = totalGenerated;
manifest.updatedAt = new Date().toISOString().slice(0, 10);
fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');

// 生成前端数据包
const payload = {
  meta: {
    version: manifest.version,
    updatedAt: manifest.updatedAt,
    total: totalGenerated,
    planned: manifest.total.planned,
    parts: Object.fromEntries(
      Object.entries(manifest.parts).map(([k, v]) => [
        k,
        {
          name: v.name,
          planned: v.planned,
          generated: v.generated,
          modules: Object.fromEntries(
            Object.entries(v.modules).map(([mk, mv]) => [
              mk,
              { name: mv.name, planned: mv.planned, generated: mv.generated },
            ])
          ),
        },
      ])
    ),
  },
  questions,
};
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, 'window.__BANK__ = ' + JSON.stringify(payload) + ';\n');

// 控制台报表
const byType = questions.reduce((acc, q) => {
  acc[q.type] = (acc[q.type] || 0) + 1;
  return acc;
}, {});
const byLevel = questions.reduce((acc, q) => {
  acc[q.level] = (acc[q.level] || 0) + 1;
  return acc;
}, {});

// 生成 Markdown 进度报表
const pct = (n, d) => (d ? ((n / d) * 100).toFixed(1) : '0.0') + '%';
let md = `# 题库生成进度\n\n> 自动生成于 ${manifest.updatedAt}，请勿手工编辑\n\n`;
md += `**总进度：${totalGenerated} / ${manifest.total.planned}（${pct(totalGenerated, manifest.total.planned)}）**\n\n`;
md += `| 分区 | 已生成 | 计划 | 完成度 |\n|---|---:|---:|---:|\n`;
for (const [k, v] of Object.entries(manifest.parts)) {
  md += `| ${k} · ${v.name} | ${v.generated} | ${v.planned} | ${pct(v.generated, v.planned)} |\n`;
}
md += `\n## 章节明细\n\n| 章节 | 名称 | 已生成 | 计划 | 完成度 |\n|---|---|---:|---:|---:|\n`;
for (const [pk, part] of Object.entries(manifest.parts)) {
  for (const [mk, mv] of Object.entries(part.modules)) {
    const flag = mv.generated === 0 ? '⬜' : mv.generated >= mv.planned ? '✅' : '🟡';
    md += `| ${flag} ${mk} | ${mv.name} | ${mv.generated} | ${mv.planned} | ${pct(mv.generated, mv.planned)} |\n`;
  }
}
md += `\n## 难度分布\n\n| 层级 | 题数 |\n|---|---:|\n`;
for (const lv of ['L1', 'L2', 'L3', 'L4', 'L5']) {
  md += `| ${lv} | ${byLevel[lv] || 0} |\n`;
}
fs.writeFileSync(path.join(ROOT, 'outline', '进度.md'), md);

console.log('━'.repeat(58));
console.log(`题库构建完成  共 ${totalGenerated} / ${manifest.total.planned} 题`);
console.log('题型分布:', byType);
console.log('难度层级:', byLevel);
console.log('━'.repeat(58));
for (const [partKey, part] of Object.entries(manifest.parts)) {
  const row = Object.entries(part.modules)
    .filter(([, m]) => m.generated > 0)
    .map(([k, m]) => `${k}:${m.generated}/${m.planned}`)
    .join('  ');
  if (row) console.log(`[${partKey}] ${part.name} ${part.generated}/${part.planned}\n    ${row}`);
}
console.log('━'.repeat(58));

if (notes.length) {
  console.log(`备注 ${notes.length} 条：`);
  for (const n of notes) console.log(`  · ${n}`);
}
if (errors.length) {
  console.error(`\n校验发现 ${errors.length} 个问题：`);
  errors.slice(0, 40).forEach((e) => console.error('  ✗ ' + e));
  if (errors.length > 40) console.error(`  ... 其余 ${errors.length - 40} 条省略`);
  process.exitCode = 1;
} else {
  console.log('校验通过 ✓  输出: app/data/bank.js');
}
