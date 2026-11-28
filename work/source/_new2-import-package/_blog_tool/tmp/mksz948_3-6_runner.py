# -*- coding: utf-8 -*-
"""Copy the course frontend to an ASCII path, serve it with busybox httpd in a
node:20-alpine container (simulating what VS Code Live Server does), and fetch a real page."""
import subprocess, sys, io, time, shutil

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

SRC = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\spring-ai-frontend"
DST = r"D:/ai/video2text/_blog_tool/tmp/mksz948_3-6_site"
CNAME = "mksz948_live_server_3_6"

def sh(cmd, check=True):
    p = subprocess.run(cmd, capture_output=True)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

shutil.rmtree(DST, ignore_errors=True)
shutil.copytree(SRC, DST)
print("frontend copied to ASCII path")

sh(["docker", "rm", "-f", CNAME], check=False)
MSYS_NO_PATHCONV = True
p = sh(["docker", "run", "-d", "--name", CNAME,
        "-v", DST + ":/site:ro",
        "node:20-alpine", "sh", "-c", "busybox httpd -f -p 8080 -h /site"])
print("static server container started:", p.stdout.decode().strip()[:20])

time.sleep(2)
q = sh(["docker", "exec", CNAME, "wget", "-qO-", "http://127.0.0.1:8080/pages/sse-client.html"], check=False)
out = q.stdout.decode("utf-8", "replace")
print("=== fetched /pages/sse-client.html (first 400 chars) ===")
print(out[:400])
if not out.strip():
    print("STDERR:", q.stderr.decode("utf-8", "replace"))

q = sh(["docker", "exec", CNAME, "wget", "-qO-", "http://127.0.0.1:8080/css/app.css"], check=False)
css = q.stdout.decode("utf-8", "replace")
print("=== fetched /css/app.css (first 200 chars) ===")
print(css[:200])

sh(["docker", "rm", "-f", CNAME], check=False)
print("container removed")
