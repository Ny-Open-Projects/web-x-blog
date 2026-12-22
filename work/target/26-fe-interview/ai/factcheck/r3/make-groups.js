#!/usr/bin/env node
// 生成 r3 人工精读任务：45 卡/组，按分级优先（A → B → C），跳过 18/19/20 与已核查核心500
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '../../..')
const OUT = path.join(__dirname, 'groups')
const SKIP_TOP = ['18-', '19-', '20-', '_', 'ai']

const qi = JSON.parse(fs.readFileSync(path.join(ROOT, 'ai/quality-index.json'), 'utf8'))
const gradeOf = new Map()
for (const c of qi.cards) gradeOf.set(c.f, c.grade)
const core = new Set(qi.cards.filter((c) => c.grade === 'A' && qi.core500 && c.f).slice(0, 0).map((c) => c.f))

// core500：取 A 级前 500（quality-index 的 core500 字段只给数量）
const aList = qi.cards.filter((c) => c.grade === 'A')
const coreSet = new Set(aList.slice(0, 500).map((c) => c.f))

function walk(dir, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    const rel = path.relative(ROOT, p)
    if (e.isDirectory()) {
      if (dir === ROOT && SKIP_TOP.some((s) => e.name.startsWith(s))) continue
      walk(p, acc)
    } else if (e.name.endsWith('.md') && !e.name.startsWith('_') && !rel.includes('原卡全量索引')) acc.push(rel)
  }
  return acc
}

const all = walk(ROOT, [])
const pending = all.filter((f) => !coreSet.has(f))
const order = { A: 0, B: 1, C: 2 }
pending.sort((x, y) => {
  const gx = order[gradeOf.get(x)] ?? 3
  const gy = order[gradeOf.get(y)] ?? 3
  return gx - gy || x.localeCompare(y)
})

fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f))

const SIZE = 45
const groups = []
for (let i = 0; i < pending.length; i += SIZE) groups.push(pending.slice(i, i + SIZE))
groups.forEach((g, i) => {
  const name = `g${String(i + 1).padStart(3, '0')}.txt`
  fs.writeFileSync(path.join(OUT, name), g.join('\n') + '\n')
})

const ledger = ['group\tcards\tstatus\treport']
groups.forEach((g, i) => ledger.push(`g${String(i + 1).padStart(3, '0')}\t${g.length}\tpending\t-`))
fs.writeFileSync(path.join(__dirname, 'ledger.tsv'), ledger.join('\n') + '\n')

console.log(`总卡 ${all.length}，跳过核心500 ${coreSet.size}，待读 ${pending.length}，分组 ${groups.length}`)
