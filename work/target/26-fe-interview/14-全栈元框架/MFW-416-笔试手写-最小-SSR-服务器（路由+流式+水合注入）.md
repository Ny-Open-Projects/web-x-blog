---
title: [MFW-416] 笔试：手写最小 SSR 服务器
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-416：最小 SSR 服务器
**答**：实现 `createMiniServer({ routes, render, assetDir, timeoutMs = 3000 } )`：1) 协商顺序（RBL-497/246）：hash 静态文件 → 退役/健康端点 → SSR 路由匹配 → SPA 回退 404 页；2) SSR 用 renderToPipeableStream 流式（Shell 先写 header——TTFB 前置）+ 整体 deadline（超时切精简错误流——已发头部不能换状态码，输出内联错误卡）；3) 水合数据注入（window.__PRESET__ 转义 `</script`——XSS）；4) 静态文件 immutable+1y / 页面 no-store（路径族分派表）；5) 优雅停机（SIGTERM 摘流排水——MFW-285）。

```javascript
import { renderToPipeableStream } from 'react-dom/server'

export function createMiniServer({ routes, render, assetDir, timeoutMs = 3000, staticFiles = {}, getState, log = console } = {}) {
  return (req, res) => {
    const p = new URL(req.url, 'http://localhost').pathname
    const t0 = Date.now()
    const asset = tryStatic(p, staticFiles)                      // ① hash 产物 immutable+1y
    if (asset) return pipeAsset(res, asset)
    if (p === '/healthz') return res.end('ok')
    const route = matchRoutes(routes, p)                          // ③ SSR 路由匹配
    if (!route) return sendShell404(res)                          // ④ SPA 回退/404 壳

    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    let done = false
    let abort = () => {}
    const timer = setTimeout(() => {                             // deadline：超时切精简错误流
      if (done || res.writableEnded) return
      abort()
      res.end(inlineTimeoutCard())                               // 已发头部不能换状态码 → 内联错误卡
      done = true
    }, timeoutMs)
    const stream = renderToPipeableStream(
      render(route, { budget: timeoutMs - (Date.now() - t0) }), {
        onShellReady() {
          if (res.writableEnded) return
          res.writeHead(200)
          injectState(res, getState?.(route) ?? {})              // 水合数据注入（</script 转义）
          stream.pipe(res)                                       // Shell 先写（TTFB 前置）
        },
        onShellError() { if (!res.headersSent) res.writeHead(500); res.end(miniError()) },
        onAllReady() { done = true; clearTimeout(timer) },       // 流完成即撤 deadline 定时器
        onError(e) { log.warn('seg', e) },                       // 段错不炸整页（降级卡语义）
      })
    abort = stream.abort ?? abort
    res.on('close', () => { done = true; clearTimeout(timer); abort() })      // 客户端断开→终止 DB 链
    res.on('finish', () => { done = true; clearTimeout(timer) })
  }
}
// —— 最小辅助实现（示意，真实项目替换为静态文件/路由表/模板层）——
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html; charset=utf-8' }
function tryStatic(p, files) { return files?.[p] ?? (p.startsWith('/assets/') ? { path: p, body: '' } : null) }
function pipeAsset(res, asset) {
  const ext = asset.path?.match(/\.[a-z0-9]+$/i)?.[0] ?? ''
  res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  res.end(asset.body ?? '')
}
function matchRoutes(routes, p) { return (routes ?? []).find((r) => r.path === p || r.path === `${p}/*`) ?? null }
function sendShell404(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end('<!doctype html><html><body>404</body></html>')
}
function injectState(res, state) {
  const json = JSON.stringify(state ?? {}).replace(/</g, '\\u003c')   // `</script` 注入防线
  res.write(`<script>window.__PRESET__=${json}</script>`)
}
function miniError() { return '<!doctype html><html><body>500</body></html>' }
function inlineTimeoutCard() { return '<div data-timeout="true">渲染超时，请重试</div>' }
```
**评分点**：
- 协商四层顺序正确（静态→健康→SSR→回退；头族分派）
- Shell 先写（TTFB 前置）+ deadline 后 inline 错误卡（头部已发不能改状态码——流式约束的正确处理）
- `</script` 转义（注入 XSS 经典点）
- res.close→abort（客户端断开传播到数据层——孤儿 IO 防线）
