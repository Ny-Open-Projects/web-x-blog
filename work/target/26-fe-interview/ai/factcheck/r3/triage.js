#!/usr/bin/env node
// r3 分诊：把语法候选分成 故意演示 / 伪代码片段 / 围栏语言标错 / 真候选
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '../../..')
const IN = process.argv[2] || 'auto-scan.txt'
const scan = fs.readFileSync(path.join(__dirname, IN), 'utf8')
const rows = scan.split('\n').filter((l) => /^\| \d+ \|/.test(l))

const buckets = { demo: [], pseudo: [], fence: [], real: [] }

for (const row of rows) {
  const cells = row.split('|').map((s) => s.trim())
  const [, idx, file, lineNo, msg] = cells
  const abs = path.join(ROOT, file)
  if (!fs.existsSync(abs)) continue
  const src = fs.readFileSync(abs, 'utf8')

  // 定位包含该行的 js 代码块
  const blocks = [...src.matchAll(/```(?:js|javascript)\n([\s\S]*?)```/g)].map((m) => m[1])
  const target = blocks.find((b) => b.split('\n').some((l) => l.trim() === (cells[5] || '').replace(/^`|`$/g, '').trim()))

  const body = target || ''
  const nearErr = target ? target.split('\n')[Math.min(Number(lineNo) - 1, target.split('\n').length - 1)] || '' : ''

  // 规则 1：故意演示错误（注释里写明 SyntaxError / 报错 / TypeError）
  if (/SyntaxError|ReferenceError|抛错|报错|会报错|直接崩|不合法/.test(body) && /^[^/]*\)|function|const|let/.test(nearErr.trim())) {
    buckets.demo.push([idx, file, msg])
    continue
  }
  // 规则 2：伪代码占位（... 出现在参数或表达式里）
  if (/\(\s*\.\.\.\s*\)|,\s*\.\.\.\s*\)|\.\.\.\s*;|\bTODO\b|<[\u4e00-\u9fa5]+>/.test(body)) {
    buckets.pseudo.push([idx, file, msg])
    continue
  }
  // 规则 3：围栏语言标错（js 围栏里其实是 CSS/HTML/伪代码）
  if (/^\s*[.#@][\w-]+\s*[\{,]|^\s*[\w-]+\s*:\s*[^=]+;\s*$/m.test(body) && !/function|const |let |=>/.test(body)) {
    buckets.fence.push([idx, file, msg])
    continue
  }
  // 规则 4：顶层 return/await 的片段（函数体被省略）
  if (/Illegal return|await is only valid/.test(msg)) {
    buckets.pseudo.push([idx, file, msg])
    continue
  }
  buckets.real.push([idx, file, msg])
}

const L = ['# r3 语法候选分诊', '']
L.push(`合计 ${rows.length}：故意演示 ${buckets.demo.length} / 伪代码片段 ${buckets.pseudo.length} / 围栏语言标错 ${buckets.fence.length} / 待定真候选 ${buckets.real.length}`)
L.push('', '## 待定真候选', '')
buckets.real.forEach(([i, f, m]) => L.push(`- #${i} ${f} :: ${m}`))
L.push('', '## 围栏语言标错（把 js 改成实际语言即可）', '')
buckets.fence.forEach(([i, f, m]) => L.push(`- #${i} ${f} :: ${m}`))
L.push('', '## 故意演示（豁免）', '')
buckets.demo.forEach(([i, f]) => L.push(`- #${i} ${f}`))
L.push('', '## 伪代码片段（豁免）', '')
buckets.pseudo.forEach(([i, f]) => L.push(`- #${i} ${f}`))
const OUT = IN.replace('.txt','').replace('auto-scan','triage') + '.md'
fs.writeFileSync(path.join(__dirname, OUT), L.join('\n'))
console.log('→', OUT)
console.log(`demo ${buckets.demo.length} / pseudo ${buckets.pseudo.length} / fence ${buckets.fence.length} / real ${buckets.real.length}`)
