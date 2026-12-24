# -*- coding: utf-8 -*-
"""Lesson 11-11 verify: nginx serves frontend dist (path prefix) + backend API reachable."""
import io, subprocess, sys, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

DIST = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1111-dist"
APPJAR = r"D:/ai/video2text/_blog_tool/tmp/mksz948-118-profile-app/app.jar"
OUT = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1111-verify-out.txt"
NET = "mksz948-1111-net"
NGINX = "mksz948-1111-nginx"
BACKEND = "mksz948-1111-backend"

report = []

def save():
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

def sh(cmd, check=True, timeout=300):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-1200:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-1200:])
        sys.exit(1)
    return p

def out(p):
    return (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()

sh(["docker", "rm", "-f", NGINX, BACKEND], check=False)
sh(["docker", "network", "create", NET], check=False)
sh(["docker", "run", "-d", "--name", BACKEND, "--network", NET,
    "-v", APPJAR + ":/app.jar:ro",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
sh(["docker", "run", "-d", "--name", NGINX, "--network", NET,
    "-p", "127.0.0.1:28080:80",
    "-v", DIST + ":/usr/share/nginx/html:ro",
    "nginx:alpine"])

ok = False
deadline = time.time() + 90
while time.time() < deadline:
    c = subprocess.run(["docker", "logs", "--tail", "5", BACKEND], capture_output=True)
    txt = c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace")
    if "Started Application" in txt:
        ok = True
        break
    time.sleep(2)
report.append(u"backend started ok = %s" % ok)
save()

ip = out(sh(["docker", "inspect", "-f",
             "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", BACKEND]))
report.append(u"backend container ip: %s" % ip)
save()

# frontend via nginx (host port)
for label, path in [(u"frontend page", "/pages/spring-ai/"),
                    (u"css", "/pages/spring-ai/assets/style.css"),
                    (u"js", "/pages/spring-ai/assets/app.js")]:
    r = urllib.request.urlopen("http://127.0.0.1:28080" + path, timeout=10)
    report.append(u"%s %s -> HTTP %d" % (label, path, r.status))
page = urllib.request.urlopen("http://127.0.0.1:28080/pages/spring-ai/", timeout=10).read().decode("utf-8")
import re
m = re.search(r'API_BASE = "([^"]*)"', page)
report.append(u"page contains API_BASE = %s" % (m.group(1) if m else u"[not found]"))
save()

# backend reachability from node client on same network
p = sh(["docker", "run", "--rm", "--network", NET,
        "-e", "BIP=" + ip, "node:20-alpine", "node", "-e",
        "fetch('http://'+process.env.BIP+':8080/probe').then(r=>r.text()).then(t=>console.log('BACKEND_RESP:',t)).catch(e=>{console.log('ERR:',e.message, e.cause?e.cause.message:'')})"])
report.append(u"--- node client -> backend /probe ---")
report.append(out(p))
save()

sh(["docker", "rm", "-f", NGINX, BACKEND], check=False)
sh(["docker", "network", "rm", NET], check=False)
print("VERIFY DONE", flush=True)
