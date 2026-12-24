const fs = require('fs');
const path = require('path');

const WANT = { A: 'interview', B: 'written', C: 'scenario', D: 'algorithm' };
const rows = [];

function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) { walk(p); continue; }
    if (!f.endsWith('.jsonl')) continue;
    for (const l of fs.readFileSync(p, 'utf8').split('\n').filter(x => x.trim())) {
      try { rows.push(JSON.parse(l)); } catch (e) { rows.push({ __bad: true, id: 'PARSE_FAIL' }); }
    }
  }
}
walk('data');

const issues = {
  'JSON 解析失败': [], '分区与题型不符': [], '答案缺失': [], '答案过短': [],
  '追问不足2条': [], '追问格式错': [], '选择题缺选项': [], '选择题答案越界': [],
  '缺少必需字段': []
};

for (const r of rows) {
  if (r.__bad) { issues['JSON 解析失败'].push(r.id); continue; }
  const tag = r.id;
  for (const k of ['id', 'type', 'module', 'topic', 'level', 'stem']) {
    if (!r[k]) issues['缺少必需字段'].push(tag + ':' + k);
  }
  const want = WANT[r.module[0]];
  if (want && r.type !== want) issues['分区与题型不符'].push(`${tag}(${r.type}≠${want})`);
  if (!r.answer && !r.explain) issues['答案缺失'].push(tag);
  const alen = (r.answer || r.explain || '').length;
  const min = r.type === 'scenario' ? (r.level === 'L1' || r.level === 'L2' ? 120 : 300) : r.type === 'interview' ? 120 : r.type === 'algorithm' ? 80 : 1;
  if (alen < min) issues['答案过短'].push(`${tag}(${alen}<${min})`);
  if (r.type !== 'written') {
    if (!Array.isArray(r.followups) || r.followups.length < 2) issues['追问不足2条'].push(tag);
    else for (const f of r.followups) if (!String(f).trim().endsWith('？')) issues['追问格式错'].push(tag);
  }
  if (r.type === 'written' && r.subType !== 'analysis' && r.subType !== 'fill' && r.subType !== 'bugfix') {
    if (!Array.isArray(r.options) || r.options.length < 2) issues['选择题缺选项'].push(tag);
    else if (typeof r.answerIndex !== 'number' || r.answerIndex < 0 || r.answerIndex >= r.options.length) {
      issues['选择题答案越界'].push(tag);
    }
  }
}

console.log('=== 全库体检：共 ' + rows.length + ' 题 ===');
let total = 0;
for (const [k, v] of Object.entries(issues)) {
  total += v.length;
  const flag = v.length === 0 ? 'OK  ' : 'WARN';
  console.log(`${flag} ${k.padEnd(16)} ${v.length}${v.length ? '  ' + v.slice(0, 5).join(',') : ''}`);
}
console.log('问题总数:', total);

// 难度分布
const lv = {};
rows.forEach(r => { lv[r.level] = (lv[r.level] || 0) + 1; });
console.log('\n难度:', JSON.stringify(lv));
const pct = k => ((lv[k] || 0) / rows.length * 100).toFixed(1) + '%';
console.log('占比: L1', pct('L1'), 'L2', pct('L2'), 'L3', pct('L3'), 'L4', pct('L4'), 'L5', pct('L5'));

// 各分区 L1/L5 覆盖
const cov = {};
for (const r of rows) {
  const k = r.module;
  if (!cov[k]) cov[k] = { L1: 0, L5: 0, total: 0 };
  cov[k].total++;
  if (r.level === 'L1') cov[k].L1++;
  if (r.level === 'L5') cov[k].L5++;
}
const missing = Object.entries(cov).filter(([, v]) => v.L1 === 0 || v.L5 === 0);
console.log('\nL1/L5 未覆盖的模块:', missing.length ? missing.map(([k, v]) => `${k}(L1:${v.L1},L5:${v.L5})`).join(' ') : '无');
