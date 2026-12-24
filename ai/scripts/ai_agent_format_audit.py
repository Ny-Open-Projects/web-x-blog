#!/usr/bin/env python3
"""按 AI_AGENT_BLOG_CONTRACT.md v4 对成稿做格式自检。

只做只读检查，不修改文件。代码块内的内容不参与标点 / 标题检查。
退出码 0 表示全部通过，非 0 表示存在返工项。
"""
import re
import sys

FIXED_SECTIONS = [
    "纲要",
    "代码",
    "API 速览",
    "Demo 示例",
    "面试可能被问到的问题",
    "参考文档",
    "总结",
]
ENDING_RE = re.compile(
    r"^相关度：\d+%。是否需要继续：(是|否)。代码是否可运行：(是|否)。$"
)
BOLD_LINE_RE = re.compile(r"^\*\*(.+)\*\*$")
CURLY = {"“", "”", "‘", "’"}
HTML_ENTITY_RE = re.compile(r"&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);")


def strip_fences(text):
    """返回 (正文行列表, 围栏是否为偶数, 围栏数)。代码块内容替换为空行以保留行号。"""
    out = []
    in_fence = False
    fence_count = 0
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            fence_count += 1
            out.append("")
        elif in_fence:
            out.append("")
        else:
            out.append(line)
    return out, in_fence is False, fence_count


def section_positions(lines):
    """定位固定栏目的行号。"""
    pos = {}
    for i, line in enumerate(lines):
        m = re.match(r"^## (.+)$", line)
        if m:
            title = m.group(1).strip()
            if title in FIXED_SECTIONS and title not in pos:
                pos[title] = i
    return pos


def audit(path):
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()

    problems = []

    # front-matter
    if not text.startswith("---\n"):
        problems.append("front-matter 未以 --- 开头")
        fm = ""
    else:
        end = text.find("\n---\n", 4)
        fm = text[4:end] if end != -1 else ""
        if end == -1:
            problems.append("front-matter 未闭合")
    for key in ("title", "date", "categories", "tags"):
        if not re.search(r"^%s:" % key, fm, re.M):
            problems.append("front-matter 缺少 %s" % key)

    m = re.search(r'^title:\s*"?(AI Agent全面进阶: .+?)"?\s*$', fm, re.M)
    if not m:
        problems.append("title 不符合 'AI Agent全面进阶: ...' 格式")
    else:
        title = m.group(1)
        if not re.search(r"^# AI Agent全面进阶: .+$", text, re.M):
            problems.append("H1 缺失或与 title 不一致")

    lines, fences_balanced, fence_count = strip_fences(text)
    if not fences_balanced:
        problems.append("代码围栏未闭合（奇数个 ```）")

    # 固定节序
    pos = section_positions(lines)
    missing = [s for s in FIXED_SECTIONS if s not in pos]
    if missing:
        problems.append("缺少固定栏目: %s" % ", ".join(missing))
    else:
        seq = [pos[s] for s in FIXED_SECTIONS]
        if seq != sorted(seq):
            problems.append("固定栏目顺序错误: %s" % [(s, pos[s]) for s in FIXED_SECTIONS])
    if "参考文档" in pos and "总结" in pos and pos["参考文档"] > pos["总结"]:
        problems.append("参考文档未置于总结之前")

    # 面试题数量与结构
    q_count = 0
    if "面试可能被问到的问题" in pos:
        start = pos["面试可能被问到的问题"] + 1
        end = pos.get("参考文档", len(lines))
        block = lines[start:end]
        q_count = sum(1 for ln in block if BOLD_LINE_RE.match(ln.strip()))
        if not (14 <= q_count <= 17):
            problems.append("面试题数量 %d 不在 14-17 之间" % q_count)
    else:
        problems.append("无法统计面试题：缺少面试栏目")

    # 标题数字序号
    for ln in lines:
        hm = re.match(r"^#{1,6}\s+\d+[.、)]", ln)
        if hm:
            problems.append("标题含数字序号: %s" % ln.strip())

    # 正文标点洁癖
    for idx, ln in enumerate(lines, 1):
        if "——" in ln:
            problems.append("第 %d 行含破折号 ——: %s" % (idx, ln.strip()[:60]))
        bad_curly = sorted(CURLY.intersection(ln))
        if bad_curly:
            problems.append("第 %d 行含弯引号 %s: %s" % (idx, "".join(bad_curly), ln.strip()[:60]))
        if HTML_ENTITY_RE.search(ln):
            problems.append("第 %d 行含 HTML 实体: %s" % (idx, ln.strip()[:60]))

    # 公式配套基础
    has_formula = bool(re.search(r"\$[^$]+\$", text)) or "$$" in text
    if has_formula and "符号基础" not in text:
        problems.append("含公式但未补充 符号基础")

    # 结尾行
    tail = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not tail or not ENDING_RE.match(tail[-1]):
        problems.append("结尾行格式不符合契约: %s" % (tail[-1] if tail else "<空>"))

    return {
        "path": path,
        "fences": fence_count,
        "questions": q_count,
        "has_formula": has_formula,
        "problems": problems,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法: ai_agent_format_audit.py <blog.md> [blog2.md ...]")
        sys.exit(2)
    failed = False
    for p in sys.argv[1:]:
        r = audit(p)
        print("=== %s" % r["path"])
        print("围栏: %d  面试题: %d  公式: %s" %
              (r["fences"], r["questions"], "是" if r["has_formula"] else "否"))
        if r["problems"]:
            failed = True
            for pr in r["problems"]:
                print("  [FAIL] %s" % pr)
        else:
            print("  [OK] 全部通过")
    sys.exit(1 if failed else 0)
