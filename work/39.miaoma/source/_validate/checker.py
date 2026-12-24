# -*- coding: utf-8 -*-
"""
单篇 blog 检查器
结构层：frontmatter / 标题层级 / 代码围栏闭合 / 链接与图片 / AI 味残留
代码层：围栏代码块分三类（noncode / fragment / complete），
        complete 走 Docker 真编译，fragment 只做语法与括号校验，
        Java 缺失依赖导致的 cannot find symbol 不算硬错。
"""
import json
import os
import re
import subprocess
import hashlib

DEFAULTS = {
    "max_docker_blocks_per_file": 12,
    "docker_timeout_sec": 60,
    "file_timeout_sec": 90,
    "images": {
        "js": "node:20-alpine",
        "ts": "vld-ts:5",
        "py": "python:3.12-alpine",
        "java": "eclipse-temurin:21",
        "sh": "node:20-alpine",
    },
    "brand_words": ["妙码", "博学谷", "黑马", "尚硅谷", "讲师", "同学们", "本课程"],
    "cross_refs": ["上一篇", "下一篇", "上一篇文章", "下一篇文章"],
    "template_phrases": ["综上所述", "总而言之", "通过本文", "让我们一起", "值得注意的是", "总的来说"],
}

FENCE_RE = re.compile(r"^(\s*)(`{3,}|~{3,})\s*([^\s`~]*)\s*(.*)$")

NONCODE_LANGS = {
    "", "text", "txt", "plain", "plaintext", "output", "log", "console", "tree",
    "http", "diff", "patch", "mermaid", "md", "markdown", "csv", "ini", "env",
    "properties", "toml", "prompt", "jsonc5", "java-output",
}

LANG_ALIAS = {
    "javascript": "js", "js": "js", "mjs": "js", "cjs": "js", "node": "js",
    "typescript": "ts", "ts": "ts", "tsx": "tsx", "jsx": "jsx",
    "python": "py", "py": "py", "python3": "py",
    "java": "java",
    "sh": "sh", "bash": "sh", "shell": "sh", "zsh": "sh", "ksh": "sh",
    "sql": "sql", "mysql": "sql", "postgresql": "sql", "pgsql": "sql",
    "json": "json", "json5": "json",
    "yaml": "yaml", "yml": "yaml",
    "html": "html", "xml": "html", "vue": "html", "svelte": "html", "svg": "html",
    "css": "css", "scss": "css", "less": "css",
    "dockerfile": "docker", "docker": "docker",
    "nginx": "conf", "conf": "conf",
}

PLACEHOLDER_LINE_RE = re.compile(
    r"^(?://|#|/\*|\*|<!--|--)?\s*"
    r"(?:\.{3,}|…+|省略|其他代码|其余代码|略|同上|此处省略|其他配置|剩余代码|省略若干)"
    r"\s*(?:\*/|-->)?$"
)
PLACEHOLDER_INLINE_RE = re.compile(r"(?://|#|<!--|/\*)\s*(?:省略|其他代码|其余代码|\.\.\.\s*省略)")

JAVA_SYNTAX_PAT = re.compile(
    r"expected|illegal start|reached end of file|class, interface|"
    r"unclosed string|not a statement|invalid method declaration|"
    r"malformed|illegal character|> expected|identifier expected",
    re.I,
)
JAVA_CONTEXT_PAT = re.compile(
    r"cannot find symbol|does not exist|cannot access|package .* does not exist|"
    r"cannot be applied|incompatible types|no suitable method",
    re.I,
)

HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
JSX_TAG_RE = re.compile(r"<[A-Z][\w.]*[\s/>]|</[A-Z][\w.]*>|<>|</>")
ESM_RE = re.compile(r"^\s*(import|export)\s", re.M)


def norm_lang(raw):
    t = (raw or "").strip().lower()
    t = t.split("{")[0].strip(" :;")
    return LANG_ALIAS.get(t, t if t in NONCODE_LANGS else t)


def is_noncode(lang):
    return lang in NONCODE_LANGS


def has_placeholder(code):
    for line in code.splitlines():
        s = line.strip()
        if not s:
            continue
        if len(s) <= 32 and PLACEHOLDER_LINE_RE.match(s):
            return True
        if PLACEHOLDER_INLINE_RE.search(s):
            return True
    return False


def parse_blocks(lines):
    """返回 (blocks, unclosed)。行号从 1 开始。"""
    blocks, cur, unclosed = [], None, None
    for no, line in enumerate(lines, 1):
        m = FENCE_RE.match(line)
        if cur is None:
            if m:
                cur = {"lang": norm_lang(m.group(3)), "info": (m.group(3) or ""),
                       "start": no, "body": [], "mark": m.group(2)}
        else:
            if m and m.group(2)[0] == cur["mark"][0] and len(m.group(2)) >= len(cur["mark"]) \
                    and not (m.group(3) or "").strip():
                cur["end"] = no
                cur["code"] = "\n".join(cur.pop("body"))
                blocks.append(cur)
                cur = None
            else:
                cur["body"].append(line)
    if cur is not None:
        cur["end"] = None
        cur["code"] = "\n".join(cur.pop("body"))
        unclosed = cur
        blocks.append(cur)
    for i, b in enumerate(blocks, 1):
        b["idx"] = i
    return blocks, unclosed


def mask_code(text, blocks):
    """把代码块内容替换成空行，便于在正文里做文本检查。"""
    lines = text.splitlines()
    for b in blocks:
        e = b.get("end") or len(lines)
        for i in range(b["start"] - 1, min(e, len(lines))):
            lines[i] = ""
    return "\n".join(lines)


def classify(block):
    lang = block["lang"]
    code = block["code"]
    if is_noncode(lang) or not code.strip():
        return "noncode"
    if has_placeholder(code):
        return "fragment"
    if lang in ("java",):
        # 没有类定义的一定是片段
        if not re.search(r"\b(class|interface|enum|record)\s+\w+", code):
            return "fragment"
        if code.count("{") != code.count("}"):
            return "fragment"
        return "complete"
    if lang in ("sql", "yaml", "html", "css", "docker", "conf"):
        return "fragment"
    if lang in ("jsx", "tsx"):
        return "complete" if code.count("{") == code.count("}") else "fragment"
    # js/ts/py/sh/json 即使是片段也能做语法检查，按可编译处理，报错时按片段降级
    return "complete"


def bracket_balance(code):
    """近似括号配对：忽略字符串与单行注释。返回 (ok, msg)"""
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    i, n = 0, len(code)
    in_s = None
    while i < n:
        ch = code[i]
        if in_s:
            if ch == "\\":
                i += 2
                continue
            if ch == in_s:
                in_s = None
            i += 1
            continue
        if ch in "\"'`":
            in_s = ch
            i += 1
            continue
        if code.startswith("//", i):
            j = code.find("\n", i)
            i = n if j < 0 else j
            continue
        if code.startswith("/*", i):
            j = code.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if ch in "([{":
            stack.append((ch, i))
        elif ch in ")]}":
            if not stack:
                line = code[:i].count("\n") + 1
                return False, "第 %d 行多余的 %s" % (line, ch)
            op, pos = stack.pop()
            if pairs[ch] != op:
                line = code[:i].count("\n") + 1
                return False, "第 %d 行 %s 与第 %d 行 %s 不匹配" % (
                    line, ch, code[:pos].count("\n") + 1, op)
        i += 1
    if stack:
        op, pos = stack[-1]
        line = code[:pos].count("\n") + 1
        return False, "第 %d 行的 %s 未闭合" % (line, op)
    return True, ""


def docker_available():
    try:
        r = subprocess.run(["docker", "info", "--format", "{{.ServerVersion}}"],
                           capture_output=True, text=True, timeout=20)
        return r.returncode == 0
    except Exception:
        return False


class CodeRunner(object):
    """把同一篇里同语言的代码块塞进一个容器里批量校验。"""

    def __init__(self, cfg, workroot):
        self.cfg = cfg
        self.workroot = workroot

    def _write(self, d, name, code):
        p = os.path.join(d, name)
        with open(p, "w", encoding="utf-8", newline="\n") as f:
            f.write(code if code.endswith("\n") else code + "\n")
        return p

    def run_group(self, lang, items, wd):
        """items: [(block, filename)] 返回 {idx: (rc, output)}"""
        imgs = self.cfg["images"]
        cmds, tool = [], lang
        if lang in ("js",):
            img = imgs["js"]
            for b, fn in items:
                cmds.append("node --check %s" % fn)
        elif lang in ("ts", "tsx"):
            img = imgs["ts"]
            for b, fn in items:
                cmds.append("tsc --noEmit --noResolve --skipLibCheck --target es2020 "
                            "--module esnext --jsx preserve %s" % fn)
        elif lang == "py":
            img = imgs["py"]
            for b, fn in items:
                cmds.append("python3 -m py_compile %s" % fn)
        elif lang == "java":
            img = imgs["java"]
            for b, fn in items:
                cmds.append("javac -encoding UTF-8 -d out %s" % fn)
        elif lang == "sh":
            img = imgs["sh"]
            for b, fn in items:
                cmds.append("sh -n %s" % fn)
        else:
            return {}

        parts = ["set +e", "mkdir -p out" if lang == "java" else "true"]
        for b, fn in items:
            cmd = cmds[[x[0]["idx"] for x in items].index(b["idx"])]
            parts.append('echo "==B%d=="' % b["idx"])
            parts.append('%s > .o 2>&1' % cmd)
            parts.append('echo "==RC$?=="')
            parts.append('head -n 6 .o | sed "s/^/  /"')
        script = "\n".join(parts)
        sp = os.path.join(wd, "_run.sh")
        with open(sp, "w", encoding="utf-8", newline="\n") as f:
            f.write(script.replace("\r", ""))

        mount = "%s:/w" % wd.replace("\\", "/")
        try:
            r = subprocess.run(
                ["docker", "run", "--rm", "-v", mount, "-w", "/w", img,
                 "sh", "-c", "sh _run.sh"],
                capture_output=True, timeout=self.cfg["docker_timeout_sec"],
            )
            out = (r.stdout or b"").decode("utf-8", "replace") + \
                  (r.stderr or b"").decode("utf-8", "replace")
        except subprocess.TimeoutExpired:
            return {b["idx"]: (-9, "Docker 校验超时（%ds）" % self.cfg["docker_timeout_sec"])
                    for b, _ in items}
        except Exception as e:
            return {b["idx"]: (-8, "Docker 调用失败：%s" % e) for b, _ in items}

        res, cur_idx, cur_rc, buf = {}, None, None, []
        for line in out.splitlines():
            m = re.match(r"==B(\d+)==", line)
            if m:
                if cur_idx is not None:
                    res[cur_idx] = (cur_rc if cur_rc is not None else -1, "\n".join(buf).strip())
                cur_idx, cur_rc, buf = int(m.group(1)), None, []
                continue
            m = re.match(r"==RC(-?\d+)==", line)
            if m and cur_idx is not None:
                cur_rc = int(m.group(1))
                continue
            if cur_idx is not None:
                buf.append(line.strip())
        if cur_idx is not None:
            res[cur_idx] = (cur_rc if cur_rc is not None else -1, "\n".join(buf).strip())
        return res


class Checker(object):
    def __init__(self, cfg=None, blog_dir=None, workroot=None):
        self.cfg = dict(DEFAULTS)
        if cfg:
            self.cfg.update(cfg)
        self.blog = os.path.abspath(blog_dir or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "blog"))
        self.workroot = workroot or os.path.join(os.environ.get("LOCALAPPDATA", "/tmp"), "Temp", "vld_work")
        self.runner = CodeRunner(self.cfg, self.workroot)
        self.docker_ok = None

    def check(self, rel_path):
        t0 = __import__("time").time()
        path = os.path.join(self.blog, rel_path)
        group = rel_path.split(os.sep)[0] if os.sep in rel_path else ""
        res = {"file": rel_path.replace("\\", "/"), "group": group, "p0": [], "p1": [], "p2": [],
               "blocks": {"total": 0, "complete": 0, "fragment": 0, "noncode": 0, "compiled": 0},
               "duration": 0.0, "note": ""}
        try:
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                text = f.read()
        except Exception as e:
            res["p0"].append({"kind": "io", "line": 0, "msg": "文件读不了：%s" % e})
            res["state"] = "p0"
            return res

        lines = text.splitlines()
        blocks, unclosed = parse_blocks(lines)
        if unclosed:
            res["p0"].append({"kind": "fence", "line": unclosed["start"],
                              "msg": "代码围栏未闭合（第 %d 行开始，文件到结尾都没有收口）" % unclosed["start"]})

        prose = mask_code(text, blocks)
        plines = prose.splitlines()

        # frontmatter（这批 blog 本来就不带 frontmatter，只在有开头 --- 的情况下校验闭合）
        if plines and plines[0].strip() == "---":
            try:
                end = [i for i, l in enumerate(plines[1:], 1) if l.strip() == "---"][0]
            except IndexError:
                end = 0
                res["p2"].append({"kind": "frontmatter", "line": 1, "msg": "frontmatter 未闭合"})
            fm = "\n".join(plines[1:end]) if end else ""
            if end and "title" not in fm:
                res["p2"].append({"kind": "frontmatter", "line": 1, "msg": "frontmatter 缺 title"})

        # 标题层级
        heads, prev = [], 0
        for i, l in enumerate(plines, 1):
            m = HEADING_RE.match(l.strip())
            if not m:
                continue
            lv = len(m.group(1))
            heads.append((lv, i, m.group(2)))
            if prev and lv - prev > 1:
                res["p2"].append({"kind": "heading", "line": i,
                                  "msg": "标题跳级 h%d → h%d（%s）" % (prev, lv, m.group(2)[:30])})
            prev = lv
        h1 = [h for h in heads if h[0] == 1]
        if not h1:
            res["p2"].append({"kind": "heading", "line": 1, "msg": "缺一级标题"})
        elif len(h1) > 1:
            res["p2"].append({"kind": "heading", "line": h1[1][1], "msg": "多个一级标题（共 %d 个）" % len(h1)})

        # 语言标注 / 代码块
        langs = {}
        for b in blocks:
            langs[b["lang"] or "(none)"] = langs.get(b["lang"] or "(none)", 0) + 1
            if b.get("end") is None:
                continue
            if not b["lang"]:
                res["p2"].append({"kind": "fence", "line": b["start"], "msg": "代码块缺语言标注"})
                b["cls"] = "noncode"
            else:
                b["cls"] = classify(b)
                # 标成 ts/js 却写了 JSX 的，降为片段并提示标注错误
                if b["lang"] in ("ts", "js") and JSX_TAG_RE.search(b["code"]):
                    b["cls"] = "fragment"
                    res["p2"].append({"kind": "fence", "line": b["start"],
                                      "msg": "代码含 JSX，语言应标 tsx/jsx（现标 %s）" % b["lang"]})
            res["blocks"][b["cls"]] += 1
        res["blocks"]["total"] = len([b for b in blocks if b.get("end") is not None])

        # 文本层
        if not unclosed:
            base = os.path.dirname(path)
            for m in LINK_RE.finditer(prose or text):
                target = m.group(1)
                if re.match(r"^(https?:|mailto:|#|data:)", target):
                    continue
                t = target.split("#")[0]
                if not t:
                    continue
                p = os.path.normpath(os.path.join(base, t.replace("/", os.sep)))
                if not os.path.exists(p):
                    line = (prose or text)[:m.start()].count("\n") + 1
                    res["p2"].append({"kind": "link", "line": line, "msg": "引用不存在的文件：%s" % target})

        for w in self.cfg["brand_words"]:
            for i, l in enumerate(plines, 1):
                if w in l:
                    res["p2"].append({"kind": "brand", "line": i, "msg": "残留机构/课堂用语「%s」" % w})
                    break
        for w in self.cfg["cross_refs"]:
            for i, l in enumerate(plines, 1):
                if w in l:
                    res["p2"].append({"kind": "cross", "line": i, "msg": "跨篇引用「%s」" % w})
                    break
        for w in self.cfg["template_phrases"]:
            for i, l in enumerate(plines, 1):
                if w in l:
                    res["p2"].append({"kind": "template", "line": i, "msg": "模板句「%s」" % w})
                    break
        bold_lines = [i for i, l in enumerate(plines, 1)
                      if re.match(r"^\s*\*\*[^*]{2,}\*\*\s*$", l)]
        if len(bold_lines) > 3:
            res["p2"].append({"kind": "bold", "line": bold_lines[3],
                              "msg": "整行加粗 %d 处（模板味重）" % len(bold_lines)})
        dash = sum(l.count("——") for l in plines)
        if dash > 6:
            res["p2"].append({"kind": "dash", "line": 0, "msg": "破折号 %d 处，偏多" % dash})

        # 代码层
        self._check_code(res, blocks, rel_path)
        res["blocks"]["langs"] = langs
        res["duration"] = round(__import__("time").time() - t0, 2)
        if res["p0"]:
            res["state"] = "p0"
        elif res["p1"]:
            res["state"] = "p1"
        elif res["blocks"]["total"] == 0:
            res["state"] = "skip"
        else:
            res["state"] = "pass"
        return res

    def _check_code(self, res, blocks, rel_path):
        runnable = [b for b in blocks if b.get("cls") in ("complete", "fragment")
                    and b["lang"] in ("js", "ts", "tsx", "py", "java", "sh", "json")]
        # 片段先做本地括号检查（快，且不依赖 Docker）
        for b in blocks:
            if b.get("cls") not in ("complete", "fragment"):
                continue
            if b["lang"] in ("js", "ts", "tsx", "py", "java", "sh"):
                ok, msg = bracket_balance(b["code"])
                if not ok:
                    lvl = "p0" if b["cls"] == "complete" and b["lang"] in ("js", "py") else "p1"
                    res[lvl].append({"kind": "code", "line": b["start"], "lang": b["lang"],
                                     "cls": b["cls"], "msg": "括号不配对：%s" % msg})

        if not runnable:
            return
        if self.docker_ok is None:
            self.docker_ok = docker_available()
        if not self.docker_ok:
            res["note"] = (res["note"] + " Docker 不可用，代码块只做了括号检查；").strip()
            for b in blocks:
                if b.get("cls") in ("complete", "fragment"):
                    res["p1"].append({"kind": "code", "line": b["start"], "lang": b["lang"],
                                      "cls": b["cls"], "msg": "Docker 不可用，未经真编译"})
            return

        cap = int(self.cfg["max_docker_blocks_per_file"])
        capped = runnable[:cap]
        if len(runnable) > cap:
            res["note"] = (res["note"] + " 代码块 %d 个，只校验前 %d 个；" % (len(runnable), cap)).strip()

        h = hashlib.md5(rel_path.encode("utf-8")).hexdigest()[:12]
        wd = os.path.join(self.workroot, h)
        try:
            if os.path.isdir(wd):
                import shutil
                shutil.rmtree(wd, ignore_errors=True)
            os.makedirs(wd)
        except Exception as e:
            res["p1"].append({"kind": "code", "line": 0, "msg": "工作目录创建失败：%s" % e})
            return

        groups = {}
        for b in capped:
            lang = b["lang"]
            ext = {"js": "js", "ts": "ts", "tsx": "tsx", "py": "py", "java": "java", "sh": "sh"}.get(lang)
            if lang == "json":
                self._json_check(res, b)
                continue
            # ESM 写法必须用 .mjs，否则 node --check 会误报 "import outside module"
            if lang == "js" and ESM_RE.search(b["code"]):
                ext = "mjs"
            fn = "b%d.%s" % (b["idx"], ext)
            if lang == "java":
                m = re.search(r"\b(?:class|interface|enum|record)\s+(\w+)", b["code"])
                if m:
                    fn = m.group(1) + ".java"
            self.runner._write(wd, fn, b["code"])
            groups.setdefault(lang, []).append((b, fn))

        for lang, items in groups.items():
            out = self.runner.run_group(lang, items, wd)
            res["blocks"]["compiled"] += len(items)
            for b, fn in items:
                rc, msg = out.get(b["idx"], (-1, "无输出"))
                if rc == 0:
                    continue
                lvl, keep = self._grade(lang, b["cls"], rc, msg)
                if keep:
                    res[lvl].append({"kind": "code", "line": b["start"], "lang": lang,
                                     "cls": b["cls"], "msg": self._short(msg) or ("编译失败 rc=%s" % rc)})

    def _json_check(self, res, b):
        try:
            json.loads(b["code"])
        except Exception as e:
            res["p1"].append({"kind": "code", "line": b["start"], "lang": "json",
                              "cls": b["cls"], "msg": "JSON 解析失败：%s" % str(e)[:120]})

    def _grade(self, lang, cls, rc, msg):
        """返回 (级别, 是否记录)"""
        if lang in ("ts", "tsx") and re.search(r"error TS(\d+)", msg):
            codes = [int(c) for c in re.findall(r"error TS(\d+):", msg)]
            syntax = [c for c in codes if 1000 <= c < 2000]
            if not syntax:
                return "p1", False  # 纯类型/缺依赖，不算错
            return ("p0" if cls == "complete" else "p1"), True
        if lang == "java":
            if JAVA_SYNTAX_PAT.search(msg):
                return ("p0" if cls == "complete" else "p1"), True
            if JAVA_CONTEXT_PAT.search(msg):
                # 缺依赖/上下文：只有完整程序才值得看一眼，片段一律不记
                return "p1", cls == "complete"
            return "p1", True
        if lang in ("js", "py"):
            return ("p0" if cls == "complete" else "p1"), True
        return "p1", True  # sh 等一律 P1

    @staticmethod
    def _short(msg):
        lines = [l.strip() for l in (msg or "").splitlines() if l.strip()]
        if not lines:
            return ""
        s = " / ".join(lines[:3])
        return s[:220]
