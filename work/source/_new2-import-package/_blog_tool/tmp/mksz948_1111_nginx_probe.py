# -*- coding: utf-8 -*-
"""Probe: nginx caching headers + gzip for frontend static assets (lesson 11-11)."""
import io, subprocess, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

DIST = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1111-dist"
OUT = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1111-nginx-conf.txt"

CONF = """server {
    listen 80;
    server_name localhost;
    gzip on;
    gzip_types text/css application/javascript text/javascript;
    gzip_min_length 10;
    location ~* \\.(css|js)$ {
        root /usr/share/nginx/html;
        expires 30d;
        add_header Cache-Control "public";
    }
    location / {
        root /usr/share/nginx/html;
        index index.html;
    }
}
"""

import os
CONFDIR = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1111-conf"
if not os.path.isdir(CONFDIR):
    os.makedirs(CONFDIR)
with io.open(CONFDIR + "/default.conf", "w", encoding="utf-8") as f:
    f.write(CONF)

def sh(cmd, check=True, timeout=120):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print(out(p)[-1200:])
        sys.exit(1)
    return p

def out(p):
    return (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()

sh(["docker", "rm", "-f", "mksz948-1111-nginx"], check=False)
sh(["docker", "run", "-d", "--name", "mksz948-1111-nginx",
    "-p", "127.0.0.1:28080:80",
    "-v", DIST + ":/usr/share/nginx/html:ro",
    "-v", CONFDIR + ":/etc/nginx/conf.d/:ro",
    "nginx:alpine"])
import time
time.sleep(3)

report = []
p = sh(["curl", "-sI", "http://127.0.0.1:28080/pages/spring-ai/assets/style.css"])
report.append(u"--- HEAD style.css (cache headers) ---")
report.append(out(p))
p = sh(["curl", "-sI", "-H", "Accept-Encoding: gzip",
        "http://127.0.0.1:28080/pages/spring-ai/assets/app.js"])
report.append(u"--- HEAD app.js (Accept-Encoding gzip) ---")
report.append(out(p))
p = sh(["curl", "-s", "-H", "Accept-Encoding: gzip", "-o", "NUL",
        "-w", "size_download=%{size_download} bytes", "-H", "Accept-Encoding: gzip",
        "http://127.0.0.1:28080/pages/spring-ai/assets/style.css"])
report.append(u"--- gzipped download size ---")
report.append(out(p))

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write(u"\n".join(report))
sh(["docker", "rm", "-f", "mksz948-1111-nginx"], check=False)
print("PROBE DONE")
