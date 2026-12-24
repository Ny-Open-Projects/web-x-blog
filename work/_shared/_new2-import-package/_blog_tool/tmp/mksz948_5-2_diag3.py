# -*- coding: utf-8 -*-
"""All-in-Docker test: Java SSE mock + app on one bridge network."""
import subprocess, sys, io, time, os, urllib.parse, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
TMP = r"D:/ai/video2text/_blog_tool/tmp"
APP = os.path.join(TMP, "mksz948_5-2_app")
NET = "mksz948_net52"
MOCK = "mksz948_mock52"
APP_C = "mksz948_boot_52c"
HOST_PORT = "27073"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-2000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-2000:])
        sys.exit(1)
    return p


sh(["docker", "rm", "-f", MOCK, APP_C], check=False)
sh(["docker", "network", "create", NET], check=False)

# compile mock in a throwaway container (writes class next to source)
sh(["docker", "run", "--rm",
    "-v", TMP + ":/x", "-w", "/x",
    "eclipse-temurin:21",
    "javac", "SseMock.java"], timeout=120)
print("mock compiled")

sh(["docker", "run", "-d", "--name", MOCK, "--network", NET,
    "-v", TMP + ":/x:ro", "-w", "/x",
    "eclipse-temurin:21",
    "java", "SseMock"])
time.sleep(3)
mock_ip = sh(["docker", "inspect", "-f",
              "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
              MOCK]).stdout.decode().strip()
print("mock ip:", mock_ip)

sh(["docker", "run", "-d", "--name", APP_C, "--network", NET,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", HOST_PORT + ":7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://" + mock_ip + ":8089",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
time.sleep(9)

q = urllib.parse.quote("你是谁")
base = "http://127.0.0.1:" + HOST_PORT
conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=60)
t0 = time.time()
conn.request("GET", "/hello/chat/stream/str?message=" + q)
resp = conn.getresponse()
print("[str in-docker] HTTP", resp.status, resp.getheader("Content-Type"))
try:
    while True:
        chunk = resp.read1(256)
        if not chunk:
            print("[sse] EOF at +%.2fs" % (time.time() - t0))
            break
        print("[sse] +%.2fs recv %d bytes: %r" % (
            time.time() - t0, len(chunk), chunk[:40]))
        al = ""
except Exception as e:
    print("[sse] EXC:", type(e).__name__, e)
conn.close()

ml = sh(["docker", "logs", MOCK]).stdout.decode("utf-8", "replace")
print("---- mock logs tail ----")
print("\n".join(ml.splitlines()[-16:]))
sh(["docker", "rm", "-f", MOCK, APP_C], check=False)
sh(["docker", "network", "rm", NET], check=False)
print("teardown done")
