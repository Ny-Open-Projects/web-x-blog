---
title: [NODE-801] 笔试题——实现 BFF 协议转换层（REST↔gRPC 双桥）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-801：手写协议转换层

**需求与边界**：
- 需求：REST↔gRPC 双桥（NODE-702）——① REST 请求转 gRPC 调用（字段映射 schema 化）；② gRPC 响应转 REST（驼峰/嵌套展开）；③ 错误码映射（gRPC status → HTTP——NODE-676 错误码联动）；④ deadline 传播（双协议贯穿）。
- 边界：① 字段映射表驱动（配置化——非硬编码 per 接口）；② streaming gRPC 的 REST 降级（SSE 转换——NODE-716）；③ 错误映射表完整（16 个 gRPC status 全覆盖）。

**答**：
```javascript
import * as grpc from '@grpc/grpc-js';

// 边界②：streaming gRPC 的 REST 降级——服务端流转 SSE（NODE-716）
function streamToSse(route, req, res) {
  const msg = mapFields(req.body, route.reqMap);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache', Connection: 'keep-alive',
  });
  const call = client[route.method](msg, { deadline: Date.now() + remaining() });
  call.on('data', (chunk) => res.write(`data: ${JSON.stringify(mapFields(chunk, route.resMap))}\n\n`));
  call.on('error', (err) => {
    const http = GRPC_TO_HTTP[err.code] ?? 500;
    const message = http >= 500 ? '上游服务异常，请稍后重试' : (err.details || '请求失败');
    res.write(`event: error\ndata: ${JSON.stringify({ code: `RPC-${err.code}`, message })}\n\n`);
    res.end();
  });
  call.on('end', () => res.end());
  req.on?.('close', () => call.cancel?.());             // 客户端断开：取消上游流
  return call;
}
// gRPC status → HTTP（16 个 status 全覆盖；按 code.proto 的 HTTP 映射）
const GRPC_TO_HTTP = {
  [grpc.status.OK]: 200,
  [grpc.status.CANCELLED]: 499, [grpc.status.UNKNOWN]: 500,
  [grpc.status.INVALID_ARGUMENT]: 400, [grpc.status.DEADLINE_EXCEEDED]: 504,
  [grpc.status.NOT_FOUND]: 404, [grpc.status.ALREADY_EXISTS]: 409,
  [grpc.status.PERMISSION_DENIED]: 403, [grpc.status.RESOURCE_EXHAUSTED]: 429,
  [grpc.status.FAILED_PRECONDITION]: 400, [grpc.status.ABORTED]: 409,
  [grpc.status.OUT_OF_RANGE]: 400, [grpc.status.UNIMPLEMENTED]: 501,
  [grpc.status.INTERNAL]: 500, [grpc.status.UNAVAILABLE]: 503,
  [grpc.status.DATA_LOSS]: 500, [grpc.status.UNAUTHENTICATED]: 401,
};
function restToGrpc(route, req) {
  const msg = mapFields(req.body, route.reqMap);       // schema 映射（配置驱动）
  const deadline = remaining();                        // 
  return new Promise((resolve, reject) => {
    // 一元调用走回调：client 方法返回的 call 对象不派发 data / error 事件，挂 on('data') 永远等不到
    client[route.method](msg, { deadline: Date.now() + deadline }, (err, res) => {
      if (err) {
        const http = GRPC_TO_HTTP[err.code] ?? 500;
        // 5xx 只回通用文案，上游 details 不放进错误对象/响应（排查走服务端日志与 trace），避免内部细节外泄
        const message = http >= 500 ? '上游服务异常，请稍后重试' : (err.details || '请求失败');
        return reject(new AppError(`RPC-${err.code}`, message, {
          http, retryable: err.code === grpc.status.UNAVAILABLE,
        }));
      }
      resolve(mapFields(res, route.resMap));           // 响应映射（驼峰 / 嵌套展开——客户端友好）
    });
  });
}
```

**评分点**:
- 映射表 schema 化驱动（非硬编码——ENG-247 契约）。
- 错误码映射表完整 + retryable 语义（NODE-676）。
- deadline 双协议贯穿。
- 响应字段反向映射（驼峰/嵌套——客户端友好）。
