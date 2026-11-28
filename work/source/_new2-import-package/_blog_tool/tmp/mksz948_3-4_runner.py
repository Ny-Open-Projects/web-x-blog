# -*- coding: utf-8 -*-
"""Replicate the course doc's docker run for MySQL with bind mounts, verify:
port mapping, root password env, charset flags, and data persistence across container replacement."""
import subprocess, sys, io, time, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

BASE = r"D:/ai/video2text/_blog_tool/tmp/mksz948_3-4"
CNAME = "mksz948_mysql_3_4"
IMG = "mysql:8.0"
HOSTPORT = "25306"

SQL_SETUP = """CREATE DATABASE IF NOT EXISTS imooc CHARACTER SET utf8mb4;
USE imooc;
CREATE TABLE product (product_id varchar(64) NOT NULL PRIMARY KEY, product_name varchar(100) NOT NULL, price int NOT NULL);
INSERT INTO product VALUES ('1', 'demo-shoe', 39900);
SELECT product_id, product_name, price FROM product;
"""
SQL_CHECK = """USE imooc;
SELECT product_id, product_name, price FROM product;
SHOW VARIABLES LIKE 'character_set_server';
"""

def sh(cmd, input_bytes=None, check=True):
    p = subprocess.run(cmd, capture_output=True, input=input_bytes)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDERR:", p.stderr.decode("utf-8", "replace"))
        sys.exit(1)
    return p

def mysql_exec(sql, use_i=True):
    cmd = ["docker", "exec"]
    if use_i:
        cmd.append("-i")
    cmd += [CNAME, "mysql", "-uroot", "-proot", "--default-character-set=utf8mb4", "-t"]
    return sh(cmd, input_bytes=sql.encode("utf-8"), check=False)

# 0. clean slate
sh(["docker", "rm", "-f", CNAME], check=False)
if os.path.isdir(BASE):
    shutil.rmtree = __import__("shutil").rmtree
    __import__("shutil").rmtree(BASE, ignore_errors=True)

# 1. create the four bind-mount dirs exactly as the course doc
for d in ["log", "data", "conf", "mysql-files"]:
    os.makedirs(os.path.join(BASE, d), exist_ok=True)
print("bind dirs created under", BASE)

# 2. run container A (course doc command shape, tag adapted to local mysql:8.0)
p = sh(["docker", "run", "-d", "--name", CNAME,
        "-p", HOSTPORT + ":3306",
        "-v", BASE + "/log:/var/log/mysql",
        "-v", BASE + "/data:/var/lib/mysql",
        "-v", BASE + "/conf:/etc/mysql/conf.d",
        "-v", BASE + "/mysql-files:/var/lib/mysql-files",
        "-e", "MYSQL_ROOT_PASSWORD=root",
        "-d", IMG,
        "--character-set-server=utf8mb4", "--collation-server=utf8mb4_unicode_ci"], check=False)
if p.returncode != 0:
    print("RUN FAILED:", p.stderr.decode("utf-8", "replace"))
    sys.exit(1)
print("container A started")

# 3. docker ps line showing port mapping
p = sh(["docker", "ps", "--filter", "name=" + CNAME, "--format", "{{.Names}}  {{.Image}}  {{.Ports}}  {{.Status}}"])
print("docker ps ->", p.stdout.decode("utf-8", "replace").strip())

# 4. wait for readiness
deadline = time.time() + 240
while time.time() < deadline:
    q = sh(["docker", "exec", CNAME, "mysql", "-uroot", "-proot", "-e", "SELECT 1"], check=False)
    if q.returncode == 0:
        break
    time.sleep(3)
else:
    print("TIMEOUT"); sh(["docker", "rm", "-f", CNAME], check=False); sys.exit(1)
print("mysql ready")

# 5. server charset check + create data
q = mysql_exec("SHOW VARIABLES LIKE 'character_set_server';")
print(q.stdout.decode("utf-8", "replace"))
q = mysql_exec(SQL_SETUP)
print(q.stdout.decode("utf-8", "replace"))

# 6. destroy container A, keep data dir
sh(["docker", "rm", "-f", CNAME])
print("container A removed (data dir kept)")

# 7. container B on the same data mount
sh(["docker", "run", "-d", "--name", CNAME,
    "-p", HOSTPORT + ":3306",
    "-v", BASE + "/log:/var/log/mysql",
    "-v", BASE + "/data:/var/lib/mysql",
    "-v", BASE + "/conf:/etc/mysql/conf.d",
    "-v", BASE + "/mysql-files:/var/lib/mysql-files",
    "-e", "MYSQL_ROOT_PASSWORD=root",
    "-d", IMG,
    "--character-set-server=utf8mb4", "--collation-server=utf8mb4_unicode_ci"])
print("container B started on same data dir")
deadline = time.time() + 240
while time.time() < deadline:
    q = sh(["docker", "exec", CNAME, "mysql", "-uroot", "-proot", "-e", "SELECT 1"], check=False)
    if q.returncode == 0:
        break
    time.sleep(3)
else:
    print("TIMEOUT B"); sh(["docker", "rm", "-f", CNAME], check=False); sys.exit(1)

q = mysql_exec(SQL_CHECK)
print(q.stdout.decode("utf-8", "replace"))

# 8. teardown
sh(["docker", "rm", "-f", CNAME], check=False)
print("containers removed")
