#!/usr/bin/env python3
"""G27 合并组装：按 MERGE_CONTRACT v4-M 把 scaffold 与六个成员拼成合并篇。"""
import re
import sys

BLOG = "/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/ai-agent"
SCAFFOLD = "/Users/Wang/Code/github/web-x-blog/ai/state/merge-aiagent/G27_scaffold.md"
OUT = BLOG + "/0350-工作流六大节点：LLM、模板、检索、代码、插件与HTTP.md"

SLUGS = {
    "0350": "0350-12-06-工作流大语言模型节点的设计与实现",
    "0351": "0351-12-07-模板转换节点的设计与实现",
    "0352": "0352-12-08-知识库检索节点的设计与实现",
    "0353": "0353-12-09-Python代码节点的设计与实现",
    "0354": "0354-12-10-扩展插件节点的设计与实现",
    "0355": "0355-12-11-HTTP请求节点的设计与实现",
}


def read(slug):
    with open(f"{BLOG}/{slug}.md", encoding="utf-8") as f:
        return f.read()


def demote(text):
    out, in_fence = [], False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            out.append(line)
        elif not in_fence and line.startswith("### "):
            out.append("#" + line)
        elif not in_fence and line.startswith("## "):
            out.append("#" + line)
        else:
            out.append(line)
    return "\n".join(out)


def member_body(text):
    # 去掉 front-matter 与 H1，取到「## 代码」之前
    end_fm = text.find("\n---\n", 4) + 5
    rest = text[end_fm:]
    h1_end = rest.index("\n", rest.index("# AI Agent全面进阶")) + 1
    idx = rest.index("\n## 代码\n")
    return demote(rest[h1_end:idx]).strip("\n")


def member_section(text, start, end):
    i0 = text.index("\n" + start + "\n") + len(start) + 2
    i1 = text.index("\n" + end + "\n")
    return text[i0:i1].strip("\n")


def strip_bash(seg):
    return re.sub(r"```bash\npip install -r requirements.txt\npython app/http/app\.py\n```\n?", "", seg).strip("\n")


def main():
    scaffold = open(SCAFFOLD, encoding="utf-8").read()
    for k, slug in SLUGS.items():
        t = read(slug)
        scaffold = scaffold.replace("{{BODY:%s}}" % k, member_body(t))
        scaffold = scaffold.replace("{{CODE:%s}}" % k, member_section(t, "## 代码", "## API 速览"))
        scaffold = scaffold.replace("{{DEMO:%s}}" % k, strip_bash(member_section(t, "## Demo 示例", "## 面试可能被问到的问题")))
    assert not re.search(r"\{\{(BODY|CODE|DEMO):", scaffold), "存在未替换占位符"
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(scaffold)
    print("written", OUT, len(scaffold.encode()))


if __name__ == "__main__":
    sys.exit(main())
