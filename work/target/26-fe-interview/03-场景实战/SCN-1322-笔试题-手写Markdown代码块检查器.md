---
title: [SCN-1322] 笔试题：手写 Markdown 代码块检查器（围栏配对 / 语言白名单 / 危险命令 / 占位警告）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1322：手写 Markdown 代码块检查器

**需求与边界**：
- 输入：Markdown 文本；扫描所有围栏代码块并输出 `{ total, errors, warnings }`。
- 错误：围栏未闭合 `UNCLOSED_FENCE`、空代码块 `EMPTY_BLOCK`、缺语言标识 `NO_LANG`、命中危险命令 `DANGEROUS_CMD`（如 `rm -rf /`、`curl ... | bash`、`sudo`）。
- 警告：未知语言 `UNKNOWN_LANG`、含 `TODO/FIXME` 占位 `PLACEHOLDER`。
- 边界：① 记录起始行号（1-based）便于定位；② 空代码块同时报 `NO_LANG` 和 `EMPTY_BLOCK`；③ 语言标识取围栏行 ```` ```js title=xx ```` 的第一个词；④ 每一类错误带 `line`。

**答**：
```javascript
const FENCE = String.fromCharCode(96, 96, 96);
const ALLOWED = new Set(['js', 'javascript', 'ts', 'typescript', 'jsx', 'tsx', 'bash', 'sh', 'json', 'yaml', 'yml', 'html', 'css', 'sql', 'md', 'markdown', 'text', 'diff']);

function checkCodeBlocks(md, {
  allowedLangs = ALLOWED,
  bannedPatterns = [
    { name: 'RM_ROOT', re: /\brm\s+-rf\s+\/(?:\s|$)/ },
    { name: 'CURL_PIPE_SH', re: /\b(curl|wget)\b[^\n]*\|\s*(?:ba)?sh\b/ },
    { name: 'SUDO', re: /(?:^|\s)sudo\s+\S/ },
  ],
} = {}) {
  const lines = md.split('\n');
  let open = null;
  const blocks = [];

  lines.forEach((line, i) => {
    const trimmed = line.trimStart();
    if (!trimmed.startsWith(FENCE)) {
      if (open) open.lines.push(line);
      return;
    }
    const info = trimmed.slice(FENCE.length).trim();
    if (open === null) {
      open = { lang: info.split(/\s+/)[0] ?? '', start: i + 1, lines: [] };
    } else {
      blocks.push({ lang: open.lang, start: open.start, end: i + 1, code: open.lines.join('\n') });
      open = null;
    }
  });

  const errors = [];
  const warnings = [];
  if (open) errors.push({ code: 'UNCLOSED_FENCE', line: open.start });

  for (const b of blocks) {
    if (!b.lang) errors.push({ code: 'NO_LANG', line: b.start });
    else if (!allowedLangs.has(b.lang.toLowerCase())) {
      warnings.push({ code: 'UNKNOWN_LANG', line: b.start, detail: b.lang });
    }
    if (!b.code.trim()) errors.push({ code: 'EMPTY_BLOCK', line: b.start });
    for (const p of bannedPatterns) {
      if (p.re.test(b.code)) errors.push({ code: 'DANGEROUS_CMD', line: b.start, detail: p.name });
    }
    if (/\b(TODO|FIXME)\b/.test(b.code)) {
      warnings.push({ code: 'PLACEHOLDER', line: b.start });
    }
  }

  return { total: blocks.length, errors, warnings };
}

const md = [
  '# 示例',
  FENCE + 'javascript',
  'console.log(1)',
  FENCE,
  FENCE,
  FENCE,
  FENCE + 'bash',
  'rm -rf /',
  FENCE,
  FENCE + 'js',
  '// TODO: 补全示例',
  FENCE,
  FENCE + 'js',
  'const x = 1;',
].join('\n');

console.log(JSON.stringify(checkCodeBlocks(md), null, 2));
```

**评分点**：
- 行扫描状态机维护“当前打开的围栏”，正确配对并记录起止行；
- 未闭合围栏在 EOF 单独报错，而不是静默丢弃；
- 语言标签取 info string 第一个词并归一化（`JS` 也认），未知语言只告警不阻断；
- 危险命令采用一组可配置正则，考虑词边界并覆盖常见下载即执行模式；
- 输出结构区分 errors / warnings，方便 CI 决定阻断还是提示。

**追问**：
- 如果文档里要展示 Markdown 代码块（嵌套围栏）怎么办？——外层用四个反引号围栏，内层三个；解析器需按“闭合围栏长度 ≥ 开启围栏长度”匹配，本题简化成 3 个反引号。
- 怎么顺手检查示例代码能编译/运行？——对 `js/ts` 代码块跑 `node --check` 或 esbuild 解析，再配合导入白名单/沙箱执行；这比纯正则更贵，通常作为独立 CI 作业并允许白名单豁免。
- 文档里出现 `rm -rf /` 一定危险吗？——也可能是在讲事故案例；所以可支持 `<!-- docs-lint-ignore DANGEROUS_CMD -->` 行级豁免，并在 PR 里显式记录原因。
