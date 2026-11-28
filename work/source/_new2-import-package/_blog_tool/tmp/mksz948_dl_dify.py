# -*- coding: utf-8 -*-
"""Download Dify main.zip with long timeout, then verify zip integrity."""
import io, os, subprocess, sys, zipfile

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
OUTZIP = r"D:\ai\video2text\_blog_tool\tmp\dify-main.zip"

if os.path.exists(OUTZIP):
    os.remove(OUTZIP)

url = "https://gh-proxy.com/https://github.com/langgenius/dify/archive/refs/heads/main.zip"
print("downloading (max 900s)...", flush=True)
p = subprocess.run(["curl", "-sL", "--max-time", "900", "-o", OUTZIP, url],
                   capture_output=True, timeout=950)
size = os.path.getsize(OUTZIP) if os.path.exists(OUTZIP) else 0
print("exit=%d size=%d" % (p.returncode, size), flush=True)

try:
    z = zipfile.ZipFile(OUTZIP)
    bad = z.testzip()
    names = z.namelist()
    print("files=%d bad=%r" % (len(names), bad), flush=True)
    compose = [n for n in names if n.endswith("docker/docker-compose.yaml")]
    envex = [n for n in names if n.endswith("docker/.env.example")]
    print("compose:", compose, flush=True)
    print("envexample:", envex, flush=True)
    if bad is None and compose and envex:
        print("ZIP OK", flush=True)
    else:
        print("ZIP INCOMPLETE", flush=True)
        sys.exit(1)
except Exception as e:
    print("ZIP BROKEN: %r" % e, flush=True)
    sys.exit(1)
