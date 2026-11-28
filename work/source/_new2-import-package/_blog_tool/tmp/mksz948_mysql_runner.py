# -*- coding: utf-8 -*-
"""Start a throwaway MySQL 8.0 container, load init SQL, run demo queries, capture output."""
import subprocess, sys, io, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

CNAME = "mysql_blogtest_mksz948"
INIT = r"D:/ai/video2text/_blog_tool/tmp/mksz948_2-1.sql"

DEMO_SQL = """USE blog_demo;
SELECT product_id, product_name, brand, price, stock, status FROM product;
SELECT product_id, product_name, brand, price, stock, status FROM product WHERE brand = '耐克' AND price < 20000 AND status = 2;
"""

def run(cmd, input_bytes=None, check=True):
    p = subprocess.run(cmd, capture_output=True, input=input_bytes)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

# 1. cleanup any leftover
run(["docker", "rm", "-f", CNAME], check=False)

# 2. start detached, mount only our init sql
p = run(["docker", "run", "-d", "--rm", "--name", CNAME,
         "-e", "MYSQL_ROOT_PASSWORD=pw123456",
         "-v", INIT + ":/docker-entrypoint-initdb.d/init.sql:ro",
         "mysql:8.0"], check=False)
if p.returncode != 0:
    print("RUN FAILED:", p.stderr.decode("utf-8", "replace"))
    sys.exit(1)
print("container started:", p.stdout.decode().strip())

# 3. wait until server ready (init scripts already applied by then)
deadline = time.time() + 180
ready = False
while time.time() < deadline:
    q = run(["docker", "exec", CNAME, "mysql", "-uroot", "-ppw123456", "-e", "SELECT 1"],
            check=False)
    if q.returncode == 0:
        ready = True
        break
    time.sleep(3)
if not ready:
    print("TIMEOUT waiting for mysql")
    run(["docker", "rm", "-f", CNAME], check=False)
    sys.exit(1)
print("mysql ready")

# 4. sanity: table exists + row count
q = run(["docker", "exec", CNAME, "mysql", "-uroot", "-ppw123456",
         "--default-character-set=utf8mb4", "-t", "-e",
         "USE blog_demo; SELECT COUNT(*) AS rows_loaded FROM product;"])
print(q.stdout.decode("utf-8", "replace"))

# 5. run the article demo queries, capture real output
q = run(["docker", "exec", "-i", CNAME, "mysql", "-uroot", "-ppw123456",
         "--default-character-set=utf8mb4", "-t"],
        input_bytes=DEMO_SQL.encode("utf-8"))
print("=== DEMO QUERY OUTPUT ===")
print(q.stdout.decode("utf-8", "replace"))

# 6. teardown
run(["docker", "rm", "-f", CNAME], check=False)
print("container removed")
