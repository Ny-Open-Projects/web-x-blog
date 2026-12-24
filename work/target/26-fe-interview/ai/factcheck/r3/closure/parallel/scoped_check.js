// 单批局部语法校验：只检查本批 touched 清单里的卡片代码块，避免并发读到半写文件
const fs = require('fs');
const esbuild = require('/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26tools/node_modules/esbuild');
const listPath = process.argv[2];
if (!listPath) { console.error('usage: node scoped_check.js <touched_file>'); process.exit(2); }
const files = fs.readFileSync(listPath, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const loaderMap = { js: 'js', javascript: 'js', mjs: 'js', cjs: 'js', jsx: 'jsx', ts: 'ts', typescript: 'ts', tsx: 'tsx' };
let blocks = 0;
const fails = [];
for (const p of files) {
  if (!fs.existsSync(p)) { fails.push([p, '-', 'touched file missing']); continue; }
  const src = fs.readFileSync(p, 'utf8');
  const re = /^```(\w*)[^\n]*\n([\s\S]*?)^```/gm;
  let m;
  while ((m = re.exec(src))) {
    const l = (m[1] || '').toLowerCase();
    if (!loaderMap[l]) continue;
    blocks++;
    try {
      esbuild.transformSync(m[2], { loader: loaderMap[l], format: 'esm', target: 'es2020' });
    } catch (e) {
      const err = (e.errors && e.errors[0]) || {};
      if (/Top-level await/.test(err.text || '')) continue;
      fails.push([p, l, err.text]);
    }
  }
}
console.log('touched', files.length, 'blocks', blocks, 'fails', fails.length);
fails.forEach(f => console.log(f.join('\t')));
process.exit(fails.length ? 1 : 0);
