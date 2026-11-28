# -*- coding: utf-8 -*-
"""Lesson 10-2 verify: MCP SSE server + ProductTool createNewProduct -> MySQL insert.
Phases: mysql | build | run | cleanup   (run includes SSE JSON-RPC + DB check)"""
import io, json, os, subprocess, sys, threading, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948-102-product-mcp"
INIT_SQL = r"D:/ai/video2text/_blog_tool/tmp/mksz948-102-init.sql"
OUT = r"D:/ai/video2text/_blog_tool/tmp/mksz948-102-verify-out.txt"
NET = "mksz948-102-net"
MYSQL = "mksz948-102-mysql"
APP_C = "mksz948-102-app"
PORT = "29060"  # host -> container 9060

report = []

def save():
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

def sh(cmd, check=True, timeout=300):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-2000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-2000:])
        sys.exit(1)
    return p

def phase_mysql():
    sh(["docker", "rm", "-f", MYSQL], check=False)
    sh(["docker", "network", "create", NET], check=False)
    sh(["docker", "run", "-d", "--name", MYSQL, "--network", NET,
        "-e", "MYSQL_ROOT_PASSWORD=root",
        "-v", INIT_SQL + ":/docker-entrypoint-initdb.d/init.sql:ro",
        "mysql:8.0"])
    print("mysql container started", flush=True)
    deadline = time.time() + 180
    while time.time() < deadline:
        p = sh(["docker", "exec", MYSQL, "mysqladmin", "ping", "-uroot", "-proot",
                "--silent"], check=False)
        if p.returncode == 0:
            print("mysql ready", flush=True)
            return
        time.sleep(3)
    print("MYSQL NOT READY")
    sys.exit(1)

def phase_build():
    print("building (mvn -B package) ...", flush=True)
    p = sh(["docker", "run", "--rm",
            "-v", APP + ":/work", "-w", "/work",
            "maven:3.9-eclipse-temurin-21",
            "mvn", "-B", "-q", "package"], timeout=1500)
    print("build done, exit 0", flush=True)

def phase_run():
    sh(["docker", "rm", "-f", APP_C], check=False)
    sh(["docker", "run", "-d", "--name", APP_C, "--network", NET,
        "-v", APP + "/app.jar:/app.jar:ro",
        "-p", PORT + ":9060",
        "eclipse-temurin:21", "java", "-jar", "/app.jar"])
    print("app container started", flush=True)

    ok = False
    deadline = time.time() + 150
    while time.time() < deadline:
        try:
            c = subprocess.run(["docker", "logs", "--tail", "5", APP_C],
                               capture_output=True)
            txt = c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace")
            if "Started Application" in txt:
                ok = True
                break
        except Exception:
            pass
        time.sleep(2)
    report.append(u"--- app boot ---")
    if not ok:
        c = subprocess.run(["docker", "logs", "--tail", "40", APP_C], capture_output=True)
        report.append(u"APP NOT READY, tail:")
        report.append((c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace"))[-3000:])
        save()
        print("APP NOT READY")
        sys.exit(1)
    c = subprocess.run(["docker", "logs", APP_C], capture_output=True)
    txt = (c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace")).splitlines()
    for line in txt:
        if "Tomcat started" in line or "Netty started" in line or "Started Application" in line:
            report.append(u"LOG> " + line.strip())
    save()
    print("app ready", flush=True)

    # ---- SSE JSON-RPC session ----
    sess = SseSession("127.0.0.1", int(PORT), "/sse")
    report.append(u"GET /sse -> HTTP %s, Content-Type: %s" % (sess.status, sess.ctype))
    save()
    ep = sess.wait_endpoint()
    report.append(u"endpoint: %s" % ep)
    save()
    if ep is None:
        print("FAIL no sse endpoint")
        sys.exit(1)
    post_path = ep if ep.startswith("/") else "/" + ep
    if "/messages" in ep:
        post_path = ep[ep.index("/messages"):]

    code = rpc(post_path, "initialize", {
        "protocolVersion": "2024-11-05", "capabilities": {},
        "clientInfo": {"name": "verify-client", "version": "1.0.0"}}, 1)
    report.append(u"POST initialize -> HTTP %s" % code)
    resp = sess.latest_message(sess.snapshot_len() - 1, 15)
    report.append(u"initialize resp: %s" % json.dumps(resp, ensure_ascii=False)[:400])
    save()
    rpc(post_path, "notifications/initialized", None, None)
    time.sleep(0.5)

    idx_base = sess.snapshot_len() - 1
    code = rpc(post_path, "tools/list", {}, 2)
    resp = sess.latest_message(idx_base, 25)
    tool_info = u"[NONE]"
    schema_props = None
    if resp and "result" in resp and resp["result"].get("tools"):
        for t in resp["result"]["tools"]:
            report.append(u"tool: name=%s | description=%s" % (t.get("name"), t.get("description")))
            isch = t.get("inputSchema") or {}
            schema_props = json.dumps(isch, ensure_ascii=False)
            report.append(u"inputSchema: %s" % schema_props)
        tool_info = u"tools=%d" % len(resp["result"]["tools"])
    report.append(u"tools/list -> %s" % tool_info)
    save()
    print("tools/list done", flush=True)

    # ---- tools/call createNewProduct (args mirror the lesson: Nike shoes, presale=2) ----
    fields = {"productName": u"耐克飞人篮球鞋", "brand": u"耐克",
              "description": u"实战缓震篮球鞋", "price": 299,
              "stock": 100, "status": 2}
    if schema_props and "createProductRequest" in schema_props:
        args = {"createProductRequest": fields}
    else:
        args = dict(fields)
    idx_base = sess.snapshot_len() - 1
    code = rpc(post_path, "tools/call", {"name": "createNewProduct", "arguments": args}, 3)
    report.append(u"POST tools/call createNewProduct -> HTTP %s | arguments=%s"
                  % (code, json.dumps(args, ensure_ascii=False)))
    resp = sess.latest_message(idx_base, 30)
    report.append(u"tools/call resp: %s" % (json.dumps(resp, ensure_ascii=False) if resp else u"[TIMEOUT]"))
    save()
    print("tools/call done", flush=True)

    # ---- negative: wrong tool name ----
    idx_base = sess.snapshot_len() - 1
    code = rpc(post_path, "tools/call", {"name": "createProduct", "arguments": args}, 4)
    resp = sess.latest_message(idx_base, 15)
    report.append(u"POST tools/call wrong-name -> HTTP %s | resp: %s"
                  % (code, json.dumps(resp, ensure_ascii=False) if resp else u"[TIMEOUT]"))
    save()
    print("negative test done", flush=True)

    time.sleep(1.0)
    # ---- DB check ----
    p = sh(["docker", "exec", MYSQL, "mysql", "-uroot", "-proot",
            "--default-character-set=utf8mb4",
            "-e", "USE springai-items-mcp; SELECT product_id, product_name, brand, description, price, stock, status, create_time, update_time FROM product\\G"],
           check=False)
    report.append(u"--- mysql SELECT after tools/call (exit=%d) ---" % p.returncode)
    report.append((p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace")).strip())
    save()

    # ---- app log: tool invocation + SQL ----
    c = subprocess.run(["docker", "logs", APP_C], capture_output=True)
    txt = c.stdout.decode("utf-8", "replace") + c.stderr.decode("utf-8", "replace")
    keep = []
    for line in txt.splitlines():
        if ("createNewProduct" in line) or ("INSERT INTO" in line) or ("Product(" in line):
            keep.append(line.strip())
    report.append(u"--- app log (tool/SQL lines) ---")
    report.extend(keep[-12:])
    save()
    print("VERIFY DONE", flush=True)

def phase_cleanup():
    sh(["docker", "rm", "-f", APP_C], check=False)
    sh(["docker", "rm", "-f", MYSQL], check=False)
    sh(["docker", "network", "rm", NET], check=False)
    print("cleanup done")

class SseSession(object):
    def __init__(self, host, port, path):
        from http.client import HTTPConnection
        self._lk = threading.Lock()
        self.conn = HTTPConnection(host, port, timeout=30)
        self.conn.request("GET", path, headers={"Accept": "text/event-stream"})
        self.resp = self.conn.getresponse()
        self.status = self.resp.status
        self.ctype = self.resp.getheader("Content-Type")
        self.lines = []
        self.endpoint = None
        self.done = False
        self.t = threading.Thread(target=self._pump)
        self.t.setDaemon(True)
        self.t.start()

    def _pump(self):
        try:
            while not self.done:
                raw = self.resp.fp.readline()
                if not raw:
                    with self._lk:
                        self.lines.append("[EOF]")
                    break
                line = raw.decode("utf-8").rstrip("\r\n")
                with self._lk:
                    self.lines.append(line)
                    if line.startswith("data:") and self.endpoint is None:
                        self.endpoint = line[5:].strip()
        except Exception as e:
            with self._lk:
                self.lines.append("[PUMP-ERR] %r" % e)

    def wait_endpoint(self, timeout=20):
        deadline = time.time() + timeout
        while time.time() < deadline:
            with self._lk:
                if self.endpoint is not None:
                    return self.endpoint
            time.sleep(0.2)
        return None

    def snapshot_len(self):
        with self._lk:
            return len(self.lines)

    def latest_message(self, after_idx, timeout=25):
        deadline = time.time() + timeout
        while time.time() < deadline:
            with self._lk:
                blob = "\n".join(self.lines[after_idx:])
            for part in blob.split("data:"):
                part = part.strip()
                if part.startswith("{"):
                    try:
                        return json.loads(part)
                    except Exception:
                        pass
            time.sleep(0.2)
        return None

def rpc(post_path, method, params, rid):
    from http.client import HTTPConnection
    msg = {"jsonrpc": "2.0", "method": method}
    if rid is not None:
        msg["id"] = rid
    if params is not None:
        msg["params"] = params
    body = json.dumps(msg, ensure_ascii=False)
    c = HTTPConnection("127.0.0.1", int(PORT), timeout=20)
    c.request("POST", post_path, body=body.encode("utf-8"),
              headers={"Content-Type": "application/json"})
    r = c.getresponse()
    code = r.status
    r.read()
    c.close()
    return code

if __name__ == "__main__":
    ph = sys.argv[1]
    if ph == "mysql":
        phase_mysql()
    elif ph == "build":
        phase_build()
    elif ph == "run":
        phase_run()
    elif ph == "cleanup":
        phase_cleanup()
    else:
        print("unknown phase")
        sys.exit(1)
