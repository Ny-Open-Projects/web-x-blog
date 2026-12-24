// 选择题答案一致性检查：answer 字段的字母标注必须与 answerIndex 指向的选项一致
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'data');
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.jsonl') ? [p] : [];
  });
}

const problems = [];
let total = 0;
let checked = 0;

for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
  for (const [i, line] of lines.entries()) {
    total++;
    let q;
    try {
      q = JSON.parse(line);
    } catch (e) {
      problems.push(`${rel}:${i + 1} JSON 解析失败`);
      continue;
    }
    if (q.type !== 'written' || q.subType === 'multiple' || q.subType === 'fill') continue;
    if (typeof q.answerIndex !== 'number') continue;
    checked++;
    const opt = (q.options || [])[q.answerIndex];
    if (!opt) {
      problems.push(`${q.id} answerIndex=${q.answerIndex} 越界`);
      continue;
    }
    // answer 里声明的字母（如 "B（xxx）" 或 "A. xxx"）
    const m = /^([A-F])[.（(]/.exec(String(q.answer).trim());
    if (m) {
      const declared = LETTERS.indexOf(m[1]);
      if (declared !== q.answerIndex) {
        problems.push(`${q.id} 答案声明 ${m[1]} 但 answerIndex=${q.answerIndex}（选项: ${opt.slice(0, 30)}）`);
      }
      if (!opt.startsWith(m[1] + '.')) {
        problems.push(`${q.id} answerIndex 指向的选项前缀不是 ${m[1]}: ${opt.slice(0, 40)}`);
      }
    } else if (!opt.startsWith(LETTERS[q.answerIndex] + '.')) {
      problems.push(`${q.id} answerIndex=${q.answerIndex} 与选项前缀不符: ${opt.slice(0, 40)}`);
    }
  }
}

console.log(`选择题检查: 共 ${total} 行, 检查 ${checked} 道选择题`);
if (problems.length) {
  console.log(`发现 ${problems.length} 个问题:`);
  problems.forEach((p) => console.log('  ✗ ' + p));
  process.exitCode = 1;
} else {
  console.log('答案一致性全部通过 ✓');
}
