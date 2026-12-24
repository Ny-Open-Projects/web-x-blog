# -*- coding: utf-8 -*-
"""Load lesson 3-5 SQL into a one-shot mysql:8.0 container and capture real output."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

CNAME = "mksz948_mysql_3_5"
SQLFILE = r"D:/ai/video2text/_blog_tool/tmp/mksz948_3-5.sql"

def sh(cmd, input_bytes=None, check=True):
    p = subprocess.run(cmd, capture_output=True, input=input_bytes)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

sh(["docker", "rm", "-f", CNAME], check=False)
sh(["docker", "run", "-d", "--rm", "--name", CNAME,
    "-e", "MYSQL_ROOT_PASSWORD=pw123456", "mysql:8.0"])
deadline = time.time() + 240
while time.time() < deadline:
    q = sh(["docker", "exec", CNAME, "mysql", "-uroot", "-ppw123456", "-e", "SELECT 1"], check=False)
    if q.returncode == 0:
        break
    time.sleep(3)
else:
    print("TIMEOUT"); sh(["docker", "rm", "-f", CNAME], check=False); sys.exit(1)
print("mysql ready")

with open(SQLFILE, "rb") as f:
    data = f.read()
q = sh(["docker", "exec", "-i", CNAME, "mysql", "-uroot", "-ppw123456",
        "--default-character-set=utf8mb4", "-t"], input_bytes=data)
print(q.stdout.decode("utf-8", "replace"))
print("STDERR:", q.stderr.decode("utf-8", "replace") or "(empty)")
sh(["docker", "rm", "-f", CNAME], check=False)
print("container removed")
