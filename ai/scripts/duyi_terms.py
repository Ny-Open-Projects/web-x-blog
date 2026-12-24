#!/usr/bin/env python3
"""渡一前端大师课 P1 术语误写映射 —— 发布管线与扫描器的唯一事实源。

来源：ai/memory/duyi-tech-scan-detail.json 全量命中审计（1148 处）。
精确化要点：
- 复合文件名必须先于短规则替换，否则 `project 点 config 点 json`
  只修尾部会留下 `project 点 config.json`，仍是错的。
- `v node 点 js` 是 Vue 的 vnode.js，不是 Node.js，单独修成 vnode.js。
- `PM 二` 同时指空气质量 PM2.5 和进程管理器 PM2，先修 PM2.5 再兜底 PM2。
- 忽略大小写；只匹配「点」字口播转写，不碰本来就正确的 webpack / TypeScript / PM2。
"""
from __future__ import annotations

import re

# 顺序即优先级：长的、带前缀的复合规则在前，兜底短规则在后。
# 每项：(正则, 正确写法, 规则标签)
TERM_RULES = [
    (r"project\s*点\s*config\s*点\s*json", "project.config.json", "project.config.json"),
    (r"projector\s+config\s*点\s*json", "project.config.json", "project.config.json"),
    (r"project\s+config\s*点\s*json", "project.config.json", "project.config.json"),
    (r"ts\s*config\s*点\s*json", "tsconfig.json", "tsconfig.json"),
    (r"v\s*node\s*点\s*js", "vnode.js", "vnode.js"),
    (r"pm\s*二\s*点\s*五", "PM2.5", "PM2.5"),
    (r"pm\s*二\s*点\s*值", "PM2.5 值", "PM2.5"),
    (r"pm\s*二", "PM2", "PM2"),
    (r"patch\s*点\s*json", "package.json", "package.json"),
    (r"package\s*点\s*json", "package.json", "package.json"),
    (r"[dD]ate\s*点\s*json", "data.json", "data.json"),
    (r"data\s*点\s*json", "data.json", "data.json"),
    (r"app\s*点\s*json", "app.json", "app.json"),
    (r"config\s*点\s*json", "config.json", "config.json"),
    (r"index\s*点\s*html", "index.html", "index.html"),
    (r"dollar\s*开头", "$ 开头", "$ 开头"),
    (r"es\s*六", "ES6", "ES6"),
]

_COMPILED = [(re.compile(p, re.I), rep, label) for p, rep, label in TERM_RULES]


def normalize(text: str) -> tuple[str, list[tuple[str, str, str]]]:
    """按优先级替换术语误写，返回 (修正后文本, [(原文, 正确写法, 标签)])。

    逐规则替换而非逐规则匹配，避免复合规则与其子串兜底规则重复计数。
    """
    records: list[tuple[str, str, str]] = []
    for pattern, rep, label in _COMPILED:
        def _sub(m, rep=rep, label=label):
            records.append((m.group(0), rep, label))
            return rep
        text = pattern.sub(_sub, text)
    return text, records
