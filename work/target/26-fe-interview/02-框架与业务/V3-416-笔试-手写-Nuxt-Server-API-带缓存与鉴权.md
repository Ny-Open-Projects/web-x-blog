---
title: [V3-416] 笔试：手写 Nuxt Server API（鉴权 + 缓存 + 错误规范）
date: 2026-11-19
categories: [Vue3]
tags: [前端面试, 笔试题, 06]
type: 笔试题
---

## V3-416：笔试：手写 Nuxt Server API（鉴权 + 缓存 + 错误规范）
**答**：在 `server/api/goods/[id].get.ts` 中实现：从 cookie 鉴权（未登录 401）；读取商品数据走 Nitro 缓存（5 分钟，swr）；商品不存在返回 404（createError）；响应带 ETag，If-None-Match 命中返回 304。

```javascript
// 只缓存业务数据读取；鉴权与 ETag/304 每次请求都执行，不能被缓存
const getGoodsCached = defineCachedFunction(
  async (id) => await getGoods(id),
  { maxAge: 300, swr: true, name: 'goods', getKey: (id) => id },
)

export default defineEventHandler(async (event) => {
  const token = parseCookies(event).token
  if (!token || !verifyToken(token)) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  const id = getRouterParam(event, 'id')
  const goods = await getGoodsCached(id) // 业务数据源（仅这一层走 Nitro 缓存）
  if (!goods) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  const etag = `"${goods.version}"`
  setHeader(event, 'ETag', etag)
  if (getHeader(event, 'if-none-match') === etag) {
    setResponseStatus(event, 304)
    return null // 304 无体
  }
  return { code: 0, data: goods }
})
```
**评分点**：
- defineCachedFunction 只缓存业务数据（defineCachedEventHandler 会连鉴权/304 一起缓存，导致越权与空响应）。
- createError 保持 HTTP 语义（401/404），前端可统一处理。
- ETag/304 流程完整（弱 ETag 版本号即可）。
- 304 返回空体这一细节。
