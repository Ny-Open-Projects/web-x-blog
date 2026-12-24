/**
 * 渡一机械层扫描的 JS 语法判定器（Node 内置，零依赖）。
 * 从 stdin 读 JSON: [{id, code, kind}]，向 stdout 写 JSON: [{id, ok, error, line}]
 */
const vm = require('vm');

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const blocks = JSON.parse(input);
  const out = [];
  for (const b of blocks) {
    let ok = true, error = '', line = 0;
    try {
      if (b.kind === 'esm') {
        new vm.SourceTextModule(b.code);
      } else {
        // new Function 只解析不执行，能抓重复声明/括号不匹配/非法 token
        new Function(b.code);
      }
    } catch (e) {
      ok = false;
      error = `${e.name}: ${e.message}`;
      const m = /(?:eval|module|anonymous):(\d+)/.exec(e.stack || '') || /:(\d+)/.exec(e.stack || '');
      if (m) line = parseInt(m[1], 10);
    }
    out.push({ id: b.id, ok, error, line });
  }
  process.stdout.write(JSON.stringify(out));
});
