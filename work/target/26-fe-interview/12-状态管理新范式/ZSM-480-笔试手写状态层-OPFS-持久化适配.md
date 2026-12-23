---
title: [ZSM-480] 笔试：手写状态层 OPFS 持久化适配
date: 2026-11-20
categories: [状态管理新范式]
tags: [前端面试, 笔试题, ZSM]
type: 笔试题
---

## ZSM-480：手写状态层 OPFS 持久化适配
**答**：实现 OPFS（Origin Private File System）存储适配器 `createOPFSStorage(dir)`：1) 符合 persist 的 storage 接口：getItem/setItem/removeItem（异步）；2) 每个状态一个文件（`/state/${key}.json`），原子写：写临时文件 → rename（OPFS move 原子性）；3) 读取容错：文件不存在返回 null、JSON 损坏删除重读 null；4) 大状态（>5MB）自动分片存储（`key.part0/part1`，读取时拼接）；5) 能力检测：OPFS 不可用回退 IndexedDB/null（调用方降级）。

```javascript
export async function createOPFSStorage({ shardBytes = 5 * 1024 * 1024 } = {}) {
  const hasOPFS = 'storage' in navigator && 'getDirectory' in navigator.storage
  if (!hasOPFS) return null                                       // 能力检测 → 调用方降级

  const root = await navigator.storage.getDirectory()
  const dir = await root.getDirectoryHandle('state', { create: true })
  const enc = new TextEncoder()

  async function writeText(name, text) {
    const fh = await dir.getFileHandle(name, { create: true })
    const w = await fh.createWritable()
    await w.write(text)
    await w.close()
  }
  async function atomicWrite(name, text) {                         // 先写临时再 move（rename 原子）
    const tmpName = `${name}.tmp`
    await writeText(tmpName, text)
    const src = await dir.getFileHandle(tmpName)
    await src.move(dir, name)                                      // 规范重载：move(父目录句柄, 新文件名)
  }
  async function readText(name) {
    const fh = await dir.getFileHandle(name)
    return (await fh.getFile()).text()
  }
  function splitByBytes(text, limit) {                             // 按码点切分，不截断多字节字符
    const parts = []
    let cur = '', curBytes = 0
    for (const ch of text) {
      const n = enc.encode(ch).length
      if (cur && curBytes + n > limit) { parts.push(cur); cur = ''; curBytes = 0 }
      cur += ch; curBytes += n
    }
    if (cur) parts.push(cur)
    return parts
  }
  async function dropParts(base) {                                 // 清理分片
    for (let i = 0; ; i++) {
      try { await dir.removeEntry(`${base}.part${i}`) } catch { break }
    }
  }
  async function removeItem(key) {
    const base = sanitize(key)
    try { await dir.removeEntry(`${base}.json`) } catch { /* 幂等 */ }
    await dropParts(base)
  }
  async function getItem(key) {
    const base = sanitize(key)
    try {
      const meta = JSON.parse(await readText(`${base}.json`))
      if (meta && typeof meta === 'object' && typeof meta.__opfsShards === 'number') {
        const parts = []
        for (let i = 0; i < meta.__opfsShards; i++) parts.push(await readText(`${base}.part${i}`))
        try { return JSON.parse(parts.join('')) }
        catch { await removeItem(key); return null }               // 分片损坏 → 删除重读 null
      }
      return meta
    } catch (e) {
      if (e instanceof SyntaxError) { await removeItem(key); return null }   // JSON 损坏
      return null                                                  // 不存在 → null
    }
  }
  async function setItem(key, value) {
    const base = sanitize(key)
    const text = JSON.stringify(value)
    if (enc.encode(text).length <= shardBytes) {                   // 小状态：单文件
      await atomicWrite(`${base}.json`, text)
      await dropParts(base)
      return
    }
    const parts = splitByBytes(text, shardBytes)                   // 大状态：分片 + manifest
    for (let i = 0; i < parts.length; i++) await atomicWrite(`${base}.part${i}`, parts[i])
    await atomicWrite(`${base}.json`, JSON.stringify({ __opfsShards: parts.length }))
    for (let i = parts.length; ; i++) {                            // 清理旧的多余分片
      try { await dir.removeEntry(`${base}.part${i}`) } catch { break }
    }
  }

  return { getItem, setItem, removeItem }
}

function sanitize(key) { return key.replace(/[^a-zA-Z0-9_-]/g, '_') }
```
**评分点**：
- persist storage 接口契约（getItem/setItem/removeItem，全异步）
- 原子写协议（tmp + move）——直接写目标文件崩溃会留半截 JSON
- 读取三层容错（不存在 null / 损坏删除重读 / JSON parse 隔离）
- 能力检测返回 null（调用方降级到 IndexedDB/内存）——适配器不做降级决策
