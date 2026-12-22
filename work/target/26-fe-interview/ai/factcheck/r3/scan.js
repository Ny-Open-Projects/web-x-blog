#!/usr/bin/env node
// r3 全库自动扫描 v2：分类精判（JSX/TS/ESM 豁免）+ 输出带行号候选
// 用法: node ai/factcheck/r3/scan.js > ai/factcheck/r3/auto-scan.txt
const fs = require('fs')
const path = require('path')
const os = require('os')
const vm = require('vm')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '../../..')
const SKIP_DIRS = new Set(['ai', '_archive-20261123', '_prep', 'node_modules', '.git'])
const SKIP_TOP = ['18-', '19-', '20-']

const OUTDATED = [
  [/React\s*1[5-7]\b/g, 'React 15-17'],
  [/Vue\s*2\.[0-6]\b/g, 'Vue 2.x 早期'],
  [/Node(?:\.js)?\s*1[0-4]\b/g, 'Node 10-14'],
  [/webpack\s*[1-4]\b/g, 'webpack 1-4'],
  [/\bIE\s*1[01]\b/g, 'IE10/11'],
  [/\bTLS\s*1\.[01]\b/g, 'TLS 1.0/1.1'],
]

function walk(dir, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      if (dir === ROOT && SKIP_TOP.some((s) => e.name.startsWith(s))) continue
      walk(p, acc)
    } else if (e.name.endsWith('.md')) acc.push(p)
  }
  return acc
}

const files = walk(ROOT, []).sort()
const real = []      // 真候选
const structErrors = []
const outdated = []
let jsBlocks = 0, jsxSkipped = 0, tsSkipped = 0, esmChecked = 0

const isJsx = (c) => /<\/?[a-zA-Z][\w.-]*(\s[^>]*)?\/?>/.test(c) && !/^\s*[^<]*<\s*\d/m.test(c) && /<\/[a-zA-Z]|=>\s*\(?\s*</.test(c)
const isTs = (c) => /\b(interface\s+\w+\s*\{|:\s*(string|number|boolean|void|any|unknown)\b[;,)=]|\bas\s+(const|string|number)\b|<[A-Z]\w*>(?=\())/.test(c)

const esmFiles = []

for (const f of files) {
  const rel = path.relative(ROOT, f)
  const src = fs.readFileSync(f, 'utf8')
  if (!src.startsWith('---')) structErrors.push([rel, '缺 frontmatter'])
  const fences = (src.match(/^\s*```/gm) || []).length
  if (fences % 2 !== 0) structErrors.push([rel, `围栏不成对(${fences})`])
  for (const [re, label] of OUTDATED) {
    const m = src.match(re)
    if (m) outdated.push([rel, label, m.slice(0, 3).join(' | ')])
  }

  const re = /```(?:js|javascript)\n([\s\S]*?)```/g
  let m
  while ((m = re.exec(src))) {
    jsBlocks++
    const code = m[1]
    if (isJsx(code)) { jsxSkipped++; continue }
    if (isTs(code)) { tsSkipped++; continue }
    if (/^\s*\.\.\.\s*$/m.test(code)) { continue } // 伪代码占位
    const isModule = /^\s*(?:import|export)\s|import\.meta|\bawait\b/m.test(code)
    if (isModule) { esmFiles.push([rel, code]); continue }
    try {
      new vm.Script(code, { filename: rel })
    } catch (err) {
      const lineNo = (err.stack.match(/:(\d+)\n/) || [])[1]
      const line = lineNo ? (code.split('\n')[lineNo - 1] || '').trim().slice(0, 100) : ''
      real.push([rel, err.message, lineNo || '?', line])
    }
  }
}

// ESM 块：进程内 SourceTextModule 语法校验（需 --experimental-vm-modules）
const { SourceTextModule } = vm
for (const [rel, code] of esmFiles) {
  esmChecked++
  try {
    if (SourceTextModule) new SourceTextModule(code, { identifier: rel })
    else new vm.Script(code.replace(/^\s*(?:import|export)[^\n]*$/gm, ''), { filename: rel })
  } catch (err) {
    const lineNo = (err.stack.match(/:([0-9]+)\n/) || [])[1]
    const line = lineNo ? (code.split('\n')[lineNo - 1] || '').trim().slice(0, 100) : ''
    real.push([rel, `[ESM] ${err.message}`.slice(0, 140), lineNo || '?', line])
  }
}

const L = []
L.push('# r3 自动扫描结果')
L.push('')
L.push(`- 扫描 md 文件：${files.length}`)
L.push(`- JS 代码块：${jsBlocks}（JSX 豁免 ${jsxSkipped} / TS 豁免 ${tsSkipped} / ESM 实校 ${esmChecked}）`)
L.push(`- 语法候选：${real.length}`)
L.push(`- 过时命中：${outdated.length}`)
L.push(`- 结构问题：${structErrors.length}`)
L.push('')
L.push('## 一、语法候选（需人工分诊：伪代码/片段可豁免）')
L.push('')
L.push('| # | 文件 | 行 | 报错 | 出错行 |')
L.push('|---|---|---|---|---|')
real.forEach(([f, msg, lineNo, line], i) => {
  L.push(`| ${i + 1} | ${f} | ${lineNo} | ${msg.replace(/\|/g, '\\|')} | \`${line.replace(/\|/g, '\\|')}\` |`)
})
L.push('')
L.push('## 二、过时表述命中')
L.push('')
for (const [f, l, hit] of outdated) L.push(`- ${f} :: ${l} :: ${hit}`)
L.push('')
L.push('## 三、结构问题')
L.push('')
for (const [f, m2] of structErrors) L.push(`- ${f} :: ${m2}`)
console.log(L.join('\n'))
