# -*- coding: utf-8 -*-
"""Verify Spring AI MCP SSE server (lesson 9-8 replica) over real SSE transport. v3"""
import io, json, sys, threading, time
from http.client import HTTPConnection

PORT = 29060
OUT = u"D:\\ai\\video2text\\_blog_tool\\tmp\\mksz948_98_verify_out.txt"

class SseSession(object):
    def __init__(self, host, port, path):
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

def save(report):
    with io.open(OUT, "w", encoding="utf-8") as f:
        f.write(u"\n".join(report))

report = []

sess = SseSession("127.0.0.1", PORT, "/sse")
report.append(u"GET /sse -> HTTP %s, Content-Type: %s" % (sess.status, sess.ctype))
ep = sess.wait_endpoint()
time.sleep(1.0)
with sess._lk:
    head = list(sess.lines[:12])
report.append(u"--- first SSE lines ---")
report.extend(head)
report.append(u"--- endpoint data: %s ---" % (ep if ep else u"[TIMEOUT]"))
save(report)
print("step1 ok", flush=True)

if ep is None:
    sess.done = True
    save(report)
    print("FAIL no endpoint")
    sys.exit(1)

if "/messages" in ep:
    post_path = ep[ep.index("/messages"):]
else:
    post_path = ep if ep.startswith("/") else "/" + ep
report.append(u"post_path: %s" % post_path)
save(report)

def rpc(method, params, rid):
    msg = {"jsonrpc": "2.0", "method": method}
    if rid is not None:
        msg["id"] = rid
    if params is not None:
        msg["params"] = params
    body = json.dumps(msg)
    c = HTTPConnection("127.0.0.1", PORT, timeout=20)
    c.request("POST", post_path, body=body.encode("utf-8"),
              headers={"Content-Type": "application/json"})
    r = c.getresponse()
    code = r.status
    r.read()
    c.close()
    return code

code = rpc("initialize", {
    "protocolVersion": "2024-11-05",
    "capabilities": {},
    "clientInfo": {"name": "verify-client", "version": "1.0.0"}
}, 1)
report.append(u"POST initialize -> HTTP %s" % code)
save(report)
resp = sess.latest_message(sess.snapshot_len() - 1, 15)
report.append(u"initialize response: %s" % json.dumps(resp, ensure_ascii=False))
save(report)
print("step2 ok", flush=True)

code = rpc("notifications/initialized", None, None)
report.append(u"POST notifications/initialized -> HTTP %s" % code)
save(report)
time.sleep(0.5)

idx_base = sess.snapshot_len() - 1
code = rpc("tools/list", {}, 2)
report.append(u"POST tools/list -> HTTP %s" % code)
save(report)
resp = sess.latest_message(idx_base, 25)
tools_desc = u"[NONE]"
if resp and "result" in resp and resp["result"].get("tools"):
    ts = resp["result"]["tools"]
    tools_desc = u"\n".join(
        u"- name=%s | description=%s | inputSchema.required=%s" %
        (t.get("name"), t.get("description"),
         json.dumps((t.get("inputSchema") or {}).get("required", []))) for t in ts)
report.append(u"tools/list result:\n%s" % tools_desc)
save(report)
print("step3 ok", flush=True)

idx_base = sess.snapshot_len() - 1
code = rpc("tools/call", {"name": "getCurrentTime", "arguments": {}}, 3)
report.append(u"POST tools/call getCurrentTime -> HTTP %s" % code)
save(report)
resp = sess.latest_message(idx_base, 30)
report.append(u"tools/call response: %s" % (json.dumps(resp, ensure_ascii=False) if resp else u"[TIMEOUT]"))
save(report)
print("step4 ok", flush=True)

idx_base = sess.snapshot_len() - 1
code = rpc("tools/call", {"name": "getCurrentTimeByZoneId",
           "arguments": {"cityName": "Tokyo", "zoneId": "Asia/Tokyo"}}, 4)
report.append(u"POST tools/call getCurrentTimeByZoneId -> HTTP %s" % code)
save(report)
resp = sess.latest_message(idx_base, 30)
report.append(u"tools/call response: %s" % (json.dumps(resp, ensure_ascii=False) if resp else u"[TIMEOUT]"))
save(report)
print("step5 ok", flush=True)

sess.done = True
save(report)
print("VERIFY DONE")
