#!/usr/bin/env node
// 按 reports/ 实际落盘情况重建 ledger.tsv
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const groups = fs.readdirSync(path.join(DIR, 'groups')).filter((f) => /^g\d+\.txt$/.test(f)).sort()
const lines = ['group\tcards\tstatus\treport']
for (const g of groups) {
  const name = g.replace('.txt', '')
  const cards = fs.readFileSync(path.join(DIR, 'groups', g), 'utf8').trim().split('\n').length
  const rep = path.join(DIR, 'reports', `${name}.md`)
  let status = 'pending'
  if (fs.existsSync(rep)) {
    const t = fs.readFileSync(rep, 'utf8')
    status = /状态：完成/.test(t) ? 'done' : 'partial'
  }
  lines.push(`${name}\t${cards}\t${status}\t${status === 'pending' ? '-' : `reports/${name}.md`}`)
}
fs.writeFileSync(path.join(DIR, 'ledger.tsv'), lines.join('\n') + '\n')
const done = lines.filter((l) => l.includes('\tdone\t')).length
const partial = lines.filter((l) => l.includes('\tpartial\t')).length
console.log(`done ${done} / partial ${partial} / total ${groups.length}`)
