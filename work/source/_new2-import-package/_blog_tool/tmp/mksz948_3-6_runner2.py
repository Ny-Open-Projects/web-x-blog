# -*- coding: utf-8 -*-
"""Serve the course frontend with a Node static server (Live Server equivalent)."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

DST = r"D:/ai/video2text/_blog_tool/tmp/mksz948_3-6_site"
SERVE = r"D:/ai/video2text/_blog_tool/tmp/serve.js"
CNAME = "mksz948_live_server_3_6"

def sh(cmd, check=True):
    p = subprocess.run(cmd, capture_output=True)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

sh(["docker", "rm", "-f", CNAME], check=False)
p = sh(["docker", "run", "-d", "--name", CNAME,
        "-v", DST + ":/site:ro",
        "-v", SERVE + ":/serve.js:ro",
        "node:20-alpine", "node", "/serve.js"])
print("server container started")
time.sleep(2)
p = sh(["docker", "ps", "--filter", "name=" + CNAME, "--format", "{{.Names}}  {{.Status}}"])
print("docker ps ->", p.stdout.decode("utf-8", "replace").strip())

q = sh(["docker", "exec", CNAME, "wget", "-qO-", "http://127.0.0.1:8080/pages/sse-client.html"], check=False)
out = q.stdout.decode("utf-8", "replace")
print("=== GET /pages/sse-client.html -> first 400 chars ===")
print(out[:400])
if not out.strip():
    print("STDERR:", q.stderr.decode("utf-8", "replace"))

q = sh(["docker", "exec", CNAME, "wget", "-qO-", "http://127.0.0.1:8080/js/app.js"], check=False)
print("=== GET /js/app.js -> HTTP body first 120 chars ===")
print(q.stdout.decode("utf-8", "replace")[:120])
print("STDERR:", q.stderr.decode("utf-8", "replace") or "(empty)")

sh(["docker", "rm", "-f", CNAME], check=False)
print("container removed")
