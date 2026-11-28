# -*- coding: utf-8 -*-
"""Deploy Dify from downloaded zip: unzip -> cp .env.example .env -> docker compose up -d -> verify.
Stages: unzip | up | verify | down
"""
import io, os, subprocess, sys, time, zipfile

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = r"D:\ai\video2text\_blog_tool\tmp"
ZIP = os.path.join(TMP, "dify-main.zip")
DEPLOY = os.path.join(TMP, "dify-deploy")
DOCKERDIR = os.path.join(DEPLOY, "dify", "docker")
OUT = os.path.join(TMP, "mksz948-dify-deploy-out.txt")

report = []

def save():
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

def out(p):
    return (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()

COMPOSE = os.path.join(TMP, "docker-compose.exe")

def sh(cmd, check=True, timeout=600):
    cmd = [COMPOSE if c == "docker" and len(cmd) > 1 and cmd[1] == "compose" else c for c in cmd]
    p = subprocess.run(cmd, capture_output=True, timeout=timeout, cwd=DOCKERDIR if os.path.isdir(DOCKERDIR) else TMP)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd), flush=True)
        print(out(p)[-2000:], flush=True)
        sys.exit(1)
    return p

def stage_unzip():
    if os.path.exists(DEPLOY):
        print("removing old deploy dir...", flush=True)
        subprocess.run(["rmdir", "/s", "/q", DEPLOY], shell=True, capture_output=True)
    print("unzipping (may take a while)...", flush=True)
    with zipfile.ZipFile(ZIP) as z:
        z.extractall(DEPLOY)
    # zip contains dify-main/ as root -> flatten
    root = os.path.join(DEPLOY, "dify-main")
    if os.path.isdir(os.path.join(DEPLOY, "dify-main", "docker")):
        os.rename(root, os.path.join(DEPLOY, "dify"))
    print("unzipped ->", os.listdir(DEPLOY)[:5], flush=True)

def stage_up():
    envex = os.path.join(DOCKERDIR, ".env.example")
    envf = os.path.join(DOCKERDIR, ".env")
    if not os.path.exists(envf):
        import shutil
        shutil.copyfile(envex, envf)
        print(".env created from .env.example", flush=True)
    report.append(u"--- docker compose up -d (pull images, may be long) ---")
    p = sh(["docker", "compose", "up", "-d"], timeout=3000)
    report.append(u"compose up exit=%d" % p.returncode)
    report.append(out(p)[-3000:])
    save()
    print("compose up done", flush=True)

def stage_verify():
    p = sh(["docker", "compose", "ps", "--format", "{{.Name}} | {{.Status}}"])
    report.append(u"--- docker compose ps ---")
    report.append(out(p))
    save()
    print(out(p), flush=True)

    # wait for nginx (port 80) then probe /install
    ok = False
    deadline = time.time() + 240
    while time.time() < deadline:
        try:
            import urllib.request
            r = urllib.request.urlopen("http://127.0.0.1/install", timeout=4)
            body = r.read(2000).decode("utf-8", "replace")
            report.append(u"GET /install -> HTTP %d" % r.status)
            report.append(body[:300])
            ok = True
            break
        except Exception as e:
            time.sleep(4)
    if not ok:
        try:
            import urllib.request
            r = urllib.request.urlopen("http://127.0.0.1/", timeout=4)
            report.append(u"GET / -> HTTP %d | %s" % (r.status, r.read(300).decode("utf-8", "replace")[:200]))
            ok = True
        except Exception as e:
            report.append(u"probe failed: %r" % e)
    report.append(u"VERIFY RESULT: %s" % (u"OK" if ok else u"FAIL"))
    save()
    print("VERIFY RESULT:", ok, flush=True)

def stage_down():
    p = sh(["docker", "compose", "down"], timeout=900)
    print("compose down exit=%d" % p.returncode, flush=True)

if __name__ == "__main__":
    ph = sys.argv[1]
    if ph == "unzip":
        stage_unzip()
    elif ph == "up":
        stage_up()
    elif ph == "verify":
        stage_verify()
    elif ph == "down":
        stage_down()
    else:
        print("unknown stage")
        sys.exit(1)
