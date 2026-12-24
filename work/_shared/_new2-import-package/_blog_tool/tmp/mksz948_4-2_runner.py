# -*- coding: utf-8 -*-
"""Build lesson 4-2 skeleton (mcp-client) and verify GET /world -> Hello 风间影月!"""
import subprocess, sys, io, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_4-2_app"
RUN = "mksz948_boot_42"
HOSTPORT = "28081"

def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p

sh(["docker", "rm", "-f", RUN], check=False)

print("building (mvn -B package) ...")
sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=900)
print("build done, exit code 0")

sh(["docker", "run", "--rm", "-v", APP + ":/work", "-w", "/work",
    "eclipse-temurin:21", "sh", "-c",
    "ls -lh target/*.jar && cp target/mcp-client-1.0-SNAPSHOT.jar /work/app.jar"])
print("jar ready")

sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/app.jar:/app.jar:ro",
    "-p", HOSTPORT + ":8080",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
print("app container started")

deadline = time.time() + 120
ok = False
while time.time() < deadline:
    try:
        urllib.request.urlopen("http://127.0.0.1:" + HOSTPORT + "/world", timeout=2)
        ok = True
        break
    except Exception:
        time.sleep(2)
if not ok:
    print("APP NOT READY")
    logs = sh(["docker", "logs", RUN], check=False)
    print(logs.stdout.decode("utf-8", "replace")[-2000:])
    sh(["docker", "rm", "-f", RUN], check=False)
    sys.exit(1)

logs = sh(["docker", "logs", RUN], check=False)
for line in logs.stdout.decode("utf-8", "replace").splitlines():
    if "Tomcat started" in line or "Started Application" in line:
        print("LOG>", line.strip())

r = urllib.request.urlopen("http://127.0.0.1:" + HOSTPORT + "/world", timeout=5)
print("GET /world ->", r.status, repr(r.read().decode("utf-8")), "| content-type:", r.headers.get("Content-Type"))

sh(["docker", "rm", "-f", RUN], check=False)
print("app container removed")
