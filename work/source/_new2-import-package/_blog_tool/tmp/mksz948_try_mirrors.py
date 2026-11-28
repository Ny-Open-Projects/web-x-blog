# -*- coding: utf-8 -*-
"""Try multiple GitHub mirrors for the Dify source zip; report which works."""
import io, os, subprocess, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
TMP = r"D:\ai\video2text\_blog_tool\tmp"
TARGET = "https://github.com/langgenius/dify/archive/refs/heads/main.zip"
OUTZIP = os.path.join(TMP, "dify-main.zip")

MIRRORS = [
    "https://gh-proxy.com/" + TARGET,
    "https://ghproxy.net/" + TARGET,
    "https://gh.llkk.cc/" + TARGET,
    "https://gitclone.com/github.com/langgenius/dify/archive/refs/heads/main.zip",
    "https://ghfast.top/" + TARGET,
]

for i, url in enumerate(MIRRORS):
    print("try %d: %s" % (i, url[:60]), flush=True)
    try:
        p = subprocess.run(["curl", "-sL", "--max-time", "200", "-o", OUTZIP, url],
                           capture_output=True, timeout=220)
        size = os.path.getsize(OUTZIP) if os.path.exists(OUTZIP) else 0
        print("  exit=%d size=%d" % (p.returncode, size), flush=True)
        if size > 1000000:  # >1MB looks like a real zip
            with open(OUTZIP, "rb") as f:
                head = f.read(4)
            print("  head=%r" % head, flush=True)
            if head[:2] == b"PK":
                print("WINNER:", url, flush=True)
                sys.exit(0)
    except subprocess.TimeoutExpired:
        print("  timeout", flush=True)
    except Exception as e:
        print("  err %r" % e, flush=True)

print("ALL MIRRORS FAILED")
sys.exit(1)
