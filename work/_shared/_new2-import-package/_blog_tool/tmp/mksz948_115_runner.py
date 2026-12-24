# -*- coding: utf-8 -*-
"""Lesson 11-5 verify: mysql:8.0 one-off container on port 5506 with non-root password,
create db utf8mb4_unicode_ci, import product table (migration), verify rows.
Phases: mysql | check | cleanup"""
import io, subprocess, sys, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

INIT_SQL = r"D:/ai/video2text/_blog_tool/tmp/mksz948-1001-init.sql"
OUT = r"D:/ai/video2text/_blog_tool/tmp/mksz948-115-verify-out.txt"
MYSQL = "mksz948-115-mysql"
PORT = "5506"
PWD = "Fengjianying_948"

report = []

def save():
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

def sh(cmd, check=True, timeout=300):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-1500:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-1500:])
        sys.exit(1)
    return p

def out(p):
    return (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip()

def phase_mysql():
    sh(["docker", "rm", "-f", MYSQL], check=False)
    sh(["docker", "run", "-d", "--name", MYSQL,
        "-p", "127.0.0.1:" + PORT + ":3306",
        "-e", "MYSQL_ROOT_PASSWORD=" + PWD,
        "mysql:8.0"])
    print("mysql container started on host port 5506", flush=True)
    deadline = time.time() + 300
    while time.time() < deadline:
        p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-p" + PWD,
                "-e", "SELECT 1;"], check=False)
        if p.returncode == 0:
            print("mysql ready (auth ok)", flush=True)
            return
        time.sleep(4)
    print("MYSQL NOT READY")
    sys.exit(1)

def phase_check():
    report.append(u"--- mysqladmin ping ---")
    p = sh(["docker", "exec", MYSQL, "mysqladmin", "ping", "-uroot", "-p" + PWD], check=False)
    report.append(out(p))
    save()

    report.append(u"--- create database utf8mb4 unicode_ci + SHOW CREATE ---")
    p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-p" + PWD,
            "--default-character-set=utf8mb4",
            "-e", "CREATE DATABASE IF NOT EXISTS `springai-items-mcp` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; SHOW CREATE DATABASE `springai-items-mcp`;"], check=False)
    report.append(out(p))
    save()

    report.append(u"--- migrate product table (source init.sql) + rows ---")
    p = sh(["docker", "exec", "-i", MYSQL, "mysql", "-uroot", "-p" + PWD,
            "--default-character-set=utf8mb4", "springai-items-mcp"], check=False)
    # feed SQL via stdin
    p2 = subprocess.run(["docker", "exec", "-i", MYSQL, "mysql", "-uroot", "-p" + PWD,
                         "--default-character-set=utf8mb4", "springai-items-mcp"],
                        stdin=open(INIT_SQL, "rb"), capture_output=True)
    report.append(u"exec exit=%d %s" % (p2.returncode, out(p2)[:300]))
    p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-p" + PWD,
            "--default-character-set=utf8mb4",
            "-e", "USE springai-items-mcp; SHOW TABLES; SELECT product_id, product_name, brand, price, status FROM product; SELECT COUNT(*) AS rows_total FROM product;"], check=False)
    report.append(out(p))
    save()

    report.append(u"--- charset variables ---")
    p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-p" + PWD,
            "-e", "SHOW VARIABLES LIKE 'character_set_server'; SHOW VARIABLES LIKE 'collation_server';"], check=False)
    report.append(out(p))
    save()

    report.append(u"--- wrong password should fail ---")
    p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-proot", "-e", "SELECT 1;"], check=False)
    report.append(u"exit=%d %s" % (p.returncode, out(p)[:400]))
    save()
    print("VERIFY DONE", flush=True)

def phase_cleanup():
    sh(["docker", "rm", "-f", MYSQL], check=False)
    print("cleanup done")

if __name__ == "__main__":
    ph = sys.argv[1]
    if ph == "mysql":
        phase_mysql()
    elif ph == "check":
        phase_check()
    elif ph == "cleanup":
        phase_cleanup()
    else:
        print("unknown phase")
        sys.exit(1)
