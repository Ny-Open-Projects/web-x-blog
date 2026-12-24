# -*- coding: utf-8 -*-
"""Docker-network experiment for lesson 3-7: same-subnet interconnect, localhost pitfall, cross-network isolation."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = r"D:/ai/video2text/_blog_tool/tmp"
NET = "mksz948_net"
SRV = "mksz948_srv"

def sh(cmd, check=True):
    p = subprocess.run(cmd, capture_output=True)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

# 0. cleanup leftovers
sh(["docker", "rm", "-f", SRV], check=False)
sh(["docker", "network", "rm", NET], check=False)

# 1. create an isolated subnet, like an intranet / LAN
sh(["docker", "network", "create", "--subnet=172.30.0.0/24", NET])
print("network created:", NET, "(subnet 172.30.0.0/24)")

# 2. server container with fixed IP in that subnet
sh(["docker", "run", "-d", "--name", SRV,
    "--net", NET, "--ip", "172.30.0.10",
    "-v", TMP + ":/srv:ro",
    "node:20-alpine", "node", "/srv/hello.js"])
print("server started at 172.30.0.10:8080")
time.sleep(2)

# 3. client on the SAME subnet: server IP works, localhost fails
print("=== client on same subnet (172.30.0.20) ===")
p = sh(["docker", "run", "--rm", "--name", "mksz948_cli",
        "--net", NET, "--ip", "172.30.0.20",
        "-v", TMP + ":/srv:ro",
        "node:20-alpine", "sh", "/srv/client_test.sh"])
print(p.stdout.decode("utf-8", "replace"))

# 4. client on a DIFFERENT network (default bridge): cross-network isolation
print("=== client on default bridge (different network) ===")
p = sh(["docker", "run", "--rm", "node:20-alpine",
        "sh", "-c",
        "wget -T 3 -qO- http://172.30.0.10:8080 || echo [FAIL] blocked - different network cannot reach the intranet"])
print(p.stdout.decode("utf-8", "replace"))
print("STDERR:", p.stderr.decode("utf-8", "replace") or "(empty)")

# 5. teardown
sh(["docker", "rm", "-f", SRV], check=False)
sh(["docker", "network", "rm", NET], check=False)
print("teardown done")
