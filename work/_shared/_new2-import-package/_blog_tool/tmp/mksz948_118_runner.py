# -*- coding: utf-8 -*-
"""Lesson 11-8 verify: dev/prod profile split app, run with dev then prod, probe /probe."""
import io, subprocess, sys, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948-118-profile-app"
OUT = r"D:/ai/video2text/_blog_tool/tmp/mksz948-118-verify-out.txt"
C = "mksz948-118-app"
PORT = "28081"

report = []

def save():
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

def sh(cmd, check=True, timeout=600):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-1500:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-1500:])
        sys.exit(1)
    return p

def run_app(profile):
    sh(["docker", "rm", "-f", C], check=False)
    env = ["-e", "SPRING_PROFILES_ACTIVE=" + profile] if profile else []
    sh(["docker", "run", "-d", "--name", C,
        "-v", APP + "/app.jar:/app.jar:ro",
        "-p", PORT + ":8080"] + env +
       ["eclipse-temurin:21", "java", "-jar", "/app.jar"])
    deadline = time.time() + 120
    while time.time() < deadline:
        try:
            c = subprocess.run(["docker", "logs", "--tail", "5", C], capture_output=True)
            txt = c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace")
            if "Started Application" in txt:
                return
        except Exception:
            pass
        time.sleep(2)
    raise SystemExit("app not ready: " + profile)

def probe(label):
    r = urllib.request.urlopen("http://127.0.0.1:" + PORT + "/probe", timeout=10)
    body = r.read().decode("utf-8")
    report.append(u"%s -> HTTP %d" % (label, r.status))
    report.append(body)
    save()
    print(label, body, flush=True)

print("building...", flush=True)
sh(["docker", "volume", "create", "mksz948-m2"], check=False)
sh(["docker", "run", "--rm", "-v", APP + ":/work", "-w", "/work",
    "-v", "mksz948-m2:/root/.m2", "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=900)
sh(["docker", "run", "--rm", "-v", APP + ":/work", "-w", "/work",
    "eclipse-temurin:21", "sh", "-c",
    "cp target/profile-probe-1.0.0.jar /work/app.jar"])
print("build done", flush=True)

run_app(None)   # no env override: application.yml says active: dev
probe(u"run1 (SPRING_PROFILES_ACTIVE unset, yml default dev)")

run_app("prod")  # override to prod
probe(u"run2 (SPRING_PROFILES_ACTIVE=prod)")

p = subprocess.run(["docker", "logs", C], capture_output=True)
txt = (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).splitlines()
for line in txt:
    if "The following 1 profile is active" in line:
        report.append(u"LOG> " + line.strip())
save()
sh(["docker", "rm", "-f", C], check=False)
print("VERIFY DONE", flush=True)
