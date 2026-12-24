# -*- coding: utf-8 -*-
# Lesson 9-5 verification: a config-driven MCP client.
# It PARSES the Cursor-format mcp.json (the exact file shown in the article),
# spawns each server per its command/args (inside a node:20-alpine container, npmmirror registry),
# performs the MCP handshake, discovers tools, then replays the course task:
# write_file (helloworld html) -> read_text_file (verify).
import sys, io, json, subprocess, threading, time, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CONFIG = "D:/ai/video2text/_blog_tool/tmp/mksz948-95-cursor/mcp.json"

with open(CONFIG, 'r', encoding='utf-8') as fh:
    cfg = json.load(fh)

servers = cfg['mcpServers']
print("config parsed OK, servers:", list(servers.keys()), flush=True)

procs = []

def spawn_from_config(name, entry):
    # execute the config's command+args inside a node:20-alpine container (npx needs node; npmmirror for download)
    joined = entry['command'] + ' ' + ' '.join(entry['args'])
    cmd = ["docker", "run", "--rm", "-i", "--name", "mksz948-95-" + name,
           "-v", "D:/ai/video2text/_blog_tool/tmp/mksz948-91-mcp:/workspace",
           "node:20-alpine", "sh", "-c",
           "npm_config_registry=https://registry.npmmirror.com " + joined]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, shell=False, bufsize=0)
    procs.append(proc)
    lines = []
    threading.Thread(target=lambda: [lines.append(l.decode('utf-8').strip())
                                     for l in proc.stdout if l.decode('utf-8').strip()], daemon=True).start()
    return proc, lines

def wait_for(lines, rid, timeout=120):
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

def call(rid, lines, proc, name, arguments):
    proc.stdin.write((json.dumps({"jsonrpc": "2.0", "id": rid, "method": "tools/call",
                                  "params": {"name": name, "arguments": arguments}}, ensure_ascii=False) + "\n").encode('utf-8'))
    proc.stdin.flush()
    return wait_for(lines, rid)

time.sleep(8)  # allow npx startup

for name, entry in servers.items():
    proc, lines = spawn_from_config(name, entry)
    nid = 1
    proc.stdin.write((json.dumps({"jsonrpc": "2.0", "id": nid, "method": "initialize",
                                  "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                                             "clientInfo": {"name": "mksz948-95-cursor-like", "version": "1.0"}}}) + "\n").encode('utf-8'))
    proc.stdin.flush()
    init = wait_for(lines, nid)
    nid += 1
    print("== server '%s' -> %s %s ==" % (name, init['result']['serverInfo']['name'], init['result']['serverInfo']['version']))
    proc.stdin.write((json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n").encode('utf-8'))
    proc.stdin.flush()
    proc.stdin.write((json.dumps({"jsonrpc": "2.0", "id": nid, "method": "tools/list"}) + "\n").encode('utf-8'))
    proc.stdin.flush()
    tools = wait_for(lines, nid)
    nid += 1
    names = [t['name'] for t in tools['result']['tools']]
    print("tools discovered:", len(names))
    print(names)

    # replay the course task in Agent-mode style: write then verify
    HTML = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>helloworld</title>
</head>
<body>
    <h1>helloworld</h1>
</body>
</html>
"""
    r1 = call(nid, lines, proc, "write_file", {"path": "/workspace/index.html", "content": HTML})
    nid += 1
    print("== tools/call write_file ==")
    print(json.dumps(r1.get('result', r1), ensure_ascii=False)[:200])

    r2 = call(nid, lines, proc, "read_text_file", {"path": "/workspace/index.html"})
    nid += 1
    print("== tools/call read_text_file ==")
    print(r2['result']['content'][0]['text'])

for p in procs:
    p.kill()
print("DONE")
