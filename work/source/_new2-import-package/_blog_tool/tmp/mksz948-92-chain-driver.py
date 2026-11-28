# -*- coding: utf-8 -*-
# MCP tool-chain demo for lesson 9-2: create_directory -> write_file -> read_text_file
# All calls go to the REAL official filesystem MCP server in a node:20-alpine container (stdio, JSON-RPC 2.0).
import sys, io, json, subprocess, threading, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CMD = [
    "docker", "run", "--rm", "-i", "--name", "mksz948-92-mcpfs",
    "-v", "D:/ai/video2text/_blog_tool/tmp/mksz948-91-mcp:/workspace",
    "node:20-alpine",
    "sh", "-c",
    "npm_config_registry=https://registry.npmmirror.com npx -y @modelcontextprotocol/server-filesystem /workspace"
]

proc = subprocess.Popen(CMD, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                        shell=False, bufsize=0)

lines = []
def reader():
    for raw in proc.stdout:
        line = raw.decode('utf-8').strip()
        if line:
            lines.append(line)

threading.Thread(target=reader, daemon=True).start()

def send(obj):
    proc.stdin.write((json.dumps(obj, ensure_ascii=False) + "\n").encode('utf-8'))
    proc.stdin.flush()

def request(rid, method, params, timeout=120):
    send({"jsonrpc": "2.0", "id": rid, "method": method, "params": params})
    deadline = time.time() + timeout
    while time.time() < deadline:
        for ln in list(lines):
            try:
                msg = json.loads(ln)
            except Exception:
                continue
            if msg.get("id") == rid:
                return msg
        time.sleep(0.2)
    return None

time.sleep(8)  # allow npx startup

request(1, "initialize", {"protocolVersion": "2024-11-05", "capabilities": {},
                          "clientInfo": {"name": "mksz948-92", "version": "1.0"}})
send({"jsonrpc": "2.0", "method": "notifications/initialized"})

HTML = """<!DOCTYPE html>
<html lang="zh">
<head><meta charset="UTF-8"><title>MCP Demo</title></head>
<body>
  <h1>Hello MCP</h1>
  <p>This page was written to local disk through an MCP tool call.</p>
</body>
</html>
"""

r1 = request(2, "tools/call", {"name": "create_directory",
                               "arguments": {"path": "/workspace/report"}})
print("== create_directory ==")
print(json.dumps(r1.get("result", r1), ensure_ascii=False)[:300])

r2 = request(3, "tools/call", {"name": "write_file",
                               "arguments": {"path": "/workspace/report/hello.html", "content": HTML}})
print("== write_file ==")
print(json.dumps(r2.get("result", r2), ensure_ascii=False)[:300])

r3 = request(4, "tools/call", {"name": "read_text_file",
                               "arguments": {"path": "/workspace/report/hello.html"}})
print("== read_text_file ==")
content = r3.get("result", {}).get("content", [{}])[0].get("text", "")
print(content)

r4 = request(5, "tools/call", {"name": "list_directory",
                               "arguments": {"path": "/workspace/report"}})
print("== list_directory ==")
print(json.dumps(r4.get("result", r4), ensure_ascii=False)[:300])

proc.kill()
print("DONE")
