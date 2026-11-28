# -*- coding: utf-8 -*-
# MCP stdio handshake driver: talks JSON-RPC 2.0 to a REAL MCP server
# (@modelcontextprotocol/server-filesystem, the exact server declared in the course repo's mcp-server.json)
# The server runs in a node:20-alpine container; this driver spawns it as a subprocess with stdio pipes.
import sys, io, json, subprocess, threading, time

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CMD = [
    "docker", "run", "--rm", "-i", "--name", "mksz948-91-mcpfs",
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

t = threading.Thread(target=reader, daemon=True)
t.start()

def send(obj):
    proc.stdin.write((json.dumps(obj, ensure_ascii=False) + "\n").encode('utf-8'))
    proc.stdin.flush()

def wait_for(pred, timeout=120):
    deadline = time.time() + timeout
    while time.time() < deadline:
        for ln in list(lines):
            try:
                msg = json.loads(ln)
            except Exception:
                continue
            if pred(msg):
                return msg
        time.sleep(0.2)
    return None

time.sleep(8)  # allow npx download/startup

# 1) initialize
send({"jsonrpc": "2.0", "id": 1, "method": "initialize",
      "params": {"protocolVersion": "2024-11-05",
                 "capabilities": {},
                 "clientInfo": {"name": "mksz948-demo", "version": "1.0"}}})
init = wait_for(lambda m: m.get("id") == 1, timeout=120)
print("== initialize response ==")
print(json.dumps(init, ensure_ascii=False, indent=1)[:1200])

# 2) notifications/initialized
send({"jsonrpc": "2.0", "method": "notifications/initialized"})

# 3) tools/list
send({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
tools = wait_for(lambda m: m.get("id") == 2, timeout=60)
print("== tools/list ==")
names = [t.get("name") for t in tools.get("result", {}).get("tools", [])]
print("tool count:", len(names))
print("tools:", names)

# 4) tools/call: read a real file through the MCP tool
send({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
      "params": {"name": "read_text_file", "arguments": {"path": "/workspace/demo.txt"}}})
call = wait_for(lambda m: m.get("id") == 3, timeout=60)
print("== tools/call read_text_file ==")
print(json.dumps(call, ensure_ascii=False)[:500])

proc.kill()
print("DONE")
