# -*- coding: utf-8 -*-
"""Build the Spring Boot 3.5.0 quickstart app in a maven container, run the jar,
and verify the /helloworld endpoint over HTTP. Capture real outputs."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_4-1_app"
BUILD = "mksz948_boot_build"
RUN = "mksz948_boot_run"
HOSTPORT = "28080"

def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p

sh(["docker", "rm", "-f", BUILD, RUN], check=False)

# 1. build with maven 3.9 + JDK 21
print("building (mvn -B package) ...")
p = sh(["docker", "run", "--rm", "--name", BUILD,
        "-v", APP + ":/work", "-w", "/work",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "package"], timeout=900)
print("build done, exit code 0")

# 2. copy jar out of the mounted dir (target/app.jar)
sh(["docker", "run", "--rm", "-v", APP + ":/work", "-w", "/work",
    "eclipse-temurin:21", "sh", "-c",
    "ls -lh target/*.jar && cp target/springboot3-quickstart-1.0-SNAPSHOT.jar /work/app.jar"])
print("jar ready: target/springboot3-quickstart-1.0-SNAPSHOT.jar")

# 3. run the jar
sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/app.jar:/app.jar:ro",
    "-p", HOSTPORT + ":8080",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
print("app container started, waiting for tomcat ...")

deadline = time.time() + 120
ok = False
while time.time() < deadline:
    try:
        import urllib.request
        resp = urllib.request.urlopen("http://127.0.0.1:" + HOSTPORT + "/helloworld", timeout=2)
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

# 4. capture startup log lines + HTTP responses
logs = sh(["docker", "logs", RUN], check=False)
logtext = logs.stdout.decode("utf-8", "replace")
for line in logtext.splitlines():
    if "Tomcat started" in line or "Started Application" in line:
        print("LOG>", line.strip())

import urllib.request
r = urllib.request.urlopen("http://127.0.0.1:" + HOSTPORT + "/helloworld", timeout=5)
print("GET /helloworld ->", r.status, repr(r.read().decode("utf-8")))
try:
    urllib.request.urlopen("http://127.0.0.1:" + HOSTPORT + "/no-such-path", timeout=5)
except Exception as e:
    print("GET /no-such-path ->", e)

# 5. teardown
sh(["docker", "rm", "-f", RUN], check=False)
print("app container removed")
