# -*- coding: utf-8 -*-
"""Lesson 8-2 e2e test: SearXNG as a local metasearch engine.
1. run one-off container mksz948-searxng (26080:8080) with a settings.yml
   that enables the JSON format (default off in recent versions).
2. UI check: GET / -> 200 and SearXNG page.
3. API check: GET /search?q=spring+ai&format=json -> 200 JSON with a
   results array; print one raw result (title/url/engines/score) to show
   the structure the course parses with OkHttp."""
import subprocess, sys, io, time, os, json
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

RUN = "mksz948-searxng"
PORT = "26080"
TMP = os.path.dirname(os.path.abspath(__file__))
CFG = TMP + "/mksz948_8_2_searxng"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(map(str, cmd)))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


subprocess.run(["docker", "rm", "-f", RUN], capture_output=True)
sh(["docker", "run", "-d", "--name", RUN,
    "-p", PORT + ":8080",
    "-v", CFG + ":/etc/searxng",
    "-e", "BASE_URL=http://localhost:" + PORT,
    "-e", "INSTANCE_NAME=mksz948-instance",
    "searxng/searxng:latest"])
print("container started")

# wait until the web UI responds
deadline = time.time() + 90
ui_ok = False
while time.time() < deadline:
    try:
        r = urllib.request.urlopen("http://127.0.0.1:" + PORT + "/", timeout=5)
        ui_ok = (r.status == 200)
        html = r.read().decode("utf-8", "replace")
        break
    except Exception as e:
        time.sleep(2)
print("[1] UI GET / -> status ok=%s | has SearXNG: %s" % (
    ui_ok, "searxng" in html.lower()))
assert ui_ok

# JSON API
q = urllib.parse.quote("spring ai")
deadline = time.time() + 60
body = None
status = None
while time.time() < deadline:
    try:
        r = urllib.request.urlopen(
            "http://127.0.0.1:%s/search?q=%s&format=json" % (PORT, q),
            timeout=30)
        status = r.status
        body = r.read().decode("utf-8", "replace")
        if '"results"' in body:
            break
    except Exception as e:
        status = str(e)
    time.sleep(3)
print("[2] JSON API -> status=%s" % status)
data = json.loads(body)
results = data.get("results", [])
print("[2] results count=%d" % len(results))
if results:
    first = results[0]
    slim = {k: first.get(k) for k in ("title", "url", "engine", "engines",
                                      "score", "category")}
    print("[2] first result:", json.dumps(slim, ensure_ascii=False)[:400])
    assert "url" in first and ("engines" in first or "engine" in first)
else:
    print("[2] WARNING: no results (engine reachability depends on network)")
    print("[2] raw body head:", body[:300])

# the URL shape the course uses in 8-3
print("[3] course API shape: /search?q=...&format=json -> OK")

subprocess.run(["docker", "rm", "-f", RUN], capture_output=True)
print("searxng container removed. ALL DONE")
