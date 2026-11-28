# -*- coding: utf-8 -*-
"""Lesson 5-5 phase D: without .ignoreIfMissing() and with no .env file,
dotenv-java must throw DotenvException at startup (app fails to boot)."""
import subprocess, sys, io, time, os, shutil

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_5_mock import start_mock

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
RUN = "mksz948_boot_55d"
MOCK_PORT = 28896
MAIN = APP + "/src/main/java/com/itzixi/Application.java"

WITH_IGNORE = 'Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();'
WITHOUT = 'Dotenv dotenv = Dotenv.load();'

sh = lambda c, **k: subprocess.run(c, capture_output=True, timeout=k.get("timeout"))

srv = start_mock(MOCK_PORT)

with open(MAIN, "r", encoding="utf-8") as f:
    orig = f.read()
assert WITH_IGNORE in orig
patched = orig.replace(WITH_IGNORE, WITHOUT)
with open(MAIN, "w", encoding="utf-8") as f:
    f.write(patched)

try:
    p = subprocess.run(
        ["docker", "run", "--rm",
         "-v", APP + ":/work", "-w", "/work",
         "-v", M2 + ":/root/.m2",
         "maven:3.9-eclipse-temurin-21",
         "mvn", "-B", "-q", "package"], capture_output=True, timeout=1800)
    if p.returncode != 0:
        print("BUILD FAILED")
        print(p.stdout.decode("utf-8", "replace")[-2000:])
        sys.exit(1)
    print("build ok (Dotenv.load without ignoreIfMissing)")

    os.makedirs(STAGE, exist_ok=True)
    envfile = STAGE + "/.env"
    if os.path.exists(envfile):
        os.remove(envfile)

    subprocess.run(["docker", "rm", "-f", RUN], capture_output=True)
    subprocess.run(
        ["docker", "run", "-d", "--name", RUN,
         "-v", STAGE + ":/app/envdir",
         "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
         "-w", "/app/envdir",
         "-p", "27076:7070",
         "eclipse-temurin:21", "java", "-jar", "/app/app.jar"],
        capture_output=True)

    time.sleep(12)
    logs = subprocess.run(["docker", "logs", RUN],
                          capture_output=True)
    allout = logs.stdout.decode("utf-8", "replace") + logs.stderr.decode("utf-8", "replace")
    lines = [l for l in allout.splitlines() if l.strip()]
    print("[D] first 12 log lines:")
    for l in lines[:12]:
        print("[D] |", l)
    print("[D] last 8 log lines:")
    for l in lines[-8:]:
        print("[D] |", l)
    subprocess.run(["docker", "rm", "-f", RUN], capture_output=True)
finally:
    with open(MAIN, "w", encoding="utf-8") as f:
        f.write(orig)
print("D DONE, Application.java reverted")
