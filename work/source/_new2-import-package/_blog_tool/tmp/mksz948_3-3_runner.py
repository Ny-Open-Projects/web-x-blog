# -*- coding: utf-8 -*-
"""Run the SAME SQL on MySQL 8.0 and MariaDB 11 to demonstrate drop-in compatibility."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

INIT = r"D:/ai/video2text/_blog_tool/tmp/mksz948_2-1.sql"

DEMO_SQL = """USE blog_demo;
SELECT product_id, product_name, brand, price, stock, status FROM product;
"""

CASES = [
    ("mysql_blogtest_mksz948", "mysql:8.0", "mysql"),
    ("mariadb_blogtest_mksz948", "mariadb:11", "mariadb"),
]

def run(cmd, input_bytes=None, check=True):
    p = subprocess.run(cmd, capture_output=True, input=input_bytes)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

for cname, image, client in CASES:
    run(["docker", "rm", "-f", cname], check=False)
    p = run(["docker", "run", "-d", "--rm", "--name", cname,
             "-e", "MYSQL_ROOT_PASSWORD=pw123456",
             "-v", INIT + ":/docker-entrypoint-initdb.d/init.sql:ro",
             image], check=False)
    if p.returncode != 0:
        print("RUN FAILED:", image, p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    print("=== started", image, "===")
    deadline = time.time() + 240
    ready = False
    while time.time() < deadline:
        q = run(["docker", "exec", cname, client, "-uroot", "-ppw123456", "-e", "SELECT 1"],
                check=False)
        if q.returncode == 0:
            ready = True
            break
        time.sleep(3)
    if not ready:
        print("TIMEOUT waiting for", image)
        run(["docker", "rm", "-f", cname], check=False)
        sys.exit(1)
    q = run(["docker", "exec", cname, client, "-uroot", "-ppw123456",
             "--default-character-set=utf8mb4", "-e",
             "SELECT VERSION();"])
    print(q.stdout.decode("utf-8", "replace"))
    q = run(["docker", "exec", "-i", cname, client, "-uroot", "-ppw123456",
             "--default-character-set=utf8mb4", "-t"],
            input_bytes=DEMO_SQL.encode("utf-8"))
    print(q.stdout.decode("utf-8", "replace"))
    run(["docker", "rm", "-f", cname], check=False)
    print("=== removed", cname, "===")
