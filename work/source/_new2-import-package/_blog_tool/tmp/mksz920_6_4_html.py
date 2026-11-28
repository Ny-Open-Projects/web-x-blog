# -*- coding: utf-8 -*-
"""Reproduce HTML parsing semantics with stdlib html.parser (Python 3.7).

Mode A "generic loader"  (mirrors WebBaseLoader/BSHTMLLoader): all visible
text concatenated in document order, newline-separated.
Mode B "custom parsing"  (mirrors BeautifulSoup find_all('div', class_='highlight')):
extract only the highlighted code blocks.
The HTML sample is simulated data (declared); parsing logic is real stdlib.
Part 2 simulates PyMuPDF find_tables() output on a fake table.
"""
from html.parser import HTMLParser

HTML = u"""<html><body>
<h1>员工手册</h1>
<p>入职满一年可享5天带薪年假。</p>
<div class="highlight"><code>def leave_days(years): return 5 if years >= 1 else 0</code></div>
<p>报销需发票与主管审批。</p>
</body></html>"""


class GenericTextExtractor(HTMLParser):
    """Mode A: collect every text node, in order (like generic loaders)."""

    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        t = data.strip()
        if t:
            self.parts.append(t)


class HighlightExtractor(HTMLParser):
    """Mode B: keep text only inside <div class="highlight"> (nested div safe)."""

    def __init__(self):
        super().__init__()
        self.in_hl = False
        self.hl_depth = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == "div":
            if self.in_hl:
                self.hl_depth += 1
            else:
                if dict(attrs).get("class") == "highlight":
                    self.in_hl = True
                    self.hl_depth = 1

    def handle_endtag(self, tag):
        if tag == "div" and self.in_hl:
            self.hl_depth -= 1
            if self.hl_depth == 0:
                self.in_hl = False

    def handle_data(self, data):
        t = data.strip()
        if t and self.in_hl:
            self.parts.append(t)


PDF_TABLE_SIM = [
    [u"制度", u"适用条件", u"标准"],
    [u"年假", u"入职满一年", u"5 天"],
    [u"报销", u"通用", u"需发票"],
]

if __name__ == "__main__":
    print("=== mode A: generic parsing (all text, document order) ===")
    p = GenericTextExtractor()
    p.feed(HTML)
    print("\n".join(p.parts))

    print()
    print("=== mode B: custom parsing (div.highlight only) ===")
    q = HighlightExtractor()
    q.feed(HTML)
    print("\n".join(q.parts) if q.parts else "(nothing matched)")

    print()
    print("=== part 2: simulated find_tables() -> rows ===")
    for row in PDF_TABLE_SIM:
        print(" | ".join(row))
