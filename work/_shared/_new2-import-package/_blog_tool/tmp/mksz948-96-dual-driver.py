# -*- coding: utf-8 -*-
# Lesson 9-6 verification: ONE Cursor-format mcp.json declaring BOTH transports.
# entry with "command" -> stdio (spawned in node container)
# entry with "url"     -> SSE  (connect to local MCP SSE server)
# Then a cross-server task: get_current_time (SSE server) -> write_file (filesystem server, with the time inside).
import sys, io, json, subprocess, threading, time, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CONFIG = "D:/ai/video2text/_blog_tool/tmp/mksz948-96-mcp.json"

with open(CONFIG, 'r', encoding='utf-8') as fh:
    cfg = json.load(fh)

servers = cfg['mcpServers']
print("config parsed OK, servers:", list(servers.keys()), flush=True)

collected = {}   # name -> {"tools": [...], "conn": ...}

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

# ---------- stdio transport ----------
def connect_stdio(name, entry):
    joined = entry['command'] + ' ' + ' '.join(entry['args'])
    cmd = ["docker", "run", "--rm", "-i", "--name", "mksz948-96-" + name,
           "-v", "D:/ai/video2text/_blog_tool/tmp/mksz948-91-mcp:/workspace",
           "node:20-alpine", "sh", "-c",
           "npm_config_registry=https://registry.npmmirror.com " + joined]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, shell=False, bufsize=0)
    lines = []
    threading.Thread(target=lambda: [lines.append(l.decode('utf-8').strip())
                                     for l in proc.stdout if l.decode('utf-8').strip()], daemon=True).start()
    nid = [1]
    def send(obj):
        proc.stdin.write((json.dumps(obj, ensure_ascii=False) + "\n").encode('utf-8'))
        proc.stdin.flush()
    def rpc(method, params, as_request=True):
        if as_request:
            send({"jsonrpc": "2.0", "id": nid[0], "method": method, "params": params})
            rid = nid[0]
            nid[0] += 1
            return wait_for(lines, rid)
        send({"jsonrpc": "2.0", "method": method, "params": params})
        return None

    init = rpc("initialize", {"protocolVersion": "2024-11-05", "capabilities": {},
                              "clientInfo": {"name": "mksz948-96", "version": "1.0"}})
    rpc("notifications/initialized", {}, as_request=False)
    tools = rpc("tools/list", {})
    names = [t['name'] for t in tools['result']['tools']]
    collected[name] = {"tools": names, "kind": "stdio", "rpc": rpc, "nid": nid}
    return init['result']['serverInfo']

# ---------- SSE transport ----------
def connect_sse(name, entry):
    base = entry['url'].rsplit('/sse', 1)[0]
    messages = []
    endpoint_holder = {}
    def sse_reader():
        req = urllib.request.Request(entry['url'])
        resp = urllib.request.urlopen(req, timeout=120)
        event = None
        for raw in resp:
            line = raw.decode('utf-8').rstrip('\n')
            if line.startswith('event: '):
                event = line[len('event: '):]
            elif line.startswith('data: '):
                data = line[len('data: '):]
                if event == 'endpoint':
                    endpoint_holder['uri'] = data
                elif event == 'message':
                    messages.append(json.loads(data))
            elif line == '':
                event = None
    threading.Thread(target=sse_reader, daemon=True).start()
    deadline = time.time() + 30
    while 'uri' not in endpoint_holder and time.time() < deadline:
        time.sleep(0.2)
    print("SSE endpoint event ->", endpoint_holder['uri'], flush=True)

    nid = [1]
    def rpc(method, params, as_request=True):
        if as_request:
            body = json.dumps({"jsonrpc": "2.0", "id": nid[0], "method": method, "params": params}, ensure_ascii=False).encode('utf-8')
            rid = nid[0]
            nid[0] += 1
            req = urllib.request.Request(base + endpoint_holder['uri'], data=body,
                                         headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as resp:
                status = resp.status
            deadline2 = time.time() + 30
            while time.time() < deadline2:
                for m in list(messages):
                    if m.get('id') == rid:
                        return m
                time.sleep(0.2)
            return None
        body = json.dumps({"jsonrpc": "2.0", "method": method, "params": params}, ensure_ascii=False).encode('utf-8')
        req = urllib.request.Request(base + endpoint_holder['uri'], data=body,
                                     headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=30) as resp:
            status = resp.status
        return None

    init = rpc("initialize", {"protocolVersion": "2024-11-05", "capabilities": {},
                              "clientInfo": {"name": "mksz948-96", "version": "1.0"}})
    rpc("notifications/initialized", {}, as_request=False)
    tools = rpc("tools/list", {})
    names = [t['name'] for t in tools['result']['tools']]
    collected[name] = {"tools": names, "kind": "sse", "rpc": rpc, "nid": nid}
    return init['result']['serverInfo']

time.sleep(1)

results = {}
for name, entry in servers.items():
    if 'command' in entry:
        info = connect_stdio(name, entry)
        print("stdio  '%s' -> %s %s" % (name, info['name'], info['version']))
    elif 'url' in entry:
        info = connect_sse(name, entry)
        print("sse    '%s' -> %s %s" % (name, info['name'], info['version']))
    results[name] = collected[name]
    print("   tools:", results[name]['tools'])

# ---------- cross-server task ----------
now = results['time-sse']['rpc']("tools/call", {"name": "get_current_time", "arguments": {}})
current_time = now['result']['content'][0]['text']
print("get_current_time ->", current_time)

HTML = """<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>Beijing Trip Plan</title>
<style>body{font-family:sans-serif;margin:40px;}h1{color:#2c6e49;}li{margin:6px 0;}</style>
</head>
<body>
  <h1>Beijing Trip Plan</h1>
  <p>Generated at: %s (via time-sse MCP tool)</p>
  <ul>
    <li>Day 1: Tiananmen Square -> Forbidden City -> Wangfujing</li>
    <li>Day 2: Great Wall (Mutianyu) -> Summer Palace</li>
  </ul>
</body>
</html>
""" % current_time

wf = results['filesystem']['rpc']("tools/call", {"name": "write_file",
        "arguments": {"path": "/workspace/beijing.html", "content": HTML}})
print("write_file ->", wf['result']['content'][0]['text'])

rb = results['filesystem']['rpc']("tools/call", {"name": "read_text_file",
        "arguments": {"path": "/workspace/beijing.html"}})
print("read back contains time:", current_time in rb['result']['content'][0]['text'])

print("DONE")
