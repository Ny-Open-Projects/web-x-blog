---
title: [AGT-539] 手写草稿 parts 模型：mention 校验、资产登记、序列化、长度预算？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-539：手写草稿 parts 模型：mention 校验、资产登记、序列化、长度预算

**需求与边界**：
- 输入：parts 数组（text/mention/image/file），mentions 与 assets 需登记校验；输出：协议字符串与预算检查。
- 边界要求：① mention 必须引用已校验对象（未选完的输入态拒绝发送）；② 图片需先上传拿 assetId（未上传完成阻塞发送并显示进度）；③ 总预算（文本字符 + 附件隐含 token）超限提示；④ 序列化转义正文中的伪标记（防用户文本里写 @kb: 被误解析）。

**答**：
```javascript
// 正文里的伪标记转义：把 @ 加倍（@kb: → @@kb:）；解析端先识别 mention，再把连续两个 @ 还原成一个
const escapeMarker = (s) => s.replace(/(@+)(kb|agent):/g, (_, at, kind) => at + at + kind + ':');
const unescapeMarker = (s) => s.replace(/@@/g, '@');
function serializeParts(parts, { maxChars = 20000 } = {}) {
  const out = []; let chars = 0; const assets = [];
  for (const p of parts) {
    if (p.type === 'text') {
      const t = escapeMarker(String(p.value ?? ''));      // 转义伪标记
      out.push(t); chars += t.length;
    } else if (p.type === 'mention') {
      if (!p.ref?.id) throw Object.assign(new Error('mention 未选完'), { code: 'MENTION_INCOMPLETE' });   // 输入态校验
      const token = `@${p.ref.kind}:${p.ref.id}`;
      out.push(token); chars += token.length;
    } else if (p.type === 'image' || p.type === 'file') {
      if (!p.assetId)                                  // 阻塞发送（progress 供界面显示上传进度）
        throw Object.assign(new Error('附件上传中'), { code: 'ASSET_UPLOADING', progress: p.progress ?? null });
      assets.push(p.assetId);
      out.push(`[asset:${p.assetId}]`); chars += 500;  // 附件隐含预算
    } else {
      throw new Error(`未知 part 类型：${p.type}`);       // 不静默丢内容
    }
  }
  const text = out.join('');
  if (chars > maxChars)
    throw new Error(`超出预算 ${chars}/${maxChars}，请精简或拆分提问`);
  return { text, assets, chars };
}
```

**评分点**:
- 发送前置校验完整：mention 未选完、附件未上传均阻塞并给出明确错误。
- 用户正文中的伪标记被转义（防注入解析错位）。
- 预算计入附件隐含 token，超限给出量化提示而非静默截断。

